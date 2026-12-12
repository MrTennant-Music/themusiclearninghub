const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const core = require('../../music-dictionary/quiz-core.js');

// Keep the review's original hash. Accept only a recorded transition from
// that exact revision to the current content of the same question.
module.exports = function checkRevision(bank, question, row) {
  assert.equal(question.id, row.questionId);
  const current = createHash('sha256').update(core.stable(core.content(question))).digest('hex');
  assert.equal(current, question.contentSha256, question.id);
  if (current === row.questionContentSha256) return;
  const transition = bank.reviewMigrations.find(change =>
    change.id === row.questionId && change.from === row.questionContentSha256 && change.to === current);
  assert.ok(transition?.sourceMetadataOnly || transition?.teacherAuthorizedCorrection, question.id);
};
