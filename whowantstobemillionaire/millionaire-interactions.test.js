const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Babel=require('@babel/standalone');
const source=fs.readFileSync(path.join(__dirname,'millionaire.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../shared/classroom-literacy-notation.jsx'),'utf8'),ast=Babel.packages.parser.parse(source,{plugins:['jsx']});
let timerEffect,keyboardHandler,audioClass,retryRaceQuestion,useSwitch;
const deckDeclarations = [];
Babel.packages.traverse.default(ast,{
 CallExpression(entry){const n=entry.node;if(n.callee.name==='useEffect'&&n.arguments[0]&&source.slice(n.arguments[0].start,n.arguments[0].end).includes('const canRunTimer ='))timerEffect=source.slice(n.arguments[0].start,n.arguments[0].end);},
 FunctionDeclaration(entry){const n=entry.node;if(n.id?.name==='onKeyDown'&&source.slice(n.start,n.end).includes('selectAnswer(answerMap[key])'))keyboardHandler=source.slice(n.start,n.end);
  if(n.id?.name==='useSwitch')useSwitch=source.slice(n.start,n.end);
  if(n.id?.name==='retryRaceQuestion')retryRaceQuestion=source.slice(n.start,n.end);
  if (['createQuestions', 'randomiseTwoBarQuestion'].includes(n.id?.name)) deckDeclarations.push(source.slice(n.start,n.end));
 },
 VariableDeclaration(entry) {
  const n = entry.node;
  if (n.declarations.some(({id}) => ['DEFAULT_SETTINGS', 'MILLIONAIRE_LEVELS', 'N5_SIMPLE_TIME_PATTERNS', 'selectedQuestionCategories'].includes(id.name))) {
   deckDeclarations.push(source.slice(n.start,n.end));
  }
 },
 ClassDeclaration(entry){if(entry.node.id.name==='AudioDirector')audioClass=source.slice(entry.node.start,entry.node.end);}
});
test('Switch replaces the current question even when a custom game always starts with the first variant', () => {
 const first = { id: 'first' }, other = { id: 'other' };
 for (const shuffle of [false, true]) {
  // A custom set includes the original. A collection supplies only spare questions.
  for (const choices of [[first, other], [other], [first], []]) {
   let questions = [first], lifelines = { switch: true }, error;
   const context = {
    classroomGame: false, locked: false, transitioning: false, currentIndex: 0, question: first, lifelines,
    activeCustomSet: { variants: [choices], shuffleVariants: [shuffle] },
    setQuestions: update => { questions = update(questions); },
    setLifelines: update => { lifelines = update(lifelines); },
    setDialog: dialog => { error = dialog.type; },
    resetQuestionState() {}, setAnnouncement() {}, audioDirector: { current: { playLifeline() {} } }
   };
   vm.runInNewContext(useSwitch + ';useSwitch()', context);
   const canSwitch = choices.includes(other);
   assert.equal(questions[0], canSwitch ? other : first);
   assert.equal(lifelines.switch, !canSwitch);
   assert.equal(error, canSwitch ? undefined : 'error');
  }
 }
});

