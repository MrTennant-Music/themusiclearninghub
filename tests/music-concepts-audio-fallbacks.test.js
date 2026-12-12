const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const ui = fs.readFileSync('music-dictionary/music-concepts-audio-editor.js', 'utf8');
const manifest = require('../music-dictionary/music-concepts-audio.json');
const fallbacks = require('../music-dictionary/music-concepts-audio-fallbacks.json');

function player(fallbackUrl) {
  const h = (type, props, ...children) => ({ type, props, children });
  const clip = { id: 'test', title: 'Test recording', artist: 'Test artist', sourceUrl: 'https://soundcloud.com/artist/test' };
  const window = {
    MUSIC_CONCEPT_ARTIST_PORTRAITS: { artists: {
      [clip.artist]: { status: 'portrait', src: './portrait.jpg', sourceUrl: 'https://sndcdn.com/art.jpg', credit: 'Original artwork' }
    } },
    MUSIC_CONCEPT_AUDIO_FALLBACKS: { tracks: {
      [clip.sourceUrl]: { url: fallbackUrl, title: 'Alternative', channel: 'Performer', matchType: 'work' }
    } }
  };
  const context = { h, window, URL, document: { baseURI: 'http://localhost/' } };
  const start = ui.indexOf('  function audioClock(');
  const end = ui.indexOf('  function NativeSectionPlayer(');
  vm.runInNewContext(ui.slice(start, end) + ';this.controls = AudioControls;this.fallback = AudioFallback;', context);
  return { ...context, clip };
}

test('retains locally stored artwork without linking to the previous host', () => {
  const { controls, clip } = player('https://www.youtube.com/watch?v=qaz4Ziw_CfQ');
  const markup = JSON.stringify(controls({ clip, ready: true, position: 0, duration: 30 }));
  assert.match(markup, /portrait\.jpg/);
  assert.match(markup, /Original artwork/);
  assert.doesNotMatch(markup, /soundcloud|sndcdn/i);
});

test('only an eligible source link appears as a fallback', () => {
  const youtube = 'https://www.youtube.com/watch?v=qaz4Ziw_CfQ';
  const { fallback, clip } = player(youtube);
  assert.equal(fallback({ clip, error: '' }), null);
  assert.equal(fallback({ clip, error: 'Unavailable' }).children[0].props.href, youtube);
  assert.equal(player('https://w.soundcloud.com/player/').fallback({ clip, error: 'Unavailable' }), null);
});

test('the saved catalogue points to local audio without a SoundCloud playback dependency', () => {
  const clips = Object.values(manifest.concepts).flat();
  assert.ok(clips.length > 0);
  for (const clip of clips) {
    assert.equal(clip.provider, 'local', clip.title);
    assert.match(clip.src, /^\.\/(?:music-dictionary\/concept-audio|audio\/concept-library)\//);
    assert.doesNotMatch(clip.sourceUrl || '', /soundcloud|sndcdn/i);
  }
  const page = fs.readFileSync('music-dictionary/musicdictionaryconcept.html', 'utf8');
  assert.doesNotMatch(page, /w\.soundcloud\.com/);
  assert.deepEqual(require('../music-dictionary/music-concepts-audio-fallbacks.js'), fallbacks);
});
