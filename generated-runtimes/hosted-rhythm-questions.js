// Generated from rhythmicdictation.html by scripts/build-hosted-rhythm-questions.js.
(function (root) {
  const server = typeof module === "object" && module.exports;
  const writing = server ? require("../rhythm-writing-core.js") : root.MLH.RhythmWriting;
  const api = {
    create(exerciseRandom) {
      const window = { MLH: { RhythmWriting: writing } };
const SHARED_CONFIG = window.SHARED_NOTATION_CONFIG || {};
const SHARED_SYMBOLS = window.BRAVURA_SYMBOLS || {};

const VIEWBOX_WIDTH = 920;
const VIEWBOX_HEIGHT = 190;
const ANSWER_OVERLAY_OFFSET = 42;
const STAFF_LEFT = 42;
const STAFF_RIGHT = 878;
const SYSTEM_TOP = 68;
const LINE_GAP = 10;
const BAR_COUNT = 4;
const NOTE_RX = 6.3;
const STEM_LENGTH = 32;
const KEY_SIG_X = STAFF_LEFT + 52;
const MUSIC_START_X = STAFF_LEFT + 108;
const BLUE = "#2563eb";
const GREEN = "#16a34a";
const RED = "#dc2626";
const NEUTRAL_CLEF = "\uE069";
const PERCUSSION_LINE_Y = 50;
const KEY_SIG_ORDER = {
  sharp: ["F", "C", "G", "D", "A", "E", "B"],
  flat: ["B", "E", "A", "D", "G", "C", "F"],
};
const KEY_SIG_STEPS = {
  sharp: { F: 8, C: 5, G: 9, D: 6, A: 3, E: 7, B: 4 },
  flat: { B: 4, E: 7, A: 3, D: 6, G: 2, C: 5, F: 1 },
};

const ASSET = {
  appIcon: "app-icons/correct-the-rhythm-icon.svg",
  levels: "ui-icons/levels.svg",
  customise: "ui-icons/customise.svg",
  next: "ui-icons/next.svg",
  bronze: "ui-icons/bronze.svg",
  silver: "ui-icons/silver.svg",
  gold: "ui-icons/gold.svg",
  diamond: "ui-icons/diamond.svg",
  eye: "ui-icons/eye.svg",
  tick: "ui-icons/tick.svg",
  hand: "ui-icons/hand.svg",
};

const Writing = window.MLH.RhythmWriting;
const Triplets = window.MLH.RhythmicDictationTriplets;
const LEVELS = {
  N3: { label: "National 3", shortLabel: "N3", description: "Crotchet • Minim • Dotted minim • Semibreve" },
  N4: { label: "National 4", shortLabel: "N4", description: "Quaver • Semiquaver" },
  N5: {
    label: "National 5",
    shortLabel: "N5",
    description: "Dotted crotchet • Dotted quaver • Scotch snap",
  },
  H: {
    label: "Higher",
    shortLabel: "H",
    description: "Triplet quavers, triplet crotchets",
  },
  AH: {
    label: "Advanced Higher",
    shortLabel: "AH",
    description: "Ties • Syncopated rhythms",
  },
};

const QUESTION_TYPES = [
  { id: "write", label: "Write" },
  { id: "correct", label: "Correct" },
  { id: "insert", label: "Insert" },
  { id: "identify", label: "Identify" },
  { id: "triplets", label: "Triplets" },
  { id: "tie", label: "Ties" },
  { id: "scotch", label: "Scotch Snap" },
];

const LEVEL_REQUIRED_OPTIONS = {
  N3: { questionTypes: ["write", "identify"], ties: false },
  N4: { questionTypes: ["write", "identify"], ties: false },
  N5: { questionTypes: ["correct", "insert", "scotch"], ties: false },
  H: { questionTypes: ["correct", "insert", "triplets"], ties: false },
  AH: { questionTypes: ["correct", "insert", "triplets", "tie", "identify"], ties: false },
};

const TEMPOS = [
  { id: "slow", label: "Adagio", bpm: 56 },
  { id: "medium", label: "Andante", bpm: 72 },
  { id: "fast", label: "Allegro", bpm: 92 },
];

const KEYS = [
  { id: "C", name: "C major", tonic: "C", keyAccidentals: {} },
  { id: "F", name: "F major", tonic: "F", keyAccidentals: { B: -1 } },
  { id: "G", name: "G major", tonic: "G", keyAccidentals: { F: 1 } },
  { id: "Am", name: "A minor", tonic: "A", keyAccidentals: {}, harmonicLeadingTone: "G" },
];

const AH_KEYS = [
  ...KEYS,
  { id: "D", name: "D major", tonic: "D", keyAccidentals: { F: 1, C: 1 } },
  { id: "Bb", name: "B flat major", tonic: "B", keyAccidentals: { B: -1, E: -1 } },
  { id: "Em", name: "E minor", tonic: "E", keyAccidentals: { F: 1 }, harmonicLeadingTone: "D" },
  { id: "Dm", name: "D minor", tonic: "D", keyAccidentals: { B: -1 }, harmonicLeadingTone: "C" },
];

function keysForLevel(level) {
  return level === "AH" ? AH_KEYS : KEYS;
}

const TIME_SIGNATURES = [
  { id: "2/4", top: "2", bottom: "4", beats: 2, compound: false },
  { id: "3/4", top: "3", bottom: "4", beats: 3, compound: false },
  { id: "4/4", top: "4", bottom: "4", beats: 4, compound: false },
  { id: "6/8", top: "6", bottom: "8", beats: 3, compound: true },
];
function timeSignaturesForLevel(level) {
  return TIME_SIGNATURES.filter((signature) => {
    if (level === "N5" && signature.id === "6/8") return false;
    return true;
  });
}

const TIME_SIGNATURE_SYMBOLS = {
  "2/4": { key: "timeSig24", top: ["timeSig2"], bottom: ["timeSig4"] },
  "3/4": { key: "timeSig34", top: ["timeSig3"], bottom: ["timeSig4"] },
  "4/4": { key: "timeSig44", top: ["timeSig4"], bottom: ["timeSig4"] },
  "6/8": { key: "timeSig68", top: ["timeSig6"], bottom: ["timeSig8"] },
};

const CALIBRATION_ANCHORS = {
  gClef: { xScale: 3.2, step: 2 },
  timeSig24: { xScale: 12, step: 5.3 },
  timeSig34: { xScale: 12, step: 5.3 },
  timeSig44: { xScale: 12, step: 5.3 },
  timeSig68: { xScale: 12, step: 5.3 },
};

const RHYTHMS = {
  notehead: { name: "Notehead", beats: 0, open: false, stem: false, flag: false, dotted: false },
  quaver: { name: "Quaver", beats: 0.5, open: false, stem: true, flag: true, dotted: false },
  dottedQuaver: { name: "Dotted quaver", beats: 0.75, open: false, stem: true, flag: true, dotted: true },
  semiquaver: { name: "Semiquaver", beats: 0.25, open: false, stem: true, flag: true, dotted: false, beams: 2 },
  crotchet: { name: "Crotchet", beats: 1, open: false, stem: true, flag: false, dotted: false },
  tripletQuavers: { name: "Triplet quavers", beats: 1, open: false, stem: true, flag: true, dotted: false },
  tripletCrotchets: { name: "Triplet crotchets", beats: 2, open: false, stem: true, flag: false, dotted: false },
  tripletQuaver: { name: "Triplet quaver", beats: 1 / 3, open: false, stem: true, flag: true, dotted: false, tripletMember: true, tripletType: "quaver" },
  tripletCrotchet: { name: "Triplet crotchet", beats: 2 / 3, open: false, stem: true, flag: false, dotted: false, tripletMember: true, tripletType: "crotchet" },
  dottedCrotchet: { name: "Dotted crotchet", beats: 1.5, open: false, stem: true, flag: false, dotted: true },
  minim: { name: "Minim", beats: 2, open: true, stem: true, flag: false, dotted: false },
  semibreveRest: { name: "Semibreve rest", beats: 4, rest: true, symbolKey: "wholeRest" },
  quaverRest: { name: "Quaver rest", beats: 0.5, rest: true, symbolKey: "eighthRest" },
  crotchetRest: { name: "Crotchet rest", beats: 1, rest: true, symbolKey: "quarterRest" },
  minimRest: { name: "Minim rest", beats: 2, rest: true, symbolKey: "halfRest" },
  dottedMinim: { name: "Dotted minim", beats: 3, open: true, stem: true, flag: false, dotted: true },
  semibreve: { name: "Semibreve", beats: 4, open: true, stem: false, flag: false, dotted: false },
};

const RHYTHM_SPACING = {
  notehead: 1.55,
  quaver: 0.9,
  dottedQuaver: 1.35,
  semiquaver: 0.72,
  crotchet: 1.55,
  tripletQuavers: 1.65,
  tripletCrotchets: 2.25,
  tripletQuaver: 0.78,
  tripletCrotchet: 1.05,
  dottedCrotchet: 2,
  minim: 2.4,
  quaverRest: 0.9,
  crotchetRest: 1.55,
  minimRest: 2.4,
  dottedMinim: 3.2,
  semibreve: 4.2,
};

const HELP_RHYTHMS = ["semibreve", "dottedMinim", "minim", "dottedCrotchet", "crotchet", "quaver"];

const NOTE_POOL = [
  { letter: "C", octave: 4, step: -2, midi: 60 }, { letter: "D", octave: 4, step: -1, midi: 62 },
  { letter: "E", octave: 4, step: 0, midi: 64 }, { letter: "F", octave: 4, step: 1, midi: 65 },
  { letter: "G", octave: 4, step: 2, midi: 67 }, { letter: "A", octave: 4, step: 3, midi: 69 },
  { letter: "B", octave: 4, step: 4, midi: 71 }, { letter: "C", octave: 5, step: 5, midi: 72 },
  { letter: "D", octave: 5, step: 6, midi: 74 }, { letter: "E", octave: 5, step: 7, midi: 76 },
  { letter: "F", octave: 5, step: 8, midi: 77 }, { letter: "G", octave: 5, step: 9, midi: 79 },
  { letter: "A", octave: 5, step: 10, midi: 81 },
];

const SCALE_LETTERS = {
  C: ["C", "D", "E", "F", "G", "A", "B"],
  F: ["F", "G", "A", "B", "C", "D", "E"],
  G: ["G", "A", "B", "C", "D", "E", "F"],
  D: ["D", "E", "F", "G", "A", "B", "C"],
  Bb: ["B", "C", "D", "E", "F", "G", "A"],
  Am: ["A", "B", "C", "D", "E", "F", "G"],
  Em: ["E", "F", "G", "A", "B", "C", "D"],
  Dm: ["D", "E", "F", "G", "A", "B", "C"],
};

const CHORDS = {
  C: [["C", "E", "G"], ["F", "A", "C"], ["G", "B", "D"], ["C", "E", "G"]],
  F: [["F", "A", "C"], ["B", "D", "F"], ["C", "E", "G"], ["F", "A", "C"]],
  G: [["G", "B", "D"], ["C", "E", "G"], ["D", "F", "A"], ["G", "B", "D"]],
  D: [["D", "F", "A"], ["G", "B", "D"], ["A", "C", "E"], ["D", "F", "A"]],
  Bb: [["B", "D", "F"], ["E", "G", "B"], ["F", "A", "C"], ["B", "D", "F"]],
  Am: [["A", "C", "E"], ["D", "F", "A"], ["E", "G", "B"], ["A", "C", "E"]],
  Em: [["E", "G", "B"], ["A", "C", "E"], ["B", "D", "F"], ["E", "G", "B"]],
  Dm: [["D", "F", "A"], ["G", "B", "D"], ["A", "C", "E"], ["D", "F", "A"]],
};

const IDENTIFY_CHORDS = {
  C: [["C", "E", "G"], ["A", "C", "E"], ["G", "B", "D"], ["C", "E", "G"]],
  F: [["F", "A", "C"], ["D", "F", "A"], ["C", "E", "G"], ["F", "A", "C"]],
  G: [["G", "B", "D"], ["E", "G", "B"], ["D", "F", "A"], ["G", "B", "D"]],
  D: [["D", "F", "A"], ["B", "D", "F"], ["A", "C", "E"], ["D", "F", "A"]],
  Bb: [["B", "D", "F"], ["G", "B", "D"], ["F", "A", "C"], ["B", "D", "F"]],
  Am: [["A", "C", "E"], ["F", "A", "C"], ["E", "G", "B"], ["A", "C", "E"]],
  Em: [["E", "G", "B"], ["C", "E", "G"], ["B", "D", "F"], ["E", "G", "B"]],
  Dm: [["D", "F", "A"], ["B", "D", "F"], ["A", "C", "E"], ["D", "F", "A"]],
};

const SIMPLE_PATTERNS = {
  "2/4": [["crotchet", "crotchet"], ["quaver", "quaver", "crotchet"], ["crotchet", "quaver", "quaver"], ["quaver", "crotchet", "quaver"]],
  "3/4": [["crotchet", "crotchet", "crotchet"], ["quaver", "quaver", "crotchet", "crotchet"], ["crotchet", "quaver", "quaver", "crotchet"], ["crotchet", "crotchet", "quaver", "quaver"]],
  "4/4": [["crotchet", "crotchet", "crotchet", "crotchet"], ["quaver", "quaver", "crotchet", "crotchet", "crotchet"], ["crotchet", "quaver", "quaver", "crotchet", "crotchet"], ["quaver", "quaver", "quaver", "quaver", "crotchet", "crotchet"]],
  "6/8": [["quaver", "quaver", "quaver", "quaver", "quaver", "quaver"], ["dottedCrotchet", "dottedCrotchet"], ["quaver", "quaver", "quaver", "dottedCrotchet"], ["dottedCrotchet", "quaver", "quaver", "quaver"], ["crotchet", "quaver", "crotchet", "quaver"]],
};

const TRIPLET_INSERT_PATTERNS = {
  "2/4": [["tripletQuavers", "crotchet"], ["crotchet", "tripletQuavers"], ["tripletCrotchets"]],
  "3/4": [["tripletQuavers", "crotchet", "crotchet"], ["crotchet", "tripletQuavers", "crotchet"], ["crotchet", "crotchet", "tripletQuavers"], ["tripletCrotchets", "crotchet"], ["crotchet", "tripletCrotchets"]],
  "4/4": [["tripletQuavers", "crotchet", "crotchet", "crotchet"], ["crotchet", "tripletQuavers", "crotchet", "crotchet"], ["crotchet", "crotchet", "tripletQuavers", "crotchet"], ["tripletCrotchets", "minim"], ["minim", "tripletCrotchets"], ["tripletCrotchets", "crotchet", "crotchet"], ["crotchet", "tripletCrotchets", "crotchet"], ["crotchet", "crotchet", "tripletCrotchets"], ["crotchet", "crotchet", "crotchet", "tripletQuavers"]],
};

const AH_SYNCOPATED_INSERT_PATTERNS = {
  "2/4": [["quaver", "crotchet", "quaver"]],
  "3/4": [["quaver", "crotchet", "quaver", "crotchet"], ["crotchet", "quaver", "crotchet", "quaver"]],
  "4/4": [["quaver", "crotchet", "quaver", "minim"], ["minim", "quaver", "crotchet", "quaver"], ["crotchet", "quaver", "crotchet", "quaver", "crotchet"]],
};

const IDENTIFY_TIME_SIGNATURE_IDS = ["2/4", "3/4", "4/4", "6/8"];
const AH_LONG_INSERT_TIME_SIGNATURE_IDS = ["2/4", "3/4", "4/4"];
const AH_LONG_INSERT_TOOLS = [{ id: "minim" }, { id: "dottedCrotchet" }, { id: "crotchet" }, { id: "quaver" }];
const AH_LONG_INSERT_PATTERNS = {
  "2/4": [
    ["minim"],
    ["crotchet", "crotchet"],
    ["dottedCrotchet", "quaver"],
    ["quaver", "dottedCrotchet"],
    ["quaver", "quaver", "crotchet"],
    ["crotchet", "quaver", "quaver"],
  ],
  "3/4": [
    ["minim", "crotchet"],
    ["crotchet", "minim"],
    ["dottedCrotchet", "quaver", "crotchet"],
    ["crotchet", "dottedCrotchet", "quaver"],
    ["crotchet", "crotchet", "crotchet"],
    ["quaver", "quaver", "crotchet", "crotchet"],
  ],
  "4/4": [
    ["minim", "minim"],
    ["dottedCrotchet", "quaver", "minim"],
    ["minim", "dottedCrotchet", "quaver"],
    ["crotchet", "crotchet", "minim"],
    ["quaver", "quaver", "crotchet", "minim"],
    ["crotchet", "quaver", "quaver", "crotchet", "crotchet"],
  ],
};
const IDENTIFY_PATTERNS = {
  "2/4": [
    ["minim"], ["minimRest"], ["crotchet", "crotchet"], ["crotchetRest", "crotchet"], ["crotchet", "crotchetRest"],
    ["quaver", "quaver", "quaver", "quaver"], ["dottedCrotchet", "quaver"], ["quaver", "dottedCrotchet"],
    ["quaverRest", "quaver", "crotchet"], ["quaver", "quaverRest", "crotchet"],
  ],
  "3/4": [
    ["minim", "crotchet"], ["crotchet", "minim"], ["minimRest", "crotchet"], ["crotchet", "minimRest"],
    ["crotchet", "crotchet", "crotchet"], ["crotchetRest", "crotchet", "crotchet"], ["crotchet", "crotchetRest", "crotchet"],
    ["quaver", "quaver", "quaver", "quaver", "crotchet"], ["crotchet", "quaver", "quaver", "quaver", "quaver"],
    ["dottedCrotchet", "quaver", "crotchet"], ["crotchet", "dottedCrotchet", "quaver"], ["quaverRest", "quaver", "crotchet", "crotchet"],
  ],
  "4/4": [
    ["minim", "minim"], ["minimRest", "minim"], ["minim", "minimRest"], ["minim", "crotchet", "crotchet"],
    ["crotchet", "minim", "crotchet"], ["crotchet", "crotchet", "minim"], ["crotchet", "crotchet", "crotchet", "crotchet"],
    ["quaver", "quaver", "quaver", "quaver", "minim"], ["minim", "quaver", "quaver", "quaver", "quaver"],
    ["crotchet", "quaver", "quaver", "quaver", "quaver", "crotchet"], ["dottedCrotchet", "quaver", "minim"],
    ["minim", "dottedCrotchet", "quaver"], ["crotchetRest", "crotchet", "crotchet", "crotchet"],
  ],
  "6/8": [
    ["dottedCrotchet", "dottedCrotchet"], ["quaver", "quaver", "quaver", "dottedCrotchet"], ["dottedCrotchet", "quaver", "quaver", "quaver"],
    ["crotchet", "quaver", "crotchet", "quaver"], ["quaver", "crotchet", "quaver", "crotchet"],
    ["quaver", "quaver", "quaver", "quaver", "crotchet"], ["quaver", "crotchet", "quaver", "quaver", "quaver"],
    ["quaverRest", "quaver", "quaver", "dottedCrotchet"],
  ],
};

function randomItem(items) { return items[Math.floor(exerciseRandom() * items.length)]; }
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function sharedActualSymbolKey(key) {
  if (key === "flatInScore" || key === "flatKeySignature") return "flat";
  if (key === "naturalInScore") return "natural";
  if (key === "sharpInScore" || key === "sharpKeySignature") return "sharp";
  if (key === "noteheadBlackStemUp" || key === "noteheadBlackStemDown") return "noteheadBlack";
  if (key === "augmentationDotLine" || key === "augmentationDotSpace") return "augmentationDot";
  return key;
}
function sharedSettingsKey(key) {
  return key;
}
function symbolConfig(key) {
  const symbols = SHARED_CONFIG.symbols || {};
  const settingsKey = sharedSettingsKey(key);
  return symbols[settingsKey] || symbols[sharedActualSymbolKey(settingsKey)] || {};
}
function symbolForKey(key) { return SHARED_SYMBOLS[sharedActualSymbolKey(key)] || ""; }
function calibrationAnchorX(symbolKey, left = STAFF_LEFT) {
  const anchor = CALIBRATION_ANCHORS[symbolKey];
  return left + (anchor?.xScale ?? 0) * LINE_GAP;
}
function calibrationAnchorY(symbolKey, top = SYSTEM_TOP) {
  const anchor = CALIBRATION_ANCHORS[symbolKey];
  return yForStep(anchor?.step ?? 4, top);
}
function initialLevelFromUrl() {
  const requested = new URLSearchParams(window.location.search).get("level")?.toUpperCase();
  return LEVELS[requested] ? requested : "N5";
}
function noteSymbolKey(info, down = false, showFlag = true) {
  if (info.beats === 0) return "noteheadBlack";
  if (!info.stem) return "wholeNote";
  if (info.flag && info.beams === 2 && showFlag) return down ? "sixteenthNoteStemDown" : "sixteenthNoteStemUp";
  if (info.flag && showFlag) return down ? "eighthNoteStemDown" : "eighthNoteStemUp";
  if (info.flag && !showFlag) return down ? "noteheadBlackStemDown" : "noteheadBlackStemUp";
  if (info.open) return down ? "halfNoteStemDown" : "halfNoteStemUp";
  return down ? "quarterNoteStemDown" : "quarterNoteStemUp";
}
function rhythmInfo(id) { return RHYTHMS[id] ?? RHYTHMS.crotchet; }
function rhythmSpace(id) { return RHYTHM_SPACING[id] ?? RHYTHM_SPACING.crotchet; }
function getDisplayRhythm(note) { return note.displayRhythm ?? note.rhythm; }
function getAudioRhythm(note) { return note.audioRhythm ?? note.rhythm; }
function audioSlicesForRhythm(rhythm, duration) {
  if (!rhythmInfo(rhythm).triplet) return [{ offset: 0, duration }];
  const sliceDuration = duration / 3;
  return [0, 1, 2].map((index) => ({ offset: sliceDuration * index, duration: sliceDuration }));
}
function yForStep(step, systemTop = SYSTEM_TOP) { return systemTop + LINE_GAP * 4 - step * (LINE_GAP / 2); }
function stemGoesDown(step) { return step > 4; }
function midiToFrequency(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
function noteIndex(note) { return NOTE_POOL.findIndex((item) => item.letter === note?.letter && item.octave === note?.octave); }
function barWidth() { return (STAFF_RIGHT - MUSIC_START_X) / BAR_COUNT; }
function cloneQuestion(question) { return JSON.parse(JSON.stringify(question)); }

function noteByLetter(letter, preferredIndex = 6) {
  const candidates = NOTE_POOL.map((note, index) => ({ ...note, index })).filter((note) => note.letter === letter);
  return candidates.reduce((best, item) => Math.abs(item.index - preferredIndex) < Math.abs(best.index - preferredIndex) ? item : best, candidates[0]);
}
function beatTotal(pattern) { return pattern.reduce((sum, rhythm) => sum + rhythmInfo(rhythm).beats, 0); }
function beatStarts(pattern) { let cursor = 0; return pattern.map((rhythm) => { const start = cursor; cursor += rhythmInfo(rhythm).beats; return start; }); }
function isSyncopated(pattern, timeSignature) { if (timeSignature.id === "3/4") return false; const starts = beatStarts(pattern); return pattern.some((rhythm, index) => rhythm === "crotchet" && starts[index] % (timeSignature.compound ? 1.5 : 1) !== 0); }
function tripletsAvailableForLevel(level, timeSignature) { return (level === "H" || level === "AH") && !timeSignature.compound; }
function syncopationAvailableForLevel(level, timeSignature) { return level === "AH" && !timeSignature.compound; }
function tiesAvailableForLevel(level, timeSignature) { return level === "AH" && !timeSignature.compound && timeSignature.id !== "2/4"; }
function insertPatternUsesAvailableTools(pattern, timeSignature) {
  const allowedRhythms = new Set(["crotchet", "quaver", "tripletQuavers", "tripletCrotchets"]);
  if (timeSignature.compound) allowedRhythms.add("dottedCrotchet");
  return pattern.every((rhythm) => allowedRhythms.has(rhythm));
}
function insertPatternsForLevel(timeSignature, syncopationOn, level, tripletsOn = true) {
  const base = SIMPLE_PATTERNS[timeSignature.id] ?? [];
  const triplets = tripletsOn && tripletsAvailableForLevel(level, timeSignature) ? (TRIPLET_INSERT_PATTERNS[timeSignature.id] ?? []) : [];
  const syncopations = syncopationAvailableForLevel(level, timeSignature) ? (AH_SYNCOPATED_INSERT_PATTERNS[timeSignature.id] ?? []) : [];
  const normalPatterns = [...base, ...triplets].filter((pattern) => validPattern(pattern, timeSignature, syncopationOn) && insertPatternUsesAvailableTools(pattern, timeSignature));
  const syncopatedPatterns = syncopations.filter((pattern) => validPattern(pattern, timeSignature, true) && insertPatternUsesAvailableTools(pattern, timeSignature));
  return [...normalPatterns, ...syncopatedPatterns].filter((pattern) => !timeSignature.compound || !pattern.every((rhythm) => rhythm === "dottedCrotchet"));
}
function isTwoCrotchetPattern(pattern) {
  return pattern.length === 2 && pattern.every((rhythm) => rhythm === "crotchet");
}
function validPattern(pattern, timeSignature, syncopationOn) {
  if (beatTotal(pattern) !== timeSignature.beats) return false;
  if (timeSignature.id === "6/8") return ["quaver-quaver-quaver-quaver-quaver-quaver", "dottedCrotchet-dottedCrotchet", "quaver-quaver-quaver-dottedCrotchet", "dottedCrotchet-quaver-quaver-quaver", "crotchet-quaver-crotchet-quaver"].includes(pattern.join("-"));
  if (!syncopationOn && isSyncopated(pattern, timeSignature)) return false;
  return true;
}
function keyAccidentalForLetter(key, letter) { if (key.harmonicLeadingTone === letter) return 1; return key.keyAccidentals[letter] ?? 0; }
function writtenAccidentalForNote(key, note) { return key.harmonicLeadingTone === note?.letter ? 1 : null; }
function chordToneMidi(tone, key, preferredIndex) { const base = noteByLetter(tone, preferredIndex); return base.midi + keyAccidentalForLetter(key, base.letter); }
function isTripletPlaceholder(rhythm) { return rhythm === "tripletQuavers" || rhythm === "tripletCrotchets"; }
function tripletMemberRhythm(rhythm) { return rhythm === "tripletCrotchets" ? "tripletCrotchet" : "tripletQuaver"; }
function expandTripletPattern(pattern) {
  const expanded = [];
  pattern.forEach((rhythm, sourceIndex) => {
    if (!isTripletPlaceholder(rhythm)) {
      expanded.push({ rhythm, sourceIndex, tripletGroupId: null });
      return;
    }
    const tripletGroupId = `triplet-${sourceIndex}`;
    const memberRhythm = tripletMemberRhythm(rhythm);
    [0, 1, 2].forEach(() => expanded.push({ rhythm: memberRhythm, sourceIndex, tripletGroupId }));
  });
  return expanded;
}

function makeNote({ barIndex, noteIndex, rhythm, base, writtenAccidental = null }) {
  return { id: `${barIndex}-${noteIndex}`, barIndex, noteIndex, rhythm, displayRhythm: rhythm, audioRhythm: rhythm, answerRhythm: rhythm, letter: base.letter, octave: base.octave, step: base.step, midi: base.midi, writtenAccidental, editable: false };
}

function chooseMelodyIndex(previousIndex, key, chord, forceStep = false, direction = 0, strongBeat = false) {
  const scale = SCALE_LETTERS[key.id] ?? SCALE_LETTERS.C;
  const candidates = [];
  NOTE_POOL.forEach((note, index) => {
    if (!scale.includes(note.letter)) return;
    if (strongBeat && !chord.includes(note.letter)) return;
    const distance = index - previousIndex;
    const abs = Math.abs(distance);
    if (forceStep && abs !== 1) return;
    let weight = chord.includes(note.letter) ? 9 : 3;
    if (abs === 0) weight *= 1.2;
    if (abs === 1) weight *= 5;
    if (abs === 2) weight *= 3;
    if (abs >= 4) weight *= 0.15;
    if (abs > 7) weight = 0;
    if (direction > 0 && distance > 0) weight *= 1.3;
    if (direction < 0 && distance < 0) weight *= 1.3;
    candidates.push({ value: index, weight });
  });
  const filtered = candidates.filter((candidate) => candidate.weight > 0);
  const total = filtered.reduce((sum, item) => sum + item.weight, 0) || 1;
  let roll = exerciseRandom() * total;
  for (const candidate of filtered) { roll -= candidate.weight; if (roll <= 0) return candidate.value; }
  return previousIndex;
}

function makeBar(barIndex, pattern, key, previousIndex) {
  const chordIndex = barIndex % BAR_COUNT;
  const chord = CHORDS[key.id]?.[chordIndex] ?? CHORDS.C[chordIndex];
  let current = previousIndex;
  const notes = pattern.map((rhythm, index) => {
    const chosen = barIndex === 0 && index === 0 ? noteByLetter(key.tonic, 5).index : chooseMelodyIndex(current, key, chord, rhythm === "quaver" || rhythmInfo(rhythm).tripletMember, barIndex < 2 ? 1 : -1, index === 0);
    current = chosen;
    return makeNote({ barIndex, noteIndex: index, rhythm, base: NOTE_POOL[chosen], writtenAccidental: writtenAccidentalForNote(key, NOTE_POOL[chosen]) });
  });
  return { bar: { barIndex, notes }, lastIndex: current };
}
function choosePattern(timeSignature, barIndex, syncopationOn) {
  if (barIndex === 3) {
    if (timeSignature.id === "2/4") return ["minim"];
    if (timeSignature.id === "3/4") return ["dottedMinim"];
    if (timeSignature.id === "4/4") return ["semibreve"];
    return ["dottedMinim"];
  }
  const patterns = SIMPLE_PATTERNS[timeSignature.id].filter((pattern) => validPattern(pattern, timeSignature, syncopationOn));
  return randomItem(patterns.length ? patterns : SIMPLE_PATTERNS[timeSignature.id]);
}
function applyCadence(bars, key) {
  const dominant = CHORDS[key.id]?.[2] ?? CHORDS.C[2];
  const tonic = CHORDS[key.id][0];
  bars[2].notes.forEach((note, index) => { const base = noteByLetter(dominant[index % dominant.length], 5 + index); Object.assign(note, { letter: base.letter, octave: base.octave, step: base.step, midi: base.midi, writtenAccidental: writtenAccidentalForNote(key, base) }); });
  bars[3].notes.forEach((note, index) => { const base = index === bars[3].notes.length - 1 ? noteByLetter(key.tonic, 6) : noteByLetter(tonic[index % tonic.length], 5 + index); Object.assign(note, { letter: base.letter, octave: base.octave, step: base.step, midi: base.midi, writtenAccidental: writtenAccidentalForNote(key, base) }); });
}
function makeBars(timeSignature, key, syncopationOn) {
  const bars = [];
  let previous = noteByLetter(key.tonic, 6).index;
  for (let barIndex = 0; barIndex < BAR_COUNT; barIndex += 1) {
    const result = makeBar(barIndex, choosePattern(timeSignature, barIndex, syncopationOn), key, previous);
    bars.push(result.bar);
    previous = result.lastIndex;
  }
  applyCadence(bars, key);
  return bars;
}

// Shuffle independent choices in full cycles to avoid question/answer-position bias.
const RHYTHM_CHOICE_BAGS = new Map();
function nextRhythmChoice(scope, values) {
  const key = `${scope}/${values.map(value => value?.id ?? value).join("|")}`;
  let bag = RHYTHM_CHOICE_BAGS.get(key);
  if (!bag?.length) { bag = shuffleItems(values); RHYTHM_CHOICE_BAGS.set(key, bag); }
  return bag.pop();
}
function shuffleAnswerOptions(options, level) {
  const correct = options.find(option => option.correct);
  const variants = shuffleItems(options.filter(option => !option.correct));
  variants.splice(nextRhythmChoice(`answer-position/${level}`, options.map((_, index) => index)), 0, correct);
  return variants;
}
function shuffleItems(items) {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(exerciseRandom() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
}

function makePercussionNote({ barIndex, noteIndex, rhythm }) {
  return {
    id: `identify-${barIndex}-${noteIndex}-${exerciseRandom().toString(36).slice(2, 7)}`,
    barIndex,
    noteIndex,
    rhythm,
    displayRhythm: rhythm,
    audioRhythm: rhythm,
    answerRhythm: rhythm,
    letter: "C",
    octave: 5,
    step: 4,
    midi: 72,
    writtenAccidental: null,
    editable: false,
    tieAfter: false,
    audioTieAfter: false,
    silentAudio: false,
  };
}

function makePercussionBar(barIndex, pattern) {
  const expanded = expandTripletPattern(pattern);
  return {
    barIndex,
    notes: expanded.map((item, noteIndexValue) => ({
      ...makePercussionNote({ barIndex, noteIndex: noteIndexValue, rhythm: item.rhythm }),
      answerTripletGroupId: item.tripletGroupId ? `${barIndex}-${item.tripletGroupId}` : null,
    })),
  };
}

function selectablePercussionPatterns(timeSignature, syncopationOn, tripletsOn) {
  const patterns = IDENTIFY_PATTERNS[timeSignature.id] ?? IDENTIFY_PATTERNS["4/4"];
  return patterns.filter((pattern) => pattern.every((rhythm) => !rhythmInfo(rhythm).rest));
}

function applyPercussionTies(bars, timeSignature, forceTie = false) {
  if (timeSignature.compound) return bars;
  const candidates = [];
  bars.forEach((bar) => {
    bar.notes.forEach((note, index) => {
      const nextNote = bar.notes[index + 1];
      if (note.rhythm === "quaver" && nextNote?.rhythm === "quaver") candidates.push({ bar, index });
    });
  });
  if (!candidates.length || (!forceTie && exerciseRandom() > 0.55)) return bars;
  const tieCount = Math.min(candidates.length, forceTie ? 1 + Math.floor(exerciseRandom() * 2) : 1);
  const selected = [];
  shuffleItems(candidates).forEach((candidate) => {
    if (selected.length >= tieCount) return;
    if (selected.some((item) => item.bar === candidate.bar && Math.abs(item.index - candidate.index) <= 1)) return;
    selected.push(candidate);
  });
  selected.forEach(({ bar, index }) => {
    bar.notes[index].tieAfter = true;
    bar.notes[index].audioTieAfter = true;
    bar.notes[index + 1].silentAudio = true;
  });
  return bars;
}

function makePercussionBarsFromPatterns(patterns, timeSignature, allowTies = false) {
  const bars = patterns.map((pattern, barIndex) => makePercussionBar(barIndex, pattern));
  return allowTies ? applyPercussionTies(bars, timeSignature, true) : bars;
}

function addIdentifyTriplet(patterns) {
  if (patterns.some((pattern) => pattern.includes("tripletQuavers"))) return patterns.map((pattern) => [...pattern]);

  const candidates = [];
  patterns.forEach((pattern, barIndex) => {
    pattern.forEach((rhythm, rhythmIndex) => {
      if (rhythm === "crotchet") candidates.push({ barIndex, rhythmIndex });
    });
  });
  if (!candidates.length) return patterns;

  const { barIndex, rhythmIndex } = randomItem(candidates);
  return patterns.map((pattern, index) => {
    if (index !== barIndex) return [...pattern];
    const next = [...pattern];
    next[rhythmIndex] = "tripletQuavers";
    return next;
  });
}

function identifyTripletBarIndex(patterns) {
  return patterns.findIndex((pattern) => pattern.includes("tripletQuavers"));
}

function addIdentifyTies(bars, includeTie) {
  if (!includeTie) return bars;

  const candidates = [];
  bars.forEach((bar) => {
    bar.notes.forEach((note, index) => {
      const nextNote = bar.notes[index + 1];
      if (note.rhythm === "quaver" && (nextNote?.rhythm === "crotchet" || nextNote?.rhythm === "minim")) candidates.push({ bar, index });
    });
  });

  if (!candidates.length) return bars;

  const { bar, index } = randomItem(candidates);
  bar.notes[index].tieAfter = true;
  bar.notes[index].audioTieAfter = true;
  bar.notes[index + 1].silentAudio = true;
  return bars;
}

function makeIdentifyVariantPatterns(correctPatterns, patternPool, lockedBarIndex = null) {
  const next = correctPatterns.map((pattern) => [...pattern]);
  const barIndex = randomItem([0, 1, 2, 3].filter((index) => index !== lockedBarIndex));
  const alternatives = patternPool.filter((pattern) => pattern.join("-") !== next[barIndex].join("-"));
  next[barIndex] = [...randomItem(alternatives.length ? alternatives : patternPool)];
  return next;
}

function makeEarlyIdentifyQuestion(level) {
  const source = Writing.create(level,exerciseRandom);
  const timeSignature = TIME_SIGNATURES.find(item => item.id === source.signature);
  const pool = new Map();
  function fill(pattern, remaining) {
    if (!remaining) {pool.set(pattern.join('|'),pattern); return;}
    for (const chunk of Writing.chunksFor(level,source.signature)) {
      const duration = Writing.total(chunk);
      if (duration <= remaining) fill([...pattern,...chunk],remaining-duration);
    }
  }
  fill([],Writing.capacity(source.signature));
  const changedBar = Math.floor(exerciseRandom()*source.patterns.length);
  const alternatives = shuffleItems([...pool.values()].filter(pattern => pattern.join('|') !== source.patterns[changedBar].join('|')));
  const options = [{id:'correct',correct:true,bars:makePercussionBarsFromPatterns(source.patterns,timeSignature,false)}];
  alternatives.slice(0,2).forEach((pattern,index) => {
    const patterns = source.patterns.map((items,bar) => bar === changedBar ? pattern : items);
    options.push({id:`variant-${index}`,correct:false,bars:makePercussionBarsFromPatterns(patterns,timeSignature,false)});
  });
  const shuffled = shuffleAnswerOptions(options, level);
  return {id:exerciseRandom().toString(36).slice(2),level,key:KEYS[0],timeSignature,questionType:'identify',target:null,
    bars:options[0].bars,performedOrder:source.patterns.map((_,index)=>index),options:shuffled,
    selectedOptionIndex:null,answerIndex:shuffled.findIndex(option=>option.correct),
    prompt:'Listen after the count-in and select the rhythm that matches what you hear.'};
}

function makeIdentifyQuestion(base, syncopationOn, tripletsOn) {
  const patternPool = selectablePercussionPatterns(base.timeSignature, syncopationOn, tripletsOn);
  const includeTriplet = !base.timeSignature.compound && exerciseRandom() < 0.12;
  const includeTie = exerciseRandom() < 0.12;
  const correctPatterns = includeTriplet ? addIdentifyTriplet([0, 1, 2, 3].map(() => [...randomItem(patternPool)])) : [0, 1, 2, 3].map(() => [...randomItem(patternPool)]);
  const tripletBarIndex = identifyTripletBarIndex(correctPatterns);
  const correctBars = addIdentifyTies(makePercussionBarsFromPatterns(correctPatterns, base.timeSignature, false), includeTie);
  const options = [{ id: "correct", bars: correctBars, correct: true }];
  const seen = new Set([correctPatterns.map((pattern) => pattern.join("-")).join("|")]);

  while (options.length < 3) {
    const variantPatterns = makeIdentifyVariantPatterns(correctPatterns, patternPool, tripletBarIndex >= 0 ? tripletBarIndex : null);
    const signature = variantPatterns.map((pattern) => pattern.join("-")).join("|");
    if (seen.has(signature)) continue;
    seen.add(signature);
    options.push({
      id: `variant-${options.length}`,
      bars: addIdentifyTies(makePercussionBarsFromPatterns(variantPatterns, base.timeSignature, false), includeTie),
      correct: false,
    });
  }

  const shuffledOptions = shuffleAnswerOptions(options, base.level);
  return {
    ...base,
    questionType: "identify",
    target: null,
    bars: correctBars,
    options: shuffledOptions,
    selectedOptionIndex: null,
    answerIndex: shuffledOptions.findIndex((option) => option.correct),
    prompt: "Listen to the music and select the rhythm that matches what you hear.",
  };
}

function makeEscapeDictationQuestion(level, digit) {
  const question = level === "AH"
    ? makeQuestion({ level, enabledQuestionTypes: ["identify"] })
    : makeEarlyIdentifyQuestion(level);
  const correct = question.options[question.answerIndex];
  question.options = window.MLH.EscapeLiteracyActivity.codeOrder(question.options, correct, digit);
  question.answerIndex = digit - 1;
  return question;
}

function makeCorrectQuestion(base) {
  if (base.timeSignature.compound) return makeInsertQuestion(base, true);

  let candidates = [];
  base.bars.forEach((bar) => {
    if (bar.barIndex > 2) return;
    for (let i = 0; i < bar.notes.length - 1; i += 1) {
      if (bar.notes[i].rhythm === "crotchet" && bar.notes[i + 1].rhythm === "crotchet") {
        candidates.push({ barIndex: bar.barIndex, noteIndices: [i, i + 1] });
      }
    }
  });

  if (!candidates.length) {
    const barIndex = randomItem([0, 1, 2]);
    const pattern = Array.from({ length: Math.floor(base.timeSignature.beats) }, () => "crotchet");
    base.bars[barIndex] = makeBar(barIndex, pattern, base.key, noteByLetter(base.key.tonic, 6).index).bar;
    candidates = [{ barIndex, noteIndices: [0, 1] }];
  }

  const targetBar = nextRhythmChoice(`correct-bar/${base.level}`, [...new Set(candidates.map(candidate => candidate.barIndex))]);
  const target = randomItem(candidates.filter(candidate => candidate.barIndex === targetBar));
  const [a, b] = target.noteIndices;
  const first = base.bars[target.barIndex].notes[a];
  const second = base.bars[target.barIndex].notes[b];
  const answer = nextRhythmChoice(`correction/${base.level}`, ["dot-tail", "tail-dot"]);

  base.bars[target.barIndex].notes.forEach((note) => {
    note.editable = false;
    note.answerRhythm = note.rhythm;
    note.displayRhythm = note.rhythm;
    note.audioRhythm = note.rhythm;
  });

  first.editable = true;
  second.editable = true;
  first.displayRhythm = "crotchet";
  second.displayRhythm = "crotchet";
  first.answerRhythm = answer === "dot-tail" ? "dottedCrotchet" : "quaver";
  second.answerRhythm = answer === "dot-tail" ? "quaver" : "dottedCrotchet";
  first.audioRhythm = first.answerRhythm;
  second.audioRhythm = second.answerRhythm;

  return { ...base, questionType: "correct", target, prompt: `Listen to the music and correct the rhythm in <strong>bar ${target.barIndex + 1}</strong> to match what you hear.` };
}

function makeInsertQuestion(base, syncopationOn, tripletsOn = true) {
  const targetBarOptions = [0, 1, 2].filter((barIndex) => !base.timeSignature.compound || !base.bars[barIndex].notes.every((note) => note.rhythm === "dottedCrotchet"));
  const targetBarIndex = randomItem(targetBarOptions.length ? targetBarOptions : [0, 1, 2]);
  const availablePatterns = insertPatternsForLevel(base.timeSignature, syncopationOn, base.level, tripletsOn);
  const patterns = availablePatterns.filter((item) => !isTwoCrotchetPattern(item));
  const fallbackSource = base.timeSignature.compound ? SIMPLE_PATTERNS[base.timeSignature.id].filter((item) => item.some((rhythm) => rhythm !== "dottedCrotchet")) : SIMPLE_PATTERNS[base.timeSignature.id];
  const fallbackPatterns = fallbackSource.filter((item) => !isTwoCrotchetPattern(item));
  const pattern = randomItem(patterns.length ? patterns : fallbackPatterns);
  const expandedPattern = expandTripletPattern(pattern);
  const rhythms = expandedPattern.map((item) => item.rhythm);
  const previous = targetBarIndex > 0 ? Math.max(0, noteIndex(base.bars[targetBarIndex - 1].notes.at(-1))) : noteByLetter(base.key.tonic, 6).index;
  base.bars[targetBarIndex] = makeBar(targetBarIndex, rhythms, base.key, previous).bar;
  base.bars[targetBarIndex].notes = base.bars[targetBarIndex].notes.map((note, index) => {
    const item = expandedPattern[index];
    const isCompoundDottedCrotchet = base.timeSignature.compound && item.rhythm === "dottedCrotchet";
    return { ...note, id: `${targetBarIndex}-${index}`, noteIndex: index, editable: !isCompoundDottedCrotchet, answerRhythm: item.rhythm, audioRhythm: item.rhythm, answerTripletGroupId: item.tripletGroupId, displayRhythm: isCompoundDottedCrotchet ? "dottedCrotchet" : "notehead" };
  });
  return { ...base, questionType: "insert", target: { barIndex: targetBarIndex, noteIndices: expandedPattern.map((_, index) => index) }, prompt: `Listen to the music and insert the rhythm in <strong>bar ${targetBarIndex + 1}</strong> to match what you hear.` };
}

function makeTripletQuestion(base, syncopationOn) {
  const targetBarIndex = nextRhythmChoice(`target-bar/${base.level}/${base.questionType || "special"}`, [0, 1, 2]);
  const patterns = (TRIPLET_INSERT_PATTERNS[base.timeSignature.id] ?? [])
    .filter((pattern) => validPattern(pattern, base.timeSignature, syncopationOn) && insertPatternUsesAvailableTools(pattern, base.timeSignature));
  const fallbackPatterns = TRIPLET_INSERT_PATTERNS["4/4"];
  const tripletType = nextRhythmChoice(`triplet-kind/${base.level}`, ["tripletQuavers", "tripletCrotchets"]);
  const eligible = (patterns.length ? patterns : fallbackPatterns).filter(pattern => pattern.includes(tripletType));
  const pattern = nextRhythmChoice(`triplet-position/${base.level}/${base.timeSignature.id}/${tripletType}`, eligible);
  const expandedPattern = expandTripletPattern(pattern);
  const rhythms = expandedPattern.map((item) => item.rhythm);
  const previous = targetBarIndex > 0 ? Math.max(0, noteIndex(base.bars[targetBarIndex - 1].notes.at(-1))) : noteByLetter(base.key.tonic, 5).index;
  const replacement = makeBar(targetBarIndex, rhythms, base.key, previous).bar;
  base.bars[targetBarIndex] = replacement;
  base.bars[targetBarIndex].notes = base.bars[targetBarIndex].notes.map((note, index) => {
    const item = expandedPattern[index];
    return { ...note, id: `${targetBarIndex}-${index}`, noteIndex: index, editable: true, answerRhythm: item.rhythm, audioRhythm: item.rhythm, answerTripletGroupId: item.tripletGroupId, displayRhythm: "notehead" };
  });
  return { ...base, questionType: "insert", tripletQuestion: true, target: { barIndex: targetBarIndex, noteIndices: expandedPattern.map((_, index) => index) }, prompt: `Listen to the music and insert the triplet rhythm in <strong>bar ${targetBarIndex + 1}</strong> to match what you hear.` };
}

function makeLongInsertQuestion(base) {
  const timeSignature = nextRhythmChoice("long-metre", TIME_SIGNATURES.filter((signature) => AH_LONG_INSERT_TIME_SIGNATURE_IDS.includes(signature.id)));
  const patterns = AH_LONG_INSERT_PATTERNS[timeSignature.id] ?? AH_LONG_INSERT_PATTERNS["4/4"];
  const barPatterns = Array.from({ length: 8 }, () => [...randomItem(patterns)]);
  const phraseStarts = [0, 1, 2, 3, 4, 5, 6];
  const hiddenPhraseStart = nextRhythmChoice("long-phrase", phraseStarts);
  const visiblePhraseStart = randomItem(phraseStarts.filter((start) => Math.abs(start - hiddenPhraseStart) >= 2));
  barPatterns[hiddenPhraseStart] = [...barPatterns[visiblePhraseStart]];
  barPatterns[hiddenPhraseStart + 1] = [...barPatterns[visiblePhraseStart + 1]];
  const bars = barPatterns.map((pattern, barIndex) => makePercussionBar(barIndex, pattern));
  const missingBars = [hiddenPhraseStart, hiddenPhraseStart + 1];
  const placedRhythmsByBar = {};
  const answerPatternsByBar = {};
  missingBars.forEach((barIndex) => {
    answerPatternsByBar[barIndex] = bars[barIndex].notes.map((note) => note.rhythm);
    placedRhythmsByBar[barIndex] = answerPatternsByBar[barIndex].map(() => null);
  });
  return {
    ...base,
    questionType: "longInsert",
    timeSignature,
    bars,
    target: null,
    missingBars,
    placedRhythmsByBar,
    answerPatternsByBar,
    performedOrder: [0, 1, 2, 3, 4, 5, 6, 7],
    prompt: "Listen to the music and complete the rhythm of two missing bars.",
  };
}

function makeTieQuestion(base) {
  if (!tiesAvailableForLevel(base.level, base.timeSignature)) return makeInsertQuestion(base, true, true);

  const targetBarIndex = nextRhythmChoice(`target-bar/${base.level}/${base.questionType || "special"}`, [0, 1, 2]);
  const useQuaverToCrotchetTie = base.timeSignature.id === "4/4" && exerciseRandom() < 0.5;
  const quaverCount = Math.max(4, base.timeSignature.beats * 2);
  const pattern = useQuaverToCrotchetTie
    ? ["quaver", "quaver", "crotchet", "quaver", "quaver", "crotchet"]
    : Array.from({ length: quaverCount }, () => "quaver");
  const offBeatCandidateStarts = Array.from({ length: Math.max(0, quaverCount - 2) }, (_, index) => index + 1).filter((index) => index % 2 === 1);
  const candidateStarts = useQuaverToCrotchetTie
    ? [1, 4]
    : Array.from({ length: Math.max(0, quaverCount - 1) }, (_, index) => index);
  const answerIndex = randomItem(useQuaverToCrotchetTie ? candidateStarts : offBeatCandidateStarts);
  const previous = targetBarIndex > 0 ? Math.max(0, noteIndex(base.bars[targetBarIndex - 1].notes.at(-1))) : noteByLetter(base.key.tonic, 6).index;

  base.bars[targetBarIndex] = makeBar(targetBarIndex, pattern, base.key, previous).bar;
  const tieNotes = base.bars[targetBarIndex].notes;
  const pitchParent = tieNotes.map((_, index) => index);
  const findPitchParent = (index) => {
    while (pitchParent[index] !== index) index = pitchParent[index];
    return index;
  };
  const linkPitch = (left, right) => {
    const leftRoot = findPitchParent(left);
    const rightRoot = findPitchParent(right);
    if (leftRoot !== rightRoot) pitchParent[rightRoot] = leftRoot;
  };
  candidateStarts.forEach((startIndex) => linkPitch(startIndex, startIndex + 1));
  const repeatedPitchByIndex = new Map();
  tieNotes.forEach((note, index) => {
    const source = tieNotes[findPitchParent(index)];
    if (source && source !== note) repeatedPitchByIndex.set(index, { ...source });
  });

  base.bars[targetBarIndex].notes = base.bars[targetBarIndex].notes.map((note, index) => {
    const isCandidate = candidateStarts.includes(index);
    const isAnswerStart = index === answerIndex;
    const isAnswerEnd = index === answerIndex + 1;
    const repeatedPitch = repeatedPitchByIndex.get(index);
    return {
      ...note,
      ...(repeatedPitch ? { letter: repeatedPitch.letter, octave: repeatedPitch.octave, step: repeatedPitch.step, midi: repeatedPitch.midi, writtenAccidental: repeatedPitch.writtenAccidental } : {}),
      id: `${targetBarIndex}-${index}`,
      noteIndex: index,
      editable: isCandidate,
      tieAfter: false,
      answerTieAfter: isAnswerStart,
      audioTieAfter: isAnswerStart,
      silentAudio: isAnswerEnd,
      answerRhythm: note.rhythm,
      audioRhythm: note.rhythm,
      displayRhythm: note.rhythm,
    };
  });

  return {
    ...base,
    questionType: "tie",
    target: { barIndex: targetBarIndex, noteIndices: candidateStarts },
    prompt: `Listen to the music and correct the rhythm you see in <strong>bar ${targetBarIndex + 1}</strong> by using a <strong>tie</strong>.`,
  };
}

const SCOTCH_PATTERNS = [
  ["dottedCrotchet", "quaver", "dottedQuaver", "semiquaver", "crotchet"],
  ["quaver", "dottedCrotchet", "semiquaver", "dottedQuaver", "crotchet"],
  ["dottedCrotchet", "quaver", "crotchet", "dottedQuaver", "semiquaver"],
  ["crotchet", "dottedQuaver", "semiquaver", "dottedCrotchet", "quaver"],
];

const SCOTCH_TARGET_PATTERNS = [
  ["dottedCrotchet", "quaver", "semiquaver", "dottedQuaver", "crotchet"],
  ["quaver", "dottedCrotchet", "semiquaver", "dottedQuaver", "crotchet"],
  ["dottedCrotchet", "quaver", "crotchet", "semiquaver", "dottedQuaver"],
  ["crotchet", "semiquaver", "dottedQuaver", "dottedCrotchet", "quaver"],
];

function makeScotchSnapQuestion(base) {
  const timeSignature = TIME_SIGNATURES.find((signature) => signature.id === "4/4") ?? base.timeSignature;
  const key = base.key;
  const targetBarIndex = nextRhythmChoice(`scotch-bar/${base.level}`, [0, 1, 2, 3]);
  const candidates = [];
  const bars = [];
  let previous = noteByLetter(key.tonic, 6).index;

  for (let barIndex = 0; barIndex < BAR_COUNT; barIndex += 1) {
    const sourcePatterns = barIndex === targetBarIndex ? SCOTCH_TARGET_PATTERNS : SCOTCH_PATTERNS;
    const pattern = [...randomItem(sourcePatterns)];
    const result = makeBar(barIndex, pattern, key, previous);
    previous = result.lastIndex;
    const notes = result.bar.notes.map((note, noteIndexValue) => ({
      ...note,
      id: `scotch-${barIndex}-${noteIndexValue}`,
      editable: false,
      answerRhythm: note.rhythm,
      displayRhythm: note.rhythm,
    }));

    for (let index = 0; index < notes.length - 1; index += 1) {
      const rhythm = notes[index].rhythm;
      const nextRhythm = notes[index + 1].rhythm;
      const isDottedPair = (rhythm === "semiquaver" && nextRhythm === "dottedQuaver") || (rhythm === "dottedQuaver" && nextRhythm === "semiquaver");
      if (!isDottedPair) continue;
      const candidate = { barIndex, startIndex: index };
      const groupId = `scotch-beam-${barIndex}-${index}`;
      if (Math.abs(notes[index + 1].step - notes[index].step) > 4) {
        const scale = SCALE_LETTERS[key.id] ?? SCALE_LETTERS.C;
        const originalIndex = noteIndex(notes[index + 1]);
        const closeNotes = NOTE_POOL
          .map((note, poolIndex) => ({ ...note, poolIndex }))
          .filter((note) => scale.includes(note.letter) && Math.abs(note.step - notes[index].step) <= 4);
        const replacement = closeNotes.reduce((best, item) => Math.abs(item.poolIndex - originalIndex) < Math.abs(best.poolIndex - originalIndex) ? item : best, closeNotes[0]);
        if (replacement) {
          Object.assign(notes[index + 1], {
            letter: replacement.letter,
            octave: replacement.octave,
            step: replacement.step,
            midi: replacement.midi,
            writtenAccidental: writtenAccidentalForNote(key, replacement),
          });
        }
      }
      notes[index].beamGroupId = groupId;
      notes[index + 1].beamGroupId = groupId;
      candidates.push(candidate);
    }

    bars.push({ ...result.bar, notes });
  }

  const target = candidates.find((candidate) => {
    const notes = bars[candidate.barIndex].notes;
    return candidate.barIndex === targetBarIndex && notes[candidate.startIndex].rhythm === "semiquaver" && notes[candidate.startIndex + 1].rhythm === "dottedQuaver";
  }) ?? candidates.find((candidate) => {
    const notes = bars[candidate.barIndex].notes;
    return notes[candidate.startIndex].rhythm === "semiquaver" && notes[candidate.startIndex + 1].rhythm === "dottedQuaver";
  });

  return {
    ...base,
    questionType: "scotch",
    timeSignature,
    bars,
    target: { barIndex: target.barIndex, noteIndices: [target.startIndex, target.startIndex + 1] },
    scotchCandidates: candidates,
    selectedSnap: null,
    prompt: `Identify a <strong style="color: ${BLUE};">scotch snap</strong>.`,
  };
}

function makeQuestion(options = {}) {
  const level = options.level || "N5";
  const requestedTypes = options.enabledQuestionTypes?.length ? options.enabledQuestionTypes : QUESTION_TYPES.map((type) => type.id);
  const enabled = normalizeQuestionTypes(level, requestedTypes).filter((type) => {
    if (["N3", "N4"].includes(level)) return type === "write" || type === "identify";
    if (type === "tie") return level === "AH";
    if (type === "identify") return level === "AH";
    if (type === "longInsert") return false;
    if (type === "triplets") return level === "H" || level === "AH";
    if (type === "scotch") return level === "N5";
    return true;
  });
  const selectedType = options.writtenOnly ? (level === "H" ? "identifyTriplet" : "scotch") : nextRhythmChoice(`type/${level}`, enabled.length ? [...new Set(enabled)] : defaultQuestionTypesForLevel(level));
  if (selectedType === "identify" && ["N3", "N4"].includes(level)) return makeEarlyIdentifyQuestion(level);
  if (selectedType === "identifyTriplet" || (!options.listeningOnly && level === "H" && selectedType === "triplets" && nextRhythmChoice("higher-triplet-format", ["insert", "identify"]) === "identify")) {
    return {
      ...Triplets.createQuestion(),
      level,
      questionType: "identifyTriplet",
      selectedNoteIds: [],
      prompt: 'Identify the triplet in the music by selecting <strong style="color:#2563eb">three notes</strong>.',
    };
  }
  if (selectedType === "write") {
    const writing = Writing.create(level,exerciseRandom);
    const timeSignature = TIME_SIGNATURES.find(item => item.id === writing.signature);
    return {id: exerciseRandom().toString(36).slice(2), level, questionType: "write", writing, key: KEYS[0], timeSignature,
      bars: writing.patterns.map((pattern,index) => makePercussionBar(index,pattern)),
      performedOrder: writing.patterns.map((_,index) => index), target: null,
      prompt: "Listen after the count-in, select a rhythm and place it on the line. Double-tap a note to remove it."};
  }
  const key = nextRhythmChoice(`key/${level}/${selectedType}`, keysForLevel(level));
  const insertQuestionsOn = selectedType === "insert" || selectedType === "triplets";
  const availableTimeSignatures = timeSignaturesForLevel(level).filter((signature) => {
    if (selectedType === "tie") return tiesAvailableForLevel(level, signature);
    if (selectedType === "triplets") return tripletsAvailableForLevel(level, signature) && Boolean(TRIPLET_INSERT_PATTERNS[signature.id]?.length);
    return insertQuestionsOn || !signature.compound;
  });
  const timeSignature = nextRhythmChoice(`metre/${level}/${selectedType}`, availableTimeSignatures.length ? availableTimeSignatures : timeSignaturesForLevel(level));
  const syncopationOn = options.syncopationOn ?? true;
  const bars = makeBars(timeSignature, key, syncopationOn);
  const base = { id: exerciseRandom().toString(36).slice(2), level, key, timeSignature, bars, performedOrder: [0, 1, 2, 3] };
  if (selectedType === "identify") {
    const identifyTimeSignature = nextRhythmChoice(`metre/${level}/identify`, TIME_SIGNATURES.filter((signature) => IDENTIFY_TIME_SIGNATURE_IDS.includes(signature.id)));
    return makeIdentifyQuestion({ ...base, timeSignature: identifyTimeSignature, bars: [] }, syncopationOn, false);
  }
  if (selectedType === "scotch") return makeScotchSnapQuestion({ ...base, timeSignature: TIME_SIGNATURES.find((signature) => signature.id === "4/4") ?? timeSignature });
  if (selectedType === "triplets") return makeTripletQuestion(base, syncopationOn);
  if (selectedType === "insert" && level === "AH") return makeLongInsertQuestion(base);
  if (selectedType === "insert") return makeInsertQuestion(base, syncopationOn, false);
  if (selectedType === "tie") return makeTieQuestion(base);
  return makeCorrectQuestion(base);
}


function visibleQuestionTypeIdsForLevel(level) {
  if (["N3", "N4"].includes(level)) return ["write", "identify"];
  return QUESTION_TYPES
    .filter((type) => (type.id !== "identify" || level === "AH") && (type.id !== "tie" || level === "AH") && (type.id !== "triplets" || level === "H" || level === "AH") && (type.id !== "scotch" || level === "N5"))
    .map((type) => type.id);
}
function normalizeQuestionTypes(level, types) {
  if (level !== "H" || !types.includes("identifyTriplet")) return types;
  return [...new Set(types.map(type => type === "identifyTriplet" ? "triplets" : type))];
}
function sameSet(a, b) {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((item) => set.has(item));
}
function taskMatchesLevel(level, enabledQuestionTypes) {
  const required = LEVEL_REQUIRED_OPTIONS[level];
  if (!required) return false;
  const visibleEnabled = visibleQuestionTypeIdsForLevel(level).filter((id) => enabledQuestionTypes.includes(id));
  const visibleRequired = visibleQuestionTypeIdsForLevel(level).filter((id) => required.questionTypes.includes(id));
  if (!sameSet(visibleEnabled, visibleRequired)) return false;
  return true;
}
function defaultQuestionTypesForLevel(level) {
  const required = LEVEL_REQUIRED_OPTIONS[level] ?? LEVEL_REQUIRED_OPTIONS.N5;
  return [...required.questionTypes];
}


      return { makeQuestion, defaultQuestionTypesForLevel, visibleQuestionTypeIdsForLevel, normalizeQuestionTypes };
    }
  };
  if (server) module.exports = api;
  else root.MLH.HostedRhythmQuestions = api;
})(globalThis);
