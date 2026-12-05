const assert = require('node:assert/strict');
const test = require('node:test');
const { readingOrder, answerBoxes, isListeningQuestion, demonstrationAudioBoxes, deckScore, markAnswer, selectedOptions,
  sectionStops, sectionNavigation, migrateSplitDeckProgress } = require('../shared/class-powerpoints-layout');

test('the Bothy ballad reason requires two distinct concepts for one mark', () => {
  const [reason, style] = require('../scripts/class-powerpoints/quiz-choices.json')['n5-world-music']['456'].fields;
  for (const answer of ['He is singing about his life', 'Unaccompanied male voice', 'Strophic and about farming']) {
    assert.equal(markAnswer(answer, reason.answer, reason), true, answer);
  }
  for (const answer of ['Solo and unaccompanied singing', 'Doric, Scottish accent', 'Female singer']) {
    assert.equal(markAnswer(answer, reason.answer, reason), false, answer);
  }
  const saved = {
    answers: { 0: 'Male solo', 1: 'Bothy ballad' },
    graded: { 0: { submitted: 'Male solo' }, 1: { submitted: 'Bothy ballad' } },
  };
  assert.deepEqual(deckScore([{ id: '456', questions: [reason, style] }], { 456: saved }),
    { correct: 2, answered: 2, accuracy: 100 });
});

test('audio labels distinguish demonstrations from listening questions independently of width', () => {
  assert.equal(isListeningQuestion({ title: 'Baroque Music Ornaments', media: [{ box: [20, 20, 5, 5] }] }), false);
  assert.equal(isListeningQuestion({ title: 'Listening Exercise' }), true);
  assert.equal(isListeningQuestion({ title: 'Instruments', questions: [{ answer: 'Flute' }] }), true);
  assert.equal(isListeningQuestion({ title: 'Styles', review: 'answers.svg' }), true);
});

test('demonstration buttons keep a full width and avoid text and each other', () => {
  const clips = [{ box: [40, 20, 6, 8] }, { box: [40, 20, 6, 8] }];
  const text = [[31, 20, 12, 7]];
  const boxes = demonstrationAudioBoxes(clips, text, 960, 720);
  assert.equal(boxes.length, 2);
  for (const [x, y, width, height] of boxes) {
    assert.ok(x >= 43 || x + width <= 31 || y >= 27 || y + height <= 20);
    assert.equal(width, 112 / 960 * 100);
  }
  assert.notDeepEqual(boxes[0], boxes[1]);
  assert.deepEqual(demonstrationAudioBoxes(clips, [[0, 0, 100, 100]], 960, 720), [null, null]);
});

test('splitting a deck moves saved answers and resumes within the matching new deck once', () => {
  const progress = { deck: 'combined', decks: {
    combined: { slide: 'old-b', saved: { r: { answers: { 0: 'Motet' } }, b: { answers: { 0: 'Fugue' } } } },
    renaissance: { slide: 'r', saved: { r: { answers: { 0: 'Madrigal' } } } },
    other: { slide: 'x' },
  } };
  const catalogue = [
    { id: 'renaissance', replaces: 'combined', progressSlides: ['r'] },
    { id: 'baroque', replaces: 'combined', progressSlides: ['old-b', 'b'] },
  ];
  const migrated = migrateSplitDeckProgress(progress, catalogue);
  assert.equal(migrated.deck, 'baroque');
  assert.deepEqual(migrated.decks, { renaissance: progress.decks.renaissance,
    baroque: { slide: 'old-b', saved: { b: progress.decks.combined.saved.b } }, other: progress.decks.other });
  assert.equal(migrateSplitDeckProgress(migrated, catalogue), migrated);
});

test('listening clip labels follow numbered slide positions and fields sit beside the clips', () => {
  const clip = (id, y) => ({ id, box: [63.8, y, 4.3, 5.8] });
  const clips = readingOrder([clip(2, 25.9), clip(4, 40.5), clip(3, 33.2), clip(1, 18.6)]);
  assert.deepEqual(clips.map(item => item.id), [1, 2, 3, 4]);
  const fields = clips.map(() => ({ box: [63.4, 10.9, 41.5, 10.7] }));
  const boxes = answerBoxes(fields, clips, 'Listening Exercise 2');
  for (const [index, box] of boxes.entries()) {
    assert(box[0] > clips[index].box[0] + clips[index].box[2]);
    assert(box[0] + box[2] < 100);
    assert.equal(box[1] + box[3] / 2, clips[index].box[1] + clips[index].box[3] / 2);
  }
});

