export const prefix = '/class-powerpoints/';
export const chunkBytes = 2 * 1024 * 1024;
const type = {
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.m4v': 'video/mp4',
  '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.ogg': 'audio/ogg', '.aac': 'audio/aac', '.mid': 'audio/midi',
};
const responseHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
const deck = '[a-z0-9]+(?:-[a-z0-9]+)*';
const allowed = new RegExp('^(?:catalog\\.json|decks/' + deck + '\\.json|slides/' + deck +
  '-[0-9]+\\.svg|pictures/[a-f0-9]{32}\\.(?:jpg|png|webp)|media/[a-f0-9]{32}\\.(?:mp4|mov|m4v|m4a|mp3|wav|ogg|aac|mid))$');
function json(status, data, extra = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...responseHeaders, 'Content-Type': type['.json'], ...extra },
  });
}

export function parseRange(value, size) {
  if (!value) return null;
  const range = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!range || (!range[1] && !range[2]) || size < 1) return false;
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end && end < size ? { start, end } : false;
}

export function createPowerPointsHandler(readAsset) {
  return async function handle(request) {
    const url = new URL(request.url);
    const path = url.pathname.slice(prefix.length);
    if (!['GET', 'HEAD'].includes(request.method)) return json(405, { error: 'Method not allowed.' });
    if (!allowed.test(path)) return json(404, { error: 'Not found.' });
    try {
      const asset = await readAsset(path);
      if (!asset) return json(404, { error: 'Not found.' });
      const range = parseRange(request.headers.get('Range'), asset.size);
      if (range === false) return json(416, { error: 'Invalid byte range.' }, { 'Content-Range': 'bytes */' + asset.size });
      const start = range?.start ?? 0;
      const end = range?.end ?? asset.size - 1;
      const mediaType = type[path.slice(path.lastIndexOf('.'))];
      const headers = { ...responseHeaders, 'Content-Type': mediaType, 'Accept-Ranges': 'bytes',
        'Content-Length': String(end - start + 1) };
      if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + asset.size;
      if (mediaType === 'image/svg+xml') headers['Content-Security-Policy'] = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";
      return new Response(request.method === 'HEAD' || !asset.size ? null : await asset.open(start, end),
        { status: range ? 206 : 200, headers });
    } catch {
      return json(503, { error: 'Class materials are temporarily unavailable.' });
    }
  };
}
