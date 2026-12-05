const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
const dictionary = require('../music-dictionary/music-concepts-data.js');
const audio = require('../music-dictionary/music-concepts-audio.json');
const catalogue = require('../audio-concept-library-data.json');

test('Every Dictionary concept has two distinct local examples listed in the Audio Concept Library', () => {
  const hub = pathToFileURL(path.resolve(__dirname, '..') + path.sep);
  const groups = new Map(catalogue.concepts.map(group => [group.path, group]));
  for (const concept of dictionary.concepts) {
    const clips = audio.concepts[concept.id] || [];
    assert.equal(clips.length, 2, `${concept.id}: ${concept.name}`);
    assert.equal(new Set(clips.map(clip => clip.id)).size, 2, `${concept.name} has duplicate example IDs`);
    assert.equal(new Set(clips.map(clip => clip.src)).size, 2, `${concept.name} needs distinct audio files`);
    assert.equal(new Set(clips.map(clip => clip.libraryPath)).size, 2, `${concept.name} needs distinct library entries`);
    for (const clip of clips) {
      assert.equal(clip.provider, 'local', clip.name);
      assert.ok(clip.src?.startsWith('./'), clip.name);
      const file = fileURLToPath(new URL(clip.src, hub));
      const group = groups.get(path.posix.dirname(clip.libraryPath));
      const filename = path.posix.basename(clip.libraryPath);
      assert.ok(group?.files.includes(filename), clip.libraryPath);
      assert.equal(fs.statSync(file).size, group.fileMeta[filename]?.size, clip.name);
    }
  }
});
