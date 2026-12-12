const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),Babel=require('@babel/standalone');
const source=fs.readFileSync('shared/hub-shell.js','utf8'),ast=Babel.packages.parser.parse(source);let copy;
Babel.packages.traverse.default(ast,{FunctionDeclaration(path){if(path.node.id.name==='copyLink')copy=source.slice(path.node.start,path.node.end);}});
for(const kind of ['native','fallback','manual','timeout'])test('share copy supports '+kind,async()=>{
 let copied,failed,removed=false,restored=false;
 const field={style:{},setAttribute(){},select(){},remove(){removed=true;}};
 const context={dialog:{current:{}},copyRequest:{current:0},shareUrl:'https://hub.test/connections.html#playnote=example',navigator:{clipboard:{writeText:async()=>{if(kind==='timeout')return new Promise(()=>{});if(kind!=='native')throw Error('Clipboard unavailable');}}},document:{activeElement:{focus(){restored=true;}},createElement:()=>field,body:{appendChild(){}},execCommand:()=>kind==='fallback'||kind==='timeout'},setCopied:value=>copied=value,setCopyFailed:value=>failed=value,window:{setTimeout(fn,ms){if(ms===500)return setTimeout(fn,1);},clearTimeout}};
 await vm.runInNewContext(copy+';copyLink()',context);
 assert.equal(copied,kind!=='manual');assert.equal(failed,kind==='manual');
 if(kind!=='native'){assert.equal(removed,true);assert.equal(restored,true);assert.equal(field.value,context.shareUrl);}
});
test('closing or retrying a QR copy invalidates the earlier permission request', async () => {
  for (const action of ['close', 'retry']) {
    let refuse;
    const updates = [];
    const context = {
      dialog: { current: {} }, copyRequest: { current: 0 }, shareUrl: 'https://hub.test/rhythm',
      navigator: { clipboard: { writeText: () => new Promise((_, reject) => { refuse = reject; }) } },
      document: { createElement() { assert.fail('a stale request attempted a fallback copy'); } },
      setCopied: value => updates.push(['copied', value]),
      setCopyFailed: value => updates.push(['failed', value]),
      window: { setTimeout() {}, clearTimeout() {} }
    };
    const start = vm.runInNewContext(copy + ';copyLink', context);
    const pending = start();
    if (action === 'close') context.dialog.current = null;
    else {
      context.navigator.clipboard.writeText = async () => {};
      await start();
    }
    refuse(new Error('Permission denied'));
    await pending;
    assert.deepEqual(updates, action === 'close' ? [] : [['copied', true], ['failed', false]]);
  }
});

test("the score reset is a sibling of the native, keyboard-operable score and streak buttons", () => {
 const React = require("react");
 const {renderToStaticMarkup} = require("react-dom/server");
 const panel = source.slice(source.indexOf("  function MedalConfetti("), source.indexOf("  MLH.AppHeader ="));
 const context = {React, MLH: {shell: {}}, useClickAway() {}};
 vm.runInNewContext(panel + ";this.Panel=ScoreStreakPanel;", context);
 const props = {assets: {}, correct: 1, attempted: 2, accuracy: 50, streak: 1, bestStreak: 2};
 const render = extra => renderToStaticMarkup(React.createElement(context.Panel, {...props, ...extra}));
 const normal = render({});
 assert.match(normal, /<button type="button" aria-expanded="false" class="hub-score-trigger/);
 assert.match(normal, /<button type="button" aria-expanded="false" class="hub-streak-trigger/);
 assert.equal((normal.match(/<button /g)||[]).length, 2);
 assert.equal((render({scoreInteractive: false}).match(/<button /g)||[]).length, 1);
 const expanded = { ...React, useState: initial => initial === null ? ["score", () => {}] : React.useState(initial) };
 context.React = expanded;
 assert.match(render({}), /aria-expanded="true"[^>]*hub-score-trigger[\s\S]*?<\/button><button[^>]+score-reset-button/);
});