test('a Millionaire room shares all fifteen questions, answer orders and notation across pupils', () => {
 const CORE = require('./millionaire-core.js');
 const literacyBank = require('./millionaire-question-bank.js');
 const conceptBank = require('./millionaire-concept-questions.js');
 const classroomActivities = require('../shared/classroom-activities.js');
 const activity = '/whowantstobemillionaire/whowantstobeamillionaire.html?level=AH&settings=teacher-setup';
 const url = classroomActivities.playUrl(activity, 122);
 assert.ok(url);
 const search = new URL(url, 'https://example.invalid').search;
 assert.equal(new URLSearchParams(search).get('settings'), 'teacher-setup');
 assert.equal(classroomActivities.roundQuestionsFor(new URL(url, 'https://example.invalid').pathname), null);

 function deck(level, seed, preferences) {
  const context = {
   CORE, QUESTION_BANK: [...literacyBank, ...conceptBank.questions], level, preferences,
   classroomActivities, classroomGame: true, classroomSeed: seed,
   twoBarPatternHistory: { current: new Map() },
   safeRead: () => assert.fail('The deck must ignore individual play history'),
   console: { error: (_message, error) => { throw error; } },
  };
  return JSON.parse(vm.runInNewContext(
   deckDeclarations.join('\n') + '\nconst settings = {...DEFAULT_SETTINGS, ...preferences, level}; JSON.stringify(createQuestions());',
   context,
  ));
 }

 const seed = classroomActivities.seed(search);
 for (const level of CORE.SUPPORTED_LEVELS) {
  for (const preferences of [{}, { musicConceptsEnabled: false, selectedLevelOnly: true }]) {
   const first = deck(level, seed, preferences);
   assert.equal(first.length, 15, level);
   assert.deepEqual(deck(level, seed, preferences), first, level);
   assert.notDeepEqual(deck(level, seed + 1, preferences), first, level);
   if (preferences.selectedLevelOnly) assert.ok(first.every(question => question.level === level), level);
  }
 }
});
test('a Millionaire race retry stays on the same question and resets its timer and answer', () => {
 const questions=Array.from({length:15},(_,index)=>({id:index+1}));
 const calls=[];
 const context={
  questions,question:questions[8],currentIndex:8,revealed:'retry',gameOperation:{current:1},
  audioDirector:{current:{stopEffect(){},playQuestion:stage=>calls.push(stage)}},
  answerTimer:{current:null},timerExpired:{current:true},TIMER_DURATION_SECONDS:30,
  setTimeRemaining:value=>assert.equal(value,30),setSelectedLetter:value=>assert.equal(value,null),
  setRevealed:value=>{context.revealed=value},setLocked:value=>assert.equal(value,false),
  setAnnouncement:message=>assert.equal(message,'Try question 9 again.'),
 };
 const retry=vm.runInNewContext('('+retryRaceQuestion+')',context);
 retry();
 assert.equal(context.questions,questions);
 assert.equal(context.question,questions[8]);
 assert.equal(context.revealed,null);
 assert.deepEqual({...context.answerTimer.current},{questionId:9,remaining:30});
 assert.equal(context.timerExpired.current,false);
 retry(); // A second press before a new wrong answer should have no effect.
 assert.deepEqual(calls,[9]);
 assert.equal(context.gameOperation.current,2);
});
test('audio answer timer waits for a completed clip, pauses on replay, and retains the remaining time',()=>{
 let now=0,tick=null,cleanup,expired=0,shown=30;
 const context={Date:{now:()=>now},TIMER_DURATION_SECONDS:30,answerTimer:{current:{questionId:null,remaining:30}},timerExpired:{current:false},settings:{timer:true},screen:'game',currentIndex:7,question:{id:'audio-1',audioSrc:'fixture.mp3'},openingZooming:false,locked:false,transitioning:false,revealed:null,audioPlaying:false,audioFinished:false,
  hasQuestionAudio:q=>Boolean(q.audioSrc),setTimeRemaining:value=>shown=value,handleTimerExpired:()=>expired++,window:{setInterval:callback=>{tick=callback;return 1;},clearInterval:()=>tick=null}};
 const run=vm.runInNewContext('('+timerEffect+')',context);
 function apply(){cleanup?.();cleanup=run();}
 function advance(ms){now+=ms;tick?.();}
 apply();advance(60000);assert.equal(expired,0);assert.equal(shown,30);assert.equal(tick,null);
 context.audioPlaying=true;apply();advance(45000);assert.equal(expired,0);assert.equal(tick,null);
 context.audioPlaying=false;apply();advance(60000);assert.equal(expired,0,'Stopping before the end must not start the timer');
 context.audioFinished=true;apply();advance(10000);assert.equal(shown,20);
 context.audioPlaying=true;apply();advance(45000);assert.equal(expired,0);assert.equal(shown,20);
 context.audioPlaying=false;apply();advance(19900);assert(shown>0);advance(100);assert.equal(expired,1);advance(1000);assert.equal(expired,1);
 context.question={id:'text-2',audioSrc:''};context.audioFinished=false;apply();assert.equal(shown,30);advance(1000);assert.equal(shown,29,'Non-audio questions still start immediately');
 cleanup?.();
});
test('Enter and Space on a focused control keep their native action; game shortcuts still work elsewhere',()=>{
 const calls={lock:0,play:0,stop:0,answer:0};
 const context={dialog:null,helpOpen:false,screen:'game',question:{audioSrc:'fixture.mp3'},audioPlaying:false,hasQuestionAudio:()=>true,selectAnswer:()=>calls.answer++,lockAnswer:()=>calls.lock++,playQuestionAudio:()=>calls.play++,stopQuestionAudio:()=>calls.stop++,lifelineRef:{current:null}};
 vm.runInNewContext(keyboardHandler+';this.key=onKeyDown;',context);
 function key(value,control=false,prevented=false){let preventedHere=false;context.key({key:value,code:value===' '?'Space':value,defaultPrevented:prevented,target:{tagName:control?'BUTTON':'BODY',closest:()=>control?{}:null},preventDefault:()=>preventedHere=true});return preventedHere;}
 assert.equal(key('Enter',true),false);assert.equal(key(' ',true),false);assert.equal(calls.lock,0);assert.equal(calls.play,0);
 assert.equal(key('Enter'),true);assert.equal(calls.lock,1);
 key(' ');assert.equal(calls.play,1);context.audioPlaying=true;key(' ');assert.equal(calls.stop,1);
 key('a',false,true);assert.equal(calls.answer,0);key('a');assert.equal(calls.answer,1);
});
test('recording completion is distinct from an error, rejected playback or a stopped excerpt',async()=>{
 const context={};vm.runInNewContext(audioClass+';this.Director=AudioDirector;',context);
 const director=new context.Director(),results=[];let current,blocked=false;
 director.stopExcerpt=function(){this.excerptAudio=null;this.excerptPlaying=false;};
 director.makeAudio=()=>{const events={};current={events,addEventListener:(name,callback)=>events[name]=callback,play:()=>blocked?Promise.reject(Error('Blocked')):Promise.resolve()};return current;};
 director.fadeOutMusicForExcerpt=(seconds,callback)=>callback();director.fadeInMusicAfterExcerpt=()=>{};
 director.playFileExcerpt('fixture.mp3',done=>results.push(done));current.events.ended();assert.deepEqual(results,[true]);
 director.playFileExcerpt('fixture.mp3',done=>results.push(done));current.events.error();current.events.ended();assert.deepEqual(results,[true,false]);
 director.playFileExcerpt('fixture.mp3',done=>results.push(done));director.stopExcerpt();current.events.ended();assert.deepEqual(results,[true,false]);
 blocked=true;director.playFileExcerpt('fixture.mp3',done=>results.push(done));await Promise.resolve();assert.deepEqual(results,[true,false,false]);
});
