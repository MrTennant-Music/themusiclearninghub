(function (root) {
  const server = typeof module === "object" && module.exports;
  const generator = server ? require("../generated-runtimes/hosted-rhythm-questions.js") : root.MLH.HostedRhythmQuestions;

  // Keep response codes stable for games restored after a refresh.
  const symbols = [
    null, "notehead", "quaver", "dottedQuaver", "semiquaver", "crotchet",
    "tripletQuavers", "tripletCrotchets", "tripletQuaver", "tripletCrotchet",
    "dottedCrotchet", "minim", "semibreveRest", "quaverRest", "crotchetRest",
    "minimRest", "dottedMinim", "semibreve",
  ];
  const symbolCode = rhythm => symbols.indexOf(rhythm ?? null);

  function encode(question, solution = false) {
    if (question.questionType === "identify") return [solution ? question.answerIndex : question.selectedOptionIndex];
    if (question.questionType === "write") {
      const bars = solution ? question.writing.patterns : question.writing.entered;
      // A 4/4 bar holds up to 16 semiquavers. Padding fixes the response
      // length while preserving each bar boundary and every rhythm symbol.
      return bars.flatMap(bar => Array.from({ length: 16 }, (_, index) => symbolCode(bar[index])));
    }
    if (question.questionType === "longInsert") {
      const bars = solution ? question.answerPatternsByBar : question.placedRhythmsByBar;
      return question.missingBars.flatMap(index => bars[index].map(symbolCode));
    }
    const { barIndex, noteIndices } = question.target;
    return noteIndices.map(index => {
      const note = question.bars[barIndex].notes[index];
      if (question.questionType === "tie") return Number(Boolean(solution ? note.answerTieAfter : note.tieAfter));
      return symbolCode(solution ? note.answerRhythm : note.displayRhythm ?? note.rhythm);
    });
  }

  function publicRhythm(question) {
    const { answerIndex, answerPatternsByBar, options, bars, writing, ...visible } = question;
    if (question.questionType === "identify") {
      return { ...visible, bars: [], options: options.map(({ bars }, index) => ({ id: `rhythm-${index}`, bars })) };
    }
    if (question.questionType === "write") return { ...visible, bars: [], writing: { ...writing, patterns: writing.patterns.map(() => []) } };
    return {
      ...visible,
      ...(answerPatternsByBar ? {
        answerPatternsByBar: Object.fromEntries(question.missingBars.map(index => [index, answerPatternsByBar[index].map(() => "notehead")])),
      } : {}),
      bars: bars.map(bar => ({
        ...bar,
        notes: question.missingBars?.includes(bar.barIndex) ? [] : bar.notes.map(note => {
          const { audioRhythm, answerRhythm, answerTripletGroupId, answerTieAfter, audioTieAfter, silentAudio, ...visibleNote } = note;
          if (note.editable) visibleNote.rhythm = note.displayRhythm;
          return visibleNote;
        }),
      })),
    };
  }

  function restoreResponse(question, response) {
    if (question.questionType === "identify") return { ...question, selectedOptionIndex: response[0] };
    if (question.questionType === "write") {
      return {
        ...question,
        writing: {
          ...question.writing,
          entered: question.writing.entered.map((_, index) => response.slice(index * 16, (index + 1) * 16).filter(Boolean).map(code => symbols[code])),
        },
      };
    }
    if (question.questionType === "longInsert") {
      let start = 0;
      const placedRhythmsByBar = {};
      for (const index of question.missingBars) {
        const end = start + question.answerPatternsByBar[index].length;
        placedRhythmsByBar[index] = response.slice(start, end).map(code => symbols[code]);
        start = end;
      }
      return { ...question, placedRhythmsByBar };
    }
    const { barIndex, noteIndices } = question.target;
    const bars = question.bars.map((bar, index) => index === barIndex ? {
      ...bar,
      notes: bar.notes.map((note, noteIndex) => {
        const position = noteIndices.indexOf(noteIndex);
        if (position < 0) return note;
        return question.questionType === "tie"
          ? { ...note, tieAfter: Boolean(response[position]) }
          : { ...note, displayRhythm: symbols[response[position]] };
      }),
    } : bar);
    if (question.tripletQuestion) {
      const notes = bars[barIndex].notes;
      for (let index = 0; index <= notes.length - 3; index += 1) {
        const rhythm = notes[index].displayRhythm;
        if (!["tripletQuaver", "tripletCrotchet"].includes(rhythm)) continue;
        const group = notes.slice(index, index + 3);
        if (!group.every(note => note.displayRhythm === rhythm)) continue;
        group.forEach(note => { note.placedTripletGroupId = `review-${index}`; });
        index += 2;
      }
    }
    return { ...question, bars };
  }

  function questionTypes(engine, level, state) {
    const requested = Array.isArray(state.enabledQuestionTypes)
      ? engine.normalizeQuestionTypes(level, state.enabledQuestionTypes)
      : engine.defaultQuestionTypesForLevel(level);
    return engine.visibleQuestionTypeIdsForLevel(level).filter(type => type !== "scotch" && requested.includes(type));
  }

  function available({ level, state = {} }) {
    return questionTypes(generator.create(Math.random), level, state).length ? 50 : 0;
  }

  function questions({ level, state = {} }, count, random) {
    const engine = generator.create(random);
    const enabledQuestionTypes = questionTypes(engine, level, state);
    if (!enabledQuestionTypes.length) return [];
    return Array.from({ length: count }, () => {
      const rhythm = engine.makeQuestion({ level, enabledQuestionTypes, syncopationOn: state.syncopationOn === true, listeningOnly: true });
      return {
        type: "melodic-dictation",
        response: encode(rhythm, true),
        score: { listening: true, audio: { kind: "native-rhythm" }, rhythm },
      };
    });
  }

  const api = { encode, publicRhythm, restoreResponse, available, questions };
  if (server) module.exports = api;
  else root.MLH.classroomRhythm = api;
})(globalThis);
