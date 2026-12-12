'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const content=require('../music-escape/content.js');
const duration=require('../scripts/lib/m4a-duration.cjs');
test('every M4A listening clip ends inside its actual local recording',()=>{
 for(const q of content.audio){
  if(!q.src.endsWith('.m4a'))continue;
  const seconds=duration(fs.readFileSync(decodeURIComponent(q.src)));
  assert(q.start>=0&&q.end>q.start&&q.end<=seconds+.001,q.questionId);
 }
 const corrected=content.audio.find(q=>q.questionId==='AQ-H-MC0245-01');
 assert(corrected.end>44&&corrected.end<46,'Bartók excerpt must use its actual 45-second recording');
});
test('the offline shell includes current Escape Room startup assets',()=>{
 const vm=require('node:vm'),source=fs.readFileSync('music-escape-sw.js','utf8');
 const shell=vm.runInNewContext(source.slice(0,source.indexOf("self.addEventListener"))+'SHELL');
 for(const file of shell)assert(fs.existsSync(file),file);
 assert(shell.includes('music-escape/object-effects.js'));
 assert(shell.includes('music-escape/school-exterior.png'));
 const page=fs.readFileSync('musicescape.html','utf8');
 for(const [,url] of page.matchAll(/(?:src|href)="(?:\.\/)?([^"?]+)(?:\?[^"]*)?"/g)){
  if(url.endsWith('/site.css'))continue;
  assert(shell.includes(url),url+' must be available before the first offline reload');
 }
 assert.equal(new Set(shell).size,shell.length,'cache.addAll rejects duplicate URLs');
});

test('cached recordings support open, suffix and unsatisfiable byte ranges', async () => {
 const vm=require('node:vm');
 const handlers={};
 const data=Uint8Array.from([10, 20, 30, 40]);
 const cache={match:()=>new Response(data, {headers:{'Content-Type':'audio/mp4'}})};
 vm.runInNewContext(fs.readFileSync('music-escape-sw.js','utf8'), {
  self:{location:{origin:'https://hub.test'},addEventListener:(name,handler)=>{handlers[name]=handler;}},
  caches:{open:async()=>cache}, Response, URL,
 });
 async function request(range) {
  let response;
  handlers.fetch({
   request:new Request('https://hub.test/audio/example.m4a', {headers:{range}}),
   respondWith:value=>{response=value;},
  });
  return response;
 }
 for(const range of ['bytes=2-', 'bytes=-2']){
  const response=await request(range);
  assert.equal(response.status,206);
  assert.equal(response.headers.get('Content-Range'),'bytes 2-3/4');
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())],[30,40]);
 }
 for(const range of ['bytes=4-', 'bytes=3-1', 'bytes=-0']){
  const response=await request(range);
  assert.equal(response.status,416);
  assert.equal(response.headers.get('Content-Range'),'bytes */4');
 }
});

test('Escape Room installation requests just the stylesheet used by this copy of the site', async () => {
 const vm=require('node:vm');
 for (const stylesheet of ['vendor/tailwind/site.css?v=abcd','./assets/site.css']){
  let installation,installed=false,added=[];
  const page=new Response(`<link rel="stylesheet" href="${stylesheet}">`);
  const cache={async addAll(){}, async match(file){assert.equal(file,'musicescape.html');return page;},async add(file){added.push(file);}};
  vm.runInNewContext(fs.readFileSync('music-escape-sw.js','utf8'), {
   self:{addEventListener(name,handler){if(name==='install')handler({waitUntil(promise){installation=promise;}});},
     skipWaiting(){installed=true;}},
   caches:{open:async()=>cache},
  });
  await installation;
  assert(installed);
  assert.deepEqual(added,[stylesheet.replace(/^\.\//,'').split('?')[0]]);
 }
});

test('a full browser cache does not discard a valid online Escape Room response', async () => {
 const handlers={};let fetches=0;
 require('node:vm').runInNewContext(fs.readFileSync('music-escape-sw.js','utf8'),{
  self:{location:{origin:'https://hub.test'},addEventListener(name,handler){handlers[name]=handler;}},
  caches:{async open(){return {async put(){throw Error('full');},async match(){return new Response('stale');}};}},
  async fetch(){fetches++;return new Response('latest');},URL,Response,
 });
 let result;
 handlers.fetch({request:new Request('https://hub.test/musicescape.html'),respondWith(response){result=response;}});
 assert.equal(await (await result).text(),'latest');
 assert.equal(fetches,1);
});

test('offline collection images fall back to the shell icon without replacing the real artwork', async () => {
 const handlers={}, writes=[];
 const cache={
  async put(request){writes.push(request.url);},
  async match(request){if(request==='ui-icons/concept-collections.svg')return new Response('collection icon');}
 };
 let online=false;
 require('node:vm').runInNewContext(fs.readFileSync('music-escape-sw.js','utf8'),{
  self:{location:{origin:'https://hub.test'},addEventListener(name,handler){handlers[name]=handler;}},
  caches:{async open(){return cache;}},
  async fetch(){if(!online)throw Error('Offline');return new Response('real image');},URL,Response,
 });
 const url='https://hub.test/music-dictionary/quiz-icons/chord.svg';
 const retrieve=async destination=>{
  let result;
  handlers.fetch({request:{url,method:'GET',destination},respondWith(response){result=response;}});
  return (await result).text();
 };
 assert.equal(await retrieve('image'),'collection icon');
 assert.deepEqual(writes,[]);
 await assert.rejects(retrieve('script'),/Offline/);
 online=true;
 assert.equal(await retrieve('image'),'real image');
 assert.deepEqual(writes,[url]);
});
