"use strict";

const fs = require("node:fs");
const path = require("node:path");

module.exports = function buildHostedRhythmQuestions(root) {
  const html = fs.readFileSync(path.join(root, "rhythmicdictation.html"), "utf8");
  const source = html.match(/data-runtime="rhythmicdictation-1\.js">([\s\S]*?)<\/script>/)?.[1];
  function section(first, afterLast) {
    const start = source?.indexOf(first) ?? -1;
    const end = source?.indexOf(afterLast) ?? -1;
    if (start < 0 || end <= start) throw new Error(`Cannot find Rhythmic Dictation source between ${first} and ${afterLast}`);
    return source.slice(start, end);
  }

  const generator = section("const SHARED_CONFIG", "function getBarGeometry");
  const settings = section("function visibleQuestionTypeIdsForLevel", "function Feedback");
  const runtime = `// Generated from rhythmicdictation.html by scripts/build-hosted-rhythm-questions.js.
(function (root) {
  const server = typeof module === "object" && module.exports;
  const writing = server ? require("../rhythm-writing-core.js") : root.MLH.RhythmWriting;
  const api = {
    create(exerciseRandom) {
      const window = { MLH: { RhythmWriting: writing } };
${generator}
${settings}
      return { makeQuestion, defaultQuestionTypesForLevel, visibleQuestionTypeIdsForLevel, normalizeQuestionTypes };
    }
  };
  if (server) module.exports = api;
  else root.MLH.HostedRhythmQuestions = api;
})(globalThis);
`;
  fs.writeFileSync(path.join(root, "generated-runtimes", "hosted-rhythm-questions.js"), runtime);
};
