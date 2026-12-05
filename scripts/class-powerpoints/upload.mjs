import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { getStore } from '@netlify/blobs';
import { chunkBytes } from '../../netlify/lib/class-powerpoints-access.mjs';

const { NETLIFY_SITE_ID: siteID, NETLIFY_AUTH_TOKEN: token } = process.env;
if (!siteID || !token) throw new Error('Set the Netlify deploy site and credential in the environment.');
const source = path.resolve(process.argv[2] || '.class-powerpoints');
const store = getStore({ name: 'class-powerpoints', region: 'eu-central-1', siteID, token });
const cache = new Map();
let completed = 0;
const directories = ['decks', 'slides', 'pictures', 'media'];
const files = (await Promise.all(directories.map(async directory =>
  (await readdir(path.join(source,directory))).map(file => directory + '/' + file)))).flat();
async function collectActive(directory) {
  const catalog = JSON.parse(await readFile(path.join(directory, 'catalog.json'), 'utf8'));
  const active = new Set();
  for (const summary of catalog.decks) {
    const file = 'decks/' + summary.id + '.json';
    const deck = JSON.parse(await readFile(path.join(directory,file), 'utf8'));
    active.add(file);
    for (const slide of deck.slides) {
      for (const media of slide.media) active.add(media.file);
      for (const image of [slide.src, slide.review, ...(slide.additionalReviews || [])].filter(Boolean)) {
        active.add(image);
        const svg = await readFile(path.join(directory,image), 'utf8');
        for (const match of svg.matchAll(/\.\/class-powerpoints\/(pictures\/[a-f0-9]{32}\.(?:png|jpg|webp))/g)) {
          active.add(match[1]);
        }
      }
    }
  }
  return active;
}
const active = await collectActive(source);
const available = new Set(files);
for (const asset of active) {
  if (!available.has(asset)) throw new Error('The compiled asset is missing: ' + asset);
}
async function retry(operation) {
  for (let attempt = 0; ; attempt++) {
    try { return await operation(); }
    catch (error) {
      if (attempt >= 3) throw error;
      await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 600));
    }
  }
}
async function publish(key) {
  const bytes = await readFile(path.join(source,key));
  const revision = createHash('sha256').update(bytes).digest('hex');
  const meta = { revision, size: bytes.length };
  const previous = await retry(() => store.get('manifest/' + key, { type: 'json', consistency: 'strong' }));
  if (previous?.revision === revision && previous.size === bytes.length) return;
  if (!cache.has(revision)) {
    cache.set(revision, (async () => {
      for (let start = 0; start < bytes.length; start += chunkBytes) {
        const chunk = new Uint8Array(bytes.buffer, bytes.byteOffset + start, Math.min(chunkBytes, bytes.length - start));
        await retry(() => store.set('data/' + revision + '/' + (start / chunkBytes), chunk, { onlyIfNew: true }));
      }
    })());
  }
  await cache.get(revision);
  await retry(() => store.setJSON('manifest/' + key, meta));
}
let index = 0;
let keys = [...active];
if (process.env.POWERPOINT_PREVIOUS_EXPORT) {
  const previous = path.resolve(process.env.POWERPOINT_PREVIOUS_EXPORT);
  const old = await collectActive(previous);
  const changed = [];
  for (const key of keys) {
    if (!old.has(key)) { changed.push(key); continue; }
    // Media and picture object names include their content hash.
    if (key.startsWith('media/') || key.startsWith('pictures/')) continue;
    const [a,b] = await Promise.all([readFile(path.join(source,key)),readFile(path.join(previous,key))]);
    if (!a.equals(b)) changed.push(key);
  }
  keys = changed;
}
console.log('Checking ' + keys.length + ' class assets against private storage.');
await Promise.all(Array.from({ length: 10 }, async () => {
  while (index < keys.length) {
    await publish(keys[index++]);
    completed += 1;
    if (completed % 100 === 0) console.log(completed + '/' + keys.length + ' private assets verified or uploaded');
  }
}));
await publish('catalog.json');
console.log('Published the private catalogue and ' + completed + ' referenced assets.');
