"""Repair reviewed spelling defects without reflowing the exported slides."""

from collections import defaultdict
from difflib import SequenceMatcher
from html import escape, unescape
import re


# LibreOffice expands some legacy ligatures to four evenly spaced glyphs.
# These fragments were checked against the words in the original presentations.
LEGACY_LIGATURES = {
    'Thee': 'The', 'ffee': 'ffe', 'Thei': 'Thi', 'ftee': 'fte',
    'ttee': 'tte', 'Quee': 'Que', 'ttii': 'tti', 'Thie': 'The',
    'fluu': 'flu', 'firr': 'fir', 'Thii': 'Thi', 'ttei': 'tti',
    'finn': 'fin', 'firn': 'fin', 'Quei': 'Qui', 'ttll': 'ttl',
    'fien': 'fin', 'fiee': 'fie', 'ttle': 'tte', 'fivr': 'fir',
    'fill': 'fil', 'Thir': 'Thr', 'fivc': 'fic', 'fivv': 'fiv',
    'ttie': 'tte', 'ftew': 'ftw', 'flee': 'fle', 'fleu': 'flu',
    'filr': 'fir', 'fiet': 'fit', 'ftes': 'fts', 'fiec': 'fic',
    'Thea': 'Tha', 'floo': 'flo', 'fivl': 'fil', 'flou': 'flu',
    'Thrr': 'Thr', 'Ther': 'Thr', 'ttla': 'tta', 'finl': 'fil',
    'finr': 'fir', 'flaa': 'fla', 'Quii': 'Qui', 'firc': 'fic',
    'ttio': 'tto', 'ttil': 'ttl', 'ficc': 'fic', 'ficn': 'fin',
    'fte ': 'ft ', 'ffe ': 'ff ', 'tte,': 'tt,',
}

SOURCE_SPELLINGS = {
    'ah-20th-century-music': {'Monderstrunken': 'Mondestrunken', 'Idenitfying': 'Identifying'},
    'ah-renaissance-and-baroque-music': {'acro': 'arco'},
    'h-baroque-and-early-music': {'acro': 'arco'},
}

_TEXT_SPAN = re.compile(r'(<text\b[^>]*>\s*<tspan\b[^>]*>)([^<]*)(</tspan>\s*</text>)')
_X = re.compile(r'\bx="([^"]+)"')
_Y = re.compile(r'\by="([^"]+)"')
_SIZE = re.compile(r'\bfont-size="([^"]+)"')


def _attribute(pattern, span):
    match = pattern.search(span[1])
    return match[1] if match else ''


def _rebuild_span(span, value, positions):
    prefix = _X.sub(lambda match: 'x="' + ' '.join(positions) + '"', span[1], count=1)
    return prefix + escape(value, quote=False) + span[3]


def _repair_ligature(span):
    word = unescape(span[2])
    if word not in LEGACY_LIGATURES or 'LinuxLibertine' not in span[1]:
        return span[0]
    positions = _attribute(_X, span).split()
    size = _attribute(_SIZE, span)
    if len(positions) != 4 or not size:
        return span[0]
    coords = list(map(float, positions))
    advances = [right - left for left, right in zip(coords, coords[1:])]
    if min(advances) <= 0 or max(advances) - min(advances) >= .006 or max(advances) >= float(size) * .45:
        return span[0]
    # Keep both anchors so the viewer can still join adjacent runs on this line.
    return _rebuild_span(span, LEGACY_LIGATURES[word], positions[:2] + positions[3:])


def _letters(text):
    return ''.join(char.casefold() for char in text if char.isalnum())


def _restore_scottish_music_letters(artwork, source_lines):
    # This export also emits missing d glyphs as spaces. Compare the original
    # text in reading order and use the font's d advance for adjacent blanks.
    spans = list(_TEXT_SPAN.finditer(artwork))
    source = _letters(''.join(source_lines))
    observed_parts = []
    blanks = defaultdict(list)
    positions_to_fix = set()
    offset = 0
    for index, span in enumerate(spans):
        value = unescape(span[2])
        x = _attribute(_X, span).split()
        size = _attribute(_SIZE, span)
        if value == ' ' and len(x) == 1 and size and 'LinuxLibertine' in span[1]:
            blanks[offset].append(span.start())
            if index + 1 < len(spans):
                next_span = spans[index + 1]
                next_x = _attribute(_X, next_span).split()
                if next_x and _attribute(_Y, span) == _attribute(_Y, next_span):
                    advance = (float(next_x[0]) - float(x[0])) / float(size)
                    if abs(advance - .506) < .014:
                        positions_to_fix.add(span.start())
        letters = _letters(value)
        observed_parts.append(letters)
        offset += len(letters)
    if not blanks:
        return artwork
    observed = ''.join(observed_parts)
    for op, start, _, first, last in SequenceMatcher(None, observed, source, autojunk=False).get_opcodes():
        inserted = source[first:last]
        candidates = blanks.get(start, [])
        if (op == 'insert' and re.fullmatch(r'd+', inserted) and len(candidates) == len(inserted)
                and start >= 3 and first >= 3 and start + 3 <= len(observed)
                and observed[start-3:start] == source[first-3:first]
                and observed[start:start+3] == source[last:last+3]):
            positions_to_fix.update(candidates)
    return _TEXT_SPAN.sub(
        lambda span: span[1] + 'd' + span[3] if span.start() in positions_to_fix else span[0],
        artwork,
    )


def correct_source_spelling(text, deck_id):
    for wrong, correct in SOURCE_SPELLINGS.get(deck_id, {}).items():
        text = re.sub(r'\b' + re.escape(wrong) + r'\b', correct, text)
    return text


def _repair_authored_words(span, deck_id):
    original = unescape(span[2])
    corrected = correct_source_spelling(original, deck_id)
    if corrected == original:
        return span[0]
    coordinates = _attribute(_X, span).split()
    if len(coordinates) == len(original) and len(corrected) != len(original):
        matcher = SequenceMatcher(None, original, corrected, autojunk=False)
        coordinates = [
            coordinate
            for op, start, end, _, _ in matcher.get_opcodes() if op != 'delete'
            for coordinate in coordinates[start:end]
        ]
    return _rebuild_span(span, corrected, coordinates) if coordinates else span[1] + escape(corrected) + span[3]


def correct_artwork_spelling(artwork, deck_id, source_lines=()):
    artwork = _TEXT_SPAN.sub(_repair_ligature, artwork)
    if deck_id == 'n5-scottish-music' and source_lines:
        artwork = _restore_scottish_music_letters(artwork, source_lines)
    if deck_id in SOURCE_SPELLINGS:
        artwork = _TEXT_SPAN.sub(lambda span: _repair_authored_words(span, deck_id), artwork)
    return artwork