test('same-row media is ordered left to right and self-check fields stay outside the artwork', () => {
  const clips = readingOrder([{ id: 'right', box: [39, 20, 5, 6] }, { id: 'left', box: [11, 20.7, 5, 5] }]);
  assert.deepEqual(clips.map(item => item.id), ['left', 'right']);
  assert.deepEqual(answerBoxes([{ box: null }], clips, 'Listening Quiz'), [null]);
});

test('substantial field collisions move the later input below the artwork', () => {
  const boxes = [[52, 21, 26, 8], [52, 29, 26, 8], [53, 31, 27, 5]];
  const fields = boxes.map(box => ({ box }));
  assert.deepEqual(answerBoxes(fields, [], ''), [boxes[0], boxes[1], null]);
});

test('accuracy excludes edited responses, removed slides and self-marked questions', () => {
  const slides = [{ id: 'current', questions: [{ answer: 'Aria' }, { answer: 'A tempo' }, {}] }];
  const saved = {
    current: {
      answers: { 0: 'Aria', 1: 'Accelerando', 2: 'Other' },
      graded: {
        0: { submitted: 'Aria', correct: true },
        1: { submitted: 'A tempo', correct: true },
        2: { submitted: 'Other', correct: false },
      },
    },
    removed: { answers: { 0: 'Aria' }, graded: { 0: { submitted: 'Aria', correct: true } } },
  };
  assert.deepEqual(deckScore(slides, saved), { correct: 1, answered: 1, accuracy: 100 });
  saved.current.graded[1] = { submitted: 'Accelerando', correct: false };
  assert.deepEqual(deckScore(slides, saved), { correct: 1, answered: 2, accuracy: 50 });
});

test('persisted marks follow a corrected answer key', () => {
  const slides = [{ id: '879', questions: [{ answer: 'Excerpt 2 / 2 / Two' }] }];
  const saved = { '879': { answers: { 0: 'Countertenor' }, graded: { 0: { submitted: 'Countertenor', correct: true } } } };
  assert.deepEqual(deckScore(slides, saved), { correct: 0, answered: 1, accuracy: 0 });
  saved['879'] = { answers: { 0: '2' }, graded: { 0: { submitted: '2', correct: false } } };
  assert.deepEqual(deckScore(slides, saved), { correct: 1, answered: 1, accuracy: 100 });
});

test('chord-change marking uses word positions and clears stale marks after edits', () => {
  const config = require('../scripts/class-powerpoints/answer-pairs.json')['n5-elements-of-music']['498'].wordSelection;
  const slides = [{ id: '498', wordSelection: config }];
  const selected = [5, 10, 12, 13, 16, 19, 20, 22];
  const saved = { 498: { wordSelection: { selected, submitted: selected } } };
  assert.deepEqual(config.correct, [5, 10, 12, 13, 16, 19, 20, 23]);
  assert.deepEqual(deckScore(slides, saved), { correct: 7, answered: 8, accuracy: 88 });
  saved[498].wordSelection.selected = config.correct;
  assert.deepEqual(deckScore(slides, saved), { correct: 0, answered: 0, accuracy: 0 });
  saved[498].wordSelection.submitted = config.correct;
  assert.deepEqual(deckScore(slides, saved), { correct: 8, answered: 8, accuracy: 100 });
});

test('Listening Exercise 11 marks the five source-key chord progressions', () => {
  const pairs = require('../scripts/class-powerpoints/answer-pairs.json')['n5-elements-of-music'];
  const expected = { 561: 'G D Em C', 742: 'G Em D C', 743: 'C F G Am', 745: 'C Am F G', 746: 'F Dm Bb C' };
  const slides = Object.entries(expected).map(([id, progression]) => {
    const { chordChoices, correctRow } = pairs[id];
    assert.equal(chordChoices[correctRow - 1], progression);
    assert.equal(new Set(chordChoices).size, 3);
    return { id, questions: [{ answer: progression }] };
  });
  const saved = Object.fromEntries(Object.entries(expected).map(([id, progression]) =>
    [id, { answers: { 0: progression }, graded: { 0: { submitted: progression } } }]));
  assert.deepEqual(deckScore(slides, saved), { correct: 5, answered: 5, accuracy: 100 });
});

