const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function dialog(writeLink) {
  const window = {};
  const document = {};
  const timers = new Set();
  const label = {};
  const field = {
    focus() { document.activeElement = this; },
    select() { this.selected = this.value; }
  };
  const fallback = { querySelector: () => field };
  const button = {
    querySelector: () => label,
    addEventListener(type, listener) { this[type] = listener; }
  };
  document.activeElement = button;
  vm.runInNewContext(fs.readFileSync('shared/qr-copy.js', 'utf8'), {
    window, document,
    setTimeout(fn) { timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); }
  });
  const reset = window.MLH.bindQrCopy(button, fallback, writeLink);
  return { document, button, label, field, fallback, reset, expire() { [...timers].forEach(fn => fn()); } };
}

const first = 'https://hub.test/?section=tools&q=timer';
const second = 'https://hub.test/digital-question-papers/digitalquestionpapers.html?paper=higher-2022&question=q4';

test('an unavailable clipboard gives the user the current link and allows retry', async () => {
  let allowed = false;
  const ui = dialog(url => {
    assert.equal(url, first);
    if (!allowed) throw new Error('Clipboard not available');
  });
  ui.reset(first);
  await ui.button.click();
  assert.equal(ui.fallback.hidden, false);
  assert.equal(ui.document.activeElement, ui.field);
  assert.equal(ui.field.selected, first);
  allowed = true;
  await ui.button.click();
  assert.equal(ui.fallback.hidden, true);
  assert.equal(ui.label.textContent, 'Copied');
  ui.expire();
  assert.equal(ui.label.textContent, 'Copy Link');
});

test('a delayed clipboard decision cannot announce success or expose an earlier link after reopening', async () => {
  for (const decision of ['resolve', 'reject']) {
    let finish;
    const ui = dialog(() => new Promise((resolve, reject) => { finish = decision === 'resolve' ? resolve : reject; }));
    ui.reset(first);
    const late = ui.button.click();
    ui.reset();
    ui.reset(second);
    finish();
    await late;
    assert.equal(ui.label.textContent, 'Copy Link');
    assert.equal(ui.fallback.hidden, true);
    assert.equal(ui.field.value, '');
  }
});

test('waiting for permission times out without stealing focus or changing the URL', async () => {
  const ui = dialog(() => new Promise(() => {}));
  ui.reset(second);
  const click = ui.button.click();
  const close = {};
  ui.document.activeElement = close;
  ui.expire();
  await click;
  assert.equal(ui.fallback.hidden, false);
  assert.equal(ui.field.value, second);
  assert.equal(ui.document.activeElement, close);
  ui.reset();
  assert.equal(ui.fallback.hidden, true);
  assert.equal(ui.field.value, '');
});
