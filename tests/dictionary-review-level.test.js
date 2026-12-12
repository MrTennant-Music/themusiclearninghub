'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('music-dictionary/quiz-review.js','utf8'),start=source.indexOf(' const filter='),end=source.indexOf('\n const body=',start);
const h=(type,props,...children)=>({type,props,children});
test('Level change survives the change event being released while the current edit saves',async()=>{
 let chosen='N3',resume;const pending=new Promise(resolve=>resume=resolve),context={h,navigate:async fn=>{await pending;fn();}};vm.runInNewContext(source.slice(start,end)+';this.filter=filter;',context);
 const control=context.filter('cq-level','Level','N3',[['N3','National 3'],['N4','National 4']],v=>chosen=v),event={target:{value:'N4'}};
 control.children[1].props.onChange(event);event.target=null;assert.equal(chosen,'N3');resume();await pending;await Promise.resolve();assert.equal(chosen,'N4');
});
test('Level stays unchanged when the pending edit cannot be saved',async()=>{
 let chosen='N3';const context={h,navigate:async()=>false};vm.runInNewContext(source.slice(start,end)+';this.filter=filter;',context);const control=context.filter('cq-level','Level','N3',[],v=>chosen=v);control.children[1].props.onChange({target:{value:'N4'}});await Promise.resolve();assert.equal(chosen,'N3');
});

const core=require('../music-dictionary/quiz-core.js');
const saveCode=source.slice(source.indexOf(' async function persist('),source.indexOf(' async function save(){'));
function reviewWriter(previous,storage,locks){
 const recordsRef={current:previous},bankId='test-review';
 const context={
  B:{bankId},storageKey:'test-key',storageFailed:{current:false},recordsRef,setRecords(){},
  C:{stable:core.stable,applyReviews:async(bank,records)=>new Map(records.map(r=>[r.id,r]))},
  localStorage:storage,navigator:{locks},setTimeout:fn=>fn(),
  envelope:records=>({schemaVersion:'1.0-concept-quiz-reviews',bankId,records:[...records.values()]}),
 };
 vm.runInNewContext(saveCode+';this.persist=persist;',context);
 return context;
}
function reviewStorage(records){
 let raw=JSON.stringify({schemaVersion:'1.0-concept-quiz-reviews',bankId:'test-review',records});
 return {getItem:()=>raw,setItem:(key,value)=>{raw=value;}};
}
test('a stale review tab cannot overwrite edits, reinstate deletions or discard a finalisation',async()=>{
 const prior={id:'one',question:{feedback:'Original'}};
 for(const newer of [
  {id:'one',question:{feedback:'Newer'}},
  {id:'one',deleted:true},
  {id:'one',question:{feedback:'Original',review:{finalisedAt:'2026-12-10T10:00:00.000Z'}}}
 ]){
  const storage=reviewStorage([newer]);
  const writer=reviewWriter(new Map([['one',prior]]),storage);
  const original=storage.getItem();
  await assert.rejects(writer.persist(new Map([['one',{id:'one',question:{feedback:'Other tab'}}]])),/Another tab/);
  assert.equal(storage.getItem(),original);
  assert.equal(writer.recordsRef.current.get('one'),prior);
 }
});
test('review writes in different tabs use the same lock and preserve unrelated edits',async()=>{
 const storage=reviewStorage([]);
 let tail=Promise.resolve();
 const locks={request(name,write){assert.equal(name,'test-key');return tail=tail.then(write);}};
 const first=reviewWriter(new Map(),storage,locks),second=reviewWriter(new Map(),storage,locks);
 await Promise.all([first.persist(new Map([['one',{id:'one'}]])),second.persist(new Map([['two',{id:'two'}]]))]);
 assert.deepEqual(JSON.parse(storage.getItem()).records,[{id:'one'},{id:'two'}]);
});
test('review saves retry after a concurrent write without Web Locks',async()=>{
 const storage=reviewStorage([]),set=storage.setItem;
 let calls=0;
 storage.setItem=(key,value)=>{
  calls++;
  set(key,calls===1?reviewStorage([{id:'two'}]).getItem():value);
 };
 const writer=reviewWriter(new Map(),storage);
 await writer.persist(new Map([['one',{id:'one'}]]));
 assert.equal(calls,2);
 assert.deepEqual(JSON.parse(storage.getItem()).records,[{id:'two'},{id:'one'}]);
});
