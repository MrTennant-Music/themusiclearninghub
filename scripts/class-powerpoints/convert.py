#!/usr/bin/env python3
"""Compile the original slide geometry and media into a private Hub content directory."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
import hashlib
from html import escape, unescape
import json
import os
from pathlib import Path
import posixpath
import re
from statistics import pstdev
import struct
import subprocess
from tempfile import TemporaryDirectory
from textwrap import wrap
from urllib.parse import unquote
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED

import fitz

from spelling import correct_artwork_spelling, correct_source_spelling

NS = {
    'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
}
RID = '{' + NS['r'] + '}'
AUDIO = {'.m4a', '.mp3', '.wav', '.ogg', '.mid'}
VIDEO = {'.mp4', '.mov', '.m4v'}
LEVELS = {'N5': 'National 5', 'Higher': 'Higher', 'Advanced Higher': 'Advanced Higher'}
CATALOG_ORDER = {
    'N5': (
        'n5-elements-of-music',
        'n5-instruments-of-the-orchestra',
        'n5-vocal-music',
        'n5-history-of-music',
        'n5-jazz-and-popular-music',
        'n5-scottish-music',
        'n5-world-music',
    ),
    'H': (
        'h-baroque-and-early-music',
        'h-classical-and-romantic-music',
        'h-20th-century-music',
    ),
    'AH': (
        'ah-renaissance-music',
        'ah-baroque-music',
        'ah-classical-and-romantic-music',
        'ah-20th-century-music',
    ),
}
QUESTION = re.compile(r'\b(exercise|quiz|question\s*\d*|identify|give|name|describe|tick|listen and|choose|write|complete|what|which|how many)\b', re.I)
ANSWER_HEADING = re.compile(r'^\s*(?:the\s+)?(?:correct\s+)?answers?(?:\s*[:.–-]\s*|$)', re.I)
REVIEWED_PAIRS = json.loads(Path(__file__).with_name('answer-pairs.json').read_text())
QUIZ_CHOICES = json.loads(Path(__file__).with_name('quiz-choices.json').read_text())
CHOICE_BANKS = json.loads(Path(__file__).with_name('choice-banks.json').read_text())
ANSWER_LAYOUTS = json.loads(Path(__file__).with_name('answer-layouts.json').read_text())
OVERLAP_FIXES = json.loads(Path(__file__).with_name('overlap-fixes.json').read_text())
SPELLCHECK_MARKS = {
    '0d394b2ee601aaf9fae0fd3cc19d303e': ((258, 367, 332, 377), (830, 817, 920, 827)),
    'a61c9b30ded1e166db5e775ce9ccccc3': ((37, 97, 54, 106),),
}
REMOVED_SLIDE_ARTWORK = {
    '1f0bc5c5799e838241fc586c26c40b31.jpg',
    '2d05be19c743f67a494c970379078b09.jpg',
    '39b698c4f892b735692a6d3e2af20d8e.jpg',
    '321db80e4ba8554fe17a124dc8313f70.jpg',
    '3e0a5efbf54bb290595d350310d6d549.jpg',  # Critical thinking classroom badge
}


def tag(node):
    return node.tag.rsplit('}', 1)[-1]


def clean(text):
    return ' '.join((text or '').split())


def paragraphs(node):
    lines = []
    for paragraph in node.findall('.//a:p', NS):
        pieces = []
        for child in paragraph:
            if tag(child) == 'br':
                lines.append(clean(''.join(pieces)))
                pieces = []
            else:
                pieces.extend(item.text or '' for item in child.findall('a:t', NS))
        lines.append(clean(''.join(pieces)))
    return lines


def relationships(deck, part):
    parent, name = posixpath.split(part)
    path = posixpath.join(parent, '_rels', name + '.rels')
    if path not in deck.namelist():
        return {}
    output = {}
    for link in ET.fromstring(deck.read(path)):
        if link.get('TargetMode') == 'External':
            continue
        target = unquote(link.get('Target', ''))
        output[link.get('Id')] = posixpath.normpath(posixpath.join(parent, target)).lstrip('/')
    return output


def rect(transform, mapping, size):
    if transform is None:
        return None
    parts = {tag(child): child.attrib for child in transform}
    if 'off' not in parts or 'ext' not in parts:
        return None
    x, y = (float(parts['off'][d]) for d in ('x', 'y'))
    w, h = (float(parts['ext'][d]) for d in ('cx', 'cy'))
    sx, sy, dx, dy = mapping
    return [round(value, 3) for value in (
        (x*sx+dx)/size[0]*100, (y*sy+dy)/size[1]*100, w*sx/size[0]*100, h*sy/size[1]*100)]


def shape_data(container, size, mapping=(1, 1, 0, 0)):
    for shape in container:
        kind = tag(shape)
        if kind == 'grpSp':
            transform = shape.find('p:grpSpPr/a:xfrm', NS)
            if transform is not None:
                parts = {tag(child): child.attrib for child in transform}
                if {'off', 'ext', 'chOff', 'chExt'} <= parts.keys():
                    old_x, old_y, dx, dy = mapping
                    sx = float(parts['ext']['cx']) / max(1, float(parts['chExt']['cx']))
                    sy = float(parts['ext']['cy']) / max(1, float(parts['chExt']['cy']))
                    x = float(parts['off']['x']) - sx * float(parts['chOff']['x'])
                    y = float(parts['off']['y']) - sy * float(parts['chOff']['y'])
                    yield from shape_data(shape, size, (sx*old_x, sy*old_y, x*old_x+dx, y*old_y+dy))
            continue
        transform = shape.find('p:spPr/a:xfrm', NS)
        if transform is None:
            transform = shape.find('p:xfrm', NS)
        box = rect(transform, mapping, size)
        if kind in {'sp', 'pic', 'graphicFrame'}:
            yield shape, box


def navigation_links(tree, relationships, catalog):
    """Read a jump's own linked text rather than the containing textbox's first line."""
    links = []
    for shape in tree.findall('.//p:sp', NS):
        shape_links = []
        for paragraph in shape.findall('.//a:p', NS):
            runs = []
            for run in paragraph:
                label = run.findtext('a:t', default='', namespaces=NS)
                for click in run.findall('.//a:hlinkClick', NS):
                    target = catalog.get(relationships.get(click.get(RID+'id')))
                    if target and label.strip():
                        runs.append((label, target))
            targets = {target for _, target in runs}
            if len(targets) == 1:
                shape_links.append((clean(''.join(label for label, _ in runs)), next(iter(targets))))
            else:
                shape_links.extend((clean(label), target) for label, target in runs)
        if not shape_links:
            label = next((line for line in paragraphs(shape) if line), '')
            for click in shape.findall('.//a:hlinkClick', NS):
                target = catalog.get(relationships.get(click.get(RID+'id')))
                if target and label:
                    shape_links.append((label, target))
        links.extend(shape_links)
    return list(dict.fromkeys(links))


def read_slide(deck, path, name, size, output, catalog):
    root = ET.fromstring(deck.read(path))
    links = relationships(deck, path)
    tree = root.find('p:cSld/p:spTree', NS)
    text, tables, media = [], [], []
    for shape, box in shape_data(tree, size):
        kind = tag(shape)
        if kind == 'sp':
            lines = [p for p in paragraphs(shape) if p]
            if lines:
                text.append((box, lines))
        if kind == 'graphicFrame':
            table = shape.find('.//a:tbl', NS)
            if table is not None:
                grid = [int(col.get('w', '0')) for col in table.findall('a:tblGrid/a:gridCol', NS)]
                rows = table.findall('a:tr', NS)
                cells = [[clean(' '.join(paragraphs(cell))) for cell in row.findall('a:tc', NS)] for row in rows]
                heights = [int(row.get('h', '0')) for row in rows]
                tables.append((box, grid, heights, cells))
        if kind == 'pic' and box:
            targets = {}
            for node in shape.iter():
                if tag(node) in {'audioFile', 'videoFile', 'media', 'quickTimeFile'}:
                    for attr in (RID+'link', RID+'embed'):
                        target = links.get(node.get(attr))
                        if target:
                            targets[target] = tag(node)
            candidates = [(target, role) for target, role in targets.items()
                          if Path(target).suffix.lower() in VIDEO | AUDIO]
            if candidates:
                target, role = candidates[0]
                extension = Path(target).suffix.lower()
                data = deck.read(target)
                if extension == '.ogg':
                    extension, data = transcode_audio(extension, data)
                if extension == '.mid':
                    extension, data = transcode_audio(extension, data)
                file = save_asset(output, 'media', extension, data)
                mode = 'audio' if role == 'audioFile' or extension in AUDIO else 'video'
                media.append({'type': mode, 'file': file, 'box': box})
    sorted_text = sorted((x for x in text if x[0]), key=lambda x:(x[0][1],x[0][0]))
    header = next((lines[0] for box, lines in sorted_text if box[1] < 13 and not lines[0].isdecimal()), '')
    if not header:
        header = next((lines[0] for box, lines in text if box is None and not lines[0].isdecimal()), '')
    return {'id': name, 'title': header, 'text': text, 'tables': tables, 'media': media,
            'links': navigation_links(tree, links, catalog), 'hidden': root.get('show') == '0'}


def save_asset(output, directory, extension, data):
    path = f'{directory}/{hashlib.sha256(data).hexdigest()[:32]}{extension}'
    dest = output/path
    if not dest.exists():
        dest.write_bytes(data)
    return path


def image_detail(image):
    gray = fitz.Pixmap(fitz.csGRAY, image)
    luminance = sorted(gray.samples[::max(1, len(gray.samples) // 4096)])
    contrast = luminance[len(luminance) * 9 // 10] - luminance[len(luminance) // 10]
    return contrast + pstdev(luminance)


def video_thumbnail(source, output):
    ffmpeg = os.environ.get('POWERPOINT_FFMPEG', 'ffmpeg')
    best_frame = None
    best_detail = -1
    for timestamp in ('4', '10', '20', '40', '1', '0'):
        frame = subprocess.run([ffmpeg, '-v', 'error', '-ss', timestamp, '-i', source,
                                '-map', '0:v:0', '-an', '-vf', 'scale=700:540:force_original_aspect_ratio=decrease',
                                '-frames:v', '1', '-q:v', '4', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-'],
                               capture_output=True, timeout=30)
        if frame.returncode or not frame.stdout:
            continue
        detail = image_detail(fitz.Pixmap(frame.stdout))
        if detail > best_detail:
            best_frame, best_detail = frame.stdout, detail
        if detail > 30:
            break
    if best_frame is None:
        raise ValueError(f'Could not extract a thumbnail from {source}')
    return save_asset(output, 'pictures', '.jpg', best_frame)


def position_texture_videos(media):
    videos = sorted((clip for clip in media if clip['type'] == 'video'), key=lambda clip: clip['box'][1])
    for clip, y in zip(videos, (102, 320)):
        clip['box'] = [420 / 7.2, y / 5.4, 257 / 7.2, 144.5 / 5.4]
    return videos


def add_video_thumbnails(svg, media, output, thumbnails):
    videos = [item for item in media if item['type'] == 'video']
    if not videos:
        return svg
    root = ET.fromstring(svg)
    width, height = map(float, root.get('viewBox').split()[2:])
    pictures = []

    def collect(node, transform):
        if tag(node) in {'defs', 'mask', 'clipPath'}:
            return
        matrix = re.fullmatch(r'matrix\(([^)]+)\)', node.get('transform', ''))
        if matrix:
            transform = fitz.Matrix(*map(float, re.split(r'[ ,]+', matrix[1].strip()))) * transform
        if tag(node) == 'image':
            href = node.get('{http://www.w3.org/1999/xlink}href', node.get('href', ''))
            if href.startswith('./class-powerpoints/pictures/'):
                x, y = (float(node.get(axis, '0')) for axis in ('x', 'y'))
                bounds = fitz.Rect(x, y, x + float(node.get('width')), y + float(node.get('height')))
                pictures.append((bounds * transform, href.removeprefix('./class-powerpoints/')))
        for child in node:
            collect(child, transform)

    collect(root, fitz.Identity)
    additions = []
    for video in videos:
        x, y, w, h = (value * dimension / 100 for value, dimension in
                      zip(video['box'], (width, height, width, height)))
        bounds = fitz.Rect(x, y, x + w, y + h)
        if any(abs(picture & bounds) >= w * h * .85
               and image_detail(fitz.Pixmap(str(output / asset))) > 30 for picture, asset in pictures):
            continue
        file = video['file']
        if file not in thumbnails:
            thumbnails[file] = video_thumbnail(output / file, output)
        additions.append(f'<image x="{x:.3f}" y="{y:.3f}" width="{w:.3f}" height="{h:.3f}" '
                         f'preserveAspectRatio="xMidYMid meet" xlink:href="./class-powerpoints/{thumbnails[file]}"/>')
    if additions:
        end = svg.rindex('</svg>')
        return svg[:end] + '\n'.join(additions) + '\n' + svg[end:]
    return svg


def transcode_audio(extension, data, program=None):
    with TemporaryDirectory(prefix='mlh-ppt-audio-') as directory:
        work = Path(directory)
        source = work / ('input' + extension)
        destination = work / 'output.m4a'
        source.write_bytes(data)
        if extension == '.mid':
            cache = os.environ.get('POWERPOINT_MIDI_CACHE')
            cached = Path(cache) / (hashlib.sha256(data).hexdigest()[:32]+'.m4a') if cache else None
            if program is None and cached and cached.is_file():
                return '.m4a', cached.read_bytes()
            renderer = os.environ.get('POWERPOINT_MIDI_RENDERER')
            if not renderer:
                raise RuntimeError('Set POWERPOINT_MIDI_RENDERER to render the source MIDI recordings.')
            waveform = work / 'source.wav'
            arguments = [str(program)] if program is not None else []
            subprocess.run([renderer, source, waveform, *arguments], check=True, capture_output=True)
            source = waveform
        subprocess.run([os.environ.get('POWERPOINT_FFMPEG','ffmpeg'), '-v', 'error', '-i', source,
                        '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', destination],
                       check=True, capture_output=True)
        return '.m4a', destination.read_bytes()


def piano_progression(output, progression):
    """Render the piano demonstration indicated by the source speaker notes."""
    roots = {'C': 48, 'D': 50, 'E': 52, 'F': 53, 'G': 55, 'A': 57, 'Bb': 58}
    track = bytearray(b'\x00\xff\x51\x03\x09\x27\xc0')  # 100 beats per minute
    for chord in progression.split() * 2:
        minor = chord.endswith('m')
        root = roots[chord.removesuffix('m')]
        notes = (root - 12, root, root + (3 if minor else 4), root + 7)
        for index, note in enumerate(notes):
            track.extend((30 if index == 0 else 0, 0x90, note, 76 if index == 0 else 66))
        for index, note in enumerate(notes):
            # 90 ticks at 48 ticks per beat, with a small gap before the next chord.
            track.extend((90 if index == 0 else 0, 0x80, note, 0))
    track.extend(b'\x00\xff\x2f\x00')
    midi = struct.pack('>4sIHHH4sI', b'MThd', 6, 0, 1, 48, b'MTrk', len(track)) + track
    extension, audio = transcode_audio('.mid', midi, program=0)
    return save_asset(output, 'media', extension, audio)


def stripped_deck(source, destination):
    with ZipFile(source) as before, ZipFile(destination, 'w', ZIP_DEFLATED, compresslevel=2) as after:
        for entry in before.infolist():
            name = entry.filename
            if name.startswith('ppt/media/') and Path(name).suffix.lower() in AUDIO | VIDEO:
                continue
            data = before.read(entry)
            if name.startswith('ppt/') and name.endswith('.xml'):
                # Impress's fallback for this unavailable font can lose glyphs in the PDF text layer.
                data = data.replace(b'typeface="Neue Haas Grotesk Text Pro"', b'typeface="Arial"')
            if re.fullmatch(r'ppt/slides/slide\d+\.xml', name):
                # Audio icons are recreated as Hub controls, while video stills stay in place.
                data = re.sub(rb'<p:pic(?:\s[^>]*)?>.*?</p:pic>',
                              lambda match: b'' if b'<a:audioFile' in match[0] else match[0], data, flags=re.S)
                # Preserve the exact source XML prefixes and namespace declarations.
                data = re.sub(rb'<(?:a:audioFile|a:videoFile|a:quickTimeFile|p14:media)\b[^>]*(?:/>|>.*?</(?:a:audioFile|a:videoFile|a:quickTimeFile|p14:media)>)', b'', data, flags=re.S)
                data = re.sub(rb'<p:timing\b.*?</p:timing>', b'', data, flags=re.S)
            elif name.endswith('.rels'):
                data = re.sub(rb'<Relationship\b[^>]*\bTarget="[^"]+\.(?:m4a|mp3|wav|ogg|mid|mp4|mov|m4v)"[^>]*/>', b'', data, flags=re.I)
            after.writestr(name, data)


def question_text(slide):
    return [line for box, lines in slide['text'] for line in lines if not line.isdecimal()]


def table_fields(before, after):
    fields = []
    if len(before['tables']) != len(after['tables']):
        return []
    for (box, cols, rows, old), (_, _, _, new) in zip(before['tables'], after['tables']):
        if not box or len(old) != len(new) or not cols or not rows:
            continue
        if any(len(a) != len(b) for a, b in zip(old, new)):
            continue
        filled = []
        valid = True
        for r, (a, b) in enumerate(zip(old,new)):
            for c, (prior, answer) in enumerate(zip(a,b)):
                if prior == answer:
                    continue
                if (prior and not re.fullmatch(r'[\W_]+',prior)) or not answer or len(answer) > 145 or c >= len(cols):
                    valid = False
                    break
                x,y,w,h=box
                field_box = [x+w*sum(cols[:c])/sum(cols), y+h*sum(rows[:r])/sum(rows),
                             w*cols[c]/sum(cols),h*rows[r]/sum(rows)]
                column = old[0][c] if c < len(old[0]) else ''
                row = a[0] if c and a[0].isdigit() else str(r+1)
                label = f'Example {row}, {column}' if column else f'Answer {len(filled)+1}'
                filled.append({'answer': answer, 'label': label, 'box': [round(v,3) for v in field_box]})
        if valid:
            fields.extend(filled)
    return fields


def comparison_grid(before, after, title):
    """Fit the complete printed comparison grid and its checkbox controls on one slide."""
    (_, _, _, source), = before['tables']
    (_, _, _, key), = after['tables']
    rows = source[1:-1]
    options = [row[1] for row in rows]
    if [row[:2] for row in key[1:-1]] != [row[:2] for row in rows]:
        raise ValueError('The comparison grid and answer key have different concepts')
    columns = (7, 95, 237, 358, 479, 600)
    header, top = 72, 102
    row_height = min(18.7, 400 / len(rows))
    bottom = top + len(rows) * row_height
    art = ['<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540">',
           '<rect width="720" height="540" fill="#fff"/>']

    def label(x, y, value, size=14, style=''):
        art.append(f'<text x="{x}" y="{y}" font-size="{size}" {style}>{escape(value)}</text>')

    def line(x, y, x2, y2):
        art.append(f'<line x1="{x}" y1="{y}" x2="{x2}" y2="{y2}" stroke="#57534e" stroke-width=".7"/>')

    label(43.2, 59.2, title, 40, 'font-weight="bold" fill="#8064a2"')
    label(662, 82, 'Excerpt 1', 18, 'font-weight="bold" text-anchor="middle"')
    label(662, 176, 'Excerpt 2', 18, 'font-weight="bold" text-anchor="middle"')
    categories = [(index, row[0]) for index, row in enumerate(rows) if row[0]]
    for group, (first, name) in enumerate(categories):
        end = categories[group + 1][0] if group + 1 < len(categories) else len(rows)
        y = top + first * row_height
        height = (end - first) * row_height
        fill = '#f1f0ef' if group % 2 == 0 else '#fff'
        art.append(f'<rect x="{columns[0]}" y="{y}" width="{columns[-1]-columns[0]}" height="{height}" fill="{fill}"/>')
        label(columns[0] + 8, y + height / 2 + 5, name, 13, 'font-weight="bold"')
        line(columns[0], y, columns[-1], y)
    for index, concept in enumerate(options):
        y = top + index * row_height
        label(columns[1] + 8, y + 14, concept)
        line(columns[1], y, columns[-1], y)
    for index, x in enumerate(columns):
        line(x, header if index >= 2 else top, x, bottom + (23 if index >= 2 else 0))
    line(columns[2], header, columns[-1], header)
    line(columns[0], bottom, columns[-1], bottom)
    line(columns[2], bottom + 23, columns[-1], bottom + 23)
    if source[0][1]:
        label(columns[1] + 8, header + 21, source[0][1], 14, 'font-weight="bold"')
    fields = []
    for index, title in enumerate(source[0][2:], 2):
        x = (columns[index] + columns[index + 1]) / 2
        answers = [row[1] for row in key[1:-1] if row[index] == '✓']
        if len(answers) != int(source[-1][index].split()[0]):
            raise ValueError(f'Unexpected number of marks for {title}')
        centered = 'font-weight="bold" text-anchor="middle"'
        label(x, header + 21, title, 10 if len(title) > 18 else 14, centered)
        label(x, bottom + 16, source[-1][index], 12, centered)
        boxes = []
        for row in range(len(rows)):
            y = top + row * row_height
            art.append(f'<rect x="{x-7}" y="{y+(row_height-14)/2}" width="14" height="14" fill="#fff" stroke="#78716c" stroke-width=".8"/>')
            boxes.append([x / 7.2 - 2.1, (y + .5) / 5.4, 4.2, (row_height - 1) / 5.4])
        fields.append({'label': title, 'answer': ', '.join(answers), 'options': options,
                       'optionBoxes': boxes, 'maxChoices': len(answers), 'squareBoxes': True})
    return '\n'.join([*art, '</svg>']), fields


def concept_overview_artwork(slide):
    """Render the source overview's concept cells without its tick columns."""
    (_, _, _, source), = slide['tables']
    if any(len(row) not in {5, 6, 7} or any(row[1::2]) or any(row[6:]) for row in source):
        raise ValueError(f'Unexpected concept overview columns on slide {slide["id"]}')
    rows = [row[:6:2] for row in source]
    section = ''
    if not any(rows[0][1:]):
        section = rows.pop(0)[0]
    columns = [
        [(wrap(value, width=27, break_long_words=False, break_on_hyphens=False),
          index == 0 or row[:2] == ['Texture/structure/form', 'Timbre'])
         for index, row in enumerate(rows) if (value := row[column])]
        for column in range(3)
    ]

    top = 112 if section else 84
    header_height = 27
    line_height = 17
    body_height = min(42, min(
        (522 - top - header_height * sum(heading for _, heading in column)
         - line_height * sum(len(lines) - 1 for lines, heading in column if not heading))
        / max(1, sum(not heading for _, heading in column))
        for column in columns
    ))
    artwork = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 540">',
        '<rect width="720" height="540" fill="#fff"/>',
        '<text x="43.2" y="59.2" font-size="40" font-weight="bold">Concept Overview</text>',
    ]
    if section:
        artwork.append(f'<text x="43.2" y="94" font-size="21" font-weight="bold">{escape(section)}</text>')
    for index, column in enumerate(columns):
        x = 42 + 212 * index
        y = top
        for lines, heading in column:
            height = header_height if heading else body_height + (len(lines) - 1) * line_height
            fill = '#e7e5e4' if heading else '#fff'
            weight = 'bold' if heading else 'normal'
            artwork.append(f'<rect x="{x}" y="{y:.3f}" width="212" height="{height:.3f}" '
                           f'fill="{fill}" stroke="#a8a29e" stroke-width=".6"/>')
            baseline = y + (height - (len(lines) - 1) * line_height) / 2 + 5
            for line, value in enumerate(lines):
                artwork.append(f'<text x="{x + 9}" y="{baseline + line * line_height:.3f}" '
                               f'font-size="15" font-weight="{weight}">{escape(value)}</text>')
            y += height
    return '\n'.join([*artwork, '</svg>'])


