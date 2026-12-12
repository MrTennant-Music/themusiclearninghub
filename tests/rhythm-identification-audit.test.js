const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),React=require('react'),server=require('react-dom/server'),Babel=require('@babel/standalone'),harness=require('./helpers/rhythm-identification-harness.cjs');
const html=fs.readFileSync('rhythmidentification.html','utf8'),source=html.match(/<script type="text\/x-mlh-jsx-source"[^>]*>([\s\S]*?)<\/script>/)[1];
const {parser,generator}=Babel.packages,nodes=[];function walk(n){if(!n||typeof n!=='object')return;if(n.type)nodes.push(n);for(const v of Object.values(n))if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v);}walk(parser.parse(source,{plugins:['jsx']}));
function fn(name){const node=nodes.find(n=>n.type==='FunctionDeclaration'&&n.id.name===name);assert.ok(node,name);return generator.default(node).code;}
function configs(a){const result=Object.entries(a.LEVELS).map(([name,level])=>({name,rhythms:level.rhythmIds,types:a.defaultCardTypesForLevel(name)}));for(const n of [5,7])for(const k of [2,3,4])result.push({name:`custom-${n}-${k}`,rhythms:a.RHYTHM_ORDER.slice(0,n),types:a.CARD_TYPES.slice(0,k)});return result;}
test('National 3 can add quavers and still qualify for medals', () => {
  const a = harness();
  const rhythms = [...a.LEVELS.N3.rhythmIds, 'quaver'];
  const types = a.defaultCardTypesForLevel('N3');
  const level = a.matchingLevelForOptions(rhythms, types);
  assert.equal(level, 'N3');
  assert.equal(a.medalForTime(15, rhythms.length, types.length, level).tier, 'bronze');
  assert.equal(a.matchingLevelForOptions(rhythms.slice(1), types), 'custom');
  assert.equal(a.matchingLevelForOptions(rhythms, types.slice(1)), 'custom');
});
test('Every preset and five/seven-rhythm custom game has a complete inventory, mixed starting groups and fair column coverage',()=>{const a=harness();for(const config of configs(a)){const counts={};let previous='';for(let i=0;i<1200;i++){const cards=a.makeCards(config.rhythms,config.types),byId=Object.fromEntries(cards.map(c=>[c.id,c])),slots=a.makeGroups(config.rhythms,config.types,cards),ids=Object.values(slots);assert.equal(ids.length,config.rhythms.length*config.types.length);assert.equal(new Set(ids).size,ids.length);assert.deepEqual([...ids].sort(),Array.from(cards,c=>c.id).sort());for(let g=0;g<config.rhythms.length;g++)assert.equal(a.isGroupComplete(g,slots,byId,config.types),false,config.name);for(const[key,id]of Object.entries(slots)){const k=`${byId[id].rhythmId}/${a.slotToGroupIndex(key)}`;counts[k]=(counts[k]||0)+1;}const fp=JSON.stringify(slots);assert.notEqual(fp,previous);previous=fp;}const expected=1200*config.types.length/config.rhythms.length;for(const rhythm of config.rhythms)for(let col=0;col<config.rhythms.length;col++)assert.ok(Math.abs((counts[`${rhythm}/${col}`]||0)-expected)<expected*.3,`${config.name}/${rhythm}/${col}`);}});
test('The fallback shuffle never grants a completed group',()=>{const a=harness({random:()=>0});for(const config of configs(a)){const cards=a.makeCards(config.rhythms,config.types),slots=a.makeGroups(config.rhythms,config.types,cards),byId=Object.fromEntries(cards.map(c=>[c.id,c]));assert.equal(new Set(Object.values(slots)).size,cards.length);for(let g=0;g<config.rhythms.length;g++)assert.equal(a.isGroupComplete(g,slots,byId,config.types),false);}});
test('Boards can be solved by legal swaps without touching a locked group or losing a card',()=>{const a=harness();for(const config of configs(a))for(let game=0;game<40;game++){const cards=a.makeCards(config.rhythms,config.types),byId=Object.fromEntries(cards.map(c=>[c.id,c]));let slots=a.makeGroups(config.rhythms,config.types,cards);for(let group=0;group<config.rhythms.length;group++){if(a.isGroupComplete(group,slots,byId,config.types))continue;const keys=a.groupSlotKeys(group,config.types),rhythm=byId[slots[keys[0]]].rhythmId;for(let row=0;row<config.types.length&&!a.isGroupComplete(group,slots,byId,config.types);row++){const target=keys[row],wanted=`${rhythm}:${config.types[row]}`,from=Object.keys(slots).find(key=>slots[key]===wanted);if(from===target)continue;const next=a.swapBoardSlots(slots,from,target,byId,config.types);assert.notEqual(next,slots);slots=next;}assert.ok(a.isGroupComplete(group,slots,byId,config.types));const otherKey=Object.keys(slots).find(key=>a.slotToGroupIndex(key)!==group);assert.equal(a.swapBoardSlots(slots,keys[0],otherKey,byId,config.types),slots,'Locked groups cannot move');}assert.equal(new Set(Object.values(slots)).size,cards.length);for(let g=0;g<config.rhythms.length;g++)assert.ok(a.isGroupComplete(g,slots,byId,config.types));}});
test('Duplicate/unknown profile entries recover to valid settings and actual custom options cannot earn preset medals',()=>{const a=harness(),options=a.normaliseOptions(['crotchet','crotchet','bad'],['note','note','bad'],'N4');assert.deepEqual(Array.from(options.rhythms),Array.from(a.LEVELS.N4.rhythmIds));assert.deepEqual(Array.from(options.types),Array.from(a.defaultCardTypesForLevel('N4')));assert.equal(a.makeCards(['crotchet','crotchet'],['name','beats']).length,2);assert.equal(a.isGroupComplete(0,{}, {},[]),false);assert.equal(a.matchingLevelForOptions(a.LEVELS.N4.rhythmIds,['note','rest']),'custom');assert.match(source,/const activeLevel = matchingLevelForOptions\(enabledRhythms, enabledCardTypes\)/);for(const name of ['toggleRhythm','toggleCardType'])assert.match(fn(name),/clearBestTime\(\)/);});
test('Matching rejects a mixed rhythm or missing card type, and all symbols render',()=>{const a=harness(),cards=a.makeCards(a.RHYTHM_ORDER,a.CARD_TYPES),byId=Object.fromEntries(cards.map(c=>[c.id,c])),slots={'group-0:slot-0':'crotchet:name','group-0:slot-1':'crotchet:beats','group-0:slot-2':'crotchet:note','group-0:slot-3':'crotchet:rest'};assert.equal(a.isGroupComplete(0,slots,byId,a.CARD_TYPES),true);slots['group-0:slot-3']='quaver:rest';assert.equal(a.isGroupComplete(0,slots,byId,a.CARD_TYPES),false);slots['group-0:slot-3']='crotchet:note';assert.equal(a.isGroupComplete(0,slots,byId,a.CARD_TYPES),false);for(const card of cards){const markup=server.renderToStaticMarkup(React.createElement(a.CardFace,{card}));assert.ok(markup.length>0);assert.ok(!markup.includes('NaN'));assert.ok(a.cardDescription(card).length>0);if(['note','rest'].includes(card.type))assert.ok(markup.includes('<text'));}});
test('Tap, keyboard and drag perform the same legal swap; stationary taps never trigger a drag swap',()=>{const a=harness(),swaps=[],selected=[],scope={started:false,startTimeRef:{current:null},performance:{now:()=>1000},setStarted(){},canMoveSlot:()=>true,selectedSlotKey:null,setSelectedSlotKey:key=>selected.push(key),swapSlots:(...args)=>swaps.push(args),dragStateRef:{current:{sourceSlotKey:'a',moved:false}},document:{elementFromPoint:()=>({closest:()=>({getAttribute:()=> 'b'})})},setDragState(){},setHoverSlotKey(){}};vm.createContext(scope);vm.runInContext(fn('beginIfNeeded')+';'+fn('activateSlot')+';'+fn('endPointerDrag'),scope);vm.runInContext('endPointerDrag({clientX:0,clientY:0})',scope);assert.deepEqual(selected,['a']);assert.equal(swaps.length,0);scope.selectedSlotKey='a';vm.runInContext('activateSlot("b")',scope);assert.deepEqual(swaps,[['a','b']]);scope.dragStateRef.current={sourceSlotKey:'a',moved:true};vm.runInContext('endPointerDrag({clientX:100,clientY:0})',scope);assert.equal(swaps.length,2);const slot=nodes.find(n=>n.type==='JSXOpeningElement'&&n.attributes.some(attr=>attr.name?.name==='data-slot-key'));assert.ok(slot.attributes.some(attr=>attr.name?.name==='onKeyDown'));assert.ok(slot.attributes.some(attr=>attr.name?.name==='aria-label'));});
test('The timer measures wall-clock duration from the first interaction and uses ordered preset medal thresholds',()=>{const a=harness();assert.equal(a.elapsedSince(null,10000),0);assert.equal(a.elapsedSince(1000,4999),3);assert.equal(a.elapsedSince(1000,62000),61);assert.equal(a.secondsToTime(61),'1:01');assert.match(fn('startPointerDrag'),/beginIfNeeded\(\)/);assert.match(source,/elapsedSince\(startTimeRef.current, performance.now\(\)\)/);for(const level of Object.keys(a.LEVELS)){const l=a.medalLimits(a.LEVELS[level].rhythmIds.length,a.defaultCardTypesForLevel(level).length,level);assert.ok(l.diamond<=l.gold&&l.gold<=l.silver&&l.silver<=l.bronze);assert.equal(a.medalForTime(l.diamond,4,3,level).label,'Diamond');assert.equal(a.medalForTime(l.bronze+1,4,3,level),null);}});
test('Restart clears pending swap effects and the shipped runtime matches the source',()=>{assert.match(fn('rebuild'),/window.clearTimeout\(swapTimerRef.current\)/);assert.match(fn('rebuild'),/startTimeRef.current = rhythmTimeTrial \? performance.now\(\) : null/);assert.equal(fs.readFileSync('generated-runtimes/rhythmidentification-1.js','utf8'),Babel.transform(source,{presets:['react'],sourceMaps:false,comments:false,compact:true}).code+'\n');assert.doesNotMatch(html,/worksheetConfig/);});
test('Drag previews remain centred under the pointer when the desktop canvas is fitted',()=>{const a=harness();for(const scale of [1,.5,.75]){const position=a.dragPreviewPosition({x:300,y:200},scale);assert.equal((position.left+58)*scale,300);assert.equal((position.top+35)*scale,200);}});
test('An earned medal clears the Restart button without closing a manually opened menu', () => {
 const code = fn('HeaderTimePanel');
 const effect = code.match(/useEffect\(\(\) => \{\s*if \(medalDisabled[\s\S]*?\}, \[confettiKey, medalDisabled\]\);/);
 assert.ok(effect);
 let current, timeout, cleanup, cancelled;
 const run = confettiKey => vm.runInNewContext(effect[0], {
  medalDisabled: false, confettiKey,
  setPopover(value) { current = typeof value === 'function' ? value(current) : value; },
  useEffect(callback) { cleanup = callback(); },
  window: {
   setTimeout(fn, delay) { assert.equal(delay, 2600); timeout = fn; return 42; },
   clearTimeout(timer) { cancelled = timer; }
  }
 });
 run(1);
 assert.equal(current, 'automatic');
 timeout();
 assert.equal(current, null);
 run(2);
 current = 'best';
 timeout();
 assert.equal(current, 'best');
 cleanup();
 assert.equal(cancelled, 42);
 run(0);
 assert.equal(current, null);
});
