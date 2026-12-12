'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../shared/hub-audio.js'), 'utf8');

function fixture({ seekable = false, startSeconds = 3.9 } = {}) {
  const window = {}, requests = [], revoked = [], starts = [];
  vm.runInNewContext(source, {
    window, document: {}, AbortController, setTimeout, clearTimeout,
    async fetch(src, options) {
      if (src.endsWith('.ogg')) return { ok: true, arrayBuffer: () => new ArrayBuffer(0) };
      requests.push(options.signal);
      return { ok: true, blob: () => new Blob(['audio']) };
    },
    URL: { createObjectURL: () => 'blob:excerpt', revokeObjectURL: url => revoked.push(url) }
  });
  const audio = Object.assign(new EventTarget(), {
    src: 'library.m4a', currentTime: 0, seekable: { length: Number(seekable), end: () => 30 },
    async play() { starts.push(this.currentTime); }
  });
  const release = window.MLH.bindAudioExcerpt(audio, { startSeconds, endSeconds: 20.66 });
  return { audio, requests, revoked, starts, release, play: () => window.MLH.playAudioExcerpt(audio) };
}

test('a non-seekable library recording buffers once, honours the start, resumes and replays', async () => {
  const f = fixture();
  await f.play();
  assert.equal(f.audio.src, 'blob:excerpt');
  f.audio.currentTime = 9;
  await f.play();
  f.audio.currentTime = 20.66;
  await f.play();
  assert.deepEqual(f.starts, [3.9, 9, 3.9]);
  assert.equal(f.requests.length, 1);
  f.release();
  assert.deepEqual(f.revoked, ['blob:excerpt']);
});

test('a discarded question cannot start once its recording arrives', async () => {
  const f = fixture();
  const pending = f.play();
  f.release();
  await pending;
  assert.equal(f.requests[0].aborted, true);
  assert.deepEqual(f.starts, []);
  assert.equal(f.audio.src, 'library.m4a');
});

test('seekable or zero-start recordings play directly', async () => {
  for (const options of [{ seekable: true }, { startSeconds: 0 }]) {
    const f = fixture(options);
    await f.play();
    assert.equal(f.audio.src, 'library.m4a');
    assert.equal(f.requests.length, 0);
    assert.deepEqual(f.starts, [options.startSeconds ?? 3.9]);
    f.release();
  }
});
