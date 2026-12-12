const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function harness(scale=1){
 const handlers={},windowHandlers={},attributes={};let now=0;
 vm.runInNewContext(fs.readFileSync('shared/hub-touch.js','utf8'),{Math,Set,Date:{now:()=>now},window:{visualViewport:{scale},addEventListener:(n,f)=>windowHandlers[n]=f},document:{documentElement:{setAttribute:(key,value)=>attributes[key]=value},addEventListener:(n,f,options)=>handlers[n]={f,options}}});
 const button={closest(){return this;}},child={closest:()=>button};
 function fire(type,extra={}){const e={type,pointerType:'touch',pointerId:1,clientX:0,clientY:0,target:button,detail:1,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra};handlers[type].f(e);return e;}
 return {fire,button,child,handlers,attributes,blur:()=>windowHandlers.blur(),time:n=>now=n};
}
test('a tap activates normally and touch listeners never prevent native scrolling',()=>{
 const h=harness();assert.equal(h.fire('pointerdown').prevented,undefined);h.fire('pointerup');assert.equal(h.fire('click').stopped,undefined);
 for(const name of ['pointerdown','pointermove','pointerup','pointercancel','scroll'])assert.equal(h.handlers[name].options.passive,true);
});
test('a swipe suppresses the following activation, including a child icon in the same button',()=>{
 const h=harness();h.fire('pointerdown',{target:h.child});h.fire('pointermove',{clientY:30});h.fire('pointerup',{clientY:30});
 const click=h.fire('click');assert.equal(click.prevented,true);assert.equal(click.stopped,true);
});
test('cancelled gestures and real scrolling do not activate a control',()=>{
 for(const signal of ['pointercancel','scroll']){const h=harness();h.fire('pointerdown');h.fire(signal);h.fire('pointerup');assert.equal(h.fire('click').stopped,true);}
});
test('small finger movement is tolerated before a gesture counts as a swipe',()=>{
 const h=harness();h.fire('pointerdown');h.fire('pointerup',{clientY:6});assert.equal(h.fire('click').stopped,undefined);
 h.fire('pointerdown');h.fire('pointerup',{clientY:25});assert.equal(h.fire('click').stopped,true);
});
test('keyboard, mouse, unrelated controls and the next deliberate tap still work after a swipe',()=>{
 const h=harness();h.fire('pointerdown');h.fire('pointerup',{clientY:30});
 assert.equal(h.fire('click',{detail:0,pointerType:''}).stopped,undefined);
 assert.equal(h.fire('click',{target:{closest:()=>null}}).stopped,undefined);
 h.fire('pointerdown');h.fire('pointerup');assert.equal(h.fire('click').stopped,undefined);
 h.fire('pointerdown',{pointerType:'mouse'});assert.equal(h.fire('click',{pointerType:'mouse'}).stopped,undefined);
});
test('multi-touch gestures are not mistaken for a tap and suppression expires',()=>{
 const h=harness();h.fire('pointerdown');h.fire('pointerdown',{pointerId:2});h.fire('pointerup',{pointerId:2});h.fire('pointerup');assert.equal(h.fire('click').stopped,true);
 h.time(701);assert.equal(h.fire('click').stopped,undefined);h.blur();assert.equal(h.fire('click').stopped,undefined);
});
test('secondary clicks leave ticks alone even when the pointer is on the label',()=>{
 const h=harness();
 for(const type of ['radio','checkbox'])for(const button of [1,2]){
  const input={type},label={control:input};
  for(const target of [input,label,{parent:label}]){
   const pointer={closest:selector=>selector.includes('input') ? target.parent||target : null};
   const e=h.fire('auxclick',{button,target:pointer});
   assert.equal(e.prevented,true);
   assert.equal(e.stopped,undefined);
   assert.equal(h.fire('click',{target:pointer,pointerType:'mouse'}).prevented,undefined);
   assert.equal(h.fire('contextmenu',{target:pointer}).prevented,undefined);
  }
 }
 for(const control of [null,{type:'text'},{type:'submit'},{href:'#info'},{control:null}]){
  assert.equal(h.fire('auxclick',{button:1,target:{closest:()=>control}}).prevented,undefined);
 }
});

test('every Hub page loads the shared gesture handler with its current cache token',()=>{
 let checked=0;const hash=require('node:crypto').createHash('sha256').update(fs.readFileSync('shared/hub-touch.js')).digest('hex').slice(0,12);
 function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(e.name.startsWith('.')||['node_modules','vendor','dist','tests','fixtures','audit','maintenance'].includes(e.name))continue;
  const file=path.join(dir,e.name);if(e.isDirectory()){walk(file);continue;}if(!file.endsWith('.html'))continue;
  const html=fs.readFileSync(file,'utf8');if(file!=='index.html'&&!html.includes('desktop-layout.css'))continue;
  // Aliases redirect immediately. The destination supplies the gesture handlers.
  const alias=html.match(/location\.replace\('\.\/([a-z]+\.html)' \+ location\.search \+ location\.hash\)/);
  if(alias){assert.ok(fs.readFileSync(path.join(dir,alias[1]),'utf8').includes('shared/hub-touch.js'),file);continue;}
  const src=html.match(/<script[^>]*src="([^"]*shared\/hub-touch.js[^\"]*)"/)?.[1];
  assert.ok(src,file);
  const url=new URL(file,'https://example.test/'),base=new URL(html.match(/<base[^>]*href="([^"]+)"/)?.[1]||'./',url);
  assert.equal(new URL(src,base).pathname,'/shared/hub-touch.js',file);assert.ok(src.endsWith('?v='+hash));checked++;
 }}walk('.');assert.ok(checked>=56);
});