def strip_answer_mark(value):
    return re.sub(r'\s*[–—:\-]?\s*(?:the\s+)?answers?\s*$', '', value, flags=re.I).strip().casefold()


def choice_near_tick(slide, box):
    x, y, width, height = box
    cx, cy = x+width/2, y+height/2
    for table_box, columns, rows, cells in slide['tables']:
        if not table_box:
            continue
        left, top, w, h = table_box
        row = next((i for i in range(len(rows))
                    if top+h*sum(rows[:i])/sum(rows) <= cy <= top+h*sum(rows[:i+1])/sum(rows)), None)
        column = next((i for i in range(len(columns))
                       if left+w*sum(columns[:i])/sum(columns)<=cx<=left+w*sum(columns[:i+1])/sum(columns)), None)
        if row is not None and column is not None and column+1 < len(cells[row]):
            answer = cells[row][column + 1]
            if answer and not cells[row][column] and not QUESTION.search(answer):
                return answer
    right = [(b[0]-x, lines[0]) for b,lines in slide['text'] if b and len(lines)==1
             and 0 <= b[0]-x <= 17 and abs(b[1]+b[3]/2-cy)<3 and not QUESTION.search(lines[0])]
    return min(right,default=(0,None))[1]


def shape_fields(before, after):
    original = Counter(strip_answer_mark(line) for line in question_text(before))
    newer = Counter(strip_answer_mark(line) for line in question_text(after))
    shared = sum((original & newer).values())
    explicit = bool(re.search(r'\banswers?\b', ' '.join(question_text(after)),re.I))
    if (not explicit and (len(original) < 2 or shared != sum(original.values()))) or (explicit and shared == 0):
        return []
    # Compare shapes first so the same answer can occur in a choice list or on multiple rows.
    existing = Counter(tuple(strip_answer_mark(line) for line in lines) for _,lines in before['text'])
    fields = []
    unresolved_ticks = 0
    for box, lines in after['text']:
        key = tuple(strip_answer_mark(line) for line in lines)
        if existing[key]:
            existing[key] -= 1
            continue
        if not box or any(re.search(r'\banswers?\b',line,re.I) for line in lines):
            continue
        valid = [line for line in lines if line and not line.isdecimal()
                 and not re.fullmatch(r'[_\s.]+',line) and len(line) <= 72 and not QUESTION.search(line)
                 and not re.search(r'\b(?:not expected|you should|in your exam)\b',line,re.I)]
        if not valid:
            continue
        if len(valid)==1 and valid[0] in {'✓','✔','☑','√'}:
            answer = choice_near_tick(before,box)
            if not answer:
                unresolved_ticks += 1
                continue
            fields.append({'answer':answer, 'box':None})
            continue
        if len(valid)>16 or (len(valid)!=len(lines) and len(lines)>1):
            continue
        x,y,w,h=box
        # Listening-exercise keys frequently put each answer on one paragraph in a single shape.
        for index, answer in enumerate(valid):
            bounds=[x,y+h*index/len(valid),w,h/len(valid)]
            fields.append({'answer':answer,'box':[round(v,3) for v in bounds]})
    if not fields or len(fields)>24 or unresolved_ticks:
        return []
    for index, field in enumerate(fields,1):
        field['label']=f'Answer {index}'
    return fields


