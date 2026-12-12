"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("worksheetgenerator.html", "utf8");
const headingFunctions = source.slice(source.indexOf("function wrapPdfText("), source.indexOf("function layoutPdfStyledText("));
const font = {
  getCharacterSet: () => Array.from({ length: 95 }, (_, index) => index + 32),
  widthOfTextAtSize: (text, size) => {
    assert.doesNotMatch(text, /[♭♯♮]/);
    return text.length * size / 2;
  },
};

function harness() {
  const drawn = [];
  const ctx = {
    scale() {},
    measureText: text => ({ width: text.length * parseFloat(ctx.font.split(" ")[1]) / 2 }),
    fillText: (text, x, y) => drawn.push({ text, x, y }),
  };
  const scope = {
    document: { createElement: () => ({ getContext: () => ctx, toDataURL: () => "header" }) },
    getComputedStyle: () => ({ fontFamily: "Arial" }),
  };
  vm.runInNewContext(headingFunctions, scope);
  const pdf = { embedPng: data => data };
  const prepare = (title, subtitle, answers = false) => scope.prepareIntervalHeader(
    pdf, { title, subtitle, includeHeader: true }, answers, font, font
  );
  return { prepare, drawn };
}

test("short interval headings stay selectable and answer sheets omit pupil instructions", async () => {
  const { prepare, drawn } = harness();
  const header = await prepare("Thirds", "Write the interval.");
  assert.equal(header.heading, "Thirds");
  assert.equal(header.instructions.lines.join(" "), "Write the interval.");
  const answers = await prepare("Thirds", "Write the interval.", true);
  assert.equal(answers.heading, "Thirds - Answers");
  assert.equal(answers.instructions.lines.length, 0);
  assert.equal(drawn.length, 0);
});

test("long headings and accidentals are printed in full within the available space", async () => {
  for (const title of ["B♭ and F♯ with C♮", "Class 3 rehearsal and revision ".repeat(6).trim(), "Intervals"]) {
    const { prepare, drawn } = harness();
    const subtitle = "Use the first example to help you. ".repeat(10) + "Check the final note.";
    const header = await prepare(title, subtitle);
    assert.equal(header.image, "header");
    assert.equal(drawn.map(item => item.text).join(" "), title + " " + subtitle);
    assert.ok(drawn.every(item => item.y > 0 && item.y < header.height));
  }
  const clean = vm.runInNewContext(source.match(/function safePdfTitle[\s\S]*?\n}/)[0] + "; safePdfTitle");
  assert.equal(clean("C♯ minor – B♭ and A♮"), "C sharp minor B flat and A natural");
});