test('inline predictions are disabled page-wide without changing autocorrection',()=>{
 const h=harness();assert.deepEqual(h.attributes,{writingsuggestions:'false'});
});

test('native double-tap on page content is suppressed without changing taps on controls or editing fields', () => {
 const point = { clientX: 40, clientY: 60 };
 const staticContent = { closest: () => null };
 for (const [control, blocked] of [[staticContent, true], [{ closest: selector => selector.includes('input') ? {} : null }, false]]) {
  const h = harness();
  const start = { target: control, touches: [point], ...point };
  h.fire('pointerdown', start);
  assert.equal(h.fire('touchstart', start).prevented, undefined);
  h.time(40);
  h.fire('pointerup', start);
  assert.equal(h.fire('touchend', { ...start, touches: [], changedTouches: [point] }).prevented, undefined);
  h.time(120);
  assert.equal(Boolean(h.fire('touchstart', start).prevented), blocked);
 }
});

test('playable surfaces cancel native touch defaults while an ordinary two-finger gesture remains free', () => {
 const h = harness();
 const playable = { closest: selector => selector.includes('data-mlh-pointer-surface') ? {} : null };
 for (const type of ['touchstart', 'touchend', 'contextmenu']) {
  assert.equal(h.fire(type, { target: playable }).prevented, true);
 }
 for (const type of ['touchstart', 'touchend']) assert.equal(h.handlers[type].options.passive, false);
 const staticContent = { closest: () => null };
 const points = [{ clientX: 0, clientY: 0 }, { clientX: 30, clientY: 0 }];
 assert.equal(h.fire('touchstart', { target: staticContent, touches: points }).prevented, undefined);
});

test('dialog Tab order stays inside enabled visible controls even if the browser skips buttons',()=>{
 const document={documentElement:{setAttribute(){}},addEventListener(){}};
 const window={addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('shared/hub-touch.js','utf8'),{window,document,getComputedStyle:el=>el});
 const control=options=>({tabIndex:0,getClientRects:()=>[{}],closest:()=>null,focus(){document.activeElement=this;},...options});
 const first=control(),middle=control(),last=control();
 const items=[first,control({disabled:true}),control({tabIndex:-1}),middle,control({getClientRects:()=>[]}),
  control({visibility:'hidden'}),control({closest:()=>({inert:true})}),last];
 function tab(options={}){
  const event={key:'Tab',preventDefault(){this.defaultPrevented=true;},...options};
  window.MLH.cycleDialogFocus(event,items);
  return event.defaultPrevented;
 }
 for(const expected of [first,middle,last,first]){
  assert.equal(tab(),true);assert.equal(document.activeElement,expected);
 }
 for(const expected of [last,middle,first,last]){
  assert.equal(tab({shiftKey:true}),true);assert.equal(document.activeElement,expected);
 }
 for(const options of [{ctrlKey:true},{altKey:true},{metaKey:true},{key:'Enter'}])assert.equal(tab(options),undefined);
 assert.equal(document.activeElement,last);
});
test('native modal keyboard navigation accounts for disabled fieldsets and embedded clues',()=>{
 const document={documentElement:{setAttribute(){}},addEventListener(name,fn){if(name==='keydown')this.key=fn;}};
 const window={addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('shared/hub-touch.js','utf8'),{window,document,getComputedStyle:el=>el,CSS:{supports:()=>true}});
 const panel={matches:q=>q===':modal',querySelectorAll:()=>[first,disabled,last]};
 const field=(disabled=false)=>({tabIndex:0,matches:q=>disabled&&q===':disabled',
  getClientRects:()=>[{}],closest:q=>q==='dialog[open]'?panel:null,focus(){document.activeElement=this;}});
 const first=field(),disabled=field(true),last=field();
 const tab=target=>({key:'Tab',target,preventDefault(){this.defaultPrevented=true;}});
 first.focus();document.key(tab(first));assert.equal(document.activeElement,last);
 document.key(tab(last));assert.equal(document.activeElement,first);
 // A frame is active in the top document while its own second button is focused.
 document.activeElement={tagName:'IFRAME'};
 const embedded={ownerDocument:{activeElement:last}};
 window.MLH.cycleDialogFocus({...tab(embedded),shiftKey:true},[first,last,field()]);
 assert.equal(document.activeElement,first);
 panel.matches=()=>false;
 const e=tab(first);document.key(e);assert.equal(e.defaultPrevented,undefined);
});