def adjacent_answers(slides, assigned, reserved_keys):
    pairs = {key: slide['id'] for key, slide in assigned.items()}
    used = set(pairs.values())
    for index, after in enumerate(slides):
        if not index or after['hidden'] or after['id'] in pairs or after['id'] in reserved_keys:
            continue
        after_text = question_text(after)
        explicit = bool(re.search(r'\banswers?\b',' '.join(after_text),re.I))
        after_media = {asset['file'] for asset in after['media']}
        possible = []
        for distance in range(1,min(index,12)+1):
            before = slides[index-distance]
            if before['hidden'] or before['id'] in used or before['id'] in pairs or before['id'] in reserved_keys:
                continue
            bt=question_text(before)
            if not QUESTION.search(' '.join(bt)) or re.search(r'\banswers?\b',' '.join(bt),re.I):
                continue
            before_media={asset['file'] for asset in before['media']}
            common = set(map(strip_answer_mark,bt)) & set(map(strip_answer_mark,after_text))
            if distance>1 and (not explicit or not after_media or before_media != after_media):
                continue
            if not common and (not after_media or before_media!=after_media):
                continue
            if after_media and not after_media<=before_media:
                continue
            fields = table_fields(before, after) or shape_fields(before, after)
            if fields:
                possible.append((bool(after_media and before_media==after_media), len(common), -distance,before,fields))
        if possible:
            _,_,_,before,fields = max(possible,key=lambda item:item[:3])
            before['questions'] = fields
            pairs[after['id']] = before['id']
            used.add(before['id'])
    return pairs


