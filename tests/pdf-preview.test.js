const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("shared/pdf-preview.js", "utf8");

function setup({ print = true, blocked = false } = {}) {
  const calls = [], timers = [], placeholder = { body: { style: {} } };
  const tab = {
    document: placeholder, closed: false,
    location: {
      href: "about:blank",
      replace(url) { calls.push(["replace", url]); this.href = url; },
    },
    close() { calls.push("close"); this.closed = true; },
    focus() { calls.push("focus"); },
    print() { calls.push("print"); },
  };
  const window = {
    open: () => blocked ? null : tab,
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
    URL: {
      createObjectURL: () => { calls.push("created"); return "blob:feedback"; },
      revokeObjectURL: url => calls.push(["revoked", url]),
    },
  };
  vm.runInNewContext(source, { window });
  const preview = window.MLH.createPdfPreview({ title: "Feedback", message: "Preparing…", print });
  function runTimer(ms) {
    const index = timers.findIndex(timer => timer.ms === ms);
    assert.notEqual(index, -1);
    timers.splice(index, 1)[0].fn();
  }
  return { tab, preview, calls, placeholder, timers, runTimer };
}

test("blocked previews identify which action to retry", () => {
  for (const print of [true, false]) {
    assert.throws(() => setup({ print, blocked: true }), print ? /Allow pop-ups.*Print/ : /Allow pop-ups.*Share/);
  }
});

test("a cancelled capture cannot close, replace or edit a reused window", () => {
  for (const change of [
    tab => tab.close(),
    tab => { tab.document = { body: { textContent: "Other" } }; },
    tab => Object.defineProperty(tab, "document", { get() { throw Error("Cross-origin tab"); } }),
  ]) {
    const { tab, preview, calls, placeholder } = setup();
    assert.ok(preview.pending());
    change(tab);
    calls.length = 0;
    assert.equal(preview.pending(), false);
    assert.equal(preview.show({}), false);
    preview.fail("Cancelled");
    preview.close();
    assert.equal(placeholder.body.textContent, "Preparing…");
    assert.deepEqual(calls, []);
  }
});

test("Share opens the PDF once, without printing, and eventually releases it", () => {
  const { preview, calls, runTimer, timers } = setup({ print: false });
  assert.equal(preview.show({}), true);
  assert.equal(preview.show({}), false);
  preview.close();
  runTimer(300000);
  assert.deepEqual(calls, ["created", ["replace", "blob:feedback"], ["revoked", "blob:feedback"]]);
  assert.equal(timers.length, 0);
});

test("Print waits for the PDF itself and never prints an unrelated page", () => {
  for (const reused of [true, false]) {
    const { tab, preview, runTimer, calls } = setup();
    preview.show({});
    runTimer(500);
    tab.document = { readyState: "loading" };
    runTimer(250);
    assert.deepEqual(calls, ["created", ["replace", "blob:feedback"]]);
    if (reused) tab.location.href = "https://example.org/other";
    tab.document.readyState = "complete";
    runTimer(250);
    assert.deepEqual(calls.slice(2), reused ? [] : ["focus", "print"]);
  }
});

test("failed navigation releases the PDF and reports the error as text", () => {
  const { tab, preview, placeholder, calls } = setup({ print: false });
  tab.location.replace = () => { throw Error("No viewer"); };
  assert.throws(() => preview.show({}), /No viewer/);
  preview.fail("Missing <file>");
  assert.deepEqual(calls, ["created", ["revoked", "blob:feedback"]]);
  assert.equal(placeholder.body.textContent, "Missing <file>");
  assert.equal(placeholder.title, "Feedback PDF unavailable");
});
