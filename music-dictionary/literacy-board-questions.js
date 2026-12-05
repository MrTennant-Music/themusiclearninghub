/* Original notation variants for Concept Dice, using the Concept Quizzes score format. */
(function (root) {
  'use strict';

  const letters = 'CDEFGAB';
  const clefs = ['treble', 'bass'];
  const levels = ['N3', 'N4', 'N5', 'H', 'AH'];
  const pitchName = pitch => pitch.replace('#', '♯').replace('b', '♭');
  const intervals = ['Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Octave'];
  const inversions = ['Root position', 'First inversion', 'Second inversion'];
  const positions = [
    'on the second ledger line below the stave', 'between the ledger lines below the stave',
    'on the first ledger line below the stave', 'in the space below the stave',
    'on the bottom line', 'in the first space', 'on the second line', 'in the second space',
    'on the third line', 'in the third space', 'on the fourth line', 'in the fourth space',
    'on the top line', 'in the space above the stave', 'on the first ledger line above the stave',
    'between the ledger lines above the stave', 'on the second ledger line above the stave',
  ];
  const keys = [
    { label: 'C major', relativeMinor: 'A minor', notes: 'C D E F G A B', signature: '', level: 'N5' },
    { label: 'G major', relativeMinor: 'E minor', notes: 'G A B C D E F#', signature: 'F#', level: 'N5' },
    { label: 'F major', relativeMinor: 'D minor', notes: 'F G A Bb C D E', signature: 'Bb', level: 'N5' },
    { label: 'A minor', notes: 'A B C D E F G', signature: '', level: 'N5' },
    { label: 'D major', relativeMinor: 'B minor', notes: 'D E F# G A B C#', signature: 'F# C#', level: 'AH' },
    { label: 'B♭ major', relativeMinor: 'G minor', notes: 'Bb C D Eb F G A', signature: 'Bb Eb', level: 'AH' },
    { label: 'E minor', notes: 'E F# G A B C D', signature: 'F#', level: 'AH' },
    { label: 'D minor', notes: 'D E F G A Bb C', signature: 'Bb', level: 'AH' },
  ];
  const signatureOctaves = { treble: { F: 5, C: 5, B: 4, E: 5 }, bass: { F: 3, C: 3, B: 2, E: 3 } };

  function scaleNotes(notes, octavesFrom) {
    const tonic = letters.indexOf(notes[0][0]);
    return notes.map((note, index) => note + (octavesFrom + Math.floor((tonic + index) / 7)));
  }

  function score(level, topic, clef, notation, prompt, answer, description, layout = {}) {
    return {
      level, topic, prompt, answer,
      illustration: { description, picture: { scores: [`${clef} ${notation}`.trim()], ...layout } },
    };
  }

  function noteQuestions() {
    const { LEVELS, variants } = root.NOTE_IDENTIFICATION_CORE;
    const seen = new Set();
    const accidentals = { sharp: '#', flat: 'b', natural: 'n' };
    return levels.flatMap(level => variants(LEVELS[level].settings).flatMap(note => {
      const accidental = accidentals[note.accidental] || '';
      const written = note.pitch[0] + accidental + note.pitch.slice(1);
      const id = note.clef + written;
      if (seen.has(id)) return [];
      seen.add(id);
      const answer = note.accidental === 'natural' ? note.answer + ' natural' : pitchName(note.answer);
      const mark = note.accidental ? ` A ${note.accidental} sign appears before it.` : '';
      return [score(level, 'notes', note.clef, written + '/w', 'Name the note shown.', answer,
        `A ${note.clef}-clef note ${positions[note.step + 4]}.${mark}`)];
    }));
  }

  function signatureToken(key, clef) {
    const signature = key.signature.split(' ').filter(Boolean);
    return signature.length ? 'K:' + signature.map(note => note + signatureOctaves[clef][note[0]]).join(',') : '';
  }

  function keySignatureQuestions(clef) {
    return keys.filter(key => key.relativeMinor).flatMap(key => {
      const eligibleLevels = new Set(keys.filter(candidate => candidate.signature === key.signature)
        .map(candidate => candidate.level));
      return [...eligibleLevels].map(level => score(level, 'key signatures', clef, signatureToken(key, clef),
        'Name the major key and its relative minor.', `${key.label} and ${key.relativeMinor}`,
        `A key signature on a ${clef} stave.`));
    });
  }

  function intervalQuestions(clef) {
    const octave = clef === 'treble' ? 4 : 3;
    return [
      ...['H', 'AH'].flatMap(level => {
        const notes = level === 'H' ? [...letters, 'C'] : [...'DEFGABC', 'D'];
        const pitches = scaleNotes(notes, octave);
        const signature = level === 'AH' ? signatureToken(keys[4], clef) + ' ' : '';
        return intervals.map((answer, index) => score(level, 'intervals', clef,
          `${signature}${pitches[0]}/w ${pitches[index + 1]}/w`,
          'Name the interval by number.', answer, `Two notes on a ${clef} stave.`));
      }),
      ...[
        ['C', 'F#', octave, 'Augmented fourth'],
        ['B', 'F', octave - 1, 'Diminished fifth'],
        ['F', 'B', octave, 'Six semitones (a tritone)'],
      ].map(([start, end, startOctave, answer], index) =>
        score('AH', 'intervals', clef, `${start}${startOctave}/w ${end}${octave}/w`,
          index === 2 ? 'How many semitones separate these notes?' : 'Name the interval, including its quality.',
          answer, `Two notes on a ${clef} stave.`)),
    ];
  }

  function fitChordToStave(pitches, clef) {
    const pitchIndex = pitch => Number(pitch.at(-1)) * letters.length + letters.indexOf(pitch[0]);
    const [bottom, top] = clef === 'bass' ? ['C2', 'E4'] : ['A3', 'C6'];
    const above = pitchIndex(pitches.at(-1)) - pitchIndex(top);
    const below = pitchIndex(bottom) - pitchIndex(pitches[0]);
    const octaves = above > 0 ? -Math.ceil(above / letters.length) : Math.ceil(Math.max(0, below) / letters.length);
    return pitches.map(pitch => pitch.slice(0, -1) + (Number(pitch.at(-1)) + octaves));
  }

  function chordQuestions(clef) {
    return keys.flatMap(key => {
      const notes = key.notes.split(' ');
      const octave = clef === 'bass' ? (notes[0][0] < 'F' ? 3 : 2) : 4;
      const pitches = scaleNotes([...notes, ...notes, ...notes], octave);
      const chord = (degree, inversion = 0) => {
        const chordPitches = [0, 1, 2].map(index => {
          const tone = (index + inversion) % 3;
          const pitch = pitches[degree + tone * 2 + (tone < inversion ? 7 : 0)];
          return key.label === 'A minor' && degree === 4 && pitch[0] === 'G'
            ? pitch.replace('G', 'G#') : pitch;
        });
        return fitChordToStave(chordPitches, clef).join('+') + '/w';
      };
      const question = (level, notation, prompt, answer) => score(level, 'chords', clef,
        notation, prompt, answer, `A three-note chord on a ${clef} stave.`);
      const basic = key.level === 'N5' ? [
        question('N5', chord(0), 'Name the chord shown.', key.label),
        ...[[0, 'I'], [3, 'IV'], [4, 'V'], [5, 'VI']].map(([degree, answer]) =>
          question('H', chord(degree), `What is the Roman numeral for this chord in ${key.label}?`, answer)),
      ] : [];
      const advanced = inversions.map((answer, index) =>
        question('AH', chord(0, index), `Which position is this ${key.label} triad in?`, answer));
      if (key.label.endsWith('major')) {
        advanced.push(...inversions.slice(0, 2).map((answer, index) =>
          question('AH', chord(1, index), `Which position is chord II in ${key.label} shown in?`, answer)));
      }
      return [...basic, ...advanced];
    });
  }

  const individualChords = [
    ['C4+E4+G4', 'C major'],
    ['F4+A4+C5', 'F major'],
    ['G4+B4+D5', 'G major'],
    ['G4+C5+E5', 'C major'],
  ].map(([notes, answer]) =>
    score('AH', 'chords', 'treble', notes + '/w', 'Name the chord shown.', answer,
      'A single three-note chord on a treble stave.'));

  function rhythmQuestions() {
    const values = [
      ['N3', 'Crotchet', 'q', 1], ['N3', 'Minim', 'h', 2], ['N3', 'Dotted minim', 'h.', 3],
      ['N3', 'Semibreve', 'w', 4], ['N4', 'Quaver', 'e', '½'], ['N4', 'Semiquaver', 's', '¼'],
      ['N5', 'Dotted crotchet', 'q.', '1½'], ['N5', 'Dotted quaver', 'e.', '¾'],
    ];
    const rhythm = (level, notation, prompt, answer, description, staff = 'none') =>
      score(level, 'rhythms', 'rhythm', notation, prompt, answer, description, {
        staff,
        ...(notation === 'B4/e.' && { dotOffset: 8 }),
      });
    return [
      ...values.flatMap(([level, name, duration, beats]) => [
        rhythm(level, 'B4/' + duration, 'Name the rhythm shown.', name, 'A single note value.'),
        rhythm(level, 'B4/' + duration, 'How many crotchet beats does this note last?', `${beats} ${beats === 1 ? 'beat' : 'beats'}`, 'A single note value.'),
      ]),
      ...values.filter(([, , duration]) => ['e', 'q', 'q.', 'h', 'w'].includes(duration))
        .map(([, name, duration]) => rhythm('H', 'r/' + duration, 'Name the rest shown.', name + ' rest', 'A rest on a five-line stave.', 'full')),
      rhythm('H', '@3/4 r/bar |', 'How many crotchet beats does this whole-bar rest represent?', 'Three beats', 'A whole-bar rest in 3/4.', 'full'),
      ...['e', 'q'].map(duration => rhythm('H', `[B4/${duration},B4/${duration},B4/${duration}]3`,
        'Identify the group of three notes.', duration === 'e' ? 'Triplet quavers' : 'Triplet crotchets', 'Three notes grouped under a triplet marking.')),
      rhythm('AH', '@2/4 [B4/e,B4/e!accentAbove] [B4/e,B4/e!accentAbove] |',
        'What rhythmic effect do the accents create?', 'Syncopation', 'Accents fall on the second quaver of both pairs.', 'single'),
    ];
  }

  function national3Examples() {
    const counts = { q: 1, h: 2, 'h.': 3, w: 4 };
    const totals = ['q h', 'h h', 'q h.', 'w q', 'h. h', 'q q w', 'w h.', 'h. q h.'];
    const rhythm = values => values.split(' ').map(value => 'B4/' + value).join(' ');
    const totalBeats = values => values.split(' ').reduce((sum, value) => sum + counts[value], 0);
    return [
      ...totals.map(values => score('N3', 'rhythms', 'rhythm', rhythm(values),
        'How many crotchet beats do these notes last altogether?', `${totalBeats(values)} beats`,
        'A row of note values to count.', { staff: 'none' })),
      ...[
        ['E4 F4', 'A step up'], ['C5 D5', 'A step up'],
        ['A4 G4', 'A step down'], ['E5 D5', 'A step down'],
        ['F4 F4', 'A repeated note'], ['D5 D5', 'A repeated note'],
      ].map(([notes, answer]) => score('N3', 'melody', 'treble', notes,
        'Does the second note move up by step, down by step, or repeat the first note?', answer,
        'Two notes on a treble stave.')),
      ...[
        ['G4 A4', '2/4'], ['B4/h', '2/4'],
        ['A4/h G4', '3/4'], ['B4/h.', '3/4'],
        ['G4/h B4/h', '4/4'], ['D5/w', '4/4'],
      ].map(([notes, signature]) => score('N3', 'time signatures', 'treble', notes + ' ||',
        'Which time signature fits this complete bar: 2/4, 3/4 or 4/4?', signature,
        'One complete bar on a treble stave, without a written time signature.')),
      score('N3', 'dynamics', 'treble', 'D5 C5 B4 <0-2', 'How should the volume change?', 'Gradually get louder',
        'An opening hairpin under three descending notes.'),
      score('N3', 'dynamics', 'treble', 'G4 A4 B4 >0-2', 'How should the volume change?', 'Gradually get quieter',
        'A closing hairpin under three ascending notes.'),
    ];
  }

  root.MLHLiteracyBoardQuestions = [
    ...noteQuestions(),
    ...clefs.flatMap(clef => [
      ...intervalQuestions(clef),
      ...chordQuestions(clef),
      ...keySignatureQuestions(clef),
    ]),
    ...rhythmQuestions(),
    ...national3Examples(),
    ...individualChords,
    ...[['N3', '2/4'], ['N3', '3/4'], ['N3', '4/4'], ['H', '6/8'], ['H', '9/8'], ['H', '12/8'], ['AH', '5/4']]
      .map(([level, signature]) => ({
        level, topic: 'time signatures', prompt: 'Name the time signature shown.', answer: signature,
        illustration: { description: 'A time signature.', picture: { signatures: [signature] } },
      })),
  ];
})(globalThis);