def listening_quiz_order(slides):
    """Pair the consecutive question and answer runs of a listening quiz by order."""
    records, reviews = {}, {}
    cursor = 0
    while cursor < len(slides):
        if not re.search(r'listening quiz\s*$',slides[cursor]['title'],re.I):
            cursor += 1
            continue
        start = cursor
        while cursor < len(slides) and re.search(r'listening quiz\s*$', slides[cursor]['title'], re.I):
            cursor += 1
        answer_start = cursor
        while cursor < len(slides) and re.search(r'listening quiz\s*[-–—:]?\s*answers?\s*$', slides[cursor]['title'], re.I):
            cursor += 1
        before, after = slides[start:answer_start], slides[answer_start:cursor]
        if len(before) != len(after):
            continue
        for question, answer in zip(before,after):
            if question['hidden'] or answer['hidden']:
                continue
            records[answer['id']] = question
            fields = table_fields(question, answer) or shape_fields(question, answer)
            if fields:
                question['questions'] = fields
            else:
                question['questions'] = [{'label':'Your answers','box':None}]
                reviews[answer['id']] = question
    return records, reviews


def review_responses(slides, pairs, reserved_keys):
    """Reuse the original answer panel where a graphic answer key cannot be graded reliably."""
    used = set(pairs.values())
    reviews = {}
    for index, after in enumerate(slides):
        if after['id'] in pairs or after['id'] in reserved_keys or after['hidden'] or not re.search(r'\banswers?\s*$', after['title'], re.I):
            continue
        after_media = {item['file'] for item in after['media']}
        root_title = strip_answer_mark(after['title'])
        options = []
        for distance in range(1,min(index,14)+1):
            before=slides[index-distance]
            if before['id'] in used or before['id'] in pairs or before['id'] in reserved_keys or before['hidden'] or not before['title']:
                continue
            if re.search(r'\banswers?\s*$', before['title'],re.I):
                continue
            before_media = {item['file'] for item in before['media']}
            title = strip_answer_mark(before['title'])
            same_title = root_title == title or (title.endswith(root_title) and ('quiz' in root_title or 'question' in root_title))
            same_media = bool(after_media) and after_media == before_media
            if (same_media and (same_title or QUESTION.search(title))) or (same_title and distance == 1):
                options.append((int(same_title)+int(same_media),-distance,before))
        if not options:
            continue
        _,_,before=max(options,key=lambda candidate:candidate[:2])
        before['questions']=[{'label':'Your answers','box':None}]
        reviews[after['id']]=before
        pairs[after['id']]=before['id']
        used.add(before['id'])
    return reviews


def qs_text(value):
    return re.sub(r'\bSQA\b', 'QS', value, flags=re.I)


NUMBERED_LISTENING_EXERCISE = re.compile(
    r'\s*Listening\s+Exercise\s+\d+(?:\s*\(cont\.\))?\s*', re.I)


def listening_exercise_title(value):
    return 'Listening Exercise' if NUMBERED_LISTENING_EXERCISE.fullmatch(value) else value


def update_listening_exercise_artwork(svg):
    return re.sub(r'(<(?:text|tspan)\b[^>]*>)([^<]*)(?=</(?:text|tspan)>)',
                  lambda match: match[1] + listening_exercise_title(match[2]), svg)


def update_slide_branding(svg):
    def remove_artwork(match):
        tag = match[0]
        asset = re.search(r'\bhref="[^"]*/pictures/([^"]+)"', tag)
        return '' if asset and asset[1] in REMOVED_SLIDE_ARTWORK else tag

    def update_span(match):
        return match[1] + qs_text(match[2]) + '</tspan>'

    svg = re.sub(r'<image\b[^>]*?(?:/>|></image>)', remove_artwork, svg)
    return re.sub(r'(<tspan\b[^>]*>)([^<]*)</tspan>', update_span, svg)


def remove_learning_intention_footer(svg):
    return re.sub(
        r'<text\b[^>]*>\s*<tspan\b[^>]*>\s*'
        r'(?:LI\s*:|To develop understanding of exam style questions\.)'
        r'\s*</tspan>\s*</text>\s*', '', svg, flags=re.I)


def update_deck_branding(deck):
    def correct_label(value):
        return correct_source_spelling(qs_text(value), deck['id'])

    deck['title'] = correct_label(deck['title'])
    for section in deck['sections']:
        section['title'] = listening_exercise_title(correct_label(section['title']))
    for slide in deck['slides']:
        slide['title'] = listening_exercise_title(correct_label(slide['title']))
        for field in slide.get('questions', []):
            for key in ('label', 'answer'):
                if key in field:
                    field[key] = correct_label(field[key])
    return deck


def align_rhythm_examples(svg):
    """Align the three markers with their beat rows."""
    svg = svg.replace('y="-120.387" x="44.022 61.815668">4 </tspan>',
                      'y="-158.825" x="668.363 686.157">4 </tspan>')
    marker_offsets = {
        'M93.487 205.455H76.479V239.443': 37.564,
        'M76.479 160.98 93.487 191.509': 38.925,
        'M93.487 113.102H76.479V147.09': 40.229,
    }
    for path_start, offset in marker_offsets.items():
        pattern = r'(<path transform="matrix\(1,0,0,-1,0,)540(\)"[^>]*\bd="' + re.escape(path_start) + ')'
        svg = re.sub(pattern, lambda match: match[1] + f'{540-offset:.3f}' + match[2], svg)
    return svg


def fit_rough_work_notes(svg):
    """Position the National 5 example notes inside the source table's three rows."""
    rows = (
        (180, ('Syncopation', 'Simple Time – 4/4', 'Allegro', 'Accelerando?')),
        (275, ('Trumpet', 'Cello', 'Percussion', 'Drum roll')),
        (381, ('Piano', 'Forte', 'Crescendo')),
    )
    expected = ''.join(line for _, lines in rows for line in lines)
    text_runs = list(re.finditer(r'<text\b[^>]*>\s*<tspan\b[^>]*>([^<]*)</tspan>\s*</text>', svg))
    start = next(index for index, run in enumerate(text_runs) if run[1] == 'Syncopation')
    actual = ''
    for run in text_runs[start:]:
        actual += unescape(run[1])
        if not expected.startswith(actual):
            raise ValueError('Unexpected notes on the National 5 rough-work example')
        if actual == expected:
            break
    if actual != expected:
        raise ValueError('Missing notes on the National 5 rough-work example')
    notes = '\n'.join(
        f'<text x="261" y="{baseline + 20 * index}" font-size="18" font-weight="bold">{escape(line)}</text>'
        for baseline, lines in rows for index, line in enumerate(lines)
    )
    return svg[:text_runs[start].start()] + notes + svg[run.end():]


def fit_final_answer_example(svg, bullet_points, baroque=False):
    """Keep the reviewed marking and place each line above its original writing rule."""
    def emphasis(value, red=False):
        colour = ' fill="#ff0000"' if red else ''
        return f'<tspan font-weight="bold"{colour}>{escape(value)}</tspan>'

    allegro = emphasis('allegro (✓ 1)')
    simple_time = emphasis('simple time with 4 beats in a bar (✓ 2)')
    piano = emphasis('piano (✓ 3)')
    crescendo = emphasis('crescendo (✓ 4)')
    accelerando = emphasis('accelerando (X)', red=True)
    trumpet = emphasis('trumpet (✓ 5)')
    drum_roll = emphasis('drum roll (✓)', red=True)
    if baroque:
        marked_answers = (
            ('allegro (X)', False),
            ('compound time (✓ 1)', True),
            ('accelerando (X)', False),
            ('major tonality (✓ 2)', True),
            ('ornaments (✓ 3)', True),
            ('modulation (✓)', False),
            ('trumpet (✓ 4)', True),
            ('cello (✓ 5)', True),
            ('drum roll (✓)', False),
        )
        lines = []
        for answer, credited in marked_answers:
            colour = '#00b050' if credited else '#ff0000'
            lines.append(f'<tspan font-weight="bold" fill="{colour}">•  {escape(answer)}</tspan>')
    elif bullet_points:
        lines = [allegro, simple_time, piano, crescendo, accelerando + '.', trumpet, drum_roll]
        lines = ['•  ' + line for line in lines]
    else:
        lines = [
            'This piece of music has an ' + allegro + ' tempo',
            'and is in ' + simple_time + '.',
            'The piece starts off with a ' + piano + ' dynamic',
            'and features a ' + crescendo + ' near the end',
            'along with an ' + accelerando + '. There is a',
            trumpet + ' playing the main melody and a',
            drum_roll + ' is featured.',
        ]
    runs = list(re.finditer(r'<text\b[^>]*>\s*<tspan\b[^>]*\by="(-[\d.]+)"[^>]*>[^<]*</tspan>\s*</text>', svg))
    body = [run for run in runs if -400 < float(run[1]) < -50]
    if not body or 'accelerando' not in svg[body[0].start():body[-1].end()]:
        raise ValueError('Missing text on the final-answer example')
    spacing = 35.4 if bullet_points else 36
    answer = '\n'.join(
        f'<text x="94" y="{152 + spacing * index:g}" font-size="24" xml:space="preserve">{line}</text>'
        for index, line in enumerate(lines)
    )
    if bullet_points:
        heading = next((run for run in runs if 'Example final answer (bullet points)' in run[0]), None)
        if heading and heading.start() > body[-1].end():
            return (svg[:body[0].start()] + heading[0] + '\n' + answer
                    + svg[body[-1].end():heading.start()] + svg[heading.end():])
    return svg[:body[0].start()] + answer + svg[body[-1].end():]


