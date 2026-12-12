"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const ui = fs.readFileSync(require.resolve("../exam-ui.js"), "utf8");
const printFunction = ui.slice(ui.indexOf("  function renderPrintPaper()"), ui.indexOf("  function openShareNameModal()"));

function print(attempt, ids, fields = []) {
  const scores = [];
  const area = {
    querySelector: () => ({ querySelector: () => null }),
    querySelectorAll: () => fields,
  };
  const context = {
    document: { body: { dataset: {} }, createElement: () => ({}) },
    $: selector => selector === "[data-print-paper]" ? area : null,
    paper: { id: "paper", title: "Music", levelCode: "N5", totalMarks: 40 },
    engine: {
      attempt,
      visibleQuestions: () => ids.map(number => ({ id: "q" + number, number })),
    },
    escapeHtml: value => value,
    paperOpeningMarkup: question => question.number === 1 ? "Attempt ALL questions" : "",
    questionIntroMarkup: () => "",
    questionPartsMarkup: () => "",
    questionOutroMarkup: () => "",
    renderPartScores: (card, question) => scores.push(question.id),
  };
  vm.runInNewContext(printFunction + "\nrenderPrintPaper();", context);
  return { html: area.innerHTML, scores };
}

test("printing uses a separate radio group from the pupil’s live choices", () => {
  const page = fs.readFileSync(require.resolve("../digitalquestionpapers.html"), "utf8");
  assert.match(page, /<form\b[^>]*\bdata-print-paper\b/);
});

test("the printout keeps source instructions and includes only unlocked questions during an exam", () => {
  const attempt = { mode: "exam", examStarted: true, status: "active", examUnlockedQuestionIndex: 1 };
  const { html, scores } = print(attempt, [1, 2, 3, 4]);
  assert.match(html, /Attempt ALL questions/);
  assert.match(html, /Question 2/);
  assert.doesNotMatch(html, /Question [34]/);
  assert.deepEqual(scores, ["q1", "q2"]);
  assert.deepEqual(print({ ...attempt, status: "submitted" }, [1, 2, 3]).scores, ["q1", "q2", "q3"]);
  assert.deepEqual(print({ mode: "practice" }, [2, 6]).scores, ["q2", "q6"]);
});

test("the print copy wraps long answers as text without changing the original response", () => {
  const value = "B♭ < C. ".repeat(45) + "\nLast line";
  const field = { value, className: "text-answer", closest: () => null, replaceWith(el) { this.copy = el; } };
  print({ mode: "practice" }, [1], [field]);
  assert.equal(field.copy.textContent, value);
  assert.equal(field.copy.innerHTML, undefined);
  assert.match(field.copy.className, /print-answer/);
  assert.equal(field.value, value);
});
