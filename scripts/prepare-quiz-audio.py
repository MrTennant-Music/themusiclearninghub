import json,hashlib,re,subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
from audio_file_metadata import LIBRARY
parser=argparse.ArgumentParser(description='Link up to three distinct Hub library recordings per concept.');parser.add_argument('--source',default=LIBRARY,type=Path);args=parser.parse_args()
repo=Path(__file__).resolve().parents[1];source=args.source.resolve();library=json.loads((repo/'audio-concept-library-data.json').read_text())['concepts']
D=json.loads(subprocess.check_output(['node','-e',"process.stdout.write(JSON.stringify(require('./music-dictionary/music-concepts-data.js')))"],cwd=repo));entries=[];gaps=[];hashes={}
directory=repo/'music-dictionary/quiz-data'
manifest_path=directory/'audio-library-selection.json'
previous=json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
bank=directory/'audio-question-bank.json'
questions=json.loads(bank.read_text())['questions'] if bank.exists() else []
locked={q['conceptId'] for q in questions if q.get('review',{}).get('finalisedAt')}
norm=lambda s:re.sub('[^a-z0-9]','',s.lower())
collections={item['path']:item for item in library}
def prepare(c):
 # Numbered question IDs depend on the order of the entire selection, including retired slots.
 if c['id'] in locked:
  saved=[e for e in previous.get('entries',[]) if e['conceptId']==c['id']]
  if not saved or any(repo/e['path']!=LIBRARY/e['libraryPath'] or hashlib.sha256((repo/e['path']).read_bytes()).hexdigest()!=e['sha256'] for e in saved):
   raise ValueError('Missing or changed recording in locked selection '+c['id'])
  gaps.extend(g for g in previous.get('shortfalls',[]) if g['conceptId']==c['id'])
  return saved
 matches=[l for l in library if l['level']==c['level'] and norm(l['concept'])==norm(c['name'])]
 candidates=[]
 for l in matches:
  l=collections.get(l.get('sharedExcerptsFrom'),l)
  for f in l['files']:
   candidates.append((l,f))
 candidates.sort(key=lambda v:bool(re.search(r'Example|Unnamed',v[1],re.I)))
 chosen=[];seen=set();artists=set()
 # Prefer different named performers before filling any remaining places.
 for diverse in [True,False]:
  for l,f in candidates:
   rel=l['path']+'/'+f;p=source/rel
   artist=re.sub(r'^\d+\.\s*','',f).split(' - ')[0]
   if diverse and artist in artists:continue
   if rel not in hashes:
    try:hashes[rel]=hashlib.sha256(p.read_bytes()).hexdigest()
    except OSError:continue
   digest=hashes[rel]
   if digest in seen:continue
   target=LIBRARY/rel
   if source!=LIBRARY and hashlib.sha256(target.read_bytes()).hexdigest()!=digest:
    raise ValueError('Source differs from the Hub recording '+rel)
   meta=l.get('fileMeta',{}).get(f,{})
   chosen.append({'conceptId':c['id'],'concept':c['name'],'level':c['level'],'category':l['category'],'libraryPath':rel,'path':target.relative_to(repo).as_posix(),'sha256':digest,'bytes':target.stat().st_size,'duration':meta.get('duration'),'recording':re.sub(r'^\d+\.\s*','',f).rsplit('.',1)[0],'taggedConcepts':meta.get('concepts',[])})
   seen.add(digest);artists.add(artist)
   if len(chosen)==3:break
  if len(chosen)==3:break
 if len(chosen)<3:gaps.append({'conceptId':c['id'],'concept':c['name'],'available':len(chosen),'needed':3,'reason':'Fewer than three distinct recordings in the current concept folders.'})
 return chosen
with ThreadPoolExecutor(max_workers=8) as pool:
 for selected in pool.map(prepare,D['concepts']):entries.extend(selected)
manifest={'schemaVersion':1,'source':'Hub Concept Audio Library','destination':LIBRARY.relative_to(repo).as_posix(),'selectionPolicy':'Three byte-distinct recordings per concept where available. Reviewed recordings and their order are retained.','entries':entries,'shortfalls':gaps}
manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'concepts':len(D['concepts']),'clips':len(entries),'uniquePaths':len(set(e['path'] for e in entries)),'bytes':sum((repo/p).stat().st_size for p in set(e['path'] for e in entries)),'shortfalls':gaps}))