def fit_renaissance_overview(svg):
    """Give the final paragraph and the two artworks separate columns."""
    runs = list(re.finditer(r'<text\b[^>]*>\s*<tspan\b[^>]*>([^<]*)</tspan>\s*</text>', svg))
    first = next(run for run in runs if run[1] == 'From ')
    last = next(run for run in runs if run[1].endswith('perception of the world.'))
    paragraphs = (
        (116, ('From <tspan font-weight="bold">1450 to 1600</tspan>, Europe experienced a period',
               'of exploration in art, music, science, and learning.')),
        (188, ('This era, known as the Renaissance, was a time of',
               '<tspan font-weight="bold">rebirth</tspan>, drawing inspiration from ancient Greek',
               'and Roman cultures.')),
        (296, ('Artists created more realistic',
               'paintings, musicians wrote richer',
               'harmonies, and inventors made',
               'groundbreaking discoveries. The',
               'Renaissance fostered creativity',
               'and curiosity, transforming',
               'people’s perception of the world.')),
    )
    body = '\n'.join(
        f'<text x="44" y="{baseline + index * 32}" font-size="30" xml:space="preserve">{line}</text>'
        for baseline, lines in paragraphs for index, line in enumerate(lines)
    )
    svg = svg[:first.start()] + body + svg[last.end():]
    for original, revised in ((',626.485,392.003)"', ',626.485,340.57)"'),
                              (',488.608,444.784)"', ',505,393.36)"')):
        if svg.count(original) != 2:
            raise ValueError('The Renaissance artwork and its transparency mask must move together')
        svg = svg.replace(original, revised)
    return svg


def repair_slide_overlaps(svg, slide_key):
    fix = OVERLAP_FIXES.get(slide_key, {})
    if fills := fix.get('blackTextFills'):
        svg = re.sub(r'(<(?:text|tspan)\b[^>]*?\sfill=")([^"]+)(")',
                     lambda match: match[1] + ('#000000' if match[2] in fills else match[2]) + match[3],
                     svg)
    for original, replacement in fix.get('transforms', {}).items():
        if f'matrix({original})' not in svg:
            raise ValueError(f'{slide_key}: illustration transform did not match the source')
        svg = svg.replace(f'matrix({original})', f'matrix({replacement})')
    for original, replacement in fix.get('pathData', {}).items():
        if f'd="{original}"' not in svg:
            raise ValueError(f'{slide_key}: illustration path did not match the source')
        svg = svg.replace(f'd="{original}"', f'd="{replacement}"')
    for first, last, lines in fix.get('text', []):
        runs = list(re.finditer(r'<text\b[^>]*>\s*<tspan\b[^>]*>([^<]*)</tspan>\s*</text>', svg))
        start = next(index for index, run in enumerate(runs) if unescape(run[1]).strip() == first)
        end = next(index for index in range(start, len(runs)) if unescape(runs[index][1]).strip() == last)
        replacement = []
        for x, y, size, text, attributes in lines:
            style = ''.join(f' {name}="{escape(value, quote=True)}"' for name, value in attributes.items())
            replacement.append(f'<text x="{x}" y="{y}" font-size="{size}"{style}>{text}</text>')
        svg = svg[:runs[start].start()] + '\n'.join(replacement) + svg[runs[end].end():]
    return svg


def fit_dynamics_slide():
    rows = (
        ('Fortissimo', '\uE52F', 'Very loud', 'N5'),
        ('Forte', '\uE522', 'Loud', 'N3'),
        ('Mezzo forte', '\uE52D', 'Moderately loud', 'N4'),
        ('Mezzo piano', '\uE52C', 'Moderately quiet', 'N4'),
        ('Piano', '\uE520', 'Quiet', 'N3'),
        ('Pianissimo', '\uE52B', 'Very quiet', 'N5'),
        ('Crescendo', 'crescendo', 'Gradually get louder', 'N3'),
        ('Diminuendo', 'diminuendo', 'Gradually get quieter', 'N3'),
    )
    artwork = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540">',
        '<text x="43.2" y="59.187" font-size="40" font-weight="700">Dynamics</text>',
        '<text x="44.022" y="99" font-size="23">Dynamics is the word for volume.</text>',
    ]
    for index, (term, symbol, meaning, level) in enumerate(rows):
        y = 145 + index * 48
        artwork.append(f'<text x="44.022" y="{y}" font-size="24" font-weight="700">{term}</text>')
        if symbol in ('crescendo', 'diminuendo'):
            x1, x2 = (282, 340) if symbol == 'crescendo' else (340, 282)
            artwork.append(f'<path d="M{x2} {y-16} L{x1} {y-7} L{x2} {y+2}" '
                           'fill="none" stroke="currentColor" stroke-width="1.8"/>')
        else:
            artwork.append(f'<text class="pp-dynamic-symbol" x="311" y="{y-6}" '
                           f'aria-hidden="true">{symbol}</text>')
        artwork.append(f'<text x="372" y="{y}" font-size="23">{meaning}</text>')
        artwork.append(f'<text x="676" y="{y}" text-anchor="end" font-size="18">({level})</text>')
    return '\n'.join([*artwork, '</svg>\n'])


def fit_countertenor_paragraph(svg):
    runs = list(re.finditer(r'<text\b[^>]*>\s*<tspan\b[^>]*>([^<]*)</tspan>\s*</text>', svg))
    first = next(run for run in runs if run[1].startswith('In early music, higher voices'))
    last = next(run for run in runs if run[1].strip().endswith('evoked evil or corruption.'))
    lines = ('In early music, higher voices were',
             'associated with goodness and purity,',
             'while low, natural men’s voices',
             'evoked evil or corruption.')
    paragraph = '\n'.join(f'<text x="44.022" y="{232 + index * 38.438:.3f}" font-size="32.003">{line}</text>'
                          for index, line in enumerate(lines))
    return svg[:first.start()] + paragraph + svg[last.end():]


def align_baritone_label(svg):
    # Move the Baritone run into the same column as Tenor and Bass.
    return re.sub(r'(<text\b[^>]*transform="matrix\(1 0 -0 1 )0( 540\)"[^>]*><tspan\b[^>]*>Baritone</tspan></text>)',
                  r'\g<1>72\g<2>', svg)


def fit_period_quiz_prompt(svg):
    runs = list(re.finditer(r'<text\b[^>]*>\s*<tspan\b[^>]*>([^<]*)</tspan>\s*</text>', svg))
    first = next(run for run in runs if run[1] == 'For each excerpt of music:')
    last = next(run for run in runs if run[1] == 'music?')
    prompt = (
        '<text x="44" y="132" font-size="28">Select the musical period</text>\n'
        '<text x="44" y="166" font-size="28">for each excerpt.</text>'
    )
    return svg[:first.start()] + prompt + svg[last.end():]


def revise_classroom_instruction(artwork, slug, slide_id):
    instructions = {
        ('ah-renaissance-and-baroque-music', '890'): (
            'Take 2 mins to discuss what each concept sounds like with your shoulder partner.', ''),
        ('ah-renaissance-and-baroque-music', '897'): (
            'You will be assigned a part. Put your hand up when your instrument plays.', ''),
        ('ah-renaissance-and-baroque-music', '853'): (
            'In pairs, research one of the following instruments from the Renaissance period:',
            '<text x="44" y="140" font-size="30">Here are some of the instruments that were used:</text>'),
        ('n5-jazz-and-popular-music', '613'): ('We will revisit this effect later in this unit!', ''),
    }
    entry = instructions.get((slug, slide_id))
    if not entry:
        return artwork
    original, replacement = entry
    runs = list(re.finditer(r'<text\b[^>]*>\s*<tspan\b[^>]*>([^<]*)</tspan>\s*</text>', artwork))
    for index, start in enumerate(runs):
        if not clean(start[1]) or not original.startswith(clean(unescape(start[1]))):
            continue
        text = ''
        for end in runs[index:]:
            text += unescape(end[1])
            if clean(text) == original:
                return artwork[:start.start()] + replacement + artwork[end.end():]
            if not original.startswith(clean(text)):
                break
    raise ValueError(f'{slug} slide {slide_id}: classroom instruction did not match the source')


def save_slide_picture(output, extension, data):
    digest = hashlib.sha256(data).hexdigest()[:32]
    if boxes := SPELLCHECK_MARKS.get(digest):
        image = fitz.Pixmap(data)
        if image.colorspace != fitz.csRGB:
            image = fitz.Pixmap(fitz.csRGB, image)
        pixels = bytearray(image.samples)
        for left, top, right, bottom in boxes:
            for y in range(top, bottom):
                for x in range(left, right):
                    offset = y * image.stride + x * image.n
                    red, green, blue = pixels[offset:offset + 3]
                    if red > 85 and red - max(green, blue) >= 8:
                        # Neutralise the red ink while retaining dark portions of the lettering.
                        tone = 255 if red >= 140 else red
                        if image.alpha:
                            tone = min(tone, pixels[offset + 3])
                        pixels[offset:offset + 3] = bytes((tone, tone, tone))
        image = fitz.Pixmap(fitz.csRGB, image.width, image.height, bytes(pixels), image.alpha)
        data, extension = image.tobytes('png'), '.png'
    return save_asset(output, 'pictures', extension, data)


def svg_asset(page, output):
    svg = page.get_svg_image(text_as_path=False)
    if re.search(r'<(?:script|foreignObject|iframe)\b|\son[a-z]+=', svg, re.I):
        raise ValueError('Unexpected active content in slide SVG')
    def image(match):
        import base64
        extension = {'jpeg':'.jpg','png':'.png','webp':'.webp'}[match[1]]
        data=base64.b64decode(match[2])
        return './class-powerpoints/' + save_slide_picture(output, extension, data)
    svg=re.sub(r'data:image/(jpeg|png|webp);base64,([^"\']+)',image,svg)
    return remove_learning_intention_footer(update_slide_branding(svg))


