import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createPowerPointsHandler, parseRange, prefix } from '../../netlify/lib/class-powerpoints-access.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const content = path.join(root, '.class-powerpoints');
const port = Number(process.env.POWERPOINT_PORT || 8002);
const address = 'http://127.0.0.1:' + port;
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
  '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.pdf': 'application/pdf',
};
async function localAsset(file) {
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return null;
  return { size: info.size, open: (start, end) => Readable.toWeb(createReadStream(file, { start, end })) };
}
const handle = createPowerPointsHandler(key => localAsset(path.join(content, key)));

createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, address);
    if (url.pathname.startsWith(prefix)) {
      const method = incoming.method;
      const request = new Request(url, { method, headers: incoming.headers,
        ...(method === 'GET' || method === 'HEAD' ? {} : { body: Readable.toWeb(incoming), duplex: 'half' }) });
      const response = await handle(request);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
      else outgoing.end();
      return;
    }
    const request = decodeURIComponent(url.pathname);
    const publicPath = request === '/' ? '/index.html' : request === '/powerpoints' ? '/powerpoints.html' : request;
    const whitelist = /^\/(?:[^/.][^/]*\.(?:html|js|css|png|svg)|(?:styles|shared|app-icons|ui-icons|images|vendor|fonts|music-dictionary|music-games|digital-question-papers|assessment-recorder)\/[a-z0-9/_.%+\-]+)$/i;
    const generatedRuntime = /^\/generated-runtimes\/[a-z0-9_-]+\.js$/i;
    const pianoAsset = /^\/audio\/piano\/(?:salamander-browser-map\.js|[a-z0-9_-]+\.ogg)$/i;
    const compositionSample = /^\/audio\/composition-(?:bass|drums|melody)\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.m4a$/i;
    const examAsset = /^\/exampapers\/(?:n5|higher|adv higher)\/\d{4}\/[a-z0-9_ .()&+,'-]+\.(?:m4a|pdf)$/i;
    const file = path.resolve(root, '.' + publicPath);
    const isPublicAsset = [whitelist, generatedRuntime, pianoAsset, compositionSample, examAsset].some(pattern => pattern.test(publicPath));
    const resolved = isPublicAsset && file.startsWith(root)
      ? await realpath(file).catch(() => null) : null;
    if (!resolved?.startsWith(root) || !['GET', 'HEAD'].includes(incoming.method)) {
      outgoing.writeHead(404).end();
      return;
    }
    const resource = await localAsset(resolved);
    if (!resource) { outgoing.writeHead(404).end(); return; }
    const mediaType = mime[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const supportsRanges = mediaType.startsWith('audio/') || mediaType === 'application/pdf';
    const range = supportsRanges ? parseRange(incoming.headers.range, resource.size) : null;
    if (range === false) {
      outgoing.writeHead(416, { 'Content-Range': 'bytes */' + resource.size }).end();
      return;
    }
    const start = range?.start ?? 0;
    const end = range?.end ?? resource.size - 1;
    const headers = { 'Content-Type': mediaType, 'Content-Length': end - start + 1 };
    if (supportsRanges) headers['Accept-Ranges'] = 'bytes';
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${resource.size}`;
    outgoing.writeHead(range ? 206 : 200, headers);
    if (incoming.method === 'HEAD' || !resource.size) outgoing.end();
    else Readable.fromWeb(resource.open(start, end)).pipe(outgoing);
  } catch {
    outgoing.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => {
  console.log('Local PowerPoints: ' + address + '/powerpoints');
});
