const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

// Several tools now offer reduced motion. Keep the specific exercises
// that require uninterrupted animation independent of that preference.
test('timed activity visuals remain enabled in the randomiser, reading and recall', () => {
  for (const page of ['namerandomiser.html', 'readingrhythms.html', 'conceptrecall.html']) {
    assert.doesNotMatch(fs.readFileSync(page, 'utf8'), /prefers-reduced-motion/, page);
  }
});

test('paper ticks and written answers share the 8-second cycle and respect reduced motion', () => {
  const css = fs.readFileSync('digital-question-papers/styles.css', 'utf8');
  const reduced = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([^{}]*\{[^}]*\})/);
  assert.ok(reduced);
  for (const selector of ['.answer-option input:checked::after', '.question-card .has-user-answer']) {
    const rule = css.split(selector + ' {')[1]?.split('}')[0];
    assert.match(rule, /animation:\s*user-answer-glimmer 8s ease-in-out infinite/);
    assert.match(rule, /animation-delay:\s*var\(--user-answer-glimmer-delay/);
    assert.ok(reduced[1].includes(selector));
  }
  assert.match(reduced[1], /animation:\s*none/);
});