def section_list(root, slides, source_ids, pairs):
    sections = []
    visible = {s['id'] for s in slides if not s['hidden'] and s['id'] not in pairs}
    for section in (x for x in root.iter() if tag(x)=='section'):
        targets = [source_ids.get(x.get('id')) for x in section.iter() if tag(x)=='sldId']
        first = next((target for target in targets if target in visible),None)
        if first:
            sections.append({'title':clean(section.get('name')), 'slide':first})
    if not sections:
        for slide in slides[:4]:
            for title, target in slide['links']:
                if target in visible and all(section['slide']!=target for section in sections):
                    sections.append({'title':title,'slide':target})
    if not sections:
        current = None
        for slide in slides:
            if slide['id'] not in visible:
                continue
            title = slide['title']
            if title != current and title and not QUESTION.search(title) and len(title)<75:
                sections.append({'title':title,'slide':slide['id']})
                current = title
    return sections


def set_chord_choices(question, pair, output):
    options = pair['chordChoices']
    answer = options[pair['correctRow'] - 1]
    question['questions'] = [{'label': 'Chord progression', 'answer': answer, 'options': options,
                              'optionBoxes': [[82.957, y, 3.146, 4.173] for y in (44.598, 61.769, 78.94)],
                              'squareBoxes': True, 'optionSeparator': ' – '}]
    question.pop('review', None)
    box = [44, 30.5, 12, 8]
    if pair.get('piano'):
        question['media'] = [{'type': 'audio', 'file': piano_progression(output, answer), 'box': box}]
    else:
        question['media'] = [{**clip, 'box': box} for clip in question['media']]


def set_boxed_choice(question, pair):
    question['questions'] = [pair['boxedChoice']]
    question.pop('review', None)
    question['media'] = [{**clip, 'box': pair['audioBox']} for clip in question['media']]


def apply_choice_controls(deck):
    slug = deck['id']
    quizzes = QUIZ_CHOICES.get(slug, {})
    banks = CHOICE_BANKS.get(slug, {})
    for slide in deck['slides']:
        if quiz := quizzes.get(slide['id']):
            slide['questions'] = quiz['fields']
            if not quiz.get('retainReview'):
                slide.pop('review', None)
                slide.pop('additionalReviews', None)
            if key := quiz.get('key'):
                deck.setdefault('slideRedirects', {})[key] = slide['id']
            if title := quiz.get('title'):
                slide['title'] = title
            if limit := quiz.get('clipLimit'):
                clips = sorted(slide['media'], key=lambda clip: clip['box'][1])
                if len(clips) < limit or any(clip['type'] != 'audio' for clip in clips):
                    raise ValueError(f'{slug} slide {slide["id"]}: expected at least {limit} audio clips')
                slide['media'] = clips[:limit]
            if audio_boxes := quiz.get('audioBoxes'):
                clips = sorted(slide['media'], key=lambda clip: clip['box'][1])
                if len(clips) != len(audio_boxes):
                    raise ValueError(f'{slug} slide {slide["id"]}: expected {len(audio_boxes)} listening clips')
                slide['media'] = [{**clip, 'box': box} for clip, box in zip(clips, audio_boxes)]
        if bank := banks.get(slide['id']):
            for index, answer in bank['answers'].items():
                field = slide['questions'][int(index)]
                field['options'] = bank['options']
                if answer.casefold() not in (option.strip().casefold() for option in field['answer'].split('/')):
                    field['answer'] = answer + ' / ' + field['answer']
        if layout := ANSWER_LAYOUTS.get(slug, {}).get(slide['id']):
            boxes = layout['boxes'] if isinstance(layout, dict) else layout
            fields = slide['questions']
            if len(boxes) != len(fields):
                raise ValueError(f'{slug} slide {slide["id"]}: answer layout does not match the fields')
            for field, box in zip(fields, boxes):
                field['box'] = box
            if isinstance(layout, dict):
                fields.extend(layout.get('extraFields', []))
    return deck


def fit_ornament_quiz_prompt(svg):
    runs = list(re.finditer(r'<text\b[^>]*>\s*<tspan\b[^>]*>([^<]*)</tspan>\s*</text>', svg))
    first = next(run for run in runs if run[1].startswith('For each excerpt of music'))
    last = next(run for run in runs if run[1].strip() == 'Trill')
    prompt = ('<text x="44" y="114" font-size="28">Choose the ornament</text>\n'
              '<text x="44" y="148" font-size="28">you hear in each excerpt.</text>')
    svg = svg[:first.start()] + prompt + svg[last.end():]
    return re.sub(r'<text\b[^>]*>\s*<tspan\b[^>]*>(?:[678]|\(2\))</tspan>\s*</text>\n?', '', svg)


def align_listening_quiz(deck, output):
    single_choice = ('Listen to this excerpt and tick <tspan font-weight="700">one</tspan> box',
                     'to describe what you hear.')
    two_choices = ('Tick <tspan font-weight="700">two</tspan> boxes to identify what you hear.',)
    elements_layouts = {
        '779': ((1, 118, single_choice, (202, 260, 318, 376)),),
        '780': ((2, 118, two_choices, (174, 222, 270)),
                (3, 374, ('Identify the <tspan font-weight="700">ornament</tspan> used by the trumpet.',), 397)),
        '270': ((4, 118, ('Select the chord sequence heard in this song.',
                          'You will hear the music twice, with a pause of',
                          '10 seconds between playings.'), (263, 334, 405)),),
        '781': ((5, 118, ('Listen to this excerpt and write the Italian',
                          'term for the change of tempo at the end.'), 204),
                (6, 338, ('Listen to this excerpt and identify the tonality.',), 374)),
        '782': ((7, 118, single_choice, (202, 260, 318, 376)),),
        '783': ((8, 118, two_choices, (174, 222, 270)),),
    }
    history_layouts = {
        '743': ((1, 118, two_choices, (174, 216, 258)),
                (2, 318, two_choices, (374, 416, 458))),
        '752': ((3, 118, ('Identify the style of music you hear.',), 146),
                (4, 290, two_choices, (346, 394, 442))),
        '753': ((5, 118, ('Identify the instrument playing the', 'accompaniment.'), 180),
                (6, 290, two_choices, (346, 394, 442))),
    }
    jazz_layouts = {
        '451': ((1, 158, ('Identify the <tspan font-weight="700">style of music</tspan> you hear.',), 184),
                (2, 334, ('Identify the <tspan font-weight="700">singing technique</tspan> you hear.',), 360)),
    }
    layouts = {
        'n5-elements-of-music': elements_layouts,
        'n5-history-of-music': history_layouts,
        'n5-jazz-and-popular-music': jazz_layouts,
    }[deck['id']]
    title = escape(deck['title'])
    heading = [f'<text x="43.2" y="57.6" font-size="36" font-weight="700">{title} Listening Quiz</text>']
    if deck['id'] == 'n5-jazz-and-popular-music':
        heading = [
            f'<text x="43.2" y="46.5" font-size="38" font-weight="700">{title}</text>',
            '<text x="43.2" y="94.5" font-size="38" font-weight="700">Listening Quiz</text>',
        ]

    def box(x, y, width, height):
        return [round(value * 100 / size, 3)
                for value, size in zip((x, y, width, height), (720, 540, 720, 540))]

    for slide in deck['slides']:
        if not (layout := layouts.get(slide['id'])):
            continue
        clips = sorted(slide['media'], key=lambda clip: clip['box'][1])
        if len(layout) != len(slide['questions']) or len(layout) != len(clips):
            raise ValueError(f"Listening quiz slide {slide['id']} has mismatched questions or audio")
        artwork = [
            '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540">',
            *heading,
        ]
        for (number, baseline, prompt, answer_rows), field, clip in zip(layout, slide['questions'], clips):
            artwork.append(f'<text x="43.2" y="{baseline}" font-size="29" font-weight="700">{number}</text>')
            for line, words in enumerate(prompt):
                artwork.append(f'<text x="116" y="{baseline + 36 * line}" font-size="28">{words}</text>')
            clip['box'] = box(68, baseline - 27, 43, 34)
            if 'options' not in field:
                field['label'] = f'Question {number}'
                field['box'] = box(116, answer_rows, 550, 38)
                continue
            field['squareBoxes'] = True
            field['optionBoxes'] = []
            columns = 2 if len(field['options']) == 6 else 1
            separator = field.get('optionSeparator')
            for index, option in enumerate(field['options']):
                row, column = divmod(index, columns)
                x = 116 + column * 277
                y = answer_rows[row]
                field['optionBoxes'].append(box(x, y - 22, 32, 32))
                if not separator:
                    artwork.append(f'<rect x="{x}" y="{y-22}" width="32" height="32" '
                                   'fill="none" stroke="#57534e"/>')
                label = separator.join(option.split()) if separator else option
                artwork.append(f'<text x="{x+45}" y="{y+3}" font-size="25">{escape(label)}</text>')
        (output / slide['src']).write_text('\n'.join([*artwork, '</svg>\n']), encoding='utf8')
    return deck


def add_question_boxes(artwork, quiz):
    """Adapt a scanned question whose printed answer area is now interactive."""
    def rectangle(box, style):
        x, y, width, height = (value * dimension / 100 for value, dimension in zip(box, (720, 540, 720, 540)))
        return f'<rect x="{x:.3f}" y="{y:.3f}" width="{width:.3f}" height="{height:.3f}" {style}/>'

    rectangles = [rectangle(box, 'fill="#fff"') for box in quiz['eraseBoxes']]
    if quiz.get('drawOptionBoxes', True):
        rectangles.extend(rectangle(box, 'fill="#fff" stroke="#57534e" stroke-width=".75"')
                          for field in quiz['fields'] for box in field.get('optionBoxes', []))
    label_size = quiz.get('artworkLabelSize', 16)
    labels = [f'<text x="{x}" y="{y}" font-size="{label_size}" font-weight="bold" text-anchor="middle">{escape(label)}</text>'
              for x, y, label in quiz.get('artworkLabels', [])]
    return artwork.replace('</svg>', '\n'.join([*rectangles, *labels]) + '\n</svg>', 1)


