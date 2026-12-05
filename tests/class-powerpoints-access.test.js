const test = require('node:test');
const assert = require('node:assert/strict');

const core = import('../netlify/lib/class-powerpoints-access.mjs');
const origin = 'https://hub.example';
test('the unlisted PowerPoints asset route serves media directly', async () => {
  const { createPowerPointsHandler } = await core;
  const serve = createPowerPointsHandler(async path => {
    assert.equal(path, 'media/' + 'a'.repeat(32) + '.mp4');
    return { size: 6, open: (start, end) => new Uint8Array([0, 1, 2, 3, 4, 5]).slice(start, end + 1) };
  });
  const request = (path, init) => new Request(origin + '/class-powerpoints/' + path, init);
  const media = 'media/' + 'a'.repeat(32) + '.mp4';
  assert.equal((await serve(request(media))).status, 200);
  assert.equal((await serve(request('session', { method: 'POST' }))).status, 405);
  const headers = { Range: 'bytes=1-3' };
  const response = await serve(request(media, { headers }));
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('Content-Range'), 'bytes 1-3/6');
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2, 3]);
  assert.equal((await serve(request('manifest/catalog.json', { headers }))).status, 404);
  const head = await serve(request(media, { method: 'HEAD', headers }));
  assert.equal(head.status, 206);
  assert.equal(await head.text(), '');
});

test('invalid byte ranges are rejected', async () => {
  const { parseRange } = await core;
  assert.deepEqual(parseRange('bytes=-2', 5), { start: 3, end: 4 });
  assert.deepEqual(parseRange('bytes=3-', 5), { start: 3, end: 4 });
  assert.equal(parseRange('bytes=9-', 5), false);
  assert.equal(parseRange('bytes=0-1,3-4', 5), false);
});
