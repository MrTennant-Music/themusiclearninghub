'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const script=fs.readFileSync('desktop-layout.js','utf8');
function canvas(width){const styles={},events={};const window={innerWidth:width,addEventListener:(name,handler)=>events[name]=handler};const viewport={setAttribute:(name,value)=>{viewport[name]=value;}};const document={querySelector:()=>viewport,documentElement:{style:{setProperty:(name,value)=>styles[name]=value}}};vm.runInNewContext(script,{window,document});return{styles,events,window,viewport};}
test('narrow desktop windows fit the complete 1280px canvas without horizontal drift',()=>{
 for(const width of [390,768,900,1279]){const c=canvas(width);assert.equal(Number(c.styles['--mlh-desktop-layout-scale'])*1280,width);assert.equal(c.styles['--mlh-layout-root-min-width'],'0px');assert.equal(c.viewport.content,'width=1280');}
});
test('mobile fixed viewports do not receive a second scale and wider desktops stay at 100%',()=>{
 for(const width of [1280,1440,1920]){const c=canvas(width);assert.equal(c.styles['--mlh-desktop-layout-scale'],'1');assert.equal(c.styles['--mlh-layout-root-min-width'],'1280px');}
});
test('resizing restores full scale without changing the mobile viewport policy',()=>{
 const c=canvas(390);c.window.innerWidth=1440;c.events.resize();assert.equal(c.styles['--mlh-desktop-layout-scale'],'1');c.window.innerWidth=768;c.events.resize();assert.equal(c.styles['--mlh-desktop-layout-scale'],'0.6');assert.equal(c.viewport.content,'width=1280');
});

const viewportScript = fs.readFileSync('shared/hub-layout-viewport.js', 'utf8');
function trackedCanvas(width, { storage = new Map(), touch = false } = {}) {
 const styles = new Map();
 const listeners = new Map();
 const visualViewport = new EventTarget();
 const window = {
  innerWidth: width, innerHeight: 800, outerWidth: width, outerHeight: 900, devicePixelRatio: 2,
  visualViewport,
  matchMedia: () => ({ matches: touch }),
  requestAnimationFrame: callback => callback(),
  sessionStorage: {
   getItem: key => storage.get(key) ?? null,
   setItem: (key, value) => storage.set(key, value),
   removeItem: key => storage.delete(key),
  },
  addEventListener(name, handler) {
   const handlers = listeners.get(name) || [];
   handlers.push(handler);
   listeners.set(name, handlers);
  },
  dispatchEvent(event) {
   listeners.get(event.type)?.forEach(handler => handler(event));
  },
 };
 const document = { querySelector: () => null, documentElement: {
  style: { setProperty: (key, value) => styles.set(key, value) },
  toggleAttribute() {},
 } };
 function start(dimensions = {}) {
  Object.assign(window, dimensions);
  vm.runInNewContext(viewportScript + '\n' + script, { window, document, Event });
 }
 function resize(dimensions) {
  Object.assign(window, dimensions);
  window.dispatchEvent(new Event('resize'));
 }
 function resizeVisual(dimensions) {
  Object.assign(visualViewport, dimensions);
  visualViewport.dispatchEvent(new Event('resize'));
 }
 return { window, styles, start, resize, resizeVisual };
}

test('page zoom preserves the desktop fit, including after navigation and a real window resize', () => {
 const storage = new Map();
 const first = trackedCanvas(1120, { storage });
 first.start();
 first.resize({ innerWidth: 896, innerHeight: 640, devicePixelRatio: 2.5 });
 assert.equal(first.window.MLHLayoutViewport.width, 1120);
 assert.equal(first.styles.get('--mlh-desktop-layout-scale'), '0.7');
 assert.equal(first.styles.get('--mlh-browser-layout-scale'), '0.8');
 const next = trackedCanvas(1120, { storage });
 next.start({ innerWidth: 896, innerHeight: 640, devicePixelRatio: 2.5 });
 assert.equal(next.styles.get('--mlh-desktop-layout-scale'), '0.7');
 next.resize({ innerWidth: 768, outerWidth: 960 });
 assert.equal(next.styles.get('--mlh-desktop-layout-scale'), '0.6');
 next.resize({ innerWidth: 960, innerHeight: 800, devicePixelRatio: 2 });
 assert.equal(next.window.MLHLayoutViewport.scale, 1);
 assert.equal(next.styles.get('--mlh-desktop-layout-scale'), '0.75');
});

test('Safari-style page zoom preserves the layout when device-pixel ratio stays constant', () => {
 const canvas = trackedCanvas(1440);
 canvas.start();
 canvas.resize({ innerWidth: 1152, innerHeight: 640 });
 assert.equal(canvas.window.MLHLayoutViewport.width, 1440);
 assert.equal(canvas.styles.get('--mlh-layout-canvas-width'), '1440px');
 assert.equal(canvas.styles.get('--mlh-desktop-layout-scale'), '0.8');
});

test('iPad window resizing fits the paper before and after the browser updates its native scale', () => {
 const canvas = trackedCanvas(1280, { touch: true });
 Object.assign(canvas.window.visualViewport, { width: 1280, scale: 0.625 });
 canvas.start({ outerWidth: 1024 });
 assert.equal(canvas.window.MLHLayoutViewport.width, 800);
 assert.equal(canvas.styles.get('--mlh-desktop-layout-scale'), '1');
 canvas.resizeVisual({ width: 960 });
 assert.equal(canvas.window.MLHLayoutViewport.width, 600);
 assert.equal(canvas.styles.get('--mlh-layout-canvas-width'), '1280px');
 assert.equal(canvas.styles.get('--mlh-desktop-layout-scale'), '0.75');
 canvas.resize({ innerWidth: 960, innerHeight: 600 });
 assert.equal(canvas.window.MLHLayoutViewport.scale, 0.625);
 canvas.resizeVisual({ width: 1280, scale: 0.46875 });
 assert.equal(canvas.window.MLHLayoutViewport.width, 600);
 assert.equal(canvas.styles.get('--mlh-desktop-layout-scale'), '1');
});

test('page zoom gestures are blocked while wheel scrolling remains available', () => {
 const canvas = trackedCanvas(1280);
 canvas.start();
 for (const type of ['gesturestart', 'gesturechange', 'wheel']) {
  const gesture = new Event(type, { cancelable: true });
  Object.assign(gesture, { ctrlKey: true });
  canvas.window.dispatchEvent(gesture);
  assert.ok(gesture.defaultPrevented);
 }
 const scroll = new Event('wheel', { cancelable: true });
 canvas.window.dispatchEvent(scroll);
 assert.ok(!scroll.defaultPrevented);
});
