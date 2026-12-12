const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const dictionary=require('../music-dictionary/music-concepts-data.js');
const videos=require('../music-dictionary/music-concepts-videos.js');
const {archivedMediaTest}=require('./helpers/dictionary-media-evidence.cjs');

test('every Dictionary concept has a valid local or YouTube example',()=>{
 assert.deepEqual(Object.keys(videos.concepts).sort(),dictionary.concepts.map(c=>c.id).sort());
 for(const concept of dictionary.concepts){
  for(const video of [videos.concepts[concept.id]].flat()){
   if(video.src){
    assert.match(video.src,/^music-dictionary\/videos\/[a-z0-9-]+\.mp4$/);
    assert.equal(video.sourceUrl,video.src);
    assert.ok(fs.statSync(path.join(__dirname,'..',video.src)).size>0);
    assert.ok(fs.existsSync(path.join(__dirname,'..',video.poster)));
   }else{
   assert.match(video.videoId,/^[A-Za-z0-9_-]{11}$/,concept.name);
   const source=new URL(video.sourceUrl);
   assert.equal(source.origin+source.pathname,'https://www.youtube.com/watch');
   assert.equal(source.searchParams.get('v'),video.videoId);
   assert.ok([...source.searchParams.keys()].every(key=>key==='v'||key==='t'));
   if(source.searchParams.has('t'))assert.equal(source.searchParams.get('t'),video.startSeconds+'s');
   }
   const animated=video.src==='music-dictionary/videos/concerto-grosso-animated.mp4';
   const fields=animated?['title','listeningFocus']:['title','performer','listeningFocus'];
   for(const field of fields)assert.ok(video[field]?.trim(),concept.name+': '+field);
   if(video.startSeconds!==undefined)assert.ok(Number.isFinite(video.startSeconds)&&video.startSeconds>=0);
   if(video.endSeconds!==undefined)assert.ok(video.endSeconds>(video.startSeconds||0));
  }
 }
});

test('published video examples render their local player, YouTube embed or external link',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../music-dictionary/music-concepts.js'),'utf8');
 const component=source.slice(source.indexOf('function ConceptVideo('),source.indexOf('function ConceptExamYear('));
 const renderVideo=vm.runInNewContext(component+'\nConceptVideo',{
  React,h:React.createElement,viewGlyph:()=>null,window:{MUSIC_CONCEPT_VIDEOS:videos},
 });
 for(const concept of dictionary.concepts){
  const html=renderToStaticMarkup(renderVideo({concept}));
  for(const video of [videos.concepts[concept.id]].flat()){
   if(video.src){
    assert.ok(html.includes('<video')&&html.includes('src="'+video.src+'"'),concept.name);
   }else if(video.externalOnly){
    assert.ok(html.includes('class="mc-video-player mc-video-external"'),concept.name);
    assert.ok(html.includes('href="'+video.sourceUrl.replaceAll('&','&amp;')+'"'),concept.name);
    assert.ok(!html.includes('youtube-nocookie.com/embed/'+video.videoId),concept.name);
   }else{
    assert.ok(html.includes('<iframe src="https://www.youtube-nocookie.com/embed/'+video.videoId+'?'),concept.name);
   }
  }
 }
});

archivedMediaTest('reviewed video explanations are under two minutes and follow the recorded embed status',[
 'dictionary-video-expansion-2026-10-31/additions.json',
 'dictionary-media-variety-2026-11-01/changes.json',
],(additions,variety)=>{
 assert.equal(additions.added,150);
 assert.equal(new Set(additions.entries.map(e=>e.conceptId)).size,150);
 for(const entry of additions.entries){
  if(entry.conceptId==='MC-0296'){assert.deepEqual(videos.concepts['MC-0296'],videos.concepts['MC-0255']);continue;}
  if(variety.videoChanges.some(change=>change.conceptId===entry.conceptId))continue;
  const selected=[videos.concepts[entry.conceptId]].flat().find(video=>entry.src?video.src===entry.src:video.videoId===entry.videoId);
  assert.ok(selected,entry.concept);
  if(entry.externalOnly){assert.equal(entry.embedStatus,'UNPLAYABLE',entry.concept);assert.equal(selected.externalOnly,true);}
  else assert.equal(entry.embedStatus,'OK',entry.concept);
  assert.ok(entry.durationSeconds>0,entry.concept);
  if(entry.type==='explanation')assert.ok(entry.durationSeconds<120,entry.concept);
 }
});

test('all five concerto grosso concepts offer the labelled animation alongside the existing example',()=>{
 const focuses=new Set();
 for(const id of ['MC-0248','MC-0249','MC-0258','MC-0260','MC-0253']){
  const [animation,performance]=videos.concepts[id];
  assert.equal(animation.src,'music-dictionary/videos/concerto-grosso-animated.mp4');
  assert.equal(animation.title,'Concerto Grosso');
  assert.doesNotMatch(animation.listeningFocus,/\btutti\b/i);
  focuses.add(animation.listeningFocus);
  if(id==='MC-0248')assert.ok(performance.videoId);
  else assert.equal(performance.src,'music-dictionary/videos/concerto-grosso-performance.mp4');
 }
 assert.equal(focuses.size,5);
});
