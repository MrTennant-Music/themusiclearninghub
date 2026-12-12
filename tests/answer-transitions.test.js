"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");
const { parser } = require("@babel/standalone").packages;

function answerHandlers(page) {
  const html = fs.readFileSync(page + ".html", "utf8");
  const source = html.match(/<script type="text\/x-mlh-jsx-source"[^>]*>([\s\S]*?)<\/script>/)[1];
  const app = parser.parse(source, { plugins: ["jsx"] }).program.body.find(node => node.id?.name === "App");
  return Object.fromEntries(app.body.body
    .filter(node => node.type === "FunctionDeclaration" && ["confirmAnswer", "selectAnswer", "chooseChoice"].includes(node.id.name))
    .map(node => [node.id.name, source.slice(node.start, node.end)]));
}

for (const page of ["articulationmarkings", "dynamics", "repeatsigns"]) {
  const handlers = answerHandlers(page);
  const cases = page === "articulationmarkings"
    ? { confirmAnswer: "confirmAnswer()", selectAnswer: 'selectAnswer("accent")' }
    : page === "dynamics"
      ? { confirmAnswer: "confirmAnswer()", chooseChoice: 'chooseChoice("p")' }
      : { confirmAnswer: "confirmAnswer()" };

  for (const [handler, call] of Object.entries(cases)) {
    test(page + " only scores " + handler + " on the active question", () => {
      const scored = [];
      const state = {
        question: { type: "identify-text", marking: { id: "accent", accepted: ["accent"] }, answerId: "p" },
        typedAnswer: "accent", clean: text => text, setSelectedAnswer() {},
        isText: false, placements: [{ symbolId: "end-repeat" }],
        wrongPlacements: () => [], missingRequired: () => [], placementsMatch: () => true,
        setMissing() {}, setWrong() {}, stopAudio() {}, score: ok => scored.push(ok)
      };
      const answer = new vm.Script(handlers[handler] + "\n" + call);
      for (const [questionVisible, feedback] of [[false, null], [true, {correct: false}], [true, {correct: true}]]) {
        answer.runInNewContext({ ...state, questionVisible, feedback });
      }
      assert.deepEqual(scored, [], "Skip and feedback must lock the old answer");
      answer.runInNewContext({ ...state, questionVisible: true, feedback: null });
      assert.deepEqual(scored, [true]);
    });
  }
}
