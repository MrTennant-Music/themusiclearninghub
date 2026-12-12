const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
const dictionary = require('../music-dictionary/music-concepts-data.js');
const audio = require('../music-dictionary/music-concepts-audio.json');
const catalogue = require('../audio-concept-library-data.json');

test('Every Dictionary concept has two distinct local examples and any active catalogue links resolve', () => {
  const hub = pathToFileURL(path.resolve(__dirname, '..') + path.sep);
  const groups = new Map(catalogue.concepts.map(group => [group.path, group]));
  for (const concept of dictionary.concepts) {
    const clips = audio.concepts[concept.id] || [];
    assert.equal(clips.length, 2, `${concept.id}: ${concept.name}`);
    assert.equal(new Set(clips.map(clip => clip.id)).size, 2, `${concept.name} has duplicate example IDs`);
    assert.equal(new Set(clips.map(clip => clip.src)).size, 2, `${concept.name} needs distinct audio files`);
    assert.equal(new Set(clips.map(clip => clip.libraryPath || clip.originalLibraryPath || clip.src)).size, 2, `${concept.name} needs distinct sources`);
    for (const clip of clips) {
      assert.equal(clip.provider, 'local', clip.name);
      assert.ok(clip.src?.startsWith('./'), clip.name);
      const file = fileURLToPath(new URL(clip.src, hub));
      const stats = fs.statSync(file);
      assert.ok(stats.isFile() && stats.size > 0, clip.name);
      // A passage unavailable in the library can keep its own file and
      // the source name from the earlier catalogue.
      if (clip.originalLibraryPath) {
        const original = groups.get(path.posix.dirname(clip.originalLibraryPath));
        assert.ok(original && path.posix.extname(clip.originalLibraryPath), clip.name);
        assert.equal(clip.libraryPath, undefined, clip.name);
      }
      if (!clip.libraryPath) {
        assert.ok(clip.originalLibraryPath || clip.src.startsWith('./music-dictionary/concept-audio/'), clip.name);
        continue;
      }
      const group = groups.get(path.posix.dirname(clip.libraryPath));
      const filename = path.posix.basename(clip.libraryPath);
      assert.ok(group?.files.includes(filename), clip.libraryPath);
      const meta = group.fileMeta[filename];
      assert.ok(meta?.size > 0 && meta.duration > 0, clip.name);
      // A different cut of a work can still have a library credit.
      if (decodeURIComponent(clip.src) === './audio/concept-library/excerpts/' + clip.libraryPath) {
        assert.equal(stats.size, meta.size, clip.name);
      }
    }
  }
});

test('the Dictionary keeps no exact copies of library files', () => {
  const root = path.resolve(__dirname, '..');
  const folder = 'music-dictionary/concept-audio/';
  const retained = new Set(Object.values(audio.concepts).flat()
    .filter(clip => clip.src.startsWith('./' + folder))
    .map(clip => decodeURIComponent(clip.src.slice(2))));
  const bySize = new Map();
  for (const file of retained) {
    const size = fs.statSync(path.join(root, file)).size;
    if (!bySize.has(size)) bySize.set(size, []);
    bySize.get(size).push(file);
  }
  for (const group of catalogue.concepts) {
    for (const name of group.files) {
      const candidates = bySize.get(group.fileMeta?.[name]?.size);
      if (!candidates) continue;
      const source = path.join('audio/concept-library/excerpts', group.path, name);
      const bytes = fs.readFileSync(path.join(root, source));
      for (const file of candidates) {
        assert.ok(!bytes.equals(fs.readFileSync(path.join(root, file))), `${file} should link to ${source}`);
      }
    }
  }
});
