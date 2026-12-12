"""Refresh the Concept Audio Library catalogue from the Hub's recordings."""
import argparse
import json
import re
import unicodedata
from pathlib import Path
from audio_file_metadata import LIBRARY, ROOT, read_metadata

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path, nargs='?', default=LIBRARY,
                    help='Recordings folder (defaults to audio/concept-library/excerpts)')
args = parser.parse_args()
source = args.source.resolve()
if not source.is_dir():
    parser.error('Source folder does not exist')
target = ROOT / 'audio-concept-library-data.json'
previous = json.loads(target.read_text()) if target.exists() else {'concepts': []}
previous_concepts = {c['path']: c for c in previous['concepts']}
shared_collections = {c['path']: c for c in previous['concepts'] if c.get('sharedExcerptsFrom')}
audio_types = {'.mp3', '.m4a', '.wav', '.aac', '.aiff', '.aif', '.flac', '.ogg'}
exclusions = json.loads((Path(__file__).with_name('audio-concept-catalogue-exclusions.json')).read_text())['excludedFiles']
concepts = []
clean = lambda name: re.sub(r'^\d+\.\s*', '', name)
for folder in sorted(source.glob('*/*/*')):
    if not folder.is_dir():
        continue
    parts = [unicodedata.normalize('NFC', name) for name in folder.relative_to(source).parts]
    if '/'.join(parts) in shared_collections:
        continue
    files = sorted(unicodedata.normalize('NFC', f.relative_to(folder).as_posix()) for f in folder.rglob('*')
                   if f.is_file() and f.suffix.lower() in audio_types)
    concepts.append(dict(level=clean(parts[0]), category=clean(parts[1]),
                         concept=({'Harmony - Chord': 'Harmony / chord', 'Unison - Octave': 'Unison / octave'}.get(parts[2], parts[2]) if clean(parts[0]) == 'National 3' else parts[2]), path='/'.join(parts), files=files))
for folder in sorted(source.glob('*/*')):
    if not folder.is_dir():
        continue
    files = sorted(unicodedata.normalize('NFC', f.name) for f in folder.iterdir()
                   if f.is_file() and f.suffix.lower() in audio_types)
    if files:
        parts = folder.relative_to(source).parts
        concepts.append(dict(level=clean(parts[0]), category=clean(parts[1]),
                             concept=clean(parts[1]), path='/'.join(parts), files=files))
# Empty folders may be absent from a checkout. Keep their headings and shared collections.
found = {c['path'] for c in concepts}
concepts.extend(dict(c, files=[], fileMeta={}) for c in previous['concepts']
                if c['path'] not in found and (c.get('sharedExcerptsFrom') or not c['files']))
concepts.sort(key=lambda c: c['path'])
for concept in concepts:
    old = previous_concepts.get(concept['path'], {})
    files = [f for f in concept['files'] if concept['path'] + '/' + f not in exclusions]
    # Retain curated labels, related concepts, artwork, and recording credits.
    concept.update(old)
    concept['files'] = files
    concept['fileMeta'] = {
        filename: {**old.get('fileMeta', {}).get(filename, {}),
                   **read_metadata(source / concept['path'] / filename)}
        for filename in files
    }
target.write_text(json.dumps({**previous, 'concepts': concepts}, ensure_ascii=False, indent=2) + '\n')
print(f'Catalogued {len(concepts)} concepts and {sum(len(c["files"]) for c in concepts)} recordings.')
