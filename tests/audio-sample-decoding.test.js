const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup() {
  const window = {};
  vm.runInNewContext(fs.readFileSync('shared/decode-audio.js', 'utf8'), {window});
  return window;
}

const sample = fs.readFileSync('audio/composition-drums/36_v2.m4a');
const copy = () => Uint8Array.from(sample).buffer;

test('browsers that can decode the M4A directly always get the original data', async () => {
  const {decodeAudioSample} = setup().MLH;
  const calls = [];
  const ctx = {async decodeAudioData(input) {
    calls.push(input);
    assert.deepEqual(Buffer.from(input), sample);
    return {duration: 1.48};
  }};
  await decodeAudioSample(ctx, copy());
  const next = copy();
  await decodeAudioSample(ctx, next);
  assert.equal(calls.length, 2);
  assert.equal(calls[1], next);
});

test('an M4A compatibility retry survives a detached buffer and preserves every audio byte', async () => {
  const {decodeAudioSample} = setup().MLH;
  const brands = [];
  const ctx = {async decodeAudioData(input) {
    const data = Buffer.from(structuredClone(input, {transfer: [input]}));
    const brand = data.toString('ascii', 24, 28);
    brands.push(brand);
    if (brand === 'iso2') throw new DOMException('Decoding failed', 'EncodingError');
    assert.deepEqual(data.subarray(0, 24), sample.subarray(0, 24));
    assert.deepEqual(data.subarray(28), sample.subarray(28));
    return {duration: 1.48};
  }};
  for (let i = 0; i < 2; ++i) assert.equal((await decodeAudioSample(ctx, copy())).duration, 1.48);
  assert.deepEqual(brands, ['iso2', 'mp42', 'mp42']);
});

test('other formats and non-decoding errors are passed through without retries', async () => {
  const {decodeAudioSample} = setup().MLH;
  for (const [input, name] of [[new ArrayBuffer(4), 'EncodingError'], [new ArrayBuffer(54), 'EncodingError'], [copy(), 'InvalidStateError']]) {
    let calls = 0;
    const ctx = {async decodeAudioData() { calls++; throw new DOMException('Error', name); }};
    await assert.rejects(decodeAudioSample(ctx, input), {name});
    assert.equal(calls, 1);
  }
});

test('failed decoding of a damaged clip does not change how the next clip is read', async () => {
  const {decodeAudioSample} = setup().MLH;
  const seen = [];
  const ctx = {async decodeAudioData(bytes) {
    seen.push(Buffer.from(bytes).toString('ascii', 24, 28));
    if (seen.length < 3) throw new DOMException('Invalid audio', 'EncodingError');
    return {duration: 1.48};
  }};
  await assert.rejects(decodeAudioSample(ctx, copy()), {name: 'EncodingError'});
  await decodeAudioSample(ctx, copy());
  assert.deepEqual(seen, ['iso2', 'mp42', 'iso2']);
});
