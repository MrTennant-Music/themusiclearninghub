'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { allQuestions, validateDraft, draftsOnly, saveQuestion } = require('./question-editor/server');
const { loadKnowledgeBank, DIFFICULTIES, MANUAL_OVERRIDES_PATH, sha256File } = require('../scripts/music-concepts/question-bank-common');

test('the editor exposes one independent question per concept and difficulty', () => {
  const rows = allQuestions();
  assert.equal(rows.length, loadKnowledgeBank().concepts.length * DIFFICULTIES.length);
  assert.equal(new Set(rows.map(q => q.id)).size, rows.length);
  assert.equal(new Set(rows.map(q => q.conceptId + ':' + q.difficulty)).size, rows.length);
});

test('checking a draft preserves the original slots and manual overrides', () => {
  const before = sha256File(MANUAL_OVERRIDES_PATH);
  const original = allQuestions()[0];
  const change = { ...original, hint: '  Test draft  ', prompt: '', correctAnswer: -1 };
  const {override} = validateDraft(change);
  assert.equal(override.hint, 'Test draft');
  assert.equal(override.status, 'draft');
  assert.throws(() => validateDraft({...change, id:'not-a-slot'}), /could not be found/);
  assert.throws(() => validateDraft({...change, answers:[]}), /four answers/);
  assert.throws(() => validateDraft({...change, difficulty:'Hard'}), /difficulty is fixed/);
  if (draftsOnly()) assert.throws(() => saveQuestion(change), /local draft/);
  assert.deepEqual(allQuestions()[0], original);
  assert.equal(sha256File(MANUAL_OVERRIDES_PATH),before);
});