test('two-box listening questions award a mark per matching tick regardless of selection order', () => {
  const field = require('../scripts/class-powerpoints/quiz-choices.json')['n5-elements-of-music']['783'].fields[0];
  const slides = [{ id: '783', questions: [field] }];
  assert.deepEqual(selectedOptions(field, 'Pedal, Pedal'), ['Pedal']);
  const score = (value, submitted = value) =>
    deckScore(slides, { 783: { answers: { 0: value }, graded: { 0: { submitted } } } });
  assert.deepEqual(score('Andante, Pedal'), { correct: 2, answered: 2, accuracy: 100 });
  assert.deepEqual(score('Trill, Pedal'), { correct: 1, answered: 2, accuracy: 50 });
  assert.deepEqual(score('Pedal', 'Trill, Pedal'), { correct: 0, answered: 0, accuracy: 0 });
});

test('tick-all-that-apply listening questions require the exact set', () => {
  const field = require('../scripts/class-powerpoints/quiz-choices.json')['n5-vocal-music']['522'].fields[0];
  assert.deepEqual(selectedOptions(field, 'Opera and Aria'), ['Aria', 'Opera']);
  assert.equal(markAnswer('Aria, Opera', field.answer, field), true);
  assert.equal(markAnswer('Aria, Opera, Chorus', field.answer, field), false);
  assert.equal(markAnswer('Opera', field.answer, field), false);
});

test('comparison practice columns give feedback without adding to the deck score', () => {
  const questions = [
    { answer: 'Major', scored: false },
    { answer: 'Sequence', scored: false },
    { answer: 'Syllabic', maxChoices: 2, options: ['Syllabic', 'Melismatic'] },
  ];
  const answers = ['Minor', 'Sequence', 'Syllabic, Melismatic'];
  const graded = answers.map(submitted => ({ submitted }));
  assert.deepEqual(deckScore([{ id: '1', questions }], { 1: { answers, graded } }),
    { correct: 1, answered: 1, accuracy: 100 });
});

test('repeated section names use slide titles and distinguish any remaining matches', () => {
  const slides = [
    { id: '1', title: '20th Century Music' },
    { id: '2', title: 'Rhythmic Features' },
    { id: '3', title: 'Playing Techniques' },
    { id: '4', title: 'Playing Techniques' },
    { id: '5', title: 'Practice Question 1' },
  ];
  const sections = ['4', '2', '2', '3', '5', '1'].map(slide => ({ title: 'Styles', slide }));
  assert.deepEqual(sectionStops(slides, sections), [
    { index: 1, title: 'Rhythmic Features' },
    { index: 2, title: 'Playing Techniques · Slide 3' },
    { index: 3, title: 'Playing Techniques · Slide 4' },
    { index: 4, title: 'Practice Question 1' },
  ]);
});

test('the current section stays selected until the next section starts', () => {
  const slides = ['cover', 'intro', 'rhythm', 'exercise', 'chords'].map(id => ({ id, title: id }));
  const sections = [
    { slide: 'cover', title: 'Introduction' },
    { slide: 'rhythm', title: 'Rhythmic Features' },
    { slide: 'chords', title: 'Chords' },
  ];
  assert.equal(sectionNavigation(slides, sections, 0).current.title, 'Introduction');
  assert.equal(sectionNavigation(slides, sections, 3).current.title, 'Rhythmic Features');
  assert.equal(sectionNavigation(slides, sections, 4).current.title, 'Chords');
  assert.equal(sectionNavigation(slides, sections.slice(1), 1).current.title, 'Start');
});

test('section menus and the active button use topic names without legacy lesson prefixes', () => {
  const slides = [{ id: 'cover', title: 'Renaissance Music' }, { id: '1', title: 'Vocal Music' }, { id: '2', title: 'Chorale' }];
  const sections = [
    { slide: 'cover', title: 'Lesson 1' },
    { slide: '1', title: 'Lesson 2 - Sacred Vocal Music' },
    { slide: '2', title: 'Lesson 3 – Baroque Chorale' },
  ];
  const { stops, current } = sectionNavigation(slides, sections, 1);
  assert.deepEqual(stops.map(stop => stop.title), ['Renaissance Music', 'Sacred Vocal Music', 'Baroque Chorale']);
  assert.equal(current.title, 'Sacred Vocal Music');
});