def remove_printed_answer_lines(artwork):
    # Retain the original character positions of any nearby words and punctuation.
    return re.sub(r'(<tspan\b[^>]*>)([^<]*)(</tspan>)',
                  lambda run: run[1] + re.sub(r'_{3,}', lambda line: ' ' * len(line[0]), run[2]) + run[3],
                  artwork)


def adapt_revision_deck(deck, output):
    if deck['id'] == 'n5-history-of-music':
        orchestra = next(slide for slide in deck['slides'] if slide['id'] == '368')
        clip, = orchestra['media']
        clip['box'][0] = 80.6
    if deck['id'] == 'n5-vocal-music':
        voice_ranges = next(slide for slide in deck['slides'] if slide['id'] == '266')
        for clip in voice_ranges['media']:
            clip['box'][0] = 42.5 if clip['box'][0] < 60 else 85.3
            clip['box'][1] = 57.68 if clip['box'][1] < 65 else 72.38
            clip['buttonWidth'] = 92
        voices = next(slide for slide in deck['slides'] if slide['id'] == '508')
        clips = sorted(voices['media'], key=lambda clip: clip['box'][0])
        for clip, left in zip(clips, (51.35, 87.65)):
            clip['box'][0] = left
            clip['buttonWidth'] = 72
    if deck['id'] == 'n5-elements-of-music':
        articulation = next(slide for slide in deck['slides'] if slide['id'] == '261')
        clips = sorted(articulation['media'], key=lambda clip: clip['box'][1])
        for clip, top in zip(clips, (16.5, 41.4, 73.45)):
            clip['box'][1] = top
    if deck['id'] == 'ah-renaissance-and-baroque-music':
        slides = {slide['id']: slide for slide in deck['slides']}
        slides['890']['title'] = 'Listening Exercise'
        recording, = slides['969']['media']
        with TemporaryDirectory(prefix='mlh-ppt-listening-') as directory:
            audio = Path(directory) / 'recording.m4a'
            subprocess.run([os.environ.get('POWERPOINT_FFMPEG', 'ffmpeg'), '-v', 'error',
                            '-i', output / recording['file'], '-map', '0:a:0', '-map_metadata', '-1',
                            '-c:a', 'copy', '-movflags', '+faststart', audio],
                           check=True, capture_output=True)
            file = save_asset(output, 'media', '.m4a', audio.read_bytes())
        slides['970']['media'].append({'type': 'audio', 'file': file, 'box': [79, 2.8, 12, 11.5]})
    omitted_slides = {
        'ah-renaissance-and-baroque-music': (
            ('969', '970'), ('924', '653'), ('925', '653'),
            ('936', '937'), ('977', '938'), ('980', '277'), ('349', '330'),
        ),
        'ah-classical-and-romantic-music': (('865', '737'),),
        'h-20th-century-music': (('843', '716'),),
    }
    for removed, destination in omitted_slides.get(deck['id'], ()):
        omit_slide(deck, removed, destination)
    return deck


def omit_slide(deck, removed, destination):
    deck['slides'] = [slide for slide in deck['slides'] if slide['id'] != removed]
    deck['sections'] = [section for section in deck['sections'] if section['slide'] != removed]
    redirects = deck.setdefault('slideRedirects', {})
    for source, target in list(redirects.items()):
        if target == removed:
            redirects[source] = destination
    redirects[removed] = destination


def apply_answer_pairs(deck, output):
    """Fold the source-checked answer pages that the automatic matcher missed."""
    slides = {slide['id']: slide for slide in deck['slides']}
    redirects = deck.setdefault('slideRedirects', {})
    for question_id, pair in REVIEWED_PAIRS.get(deck['id'], {}).items():
        question = slides[question_id]
        if all(redirects.get(key) == question_id for key in pair['keys']):
            continue
        keys = [slides[key] for key in pair['keys']]
        if pair.get('useKeyMedia') and not question['media']:
            question['media'] = keys[0]['media']
        if 'chordChoices' in pair:
            set_chord_choices(question, pair, output)
        elif 'boxedChoice' in pair:
            set_boxed_choice(question, pair)
        elif 'wordSelection' in pair:
            question['wordSelection'] = pair['wordSelection']
            question.pop('questions', None)
            question.pop('review', None)
        elif 'answers' in pair:
            clips = sorted((clip for clip in question['media'] if clip['type'] == 'audio'), key=lambda clip: clip['box'][1])
            if pair.get('clipRows') and len(clips) != len(pair['answers']):
                raise ValueError(f'{deck["id"]} slide {question_id}: expected one clip per answer')
            question['questions'] = []
            for index, answer in enumerate(pair['answers']):
                box = None
                if pair.get('clipRows'):
                    x, y, width, height = clips[index]['box']
                    left = x + width + 1.3
                    box = [round(left, 3), round(y + (height - 5.5)/2, 3), round(97 - left, 3), 5.5]
                question['questions'].append({'answer': answer, 'box': box, 'label': f'Answer {index+1}'})
            question['questions'].extend(pair.get('additionalQuestions', []))
        else:
            question.setdefault('questions', [{'label': 'Your answers', 'box': None}])
            prior = [question['review'], *question.get('additionalReviews', [])] if question.get('review') else []
            first, *rest = dict.fromkeys([*prior, *(key['src'] for key in keys)])
            question['review'] = first
            if rest:
                question['additionalReviews'] = rest
        redirects.update({key['id']: question_id for key in keys})
    deck['slides'] = [slide for slide in deck['slides'] if slide['id'] not in redirects]
    for section in deck['sections']:
        section['slide'] = redirects.get(section['slide'], section['slide'])
    if not redirects:
        deck.pop('slideRedirects')
    return deck


def fold_contents_pages(deck, source_slides):
    """Move contents jumps into the Hub menu before hiding the original page."""
    visible = {slide['id']: slide for slide in deck['slides']}
    redirects = deck.get('slideRedirects', {})
    removed = set()
    sections = {section['slide']: section for section in deck['sections']}
    for index, source in enumerate(source_slides):
        slide_id = source['id']
        if slide_id not in visible or visible[slide_id].get('media') or visible[slide_id].get('questions'):
            continue
        links = source['links']
        labels = {label.casefold() for label, _ in links}
        body = [line for _, lines in source['text'] for line in lines]
        is_contents = any(re.fullmatch(r'(?:table of )?contents', line, re.I) for line in body)
        is_linked_index = index < 4 and all(line.casefold() in labels or line == source['title'] or
            re.fullmatch(r'\d{4}\s*[-–—]\s*\d{4}', line) for line in body)
        if not (is_contents or is_linked_index):
            continue
        destinations = [(label, redirects.get(target, target)) for label, target in links]
        if len({target for _, target in destinations}) < 2 or any(target not in visible or target == slide_id
                for _, target in destinations):
            continue
        for label, target in destinations:
            if label.startswith('Chord Progressions') and visible[target]['title'].startswith('Chord Progressions'):
                label = visible[target]['title']
            sections[target] = {'title': label, 'slide': target}
        removed.add(slide_id)
    if not removed:
        return deck
    for index, slide in enumerate(deck['slides']):
        if slide['id'] in removed:
            next_slide = next((other['id'] for other in deck['slides'][index+1:] if other['id'] not in removed),
                next(other['id'] for other in deck['slides'] if other['id'] not in removed))
            redirects[slide['id']] = next_slide
    deck['slideRedirects'] = redirects
    deck['slides'] = [slide for slide in deck['slides'] if slide['id'] not in removed]
    deck['sections'] = [sections[slide['id']] for slide in deck['slides'] if slide['id'] in sections]
    return deck


def convert(path, output):
    level, title = (clean(item) for item in path.stem.split(' - ',1))
    level = {'N5':'N5','Higher':'H','Advanced Higher':'AH'}[level]
    slug=re.sub(r'[^a-z0-9]+','-',f'{level}-{title}'.lower()).strip('-')
    with ZipFile(path) as deck:
        root = ET.fromstring(deck.read('ppt/presentation.xml'))
        ids = root.findall('p:sldIdLst/p:sldId', NS)
        links = relationships(deck,'ppt/presentation.xml')
        paths = {links[node.get(RID+'id')]:node.get('id') for node in ids}
        slide_size=root.find('p:sldSz', NS)
        size=[float(slide_size.get(key)) for key in ('cx','cy')]
        slides=[read_slide(deck, part, name, size, output, paths) for part,name in paths.items()]
    comparisons = {}
    if slug == 'ah-renaissance-and-baroque-music':
        originals = {slide['id']: slide for slide in slides}
        for question, key, title in (
            ('321', '886', 'Listening Exercise'), ('330', '342', 'Practice Question 4'),
        ):
            art, fields = comparison_grid(originals[question], originals[key], title)
            comparisons[question] = (key, art, fields)
    reserved_keys = {key for pair in REVIEWED_PAIRS.get(slug, {}).values() for key in pair['keys']}
    assigned,reviews=listening_quiz_order(slides)
    pairs=adjacent_answers(slides, assigned, reserved_keys)
    reviews.update(review_responses(slides, pairs, reserved_keys))
    sections=section_list(root,slides,{node.get('id'):node.get('id') for node in ids},pairs)
    thumbnails = {}
    with TemporaryDirectory(prefix='mlh-pptx-') as t:
        work=Path(t)
        source=work/(slug+'.pptx')
        stripped_deck(path,source)
        result=subprocess.run(['soffice',f'-env:UserInstallation={(work/"lo").as_uri()}','--headless','--convert-to',
                               'pdf:impress_pdf_Export:{"ExportHiddenSlides":{"type":"boolean","value":"true"}}',
                               '--outdir',work,source],capture_output=True,timeout=320)
        pdf=work/(slug+'.pdf')
        if result.returncode or not pdf.is_file():
            raise RuntimeError(f'Could not render {path.name}: {result.stderr.decode(errors="replace")}')
        with fitz.open(pdf) as pages:
            rendered=slides if len(pages)==len(slides) else [slide for slide in slides if not slide['hidden']]
            if len(pages)!=len(rendered):
                raise RuntimeError(f'{path.name}: {len(pages)} exported pages for {len(slides)} source slides')
            for page,slide in zip(pages,rendered):
                if slide['hidden'] or (slide['id'] in pairs and slide['id'] not in reviews):
                    continue
                name=f'slides/{slug}-{slide["id"]}.svg'
                source_lines = [line for _, lines in slide['text'] for line in lines]
                source_lines.extend(cell for _, _, _, rows in slide['tables'] for row in rows for cell in row)
                artwork = correct_artwork_spelling(svg_asset(page, output), slug, source_lines)
                artwork = revise_classroom_instruction(artwork, slug, slide['id'])
                if slide['title'] == 'Concept Overview':
                    artwork = concept_overview_artwork(slide)
                if slide['id'] in comparisons:
                    artwork = comparisons[slide['id']][1]
                if slug == 'n5-elements-of-music' and slide['id'] == '650':
                    artwork = align_rhythm_examples(artwork)
                if slug == 'n5-elements-of-music' and slide['id'] == '268':
                    artwork = fit_rough_work_notes(artwork)
                if slug == 'n5-elements-of-music' and slide['id'] in {'769', '770'}:
                    artwork = fit_final_answer_example(artwork, bullet_points=slide['id'] == '770')
                if slug == 'h-baroque-and-early-music' and slide['id'] == '770':
                    artwork = fit_final_answer_example(artwork, bullet_points=True, baroque=True)
                if slug == 'n5-elements-of-music' and slide['id'] == '437':
                    artwork = fit_dynamics_slide()
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '852':
                    artwork = fit_renaissance_overview(artwork)
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '810':
                    artwork = fit_countertenor_paragraph(artwork)
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '811':
                    artwork = align_baritone_label(artwork)
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '952':
                    artwork = fit_period_quiz_prompt(artwork)
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '653':
                    artwork = fit_ornament_quiz_prompt(artwork)
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '970':
                    artwork = re.sub(r'_{2,}(?=</tspan>)', '', artwork)
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '417':
                    artwork = artwork.replace('>ft-$</tspan>', '>ft-</tspan>').replace('>$</tspan>', '>–</tspan>')
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '975':
                    artwork = relabel_baroque_timeline(artwork)
                artwork = update_listening_exercise_artwork(artwork)
                if slug == 'n5-vocal-music' and slide['id'] == '389':
                    position_texture_videos(slide['media'])
                artwork = add_video_thumbnails(artwork, slide['media'], output, thumbnails)
                artwork = repair_slide_overlaps(artwork, Path(name).stem)
                quiz = QUIZ_CHOICES.get(slug, {}).get(slide['id'])
                if quiz and 'eraseBoxes' in quiz:
                    artwork = add_question_boxes(artwork, quiz)
                layout = ANSWER_LAYOUTS.get(slug, {}).get(slide['id'])
                if (quiz and quiz.get('removeUnderlines')) or (isinstance(layout, dict) and layout.get('removeUnderlines')):
                    artwork = remove_printed_answer_lines(artwork)
                (output/name).write_text(artwork, encoding='utf8')
                if slide['id'] in reviews:
                    reviews[slide['id']]['review'] = name
                else:
                    slide['src']=name
                if (slug, slide['id']) in {
                    ('n5-elements-of-music', '378'), ('ah-renaissance-and-baroque-music', '897'),
                }:
                    # These headings have room for a full-width Play/Pause button.
                    for clip in slide['media']:
                        if clip['type'] == 'audio':
                            clip['box'][2] = 11.7
                if slug == 'ah-renaissance-and-baroque-music' and slide['id'] == '284':
                    # Move the third ornament clip beside its heading.
                    clips = sorted((clip for clip in slide['media'] if clip['type'] == 'audio'),
                                   key=lambda clip: clip['box'][1])
                    clips[2]['box'][1] = 63.4
    visible=[{key:value for key,value in s.items() if key in {'id','title','src','media','questions','review','wordSelection'}}
             for s in slides if s.get('src')]
    deck = apply_answer_pairs({'id':slug,'title':title,'level':level,'sections':sections,'slides':visible}, output)
    answer_count = len(pairs) + len(visible) - len(deck['slides'])
    deck = fold_contents_pages(deck, slides)
    deck = adapt_revision_deck(deck, output)
    deck = apply_choice_controls(deck)
    if slug in {'n5-elements-of-music', 'n5-history-of-music', 'n5-jazz-and-popular-music'}:
        align_listening_quiz(deck, output)
    for question in deck['slides']:
        if question['id'] in comparisons:
            key, _, fields = comparisons[question['id']]
            set_comparison_controls(deck, question, key, fields)
    update_deck_branding(deck)
    print(f'{slug}: {len(deck["slides"])} slides, {answer_count} answer slides folded into questions',flush=True)
    return [write_deck(item, output) for item in split_period_deck(deck)]


def set_comparison_controls(deck, question, key, fields):
    question['questions'] = fields
    first, second = sorted(question['media'], key=lambda clip: clip['box'][1])
    first['box'] = [86.1, 15.303, 11.7, 8.889]
    second['box'] = [86.1, 33.58, 11.7, 8.889]
    question.pop('review', None)
    question.pop('additionalReviews', None)
    deck.setdefault('slideRedirects', {})[key] = question['id']


def relabel_baroque_timeline(artwork):
    return re.sub(r'>Renaissance Music\s*</tspan>', '>Baroque Music</tspan>', artwork, count=1)


def split_period_deck(deck):
    if deck['id'] != 'ah-renaissance-and-baroque-music':
        return [deck]
    boundary = next(index for index, slide in enumerate(deck['slides']) if slide['id'] == '900')
    renaissance_practice = {'295', '909', '908', '349', '330'}
    renaissance = {slide['id'] for slide in deck['slides'][:boundary]} | renaissance_practice
    parts = []
    for title, slug, belongs in (
        ('Renaissance Music', 'ah-renaissance-music', True),
        ('Baroque Music', 'ah-baroque-music', False),
    ):
        slides = [slide for slide in deck['slides'] if (slide['id'] in renaissance) == belongs]
        ids = {slide['id'] for slide in slides}
        sections = [section for section in deck['sections'] if section['slide'] in ids]
        if not belongs:
            sections.append({'title': 'Practice Questions', 'slide': '277'})
            next(slide for slide in slides if slide['id'] == '975')['title'] = 'Baroque Music'
        redirects = {source: target for source, target in deck.get('slideRedirects', {}).items() if target in ids}
        parts.append({**deck, 'id': slug, 'title': title, 'slides': slides, 'sections': sections,
                      'slideRedirects': redirects, 'replaces': deck['id']})
    return parts


def write_deck(deck, output):
    slides = deck['slides']
    summary = {key: deck[key] for key in ('id', 'title', 'level')}
    summary['count'] = len(slides)
    summary['exerciseSlides'] = sum(bool(slide.get('questions') or slide.get('wordSelection')) for slide in slides)
    if 'replaces' in deck:
        summary['replaces'] = deck['replaces']
        summary['progressSlides'] = [slide['id'] for slide in slides] + list(deck['slideRedirects'])
    (output / f'decks/{deck["id"]}.json').write_text(json.dumps(deck, ensure_ascii=False))
    return summary


def order_catalog_decks(decks):
    ordered_ids = [deck_id for level in CATALOG_ORDER.values() for deck_id in level]
    rank = {deck_id: index for index, deck_id in enumerate(ordered_ids)}
    return sorted(decks, key=lambda deck: (rank.get(deck['id'], len(rank)), deck['title'].casefold()))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,default=Path('PowerPoints'))
    parser.add_argument('--output',type=Path,default=Path('.class-powerpoints'))
    parser.add_argument('--deck',action='append',help='Process just the selected deck filename(s).')
    args=parser.parse_args()
    for directory in ('media','pictures','decks','slides'):
        (args.output/directory).mkdir(parents=True,exist_ok=True)
    paths=sorted(args.source.glob('*.pptx'))
    if args.deck:
        paths=[p for p in paths if p.name in args.deck]
    if not paths:
        parser.error('No PowerPoint decks found')
    with ThreadPoolExecutor(max_workers=2) as executor:
        decks = [deck for result in executor.map(lambda path: convert(path, args.output), paths) for deck in result]
    existing = args.output/'catalog.json'
    if args.deck and existing.is_file():
        updated = {item['id']:item for item in json.loads(existing.read_text())['decks']}
        for item in decks:
            if 'replaces' in item:
                updated.pop(item['replaces'], None)
        updated.update({item['id']:item for item in decks})
        decks = list(updated.values())
    existing.write_text(json.dumps({
        'levels': {'N5': 'National 5', 'H': 'Higher', 'AH': 'Advanced Higher'},
        'decks': order_catalog_decks(decks),
    }, ensure_ascii=False))

if __name__=='__main__':
    main()
