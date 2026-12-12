const { useEffect: useGenericEffect, useMemo: useGenericMemo, useRef: useGenericRef, useState: useGenericState } = React;

(() => {
  const CONFIG = (() => { try { return JSON.parse(sessionStorage.getItem("worksheetSourceConfig") || "null"); } catch { return null; } })();
  if (!CONFIG?.activityId || ["intervals", "music-dictionary"].includes(CONFIG.activityId)) return;

  const DEFINITIONS = {
    "keyboard-notes": { title: "Keyboard Note Identification", subtitle: "Identify notes on the keyboard and match written notes to keys.", icon: "app-icons/keyboard-icon.svg?v=20261113-intrinsic", instructions: "Identify notes and mark the requested keys on the keyboard.", response: "text" },
    enharmonics: { title: "Accidentals", subtitle: "Identify and use accidentals and enharmonic equivalents.", icon: "app-icons/accidentals-icon.svg", instructions: "Write the enharmonic equivalent of each note.", response: "stave" },
    keysig: { title: "Key Signatures", subtitle: "Identify key signatures and scale degrees.", icon: "app-icons/key-signatures-icon.svg", instructions: "Identify the key signatures shown below.", response: "mixed" },
    notenaming: { title: "Note Identification", subtitle: "Identify note names in the treble and bass clef.", icon: "app-icons/notenaming-icon.svg", instructions: "Name each note shown below.", response: "text" },
    tonic: { title: "Key Signatures", subtitle: "Identify key signatures and scale degrees.", icon: "app-icons/key-signatures-icon.svg", instructions: "Circle the requested scale degree in each melody.", response: "mark" },
    transposing: { title: "Transposing", subtitle: "Transpose between the treble and bass clefs.", icon: "app-icons/transposing-icon.svg", instructions: "Transpose the following notes one octave lower into the bass clef.", response: "stave" },
    barlines: { title: "Barlines", subtitle: "Insert barlines at the correct place in the music.", icon: "app-icons/barlines-icon.svg", instructions: "Insert the missing barlines in each example and finish with a double barline.", response: "mark", large: true },
    rests: { title: "Rests", subtitle: "Identify and apply rests.", icon: "app-icons/rests-icon.svg", instructions: "Write the missing rest in each outlined space. Be sure to check the time signature.", response: "stave", large: true },
    rhythmsums: { title: "Rhythm Sums", subtitle: "Calculate rhythm values.", icon: "app-icons/rhythm-sums-icon.svg", instructions: "Calculate the total number of beats in each sum.", response: "text" },
    timesig: { title: "Time Signatures", subtitle: "Identify time signatures.", icon: "app-icons/time-signatures-icon.svg", instructions: "Insert the missing time signature in each example.", response: "mark", large: true },
    triplets: { title: "Triplets", subtitle: "Identify quaver and crotchet triplets.", icon: "app-icons/triplets-icon.svg", instructions: "Place a 3 over each example of a quaver triplet or crotchet triplet.", response: "mark", large: true },
    accidentals: { title: "Accidentals", subtitle: "Identify and use accidentals and enharmonic equivalents.", icon: "app-icons/accidentals-icon.svg", instructions: "Identify tones and semitones or write the requested note.", response: "mixed" },
    chords: { title: "Chords", subtitle: "Identify, create and apply chords in music.", icon: "app-icons/chords-icon.svg", instructions: "Name or complete the chords shown below.", response: "mixed" },
    articulation: { title: "Articulation Markings", subtitle: "Identify and apply staccatos, slurs, accents and phrase markings.", icon: "app-icons/articulation-markings-icon.svg", instructions: "Identify or apply the articulation markings shown below.", response: "mixed" },
    dynamics: { title: "Dynamics", subtitle: "Interpret and apply dynamics in the music.", icon: "app-icons/dynamics-icon.svg", instructions: "Give the meaning or add the correct dynamic.", response: "mixed" },
    missingnotes: { title: "Melodic Dictation", subtitle: "Identify and complete melodic patterns.", icon: "app-icons/insert-missing-notes-icon.svg", instructions: "Complete each musical pattern in the blank bar.", response: "stave", large: true },
    practicequestions: { title: "Practice Questions", subtitle: "Complete exam-style questions combining multiple music literacy concepts.", icon: "app-icons/practice-app-icon.svg", instructions: "Complete the mixed music literacy questions below.", response: "mixed" },
    "concept-recall": { title: "Recall", subtitle: "Name as many musical concepts as you can under each category.", icon: "app-icons/concept-recall-icon.svg", instructions: "Write as many musical concepts as you can under each category.", response: "text" },
  };
  DEFINITIONS.crossword = { title: "Crosswords", subtitle: "Solve musical clues to complete the crossword.", icon: "app-icons/crosswords-grid-icon.svg", instructions: "Use the clues to complete the crossword. Ignore spaces and punctuation." };
  DEFINITIONS.wordsearch = { title: "Word Search", subtitle: "Find musical terms hidden in the letter grid.", icon: "app-icons/wordsearch-icon.svg", instructions: "Find the musical concepts in the grid." };
  DEFINITIONS.dominoes = { title: "Dominoes", subtitle: "Match musical definitions to build a domino chain.", icon: "app-icons/dominoes-icon.svg", instructions: "Cut out the cards. Read the definition on the Start card aloud. Match it to the concept on the next card and continue until End." };
  const DEF = DEFINITIONS[CONFIG.activityId];
  if (CONFIG.version !== 1 || !Object.hasOwn(DEFINITIONS, CONFIG.activityId) || !CONFIG.settings) {
    ReactDOM.createRoot(document.getElementById("root")).render(<window.MLH.WorksheetStart />);
    return;
  }
  document.title = CONFIG.pageTitle || DEF.title;
  document.querySelector('link[rel="icon"]').href = new URL(DEF.icon, window.location.href).toString();
  function returnToWorksheetActivity() {
    let saved;
    try {
      saved = sessionStorage.getItem("worksheetReturnUrl");
      if (["chords","accidentals","enharmonics"].includes(CONFIG.activityId)) sessionStorage.setItem("worksheetReturnConfig",JSON.stringify(CONFIG));
    } catch { /* Returning to the activity still works without saved settings. */ }
    const target = saved || CONFIG.sourceUrl || "index.html";
    if (["crossword", "wordsearch", "dominoes", "rhythmsums", "rests", "barlines", "transposing", "notenaming", "missingnotes", "keyboard-notes", "keysig", "tonic", "chords", "accidentals", "enharmonics"].includes(CONFIG.activityId)) window.location.href = target;
    else if (saved && window.history.length > 1) window.history.back();
    else window.location.href = target;
  }

  document.body.classList.toggle("worksheet-activity-tonic", CONFIG.activityId === "tonic");
  const LEVEL_NAMES = { N3: "National 3", N4: "National 4", N5: "National 5", H: "Higher", AH: "Advanced Higher", Custom: "Custom" };
  const level = CONFIG.settings?.level || "Custom";
  const random = (items) => items[Math.floor(Math.random() * items.length)];
  const NOTES = [0,1,2,3,4,5,6,7,8];
  const NOTE_NAMES = ["E", "F", "G", "A", "B", "C", "D", "E", "F"];
  const KEYS = ["C major", "G major", "F major", "D major", "B♭ major", "A minor", "E minor", "D minor"];
  const KEYSIG_WORKSHEET_KEYS={
    "c-major":{id:"c-major",label:"C major",signature:[],tonicStep:-2},
    "a-minor":{id:"a-minor",label:"A minor",signature:[],tonicStep:3,leadingStep:2},
    "g-major":{id:"g-major",label:"G major",signature:[{type:"sharp",step:8}],tonicStep:2},
    "f-major":{id:"f-major",label:"F major",signature:[{type:"flat",step:4}],tonicStep:1},
    "d-major":{id:"d-major",label:"D major",signature:[{type:"sharp",step:8},{type:"sharp",step:5}],tonicStep:-1},
    "bb-major":{id:"bb-major",label:"B flat major",signature:[{type:"flat",step:4},{type:"flat",step:7}],tonicStep:4},
    "e-minor":{id:"e-minor",label:"E minor",signature:[{type:"sharp",step:8}],tonicStep:0,leadingStep:6},
    "d-minor":{id:"d-minor",label:"D minor",signature:[{type:"flat",step:4}],tonicStep:-1,leadingStep:5},
  };
  const KEYSIG_LEVEL_KEYS={N5:["c-major","a-minor","g-major","f-major"],AH:["c-major","a-minor","g-major","f-major","d-major","bb-major","e-minor","d-minor"]};
  const MISSING_NOTES_PATTERNS={
    "2/4":[["crotchet","crotchet"],["minim"],["quaver","quaver","crotchet"]],
    "3/4":[["crotchet","crotchet","crotchet"],["minim","crotchet"],["crotchet","minim"],["quaver","quaver","crotchet","crotchet"]],
    "4/4":[["crotchet","crotchet","crotchet","crotchet"],["minim","crotchet","crotchet"],["crotchet","crotchet","minim"],["semibreve"],["quaver","quaver","crotchet","minim"]],
  };
  const MISSING_NOTES_RHYTHM_SPACING={semibreve:3.4,minim:2.15,crotchet:1.35,quaver:.95};
  const BARLINES_LEVEL_RULES={
    N3:{rhythms:["crotchet","minim","dotted-minim","semibreve"],times:["2/4","3/4","4/4"],range:[0,8]},
    N4:{rhythms:["crotchet","minim","dotted-minim","semibreve","quaver","semiquaver"],times:["2/4","3/4","4/4"],range:[-2,10]},
    N5:{rhythms:["crotchet","minim","dotted-minim","semibreve","quaver","semiquaver","dotted-crotchet","dotted-quaver"],times:["2/4","3/4","4/4"],range:[-2,10]},
    H:{rhythms:["crotchet","minim","dotted-minim","semibreve","quaver","semiquaver","dotted-crotchet","dotted-quaver","rests"],times:["2/4","3/4","4/4","6/8","9/8","12/8"],range:[-2,10]},
    AH:{rhythms:["crotchet","minim","dotted-minim","semibreve","quaver","semiquaver","dotted-crotchet","dotted-quaver","rests","ties","syncopation"],times:["2/4","3/4","4/4","5/4","6/8","9/8","12/8"],range:[-4,12]},
  };
  const TIME_SIGNATURE_LEVEL_KEYS={N3:["C"],N4:["C"],N5:["C","G","F","Am"],H:["C","G","F","Am"],AH:["C","G","F","Am","D","Bb","Em","Dm"]};
  const TIME_SIGNATURE_KEY_IDS={C:"c-major",G:"g-major",F:"f-major",Am:"a-minor",D:"d-major",Bb:"bb-major",Em:"e-minor",Dm:"d-minor"};
  const TRIPLET_TIME_SIGNATURES=[{id:"2/4",beats:2},{id:"3/4",beats:3},{id:"4/4",beats:4}];
  const TRIPLET_KEYS=["c-major","g-major","a-minor","f-major"];
  const TRIPLET_FILL_PATTERNS={
    quaver:{0:[[]],1:[["quaver","quaver"],["crotchet"]],2:[["quaver","quaver","quaver","quaver"],["quaver","quaver","crotchet"],["crotchet","quaver","quaver"]],3:[["quaver","quaver","quaver","quaver","crotchet"],["quaver","quaver","crotchet","quaver","quaver"],["crotchet","quaver","quaver","crotchet"]],4:[["quaver","quaver","quaver","quaver","crotchet","crotchet"],["quaver","quaver","crotchet","quaver","quaver","crotchet"],["crotchet","quaver","quaver","crotchet","quaver","quaver"]]},
    crotchet:{0:[[]],1:[["crotchet"]],2:[["minim"],["crotchet","crotchet"]],3:[["dotted-minim"],["minim","crotchet"],["crotchet","minim"],["crotchet","crotchet","crotchet"]],4:[["semibreve"],["minim","minim"],["minim","crotchet","crotchet"],["crotchet","crotchet","minim"],["crotchet","crotchet","crotchet","crotchet"]]},
  };
  const BARLINES_SIMPLE_PATTERNS={
    "2/4":[["minim"],["crotchet","crotchet"],["quaver-group-2","crotchet"],["crotchet","quaver-group-2"],["quaver-group-2","quaver-group-2"],["semiquaver-group-4","semiquaver-group-4"],["semiquaver-group-4","crotchet"],["crotchet","semiquaver-group-4"],["quaver-2semiquavers","crotchet"],["2semiquavers-quaver","crotchet"],["dotted-quaver-semiquaver","crotchet"],["dotted-crotchet","quaver"],["quaver","dotted-crotchet"],["crotchet-rest","crotchet"],["crotchet","crotchet-rest"],["quaver-rest","quaver","crotchet"]],
    "3/4":[["dotted-minim"],["minim","crotchet"],["crotchet","minim"],["crotchet","crotchet","crotchet"],["quaver-group-2","crotchet","crotchet"],["crotchet","quaver-group-2","crotchet"],["crotchet","crotchet","quaver-group-2"],["semiquaver-group-4","semiquaver-group-4","semiquaver-group-4"],["semiquaver-group-4","crotchet","crotchet"],["crotchet","semiquaver-group-4","crotchet"],["dotted-crotchet","quaver","crotchet"],["crotchet","dotted-crotchet","quaver"],["crotchet-rest","crotchet","crotchet"],["crotchet","crotchet-rest","crotchet"],["crotchet","crotchet","crotchet-rest"]],
    "4/4":[["semibreve"],["minim","minim"],["minim","crotchet","crotchet"],["crotchet","crotchet","minim"],["crotchet","crotchet","crotchet","crotchet"],["quaver-group-2","crotchet","crotchet","crotchet"],["crotchet","quaver-group-2","crotchet","crotchet"],["crotchet","crotchet","quaver-group-2","crotchet"],["quaver-group-2","quaver-group-2","minim"],["semiquaver-group-4","semiquaver-group-4","semiquaver-group-4","semiquaver-group-4"],["semiquaver-group-4","crotchet","crotchet","crotchet"],["crotchet","quaver-2semiquavers","crotchet","crotchet"],["crotchet","crotchet","2semiquavers-quaver","crotchet"],["dotted-crotchet","quaver","minim"],["minim","dotted-crotchet","quaver"],["semibreve-rest"],["minim-rest","minim"],["crotchet","crotchet-rest","minim"]],
    "5/4":[["semibreve","crotchet"],["crotchet","semibreve"],["minim","minim","crotchet"],["crotchet","minim","minim"],["crotchet","crotchet","crotchet","crotchet","crotchet"],["syncopated-crotchets","minim","crotchet"],["minim","syncopated-crotchets","crotchet"],["dotted-crotchet","quaver","minim","crotchet"],["crotchet","dotted-crotchet","quaver","minim"],["quaver-group-2","crotchet","crotchet","minim"],["semiquaver-group-4","crotchet","crotchet","minim"]],
  };
  const BARLINES_COMPOUND_BEATS=[["dotted-crotchet"],["crotchet","quaver"],["quaver","crotchet"],["quaver-group-3"],["dotted-crotchet-rest"]];
  const BARLINES_RHYTHM_SPACING={semibreve:8,"dotted-minim":6,minim:4,"dotted-crotchet":3,crotchet:2.2,quaver:1.15,"dotted-quaver":1.5,semiquaver:.72,"semibreve-rest":8,"minim-rest":4,"dotted-crotchet-rest":3,"crotchet-rest":2.2,"quaver-rest":1.15};
  const barlinesExpandToken=(token)=>token==="syncopated-crotchets"?["quaver","tie","crotchet","quaver"]:token==="quaver-group-2"?["quaver","quaver"]:token==="quaver-group-3"?["quaver","quaver","quaver"]:token==="semiquaver-group-4"?["semiquaver","semiquaver","semiquaver","semiquaver"]:token==="quaver-2semiquavers"?["quaver","semiquaver","semiquaver"]:token==="2semiquavers-quaver"?["semiquaver","semiquaver","quaver"]:token==="dotted-quaver-semiquaver"?["dotted-quaver","semiquaver"]:[token];
  const barlinesExplicitBeam=(token)=>["quaver-group-2","quaver-group-3","semiquaver-group-4","quaver-2semiquavers","2semiquavers-quaver","dotted-quaver-semiquaver"].includes(token);
  function barlinesEnabledRhythms(){
    const rules=BARLINES_LEVEL_RULES[level]||BARLINES_LEVEL_RULES.N3, configured=CONFIG.settings?.enabledRhythms||{};
    if(Object.keys(configured).length)return configured;
    return Object.fromEntries([...rules.rhythms.map(rhythm=>[rhythm,true]),...rules.times.map(signature=>[`time-${signature}`,true])]);
  }
  function barlinesRhythmAllowed(rhythm,enabled,restsEnabled){
    if(rhythm==="tie")return !!enabled.ties;
    if(rhythm.endsWith("-rest")){
      if(!restsEnabled||!enabled.rests)return false;
      if(CONFIG.activityId==="timesig"&&!['dotted-crotchet-rest','crotchet-rest','quaver-rest'].includes(rhythm))return false;
      if(rhythm==="semibreve-rest")return !!enabled.semibreve;
      if(rhythm==="minim-rest")return !!enabled.minim;
      if(rhythm==="dotted-crotchet-rest")return !!enabled["dotted-crotchet"];
      if(rhythm==="quaver-rest")return !!enabled.quaver;
      return !!enabled.crotchet;
    }
    return !!enabled[rhythm];
  }
  function barlinesTokenAllowed(token,enabled,restsEnabled){
    if(token==="syncopated-crotchets")return !!enabled.syncopation&&(CONFIG.activityId==="timesig"||!!enabled.ties)&&!!enabled.quaver&&!!enabled.crotchet;
    if(CONFIG.activityId==="timesig"&&(level==="H"||level==="AH")&&token==="semiquaver-group-4")return false;
    return barlinesExpandToken(token).every(rhythm=>barlinesRhythmAllowed(rhythm,enabled,restsEnabled));
  }
  const barlinesPatternAllowed=(pattern,enabled,restsEnabled)=>pattern.reduce((count,token)=>count+barlinesExpandToken(token).filter(rhythm=>rhythm==="semiquaver").length,0)<=8&&pattern.every(token=>barlinesTokenAllowed(token,enabled,restsEnabled));
  const barlinesCore = window.BARLINES_CORE.create(Math.random);
  function makeSharedBarlinesQuestion(base) {
    const settings=barlinesCore.normaliseSettings(level,CONFIG.settings?.enabledRhythms,CONFIG.settings?.restsEnabled);
    const q=barlinesCore.buildQuestion(level,barlinesCore.levelTimeTypes(level,settings.enabledRhythms),settings.enabledRhythms,settings.restsEnabled,{compact:true});
    const items=q.items.map(item=>({...item,step:item.pitch?.step??4,writtenAccidental:item.pitch?.writtenAccidental===1?"sharp":null}));
    const bars=Array.from({length:q.totalBars},(_,barIndex)=>items.filter(item=>item.barIndex===barIndex));
    return {...base,prompt:"",timeSignature:q.timeSignature.id,bars,barlineItems:items,barlineQuestion:q,answer:"Correct barlines shown",response:"mark"};
  }
  function makeBarlinesQuestion(base,index){
    if(CONFIG.activityId==="barlines")return makeSharedBarlinesQuestion(base);
    const rules=BARLINES_LEVEL_RULES[level]||BARLINES_LEVEL_RULES.N3, restsEnabled=CONFIG.settings?.restsEnabled!==false;
    let enabled=barlinesEnabledRhythms();
    const supported=(configuredTimeSignatures().filter(signature=>rules.times.includes(signature))).filter(signature=>signature.includes("/8")?BARLINES_COMPOUND_BEATS.some(pattern=>barlinesPatternAllowed(pattern,enabled,restsEnabled)):(BARLINES_SIMPLE_PATTERNS[signature]||[]).some(pattern=>barlinesPatternAllowed(pattern,enabled,restsEnabled)));
    if(!supported.length&&CONFIG.activityId==="timesig")enabled=Object.fromEntries(rules.rhythms.map(rhythm=>[rhythm,true]));
    const timeSignature=CONFIG.activityId==="timesig"?nextWorksheetVariantChoice("timesig-metre",supported.length?supported:rules.times,index):(supported.length?supported:rules.times)[Math.abs(index)%Math.max(1,(supported.length?supported:rules.times).length)];
    const preferredByLevel={N4:["semiquaver","quaver",null],N5:["dotted-quaver","dotted-crotchet","semiquaver","quaver",null],H:["rest","dotted-quaver","semiquaver",null],AH:["semiquaver","dotted-quaver","rest","syncopated",null]};
    const preferred=CONFIG.activityId==="timesig"?nextWorksheetVariantChoice("timesig-rhythm",(preferredByLevel[level]||[null]).map(value=>value||""),index):(preferredByLevel[level]||[])[Math.abs(index)%(preferredByLevel[level]||[null]).length];
    const containsPreferred=(pattern)=>!preferred||(preferred==="rest"?pattern.some(token=>token.includes("rest")):preferred==="syncopated"?pattern.includes("syncopated-crotchets"):pattern.some(token=>barlinesExpandToken(token).includes(preferred)));
    const barCount=timeSignature==="12/8"?2:["4/4","5/4","9/8"].includes(timeSignature)?3:4, tokenBars=[];
    for(let barIndex=0;barIndex<barCount;barIndex+=1){
      if(timeSignature.includes("/8")){
        const groupCount=Number(timeSignature.split("/")[0])/3, allowed=BARLINES_COMPOUND_BEATS.filter(pattern=>barlinesPatternAllowed(pattern,enabled,restsEnabled));
        tokenBars.push(Array.from({length:groupCount},(_,groupIndex)=>{const preferredGroups=allowed.filter(containsPreferred), pool=barIndex===0&&groupIndex===0&&preferredGroups.length?preferredGroups:allowed;return CONFIG.activityId==="timesig"?random(pool):pool[(Math.abs(index)+barIndex+groupIndex)%pool.length];}).flat());
      }else{
        const allowed=(BARLINES_SIMPLE_PATTERNS[timeSignature]||BARLINES_SIMPLE_PATTERNS["4/4"]).filter(pattern=>barlinesPatternAllowed(pattern,enabled,restsEnabled));
        const preferredPatterns=allowed.filter(containsPreferred), pool=barIndex===0&&preferredPatterns.length?preferredPatterns:allowed;
        tokenBars.push(CONFIG.activityId==="timesig"?random(pool):pool[(Math.abs(index)+barIndex)%pool.length]);
      }
    }
    const items=[], bars=[], [minStep,maxStep]=rules.range;let previous=Math.max(minStep,Math.min(maxStep,random([1,2,3,4,5,6]))), pendingTie=false;
    tokenBars.forEach((tokens,barIndex)=>{const barItems=[];tokens.forEach((token,tokenIndex)=>{const expanded=barlinesExpandToken(token), beamGroupId=barlinesExplicitBeam(token)?`bar-${barIndex}-group-${tokenIndex}`:null;expanded.forEach(rhythm=>{if(rhythm==="tie"){if(items.length)items[items.length-1].tieToNext=true;pendingTie=true;return;}const isRest=rhythm.endsWith("-rest");if(!isRest){if(!pendingTie){const choices=[previous-2,previous-1,previous,previous+1,previous+2].filter(step=>step>=minStep&&step<=maxStep);previous=random(choices);}pendingTie=false;}const item={rhythm,step:previous,isRest,beamGroupId,tieToNext:false,barIndex};items.push(item);barItems.push(item);});});bars.push(barItems);});
    if(level==="AH"&&enabled.ties&&items.length>3&&Math.abs(index)%3===0){const boundary=bars[1].length?items.indexOf(bars[1][bars[1].length-1]):-1,next=boundary+1;if(boundary>=0&&items[next]&&!items[boundary].isRest&&!items[next].isRest){items[boundary].tieToNext=true;items[next].step=items[boundary].step;}}
    items.forEach((item,itemIndex)=>{const tiedNote=items[itemIndex+1];if(item.tieToNext&&tiedNote&&!item.isRest&&!tiedNote.isRest)tiedNote.step=item.step;});
    return {...base,prompt:"",timeSignature,bars,barlineItems:items,answer:"Correct barlines shown",response:"mark"};
  }
  const recentTimeSignatureQuestions=[];
  function makeTimeSignatureQuestion(base,index){
    let question,fingerprint;
    for(let attempt=0;attempt<20;attempt++){
      question=makeTimeSignatureCandidate(base,index);
      fingerprint=JSON.stringify([question.key.id,question.timeSignature,question.givenTimeSignature,question.bars]);
      if(!recentTimeSignatureQuestions.includes(fingerprint))break;
    }
    if(index>=0){recentTimeSignatureQuestions.push(fingerprint);if(recentTimeSignatureQuestions.length>20)recentTimeSignatureQuestions.shift();}
    return question;
  }
  function makeTimeSignatureCandidate(base,index){
    const question=makeBarlinesQuestion(base,index), enabled=barlinesEnabledRhythms(), configuredKeys=enabledKeys(enabled,"key-"), availableKeys=configuredKeys.length?configuredKeys:(TIME_SIGNATURE_LEVEL_KEYS[level]||TIME_SIGNATURE_LEVEL_KEYS.N3), keyName=nextWorksheetVariantChoice("timesig-key",availableKeys,index), key=KEYSIG_WORKSHEET_KEYS[TIME_SIGNATURE_KEY_IDS[keyName]]||KEYSIG_WORKSHEET_KEYS["c-major"];
    let givenTimeSignature=null;
    if(level==="AH"&&enabled["time-changes"]&&Math.random()<.3){
      let given=makeBarlinesQuestion(base,-1);
      for(let attempt=0;attempt<20&&given.timeSignature===question.timeSignature;attempt++)given=makeBarlinesQuestion(base,-1);
      if(given.timeSignature!==question.timeSignature){givenTimeSignature=given.timeSignature;question.bars=[given.bars[0],question.bars[0]];question.barlineItems=question.bars.flat();}
    }
    question.bars.forEach((bar,barIndex)=>{const shown=new Set();bar.forEach(item=>{item.barIndex=barIndex;item.tieToNext=false;const sharp=!item.isRest&&keyName==="Am"&&NOTE_NAMES[((item.step%7)+7)%7]==="G";item.writtenAccidental=sharp&&!shown.has(item.step)?"sharp":null;if(sharp)shown.add(item.step);});});
    return {...question,key,givenTimeSignature,prompt:"",answer:question.timeSignature,response:"mark"};
  }
  function makeTripletsQuestion(base,index){
    const timeSignature=nextWorksheetVariantChoice("triplet-metre",TRIPLET_TIME_SIGNATURES,index),key=KEYSIG_WORKSHEET_KEYS[nextWorksheetVariantChoice("triplet-key",TRIPLET_KEYS,index)],barCount=timeSignature.id==="4/4"?3:4,targetCount=nextWorksheetVariantChoice("triplet-count",[1,2,3],index);
    const candidates=Array.from({length:barCount},(_,i)=>i);
    for(let i=candidates.length-1;i>0;i--){const other=Math.floor(Math.random()*(i+1));[candidates[i],candidates[other]]=[candidates[other],candidates[i]];}
    const targetBars=new Set(candidates.slice(0,targetCount)),bars=[],barlineItems=[],tripletGroups=[];
    let previousStep=random([2,3,4,5]);
    for(let barIndex=0;barIndex<barCount;barIndex+=1){
      const isTarget=targetBars.has(barIndex),tripletType=isTarget?nextWorksheetVariantChoice("triplet-kind",["quaver","crotchet"],index):random(["quaver","crotchet"]),tripletRhythm=tripletType==="quaver"?"triplet-quaver":"triplet-crotchet",tripletBeats=tripletType==="quaver"?1:2,fillBeats=timeSignature.beats-(isTarget?tripletBeats:0),groupId=isTarget?`triplet-${barIndex}`:null;
      const beforeBeats=isTarget?Math.floor(Math.random()*(fillBeats+1)):fillBeats,fill=(beats)=>random(TRIPLET_FILL_PATTERNS[tripletType][beats]||TRIPLET_FILL_PATTERNS.crotchet[beats]).map(rhythm=>({rhythm,tripletGroupId:null}));
      const tokens=[...fill(beforeBeats),...(isTarget?Array.from({length:3},()=>({rhythm:tripletRhythm,tripletGroupId:groupId})):[]),...fill(fillBeats-beforeBeats)],bar=[];
      let ordinaryBeamIndex=0,ordinaryBeamId=null;const shownAccidentals=new Set();
      tokens.forEach((token,tokenIndex)=>{
        const displayRhythm=token.rhythm==="triplet-quaver"?"quaver":token.rhythm==="triplet-crotchet"?"crotchet":token.rhythm,choices=[previousStep-2,previousStep-1,previousStep,previousStep+1,previousStep+2].filter(step=>step>=-2&&step<=10),step=random(choices);previousStep=step;
        if(displayRhythm==="quaver"&&!token.tripletGroupId){if(tokenIndex===0||tokens[tokenIndex-1]?.tripletGroupId||tokens[tokenIndex-1]?.rhythm!=="quaver"){ordinaryBeamIndex+=1;ordinaryBeamId=`ordinary-${barIndex}-${ordinaryBeamIndex}`;}}else if(displayRhythm!=="quaver")ordinaryBeamId=null;
        const needsSharp=key.id==="a-minor"&&NOTE_NAMES[((step%7)+7)%7]==="G",accidentalKey=`${step}-sharp`,writtenAccidental=needsSharp&&!shownAccidentals.has(accidentalKey)?"sharp":null;if(needsSharp)shownAccidentals.add(accidentalKey);
        const item={rhythm:displayRhythm,tripletRhythm:token.rhythm,tripletGroupId:token.tripletGroupId,step,isRest:false,beamGroupId:token.tripletGroupId?(tripletType==="quaver"?token.tripletGroupId:null):ordinaryBeamId,tieToNext:false,barIndex,writtenAccidental};bar.push(item);barlineItems.push(item);
      });
      if(groupId)tripletGroups.push({id:groupId,type:tripletType});
      bars.push(bar);
    }
    return {...base,prompt:"",timeSignature:timeSignature.id,key,bars,barlineItems,tripletGroups,answer:"All triplets marked",response:"mark"};
  }

  const RESTS_TIME_SIGNATURES={
    "2/4":{type:"simple",units:8},"3/4":{type:"simple",units:12},"4/4":{type:"simple",units:16},
    "6/8":{type:"compound",units:12,groups:2},"9/8":{type:"compound",units:18,groups:3},"12/8":{type:"compound",units:24,groups:4},
  };
  const RESTS_OPTIONS=["semibreve-rest","minim-rest","dotted-crotchet-rest","crotchet-rest","quaver-rest"];
  const RESTS_UNITS={"semibreve-rest":999,"minim-rest":8,"dotted-crotchet-rest":6,"crotchet-rest":4,"quaver-rest":2};
  const RESTS_LABELS={"semibreve-rest":"Semibreve rest","minim-rest":"Minim rest","dotted-crotchet-rest":"Dotted crotchet rest","crotchet-rest":"Crotchet rest","quaver-rest":"Quaver rest"};
  const restsGenerator=CONFIG.activityId==="rests"?window.MLH.RestsQuestionCore.create():null;
  const restsExampleGenerator=CONFIG.activityId==="rests"?window.MLH.RestsQuestionCore.create():null;
  function restsNotesFromTokens(tokens,startStep,prefix){
    let step=startStep;
    const items=[];
    tokens.forEach((token,tokenIndex)=>{
      const expanded=barlinesExpandToken(token),beamGroupId=barlinesExplicitBeam(token)?`${prefix}-${tokenIndex}`:null;
      expanded.forEach(rhythm=>{const choices=[step-1,step,step+1].filter(value=>value>=0&&value<=8);step=random(choices);items.push({rhythm,step,isRest:false,beamGroupId,tieToNext:false});});
    });
    return {items,nextStep:step};
  }
  function makeRestsQuestion(base,index){
    const configured=CONFIG.settings?.enabledOptions||{}, options=window.MLH.RestsQuestionCore.valid(configured)?configured:{};
    const template=(index<0?restsExampleGenerator:restsGenerator).next(options),timeSignature=template.timeSignature;
    const before=restsNotesFromTokens(template.before,random([1,2,3,4,5,6]),`rests-before-${base.id}`), after=restsNotesFromTokens(template.after,before.nextStep,`rests-after-${base.id}`);
    const missingBoxes=template.answers.map((rest,boxIndex)=>({id:`${base.id}-missing-${boxIndex}`,answer:rest,units:template.isFullBar?RESTS_TIME_SIGNATURES[timeSignature].units:RESTS_UNITS[rest],isFullBar:Boolean(template.isFullBar)}));
    const missingItems=missingBoxes.map(box=>({rhythm:"missing",missingBoxId:box.id,units:box.units,isFullBar:box.isFullBar}));
    return {...base,prompt:"",timeSignature,restItems:[...before.items,...missingItems,...after.items],missingBoxes,answer:template.answers.map(rest=>RESTS_LABELS[rest]).join(" and "),response:"stave"};
  }
  function missingNotesBarPositions(rhythms,start,end,{first=false,final=false}={}){
    const scoreStart=start+(first?4:15), scoreEnd=end-(final?24:4);
    const units=rhythms.reduce((sum,rhythm)=>sum+(MISSING_NOTES_RHYTHM_SPACING[rhythm]||1.35),0);
    const unit=Math.max(1,scoreEnd-scoreStart)/Math.max(1,units);
    let cursor=scoreStart+unit*.38;
    return rhythms.map(rhythm=>{const x=cursor;cursor+=(MISSING_NOTES_RHYTHM_SPACING[rhythm]||1.35)*unit;return x;});
  }
  const RHYTHM_SUMS_LEVELS={
    N3:{rhythmIds:["crotchet","minim","dotted-minim","semibreve"],beamedIds:[],includeRests:false},
    N4:{rhythmIds:["crotchet","minim","dotted-minim","semibreve","quaver","semiquaver"],beamedIds:["two-quavers","four-semiquavers"],includeRests:false},
    N5:{rhythmIds:["crotchet","minim","dotted-minim","semibreve","quaver","semiquaver","dotted-crotchet","dotted-quaver"],beamedIds:["two-quavers","four-semiquavers","dotted-quaver-semiquaver","scotch-snap"],includeRests:false},
    H:{rhythmIds:["crotchet","minim","dotted-minim","semibreve","quaver","semiquaver","dotted-crotchet","dotted-quaver"],beamedIds:["two-quavers","four-semiquavers","dotted-quaver-semiquaver","scotch-snap","triplet-quavers","triplet-crotchets"],includeRests:true},
  };
  const WORKSHEET_RHYTHMS = {
    semibreve:{id:"semibreve",kind:"single",rhythm:"semibreve",beats:4}, "dotted-minim":{id:"dotted-minim",kind:"single",rhythm:"dotted-minim",beats:3},
    minim:{id:"minim",kind:"single",rhythm:"minim",beats:2}, "dotted-crotchet":{id:"dotted-crotchet",kind:"single",rhythm:"dotted-crotchet",beats:1.5},
    crotchet:{id:"crotchet",kind:"single",rhythm:"crotchet",beats:1}, "dotted-quaver":{id:"dotted-quaver",kind:"single",rhythm:"dotted-quaver",beats:.75},
    quaver:{id:"quaver",kind:"single",rhythm:"quaver",beats:.5}, semiquaver:{id:"semiquaver",kind:"single",rhythm:"semiquaver",beats:.25},
    "two-quavers":{id:"two-quavers",kind:"beamed",rhythms:["quaver","quaver"],beats:1}, "four-semiquavers":{id:"four-semiquavers",kind:"beamed",rhythms:["semiquaver","semiquaver","semiquaver","semiquaver"],beats:1},
    "dotted-quaver-semiquaver":{id:"dotted-quaver-semiquaver",kind:"beamed",rhythms:["dotted-quaver","semiquaver"],beats:1}, "scotch-snap":{id:"scotch-snap",kind:"beamed",rhythms:["semiquaver","dotted-quaver"],beats:1},
    "triplet-quavers":{id:"triplet-quavers",kind:"triplet",rhythms:["quaver","quaver","quaver"],beats:1}, "triplet-crotchets":{id:"triplet-crotchets",kind:"triplet",rhythms:["crotchet","crotchet","crotchet"],beats:2},
  };
  const RHYTHM_SUM_RESTS={semibreve:"semibreve-rest","dotted-minim":"dotted-minim-rest",minim:"minim-rest","dotted-crotchet":"dotted-crotchet-rest",crotchet:"crotchet-rest","dotted-quaver":"dotted-quaver-rest",quaver:"quaver-rest"};
  const TRANSPOSING_RHYTHM_SPACING={minim:3.4,"dotted-crotchet":2.45,crotchet:1.65,quaver:.95};
  const N5_WORKSHEET_CHORDS = [
    { answer:"C major", notes:[{step:-2,letter:"C"},{step:0,letter:"E"},{step:2,letter:"G"}] },
    { answer:"F major", notes:[{step:1,letter:"F"},{step:3,letter:"A"},{step:5,letter:"C"}] },
    { answer:"G major", notes:[{step:2,letter:"G"},{step:4,letter:"B"},{step:6,letter:"D"}] },
    { answer:"A minor", notes:[{step:3,letter:"A"},{step:5,letter:"C"},{step:7,letter:"E"}] },
  ];
  const N5_CHORD_RHYTHMS = [["quarter","quarter","half"],["half","quarter","quarter"]];
  const TONIC_WORKSHEET_KEYS = [
    {id:"c-major",name:"C major",signature:[],tonicStep:5,targets:{tonic:"C",subdominant:"F",dominant:"G"}},
    {id:"g-major",name:"G major",signature:[{type:"sharp",step:8}],tonicStep:2,targets:{tonic:"G",subdominant:"C",dominant:"D"}},
    {id:"f-major",name:"F major",signature:[{type:"flat",step:4}],tonicStep:1,targets:{tonic:"F",subdominant:"B",dominant:"C"}},
    {id:"a-minor",name:"A minor",signature:[],tonicStep:3,targets:{tonic:"A",subdominant:"D",dominant:"E"}},
  ];
  const TONIC_BAR_PATTERNS = [
    ["minim","crotchet","crotchet"],["crotchet","crotchet","minim"],["minim","minim"],
    ["crotchet","crotchet","crotchet","crotchet"],["dotted-crotchet","quaver","crotchet","crotchet"],
    ["crotchet","quaver","quaver","crotchet","crotchet"],
  ];
  const shuffled = (items) => items.map(value=>({value,sort:Math.random()})).sort((a,b)=>a.sort-b.sort).map(({value})=>value);
  const AH_LETTERS = ["C","D","E","F","G","A","B"];
  const AH_WORKSHEET_KEYS = [
    { name:"C major", accidentals:{}, major:true, chords:{I:{name:"C",tones:[["C",0],["E",0],["G",0]]},II:{name:"Dm",tones:[["D",0],["F",0],["A",0]],inversions:[0,1]},IV:{name:"F",tones:[["F",0],["A",0],["C",0]]},V:{name:"G",tones:[["G",0],["B",0],["D",0]]},VI:{name:"Am",tones:[["A",0],["C",0],["E",0]]}}},
    { name:"G major", accidentals:{F:1}, major:true, chords:{I:{name:"G",tones:[["G",0],["B",0],["D",0]]},II:{name:"Am",tones:[["A",0],["C",0],["E",0]],inversions:[0,1]},IV:{name:"C",tones:[["C",0],["E",0],["G",0]]},V:{name:"D",tones:[["D",0],["F",1],["A",0]]},VI:{name:"Em",tones:[["E",0],["G",0],["B",0]]}}},
    { name:"F major", accidentals:{B:-1}, major:true, chords:{I:{name:"F",tones:[["F",0],["A",0],["C",0]]},II:{name:"Gm",tones:[["G",0],["B",-1],["D",0]],inversions:[0,1]},IV:{name:"B♭",tones:[["B",-1],["D",0],["F",0]]},V:{name:"C",tones:[["C",0],["E",0],["G",0]]},VI:{name:"Dm",tones:[["D",0],["F",0],["A",0]]}}},
    { name:"D major", accidentals:{F:1,C:1}, major:true, chords:{I:{name:"D",tones:[["D",0],["F",1],["A",0]]},II:{name:"Em",tones:[["E",0],["G",0],["B",0]],inversions:[0,1]},IV:{name:"G",tones:[["G",0],["B",0],["D",0]]},V:{name:"A",tones:[["A",0],["C",1],["E",0]]},VI:{name:"Bm",tones:[["B",0],["D",0],["F",1]]}}},
    { name:"B♭ major", accidentals:{B:-1,E:-1}, major:true, chords:{I:{name:"B♭",tones:[["B",-1],["D",0],["F",0]]},II:{name:"Cm",tones:[["C",0],["E",-1],["G",0]],inversions:[0,1]},IV:{name:"E♭",tones:[["E",-1],["G",0],["B",-1]]},V:{name:"F",tones:[["F",0],["A",0],["C",0]]},VI:{name:"Gm",tones:[["G",0],["B",-1],["D",0]]}}},
    { name:"A minor", accidentals:{}, major:false, chords:{I:{name:"Am",tones:[["A",0],["C",0],["E",0]]},IV:{name:"Dm",tones:[["D",0],["F",0],["A",0]]},V:{name:"E",tones:[["E",0],["G",1],["B",0]]},VI:{name:"F",tones:[["F",0],["A",0],["C",0]]}}},
    { name:"E minor", accidentals:{F:1}, major:false, chords:{I:{name:"Em",tones:[["E",0],["G",0],["B",0]]},IV:{name:"Am",tones:[["A",0],["C",0],["E",0]]},V:{name:"B",tones:[["B",0],["D",1],["F",1]]},VI:{name:"C",tones:[["C",0],["E",0],["G",0]]}}},
    { name:"D minor", accidentals:{B:-1}, major:false, chords:{I:{name:"Dm",tones:[["D",0],["F",0],["A",0]]},IV:{name:"Gm",tones:[["G",0],["B",-1],["D",0]]},V:{name:"A",tones:[["A",0],["C",1],["E",0]]},VI:{name:"B♭",tones:[["B",-1],["D",0],["F",0]]}}},
  ];
  const ahStep = (letter,octave,clef) => octave*7+AH_LETTERS.indexOf(letter)-(clef==="bass"?2*7+AH_LETTERS.indexOf("G"):4*7+AH_LETTERS.indexOf("E"));
  const ahTone = (key,[letter,accidental],octave,clef) => ({letter,step:ahStep(letter,octave,clef),writtenAccidental:accidental===(key.accidentals[letter]||0)?null:accidental});
  const ahPositionName = (inversion) => inversion===1?"1st inversion":inversion===2?"2nd inversion":"root position";
  function ahWorksheetVoicing(key,chord,inversion){const bassTone=chord.tones[inversion]||chord.tones[0], remaining=chord.tones.filter((_,toneIndex)=>toneIndex!==inversion), bass=ahTone(key,bassTone,bassTone[0]==="B"?2:3,"bass"), treble=[remaining[0],remaining[1],bassTone].map(tone=>ahTone(key,tone,tone[0]==="C"||tone[0]==="D"?5:4,"treble")).sort((a,b)=>a.step-b.step);while(treble[treble.length-1].step-treble[0].step>7)treble[treble.length-1]={...treble[treble.length-1],step:treble[treble.length-1].step-7};return {bass,treble:treble.sort((a,b)=>a.step-b.step)};}
  const configuredAHWorksheetTypes = CONFIG.settings?.ahCustomise
    ? [CONFIG.settings.ahCustomise.insertPosition?"position":null,CONFIG.settings.ahCustomise.createBassLine?"bass":null].filter(Boolean)
    : ["position","bass"];
  const AH_WORKSHEET_TYPES = configuredAHWorksheetTypes.length ? configuredAHWorksheetTypes : ["position","bass"];
  const defaultInstructions = CONFIG.activityId === "chords" && level === "N5"
    ? "Name the outlined chord – your options are C major, F major, G major or A minor."
    : CONFIG.activityId === "chords" && level === "AH"
      ? AH_WORKSHEET_TYPES.length===1
        ? AH_WORKSHEET_TYPES[0]==="bass" ? "Draw in the bass note using the chord information provided." : "Write the chord and position."
        : "Write the chord and position or draw in the bass note for the given chord."
      : CONFIG.activityId === "keysig"
        ? "Identify the key signatures shown below."
        : CONFIG.activityId === "transposing" && level === "AH"
          ? "Transpose the following notes as instructed."
        : CONFIG.activityId === "missingnotes" && level === "N3"
          ? "Copy each bar to create an exact repetition."
        : CONFIG.activityId === "missingnotes" && level === "N4"
          ? "Create musical sequences by writing notes onto the stave."
        : CONFIG.activityId==="barlines"&&level!=="N3" ? "Insert the missing barlines." : DEF.instructions;
  const defaultTitle=CONFIG.activityId==="missingnotes"&&level==="N3"?"Repetition • National 3":CONFIG.activityId==="missingnotes"&&level==="N4"?"Sequences • National 4":`${DEF.title} · ${LEVEL_NAMES[level]||level}`;
  const id = () => Math.random().toString(36).slice(2);

  const enabledKeys = (object, prefix="") => Object.entries(object||{}).filter(([key,on])=>on&&key.startsWith(prefix)).map(([key])=>key.slice(prefix.length));
  const accidentalText = (value) => value==="sharp"?"♯":value==="flat"?"♭":"";
  const ENHARMONIC_LETTERS=["C","D","E","F","G","A","B"];
  const ENHARMONIC_ORDINARY_PAIRS=[
    [{letter:"C",accidental:"sharp"},{letter:"D",accidental:"flat"}],
    [{letter:"D",accidental:"sharp"},{letter:"E",accidental:"flat"}],
    [{letter:"F",accidental:"sharp"},{letter:"G",accidental:"flat"}],
    [{letter:"G",accidental:"sharp"},{letter:"A",accidental:"flat"}],
    [{letter:"A",accidental:"sharp"},{letter:"B",accidental:"flat"}],
  ];
  const ENHARMONIC_UNUSUAL_PAIRS={
    eSharpFflat:[
      {source:{letter:"E",accidental:"sharp"},target:{letter:"F",accidental:null}},
      {source:{letter:"F",accidental:"flat"},target:{letter:"E",accidental:null}},
    ],
    bSharpCflat:[
      {source:{letter:"B",accidental:"sharp"},target:{letter:"C",accidental:null},targetOctaveOffset:1},
      {source:{letter:"C",accidental:"flat"},target:{letter:"B",accidental:null},targetOctaveOffset:-1},
    ],
  };
  const enharmonicStep=(note,clef)=>note.octave*7+ENHARMONIC_LETTERS.indexOf(note.letter)-(clef==="bass"?2*7+ENHARMONIC_LETTERS.indexOf("G"):4*7+ENHARMONIC_LETTERS.indexOf("E"));
  const enharmonicName=(note)=>`${note.letter}${accidentalText(note.accidental)}`;
  const noteNameForStep = (step, clef="treble") => {
    const names=clef==="bass"?["G","A","B","C","D","E","F"]:["E","F","G","A","B","C","D"];
    return names[((step%7)+7)%7];
  };
  const noteNamingGenerator = window.NOTE_IDENTIFICATION_CORE.create(Math.random);
  function makeNoteNamingQuestion(base){
    const settings=window.NOTE_IDENTIFICATION_CORE.normaliseSettings(CONFIG.settings,level),q=noteNamingGenerator.next(settings);
    return {...base,step:q.step,clef:q.clef,noteAccidental:q.accidental,noteNamingQuestion:q,prompt:"",answer:q.answer.replace("#","♯").replace("b","♭"),response:"text"};
  }
  const degreeWorksheetSelection=window.KEY_SIGNATURES_SELECTION.create(Math.random);
  const keyWorksheetSelection=window.KEY_SIGNATURES_SELECTION.create(Math.random);
  function makeTonicQuestion(base,index){
    const enabled=Object.entries(CONFIG.settings?.questionTypes||{}).filter(([,on])=>on).map(([name])=>name);
    const degreeChoices=enabled.length?enabled:["tonic","subdominant","dominant"], degree=degreeWorksheetSelection.pick("degree",degreeChoices), key=degreeWorksheetSelection.pick("key/"+degree,TONIC_WORKSHEET_KEYS);
    const patterns=[random(TONIC_BAR_PATTERNS),random(TONIC_BAR_PATTERNS)], noteCount=patterns[0].length+patterns[1].length, targetLetter=key.targets[degree];
    let melody=[];
    for(let attempt=0;attempt<60;attempt+=1){
      const next=[key.tonicStep];
      while(next.length<noteCount-1){const previous=next[next.length-1], options=[-2,-1,1,2].map(delta=>previous+delta).filter(step=>step>=-2&&step<=10&&Math.abs(step-key.tonicStep)<=4);next.push(random(options));}
      next.push(key.tonicStep);
      if(!next.some(step=>noteNameForStep(step)===targetLetter)){const place=1+Math.floor(Math.random()*Math.max(1,next.length-2)), targetSteps=[-2,-1,0,1,2,3,4,5,6,7,8,9,10].filter(step=>noteNameForStep(step)===targetLetter).sort((a,b)=>Math.max(Math.abs(a-next[place-1]),Math.abs(a-next[place+1]))-Math.max(Math.abs(b-next[place-1]),Math.abs(b-next[place+1])));next[place]=targetSteps[0];}
      const intervals=next.slice(1).map((step,noteIndex)=>step-next[noteIndex]), range=Math.max(...next)-Math.min(...next);
      if(range<=7&&intervals.every(interval=>Math.abs(interval)<=4)&&intervals.some(interval=>interval>0)&&intervals.some(interval=>interval<0)){melody=next;break;}
    }
    if(!melody.length)melody=Array.from({length:noteCount},(_,noteIndex)=>noteIndex===0||noteIndex===noteCount-1?key.tonicStep:key.tonicStep+[1,2,1,-1][(noteIndex-1)%4]);
    const bars=[{rhythms:patterns[0],notes:melody.slice(0,patterns[0].length)},{rhythms:patterns[1],notes:melody.slice(patterns[0].length)}];
    const writtenAccidental=(step)=>key.name==="A minor"&&noteNameForStep(step)==="G"?"sharp":null;
    return {...base,prompt:`Circle an example of the ${degree} note.`,degree,key,tonicBars:bars.map(bar=>({...bar,accidentals:bar.notes.map(writtenAccidental)})),targetLetter,answer:degree,response:"mark"};
  }
  function configuredEnharmonicPairs(){
    const options=window.ACCIDENTALS_SELECTION.cleanOptions(CONFIG.settings?.options);
    const pairs=[["F♯","G♭"],["C♯","D♭"],["A♯","B♭"],["D♯","E♭"],["G♯","A♭"]];
    if(options.eSharpFflat!==false)pairs.push(["E♯","F"],["F♭","E"]);
    if(options.bSharpCflat!==false)pairs.push(["B♯","C"],["C♭","B"]);
    return pairs;
  }
  const accidentalWorksheetSelection=window.ACCIDENTALS_SELECTION.create(Math.random);
  function makeEnharmonicQuestion(index,base){
    const options=window.ACCIDENTALS_SELECTION.cleanOptions(CONFIG.settings?.options);
    const clefs=[options.treble!==false?"treble":null,options.bass!==false?"bass":null].filter(Boolean);
    const unusual=[...(options.eSharpFflat!==false?ENHARMONIC_UNUSUAL_PAIRS.eSharpFflat:[]),...(options.bSharpCflat!==false?ENHARMONIC_UNUSUAL_PAIRS.bSharpCflat:[])];
    const useUnusual=index>=0&&index%10===9&&unusual.length>0;
    const directions=useUnusual?unusual:ENHARMONIC_ORDINARY_PAIRS.flatMap(([first,second])=>[{source:first,target:second},{source:second,target:first}]);
    const candidates=[];
    for(const clef of (clefs.length?clefs:["treble"]))for(const item of directions)for(let octave=2;octave<=6;octave+=1){
      const source={...item.source,octave}, target={...item.target,octave:octave+(item.targetOctaveOffset||0)};
      const sourceStep=enharmonicStep(source,clef), targetStep=enharmonicStep(target,clef);
      if(sourceStep>=-4&&sourceStep<=12&&targetStep>=-4&&targetStep<=12)candidates.push({clef,source:{...source,step:sourceStep},target:{...target,step:targetStep}});
    }
    const chosen=accidentalWorksheetSelection.enharmonic(candidates,"worksheet/"+useUnusual);
    return {...base,...chosen,prompt:"Write the enharmonic equivalent of the note shown.",answer:enharmonicName(chosen.target),unusualSpelling:useUnusual,response:"stave"};
  }
  function configuredRhythmPool(){
    const settings=CONFIG.settings||{},profile=RHYTHM_SUMS_LEVELS[level]||RHYTHM_SUMS_LEVELS.N3;
    const requested=Array.isArray(settings.enabledItems)?settings.enabledItems:profile.rhythmIds;
    const valid=requested.filter(id=>WORKSHEET_RHYTHMS[id]?.kind==="single"),baseIds=valid.length?valid:profile.rhythmIds;
    const groupIds=Array.isArray(settings.enabledBeamedItems)?settings.enabledBeamedItems:profile.beamedIds;
    const beamedIds=(settings.includeBeamedGroups??profile.beamedIds.length>0)?groupIds.filter(id=>WORKSHEET_RHYTHMS[id]?.rhythms?.every(rhythm=>baseIds.includes(rhythm))):[];
    return [...new Set([...baseIds,...beamedIds])].map(id=>WORKSHEET_RHYTHMS[id]).filter(Boolean);
  }
  const rhythmSumGenerator=CONFIG.activityId==="rhythmsums"?window.MLH.RhythmSumsGenerator.create():null;
  function makeRhythmSumQuestion(base){
    const pool=configuredRhythmPool(),requested=CONFIG.settings?.enabledOperators||["+","−"],operators=requested.filter(operator=>["+","−","×","÷"].includes(operator));
    const choices=window.MLH.RhythmSumsGenerator.buildChoices(pool,operators);
    const equation=rhythmSumGenerator.next(pool,choices.size?operators:["+","−"]);
    return {...base,...equation,prompt:"",left:rhythmSumDisplayItem(equation.left),right:rhythmSumDisplayItem(equation.right)};
  }
  function rhythmSumDisplayItem(item){
    const profile=RHYTHM_SUMS_LEVELS[level]||RHYTHM_SUMS_LEVELS.N3,includeRests=(CONFIG.settings?.includeRests??profile.includeRests)&&item.kind==="single";
    const rest=includeRests&&RHYTHM_SUM_RESTS[item.id]&&Math.random()<.5?RHYTHM_SUM_RESTS[item.id]:null;
    return rest?{...item,kind:"rest",rhythm:rest}:item;
  }
  function configuredTimeSignatures(){
    const selected=enabledKeys(CONFIG.settings?.enabledRhythms,"time-");
    if(selected.length)return selected;
    if(CONFIG.activityId==="barlines"||CONFIG.activityId==="timesig")return (BARLINES_LEVEL_RULES[level]||BARLINES_LEVEL_RULES.N3).times;
    return level==="H"||level==="AH"?["2/4","3/4","4/4","6/8","9/8","12/8"]:["2/4","3/4","4/4"];
  }
  function makeKeySignatureQuestion(index,base){
    const availableIds = KEYSIG_LEVEL_KEYS[level] ?? KEYSIG_LEVEL_KEYS.N5;
    const selectedIds = window.KEY_SIGNATURES_SELECTION.normaliseKeys(availableIds, CONFIG.settings?.enabledKeys);
    const keys = selectedIds.map((id) => KEYSIG_WORKSHEET_KEYS[id]);
    const key=keyWorksheetSelection.pick("key-signature-answer",keys);
    const rhythmPatterns=[["half","quarter","quarter"],["quarter","quarter","half"]];
    const notes=[];
    for(let barIndex=0;barIndex<4;barIndex+=1){
      const pattern=rhythmPatterns[barIndex%rhythmPatterns.length];
      pattern.forEach((rhythm,noteIndex)=>{const finalNote=barIndex===3&&noteIndex===pattern.length-1, firstNote=barIndex===0&&noteIndex===0;let step=firstNote||finalNote?key.tonicStep:Math.max(-2,Math.min(10,key.tonicStep+random([-2,-1,1,2,3,4])));const writtenAccidental=key.leadingStep===step&&barIndex>=2?"sharp":null;notes.push({barIndex,rhythm,step,writtenAccidental});});
    }
    if(Number.isInteger(key.leadingStep)){const leadingNote=notes.find(note=>note.barIndex===1&&note.rhythm==="quarter")||notes.find(note=>note.barIndex===1);if(leadingNote){leadingNote.step=key.leadingStep;leadingNote.writtenAccidental="sharp";}}
    return {...base,key,notes,prompt:"",answer:key.label,response:"text"};
  }

  const ACCIDENTAL_VALUES = { flat: -1, natural: 0, sharp: 1 };
  const NOTE_PITCHES = [64,65,67,69,71,72,74,76,77];
  const configuredWorksheetAccidentals = CONFIG.settings?.enabledAccidentals;
  const enabledWorksheetAccidentals = (configuredWorksheetAccidentals?.length ? configuredWorksheetAccidentals : ["sharp", "flat", "natural"])
    .map((name) => ACCIDENTAL_VALUES[name])
    .filter((value) => value === -1 || value === 0 || value === 1);
  function validWrittenAccidental(step, accidental) {
    if (accidental === null) return true;
    const letter = NOTE_NAMES[step];
    return !((accidental === 1 && (letter === "B" || letter === "E")) || (accidental === -1 && (letter === "C" || letter === "F")));
  }
  function writtenNoteName(step, accidental = null) {
    return `${NOTE_NAMES[step]}${accidental === 1 ? "♯" : accidental === -1 ? "♭" : accidental === 0 ? "♮" : ""}`;
  }
  function accidentalIdentificationQuestion(base) {
    const choices = [null, ...enabledWorksheetAccidentals.filter(value => value === -1 || value === 1)];
    const candidates = [];
    for (let step = 0; step < NOTE_NAMES.length - 1; step += 1) {
      for (const firstAccidental of choices) for (const secondAccidental of choices) {
        if (firstAccidental === null && secondAccidental === null) continue;
        if(secondAccidental!==null&&!enabledWorksheetAccidentals.includes(secondAccidental))continue;
        if (!validWrittenAccidental(step, firstAccidental) || !validWrittenAccidental(step + 1, secondAccidental)) continue;
        const firstPitch = NOTE_PITCHES[step] + (firstAccidental ?? 0);
        const secondPitch = NOTE_PITCHES[step + 1] + (secondAccidental ?? 0);
        const semitones = secondPitch - firstPitch;
        if (semitones === 1 || semitones === 2) candidates.push({ step, step2: step + 1, firstAccidental, secondAccidental, distance: semitones === 1 ? "semitone" : "tone" });
      }
    }
    if(enabledWorksheetAccidentals.includes(0))for(let step=0;step<NOTE_NAMES.length;step++)for(const firstAccidental of [-1,1])if(validWrittenAccidental(step,firstAccidental))candidates.push({step,step2:step,firstAccidental,secondAccidental:0,distance:"semitone"});
    if(!candidates.length)return null;
    const distance=accidentalWorksheetSelection.pick("identify-distance",[...new Set(candidates.map(item=>item.distance))]),question=accidentalWorksheetSelection.pick("identify-variant/"+distance,candidates.filter(item=>item.distance===distance));
    return { ...base, ...question, prompt:"Are the two notes a tone or a semitone apart?", answer:question.distance[0].toUpperCase()+question.distance.slice(1), response:"text" };
  }
  function accidentalCreationQuestion(base) {
    const startChoices = [null, ...enabledWorksheetAccidentals.filter(value=>value!==0)];
    const candidates = [];
    for (let step = 0; step < NOTE_NAMES.length; step += 1) {
      for (const direction of ["higher", "lower"]) for (const distance of ["tone", "semitone"]) {
        const answerStep = step + (direction === "higher" ? 1 : -1);
        if (answerStep < 0 || answerStep >= NOTE_NAMES.length) continue;
        for (const firstAccidental of startChoices) for (const answerAccidental of enabledWorksheetAccidentals.filter(value=>value!==0)) {
          if (!validWrittenAccidental(step, firstAccidental) || !validWrittenAccidental(answerStep, answerAccidental)) continue;
          const firstPitch = NOTE_PITCHES[step] + (firstAccidental ?? 0);
          const answerPitch = NOTE_PITCHES[answerStep] + answerAccidental;
          const semitones = Math.abs(answerPitch - firstPitch);
          const correctDirection = direction === "higher" ? answerPitch > firstPitch : answerPitch < firstPitch;
          if (correctDirection && semitones === (distance === "tone" ? 2 : 1)) candidates.push({ step, answerStep, firstAccidental, answerAccidental, distance, direction });
        }
      }
    }
    if(enabledWorksheetAccidentals.includes(0))for(let step=0;step<NOTE_NAMES.length;step++)for(const firstAccidental of [-1,1])if(validWrittenAccidental(step,firstAccidental))candidates.push({step,answerStep:step,firstAccidental,answerAccidental:0,distance:"semitone",direction:firstAccidental===1?"lower":"higher"});
    if(!candidates.length)return null;
    const accidental=accidentalWorksheetSelection.pick("create-accidental",[...new Set(candidates.map(item=>item.answerAccidental))]),eligible=candidates.filter(item=>item.answerAccidental===accidental),direction=accidentalWorksheetSelection.pick("create-direction/"+accidental,[...new Set(eligible.map(item=>item.direction))]),question=accidentalWorksheetSelection.pick("create-variant/"+accidental+direction,eligible.filter(item=>item.direction===direction));
    return { ...base, ...question, prompt:`Write a note a ${question.distance} ${question.direction} than the note shown.`, answer:writtenNoteName(question.answerStep, question.answerAccidental), response:"stave" };
  }

  const ARTICULATION_RHYTHMS={minim:{beats:2,spacing:4},crotchet:{beats:1,spacing:2.2},quaver:{beats:.5,spacing:1.15}};
  const ARTICULATION_PATTERNS={
    2:[["minim"],["crotchet","crotchet"],["quaver","quaver","crotchet"],["crotchet","quaver","quaver"]],
    3:[["crotchet","crotchet","crotchet"],["minim","crotchet"],["crotchet","minim"],["quaver","quaver","crotchet","crotchet"],["crotchet","quaver","quaver","crotchet"],["crotchet","crotchet","quaver","quaver"]],
    4:[["crotchet","crotchet","crotchet","crotchet"],["minim","minim"],["minim","crotchet","crotchet"],["crotchet","crotchet","minim"],["quaver","quaver","crotchet","crotchet","crotchet"],["crotchet","quaver","quaver","crotchet","crotchet"],["crotchet","crotchet","quaver","quaver","crotchet"]],
  };
  function makeArticulationBar(beats,previousStep,barIndex){
    const rhythms=random(ARTICULATION_PATTERNS[beats]),notes=[];let step=previousStep,beamIndex=0,activeBeam=null;
    rhythms.forEach((rhythm,noteIndex)=>{
      const choices=[step-2,step-1,step,step+1,step+2].filter(value=>value>=-2&&value<=10);step=random(choices);
      if(rhythm==="quaver"){if(noteIndex===0||rhythms[noteIndex-1]!=="quaver"){beamIndex+=1;activeBeam=`articulation-${barIndex}-${beamIndex}`;}}else activeBeam=null;
      notes.push({id:`articulation-${barIndex}-${noteIndex}`,rhythm,step,beamGroupId:activeBeam});
    });
    return {notes,nextStep:step};
  }
  function makeArticulationQuestion(base,index){
    const all=[{id:"staccato",name:"Staccato"},{id:"slur",name:"Slur"},{id:"accent",name:"Accent"},{id:"phrase",name:"Phrase markings"}],selected=CONFIG.settings?.enabledMarkings||[],markings=all.filter(mark=>!selected.length||selected.includes(mark.id)),types=CONFIG.settings?.enabledTypes||[],applyEnabled=!types.length||types.includes("apply"),identifyEnabled=!types.length||types.some(type=>type.startsWith("identify")),apply=applyEnabled&&(!identifyEnabled||nextWorksheetVariantChoice("articulation-mode",[false,true],index)),marking=nextWorksheetVariantChoice("articulation-marking",markings.length?markings:all,index),timeSignature=nextWorksheetVariantChoice("articulation-metre",[{id:"3/4",top:"3",bottom:"4",beats:3},{id:"4/4",top:"4",bottom:"4",beats:4}],index),barCount=marking.id==="phrase"?2:1,bars=[];
    let previousStep=random([2,3,4,5]);
    for(let barIndex=0;barIndex<barCount;barIndex+=1){const made=makeArticulationBar(timeSignature.beats,previousStep,barIndex);bars.push({notes:made.notes});previousStep=made.nextStep;}
    const notes=bars.flatMap(bar=>bar.notes),firstBar=bars[0].notes;
    let targetStart=0,targetEnd=notes.length-1;
    if(marking.id==="slur"){
      // Keep a slur visually distinct from a tie, including two-note examples.
      if(new Set(firstBar.map(note=>note.step)).size===1)firstBar[1].step+=firstBar[1].step<10?1:-1;
      const spans=[];
      for(let start=0;start<firstBar.length-1;start+=1)for(let end=start+1;end<firstBar.length;end+=1){
        if(new Set(firstBar.slice(start,end+1).map(note=>note.step)).size>1)spans.push({start,end});
      }
      const chosen=random(spans);targetStart=chosen.start;targetEnd=chosen.end;
    }else if(marking.id!=="phrase"){
      targetStart=Math.floor(Math.random()*firstBar.length);
      targetEnd=marking.id==="accent"?targetStart:Math.min(firstBar.length-1,targetStart+Math.floor(Math.random()*3));
    }
    const targetNoteIds=notes.slice(targetStart,targetEnd+1).map(note=>note.id),prompt=apply?(marking.id==="phrase"?"Apply a phrase mark across both bars.":marking.id==="accent"?`Apply an accent to note ${targetStart+1}.`:`Apply ${marking.id==="slur"?"a slur":"staccato markings"} to ${targetStart===targetEnd?`note ${targetStart+1}`:`notes ${targetStart+1}–${targetEnd+1}`}.`):"Explain the meaning of the articulation marking shown.";
    return {...base,prompt:apply?prompt:"Identify the articulation marking shown.",articulationBars:bars,timeSignature,markingId:marking.id,targetNoteIds,apply,answer:marking.name,response:apply?"stave":"text"};
  }

  const DYNAMICS_WORKSHEET_LEVELS={N3:["f","p","crescendo","diminuendo"],N4:["f","p","crescendo","diminuendo","mf","mp"],N5:["f","p","crescendo","diminuendo","mf","mp","ff","pp","sfz"]};
  const DYNAMICS_WORKSHEET_MARKINGS={
    pp:{name:"Pianissimo",meaning:"Very quiet"},p:{name:"Piano",meaning:"Quiet"},mp:{name:"Mezzo piano",meaning:"Moderately quiet"},mf:{name:"Mezzo forte",meaning:"Moderately loud"},f:{name:"Forte",meaning:"Loud"},ff:{name:"Fortissimo",meaning:"Very loud"},sfz:{name:"Sforzando",meaning:"Suddenly strongly accented"},crescendo:{name:"Crescendo",meaning:"Gradually getting louder"},diminuendo:{name:"Diminuendo",meaning:"Gradually getting quieter"},
  };
  const DYNAMICS_WORKSHEET_RHYTHMS={semibreve:{beats:4,spacing:4.4},dottedMinim:{beats:3,spacing:3.4},minim:{beats:2,spacing:2.6},dottedCrotchet:{beats:1.5,spacing:2.15},crotchet:{beats:1,spacing:1.65},quaver:{beats:.5,spacing:.95}};
  const DYNAMICS_WORKSHEET_PATTERNS={
    "2/4":[["crotchet","crotchet"],["minim"],["dottedCrotchet","quaver"],["quaver","quaver","crotchet"],["crotchet","quaver","quaver"]],
    "3/4":[["crotchet","crotchet","crotchet"],["minim","crotchet"],["crotchet","minim"],["dottedMinim"],["dottedCrotchet","quaver","crotchet"],["quaver","quaver","crotchet","crotchet"]],
    "4/4":[["semibreve"],["crotchet","crotchet","crotchet","crotchet"],["minim","crotchet","crotchet"],["crotchet","crotchet","minim"],["dottedMinim","crotchet"],["quaver","quaver","crotchet","crotchet","crotchet"]],
    "6/8":[["dottedCrotchet","dottedCrotchet"],["quaver","quaver","quaver","quaver","quaver","quaver"],["dottedCrotchet","quaver","quaver","quaver"],["quaver","quaver","quaver","dottedCrotchet"],["crotchet","quaver","crotchet","quaver"]],
  };
  const WORKSHEET_VARIANT_BAGS = new Map();
  function nextWorksheetVariantChoice(key, values, index) {
    if (index < 0) return random(values);
    const bagKey = `${key}:${values.map(value => typeof value === "object" ? value.id : String(value)).join(",")}`;
    let bag = WORKSHEET_VARIANT_BAGS.get(bagKey);
    if (!bag?.length) {
      bag = [...values];
      for (let i = bag.length - 1; i > 0; i -= 1) {
        const other = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[other]] = [bag[other], bag[i]];
      }
      WORKSHEET_VARIANT_BAGS.set(bagKey, bag);
    }
    return bag.pop();
  }
  function makeDynamicsBar(timeSignature,index){
    const rhythms=random(DYNAMICS_WORKSHEET_PATTERNS[timeSignature.id]),notes=[];let step=random([2,3,4,5]),beat=0,beamIndex=0,activeBeam=null,previousCompoundGroup=null;
    rhythms.forEach((rhythm,noteIndex)=>{const choices=[step-2,step-1,step,step+1,step+2].filter(value=>value>=-2&&value<=10);step=random(choices);const compoundGroup=timeSignature.id==="6/8"?Math.floor((beat+.001)/1.5):0;if(rhythm==="quaver"){if(noteIndex===0||rhythms[noteIndex-1]!=="quaver"||compoundGroup!==previousCompoundGroup){beamIndex+=1;activeBeam=`dynamics-0-${beamIndex}`;}}else activeBeam=null;notes.push({id:`dynamics-0-${noteIndex}`,rhythm,step,beamGroupId:activeBeam});beat+=DYNAMICS_WORKSHEET_RHYTHMS[rhythm].beats;previousCompoundGroup=compoundGroup;});
    return {notes};
  }
  function makeDynamicsQuestion(base,index){
    const configured=CONFIG.settings?.enabledDynamics||[],allowed=DYNAMICS_WORKSHEET_LEVELS[level]||DYNAMICS_WORKSHEET_LEVELS.N3,ids=(configured.length?configured:allowed).filter(id=>allowed.includes(id)&&DYNAMICS_WORKSHEET_MARKINGS[id]),enabledTypes=(CONFIG.settings?.enabledTypes||[]).filter(type=>type!=="audio"),identifyEnabled=!enabledTypes.length||enabledTypes.includes("multiple-choice")||enabledTypes.includes("definition"),applyEnabled=!enabledTypes.length||enabledTypes.includes("apply-score"),apply=applyEnabled&&(!identifyEnabled||nextWorksheetVariantChoice("mode",[false,true],index)),dynamicId=nextWorksheetVariantChoice("dynamic",ids.length?ids:allowed,index),dynamic=DYNAMICS_WORKSHEET_MARKINGS[dynamicId],timeSignatures=[{id:"2/4",top:"2",bottom:"4",beats:2},{id:"3/4",top:"3",bottom:"4",beats:3},{id:"4/4",top:"4",bottom:"4",beats:4},{id:"6/8",top:"6",bottom:"8",beats:3}],timeSignature=nextWorksheetVariantChoice("metre",timeSignatures,index),made=makeDynamicsBar(timeSignature,index),prompt=apply?`Add the dynamic for ${dynamic.meaning.toLowerCase()}.`:"What does this dynamic mean?";
    return {...base,prompt,dynamicsBar:{notes:made.notes},timeSignature,dynamicId,apply,answer:apply?dynamic.name:dynamic.meaning,response:apply?"stave":"text"};
  }

  const transposingWorksheetGenerator=window.TRANSPOSING_CORE.create(Math.random);
  const melodicWorksheetGenerator=window.MELODIC_DICTATION_SELECTION.createWorksheetGenerator(Math.random);
  const keyboardWorksheetGenerator=window.KeyboardNotes?.create(Math.random);
  const chordWorksheetSelection=window.CHORDS_SELECTION.create(Math.random);
  function makeQuestion(index, forcedAHType=null) {
    const step = random(NOTES), step2 = Math.max(0, Math.min(8, step + random([-3,-2,-1,1,2,3])));
    const base = { id: id(), step, step2, prompt: "", answer: "", response: DEF.response };
    switch (CONFIG.activityId) {
      case "keyboard-notes": {
        const options = window.KeyboardNotes.normaliseOptions(CONFIG.settings?.options,level);
        const types = window.KeyboardNotes.normaliseTypes(CONFIG.settings?.questionTypes,level);
        const keyboardKey = keyboardWorksheetGenerator.next(options,types,level);
        const names = window.KeyboardNotes.answers(options).filter(answer => window.KeyboardNotes.correct(answer, keyboardKey));
        return {...base, keyboardKey, step:keyboardKey.note.step, clef:keyboardKey.note.clef, noteAccidental:keyboardKey.note.accidental, prompt:keyboardKey.type === "find" ? "Mark the written note on the keyboard." : "Name the marked note.", answer:names.map(answer => answer.label).join(" or "), response:keyboardKey.type === "find" ? "mark" : "text"};
      }
      case "enharmonics": {
        return makeEnharmonicQuestion(index,base);
      }
      case "keysig": return makeKeySignatureQuestion(index,base);
      case "notenaming": return makeNoteNamingQuestion(base);
      case "tonic": return makeTonicQuestion(base,index);
      case "transposing": {
        const q=transposingWorksheetGenerator.next(CONFIG.settings?.mode||"exam",level,CONFIG.settings?.questionOptions);
        const passage=q.mode==="practice"&&q.type!=="meaning"?[{source:q.singleSource,answer:q.singleAnswer,rhythm:"crotchet",tieToNext:false}]:q.passage;
        const sourceMelody=passage.map(item=>item.source.step),answerMelody=passage.map(item=>item.answer.step),rhythms=passage.map(item=>item.rhythm),ties=passage.map(item=>item.tieToNext);
        const typeIds={higher:"octave-lower",bassOctaveUp:"octave-higher",samePitch:"same-pitch",ottavaAlta:"8va",ottavaBassa:"8vb"};
        const noun=q.mode==="practice"?"note":"notes",prompt=q.type==="meaning"?`Give the meaning of ${q.marking}.`:q.marking?`Rewrite the ${noun} as ${noun==="note"?"it":"they"} would sound.`:q.transformId==="samePitch"?`Rewrite the ${noun} at the same pitch in the other clef.`:q.transformId==="bassOctaveUp"?`Transpose the ${noun} one octave higher into the treble clef.`:`Transpose the ${noun} one octave lower into the bass clef.`;
        return {...base,transposingType:typeIds[q.transformId]||q.transformId,transposingQuestion:q,meaning:q.type==="meaning",step:sourceMelody[0],answerStep:answerMelody[0],sourceMelody,answerMelody,rhythms,ties,clef:q.sourceClef,sourceClef:q.sourceClef,answerClef:q.answerClef,marking:q.marking,prompt:level==="AH"?prompt:"",answer:q.type==="meaning"?`One octave ${q.correctMeaning}`:"Transposed passage",response:q.type==="meaning"?"text":"stave"};
      }
      case "barlines": return makeBarlinesQuestion(base,index);
      case "rests": return makeRestsQuestion(base,index);
      case "rhythmsums": return makeRhythmSumQuestion(base);
      case "timesig": return makeTimeSignatureQuestion(base,index);
      case "triplets": return makeTripletsQuestion(base,index);
      case "accidentals": { const create=index%2===1; const useAccidental=index<0||index%3!==0; if(useAccidental){const accidentalQuestion=create?accidentalCreationQuestion(base):accidentalIdentificationQuestion(base);if(accidentalQuestion)return accidentalQuestion;} const distance=accidentalWorksheetSelection.pick("plain-distance/"+create,["tone","semitone"]), direction=accidentalWorksheetSelection.pick("plain-direction/"+create,["higher","lower"]); const pairs=distance==="tone"?[[1,2],[2,3],[3,4],[5,6],[6,7]]:[[0,1],[4,5],[7,8]]; const [low,high]=random(pairs); if(create){const startStep=direction==="higher"?low:high, answerStep=direction==="higher"?high:low; return { ...base, step:startStep, answerStep, firstAccidental:null, answerAccidental:null, prompt:`Write a note a ${distance} ${direction} than the note shown.`, answer:NOTE_NAMES[answerStep], response:"stave" };} return { ...base, step:low, step2:high, firstAccidental:null, secondAccidental:null, prompt:"Are the two notes a tone or a semitone apart?", answer:distance[0].toUpperCase()+distance.slice(1), response:"text" }; }
      case "chords": { if(level==="N5"){const chord=chordWorksheetSelection.pick("N5-chord",N5_WORKSHEET_CHORDS), rhythmPattern=chordWorksheetSelection.pick("N5-rhythm",N5_CHORD_RHYTHMS);return {...base,prompt:"",chordNotes:shuffled(chord.notes).map((chordNote,noteIndex)=>({...chordNote,rhythm:rhythmPattern[noteIndex]})),answer:chord.answer,response:"text"};} if(level==="AH"){const ahType=forcedAHType||chordWorksheetSelection.pick("AH-type",AH_WORKSHEET_TYPES), key=chordWorksheetSelection.pick("AH-key/"+ahType,AH_WORKSHEET_KEYS), symbols=key.major?["I","II","IV","V","VI"]:["I","IV","V","VI"], choices=[];symbols.forEach(symbol=>{const chord=key.chords[symbol];(chord.inversions||[0,1,2]).forEach(inversion=>{const voicing=ahWorksheetVoicing(key,chord,inversion);if(ahType!=="bass"||voicing.bass.writtenAccidental===null)choices.push({symbol,chord,inversion,voicing});});});const first=chordWorksheetSelection.ahItem(choices,"AH-worksheet/"+ahType,null,"given"), second=chordWorksheetSelection.ahItem(choices,"AH-worksheet/"+ahType,first.symbol,"answer");const ahItems=[first,second].map(item=>({symbol:item.symbol,chordName:item.chord.name,inversion:item.inversion,trebleTones:item.voicing.treble,bassTone:item.voicing.bass}));return {...base,prompt:ahType==="position"?"Identify the chord and its position. The first has been done for you.":"Insert the correct note in the bass line using the chord information provided.",ahType,key,ahItems,answer:ahType==="position"?`${second.symbol} – ${ahPositionName(second.inversion)}`:second.voicing.bass.letter,response:"mark"};} const bass=index%2===0; return bass ? {...base,clef:"bass",prompt:"Write the missing bass note using the chord information shown.",answer:random(NOTE_NAMES),response:"stave"} : {...base,clef:"bass",prompt:"Name the chord and its position.",stack:[step,Math.min(8,step+2),Math.min(8,step+4)],answer:random(["C major, root position","G major, first inversion","D minor, second inversion","Diminished 7th"]),response:"text"}; }
      case "articulation": return makeArticulationQuestion(base,index);
      case "dynamics": return makeDynamicsQuestion(base,index);
      case "missingnotes": {
        const q=melodicWorksheetGenerator.next(level),{direction,sourceMelody,answerMelody,rhythms,timeSignature}=q;
        return {...base,key:KEYSIG_WORKSHEET_KEYS["c-major"],timeSignature,rhythms,prompt:direction?`Write the sequence one step ${direction} in the blank bar.`:"",sourceMelody,answerMelody,answer:direction?`One step ${direction}`:"Exact repeat",response:"stave"};
      }
      case "practicequestions": return makePracticeQuestion(index, base);
      default: return base;
    }
  }

  function makePracticeQuestion(index, base) {
    const enabled=CONFIG.settings?.enabledQuestionTypes||{};
    const selected=Object.entries(enabled).filter(([,on])=>on).map(([type])=>type).filter(type=>!["rhythmIdentification","cadence","chord","dynamic","missing","rhythmicDictation","accidentals","articulation","tempoQuestion"].includes(type));
    const types=selected.length?selected:["barlines","noteIdentification","repeatSigns","time"];
    const type=types[Math.abs(index)%types.length];
    if(type==="repeatSigns")return {...base,prompt:"Draw a start repeat sign at the beginning and an end repeat sign at the end of the stave.",answer:"Correct start and end repeat signs",repeatSigns:true,response:"stave"};
    if(type==="noteIdentification")return {...base,prompt:"Name the note.",answer:NOTE_NAMES[base.step],response:"text"};
    if(type==="time")return {...base,prompt:"Identify the time signature.",melody:Array.from({length:8},()=>random(NOTES)),answer:random(["2/4","3/4","4/4","6/8"]),response:"text"};
    if(type==="barlines")return {...base,prompt:"Insert the missing barline in the correct place.",melody:Array.from({length:8},()=>random(NOTES)),answer:"Correct barline",response:"stave"};
    if(type==="enharmonics"){const pair=random(configuredEnharmonicPairs());return {...base,prompt:`Write the enharmonic equivalent of ${pair[0]}.`,label:pair[0],answer:pair[1],response:"stave"};}
    if(type==="triplets")return {...base,prompt:"Name the triplet type shown.",melody:Array.from({length:6},()=>random(NOTES)),answer:random(["Quaver triplet","Crotchet triplet"]),response:"text"};
    if(type==="rests")return {...base,prompt:"Write the missing rest.",answer:random(["crotchet rest","quaver rest","minim rest","semibreve rest"]),response:"stave"};
    if(type==="scaleDegrees")return {...base,prompt:"Circle the tonic note.",melody:Array.from({length:8},()=>random(NOTES)),answer:"Tonic",response:"mark"};
    if(type==="interval")return {...base,prompt:"Name the interval between the two notes.",step2:Math.min(8,base.step+random([1,2,3,4])),answer:random(["2nd","3rd","4th","5th"]),response:"text"};
    if(type==="key"){const key=random(KEYS);return {...base,prompt:"Name this key signature.",key,answer:key,response:"text"};}
    if(type==="transposition")return {...base,prompt:"Rewrite the note one octave higher.",answerStep:Math.min(12,base.step+7),response:"stave"};
    if(type==="ahChord")return {...base,prompt:"Identify the chord and its position.",stack:[base.step,Math.min(8,base.step+2),Math.min(8,base.step+4)],answer:"Chord and position",response:"text"};
    if(type==="ahBassLine")return {...base,clef:"bass",prompt:"Insert the correct bass note using the chord information provided.",answerStep:base.step,answer:NOTE_NAMES[base.step],response:"stave"};
    return {...base,prompt:"Complete the question.",answer:"Teacher answer",response:"text"};
  }

  function worksheetSymbolKey(key) {
    if (key === "flatInScore" || key === "flatKeySignature") return "flat";
    if (key === "naturalInScore") return "natural";
    if (key === "sharpInScore" || key === "sharpKeySignature") return "sharp";
    if (key === "augmentationDotLine" || key === "augmentationDotSpace") return "augmentationDot";
    return key;
  }

  function worksheetSymbolSettings(key) {
    const settingsKey = ["flatInScore", "naturalInScore", "sharpInScore"].includes(key) ? "flatInScore" : key;
    const symbols = window.SHARED_NOTATION_CONFIG?.symbols || {};
    return symbols[settingsKey] || symbols[worksheetSymbolKey(settingsKey)] || {
      fontSizeScale: 3.4,
      xOffsetScale: 0,
      yOffsetScale: 0,
      widthScale: 1,
      heightScale: 1,
    };
  }

  function WorksheetOutlineGlyph({ symbolKey, x, y, fontSize, colour, anchor = "middle", widthScale = 1, heightScale = 1 }) {
    const outlineSet = window.BRAVURA_WORKSHEET_OUTLINES;
    const outline = outlineSet?.symbols?.[worksheetSymbolKey(symbolKey)];
    if (!outline) return null;
    const scale = fontSize / outlineSet.unitsPerEm;
    const anchorOffset = anchor === "start" ? 0 : anchor === "end" ? outline.advance : outline.advance / 2;
    return <g transform={`translate(${x} ${y}) scale(${widthScale} ${heightScale}) translate(${-x} ${-y})`} fill={colour}>
      <g transform={`translate(${x} ${y}) scale(${scale} ${-scale}) translate(${-anchorOffset} 0)`}>
        <path d={outline.path} />
      </g>
    </g>;
  }

  function WorksheetGlyph({ symbolKey, x, y, gap, colour, settingOverrides = {} }) {
    const settings = { ...worksheetSymbolSettings(symbolKey), ...settingOverrides };
    const adjustedX = x + gap * Number(settings.xOffsetScale || 0) + Number(settings.opticalXOffset || 0);
    const adjustedY = y + gap * Number(settings.yOffsetScale || 0) + Number(settings.opticalYOffset || 0);
    return <WorksheetOutlineGlyph symbolKey={symbolKey} x={adjustedX} y={adjustedY} fontSize={gap * Number(settings.fontSizeScale || 3.4)} colour={colour} widthScale={settings.widthScale || 1} heightScale={settings.heightScale || 1} />;
  }

  function worksheetRestSymbolKey(rhythm) {
    if(rhythm==="semibreve-rest")return "wholeRest";
    if(rhythm==="minim-rest"||rhythm==="dotted-minim-rest")return "halfRest";
    if(rhythm==="quaver-rest"||rhythm==="dotted-quaver-rest")return "eighthRest";
    return "quarterRest";
  }

  function WorksheetRhythmGlyph({ symbolKey }) {
    return <svg viewBox="0 0 64 64" className="h-12 w-12 overflow-visible" aria-hidden="true"><WorksheetOutlineGlyph symbolKey={symbolKey} x={32} y={48} fontSize={52} colour="currentColor" /></svg>;
  }

  function WorksheetRhythmSumRest({ rhythm }) {
    const gap=10, x=60, visualScale=1, symbolKey=worksheetRestSymbolKey(rhythm), blockRest=rhythm==="semibreve-rest"||rhythm==="minim-rest"||rhythm==="dotted-minim-rest";
    const settings=worksheetSymbolSettings(symbolKey), baseY=rhythm==="semibreve-rest"?39:(rhythm==="minim-rest"||rhythm==="dotted-minim-rest")?57:(rhythm==="crotchet-rest"||rhythm==="dotted-crotchet-rest")?49:54;
    const adjustedX=x+gap*Number(settings.xOffsetScale||0)+Number(settings.opticalXOffset||0), adjustedY=baseY+(blockRest?0:gap*Number(settings.yOffsetScale||0)+Number(settings.opticalYOffset||0));
    const dotted=rhythm.startsWith("dotted-"), dotSettings=worksheetSymbolSettings("augmentationDotSpace"), dotOffset=rhythm==="dotted-quaver-rest"?2.3:1.3, dotX=x+gap*dotOffset, dotY=baseY-gap*.35;
    return <svg viewBox="0 0 120 86" className="h-16 w-20 overflow-visible" aria-label={rhythm.replaceAll("-"," ")}>
      {blockRest?<line x1={x-10} x2={x+10} y1={adjustedY} y2={adjustedY} stroke="currentColor" strokeWidth="1.5"/>:null}
      <WorksheetOutlineGlyph symbolKey={symbolKey} x={adjustedX} y={adjustedY} fontSize={gap*Number(settings.fontSizeScale||3.4)*visualScale} colour="currentColor" widthScale={settings.widthScale||1} heightScale={settings.heightScale||1}/>
      {dotted?<WorksheetOutlineGlyph symbolKey="augmentationDotSpace" x={dotX} y={dotY} fontSize={gap*Number(dotSettings.fontSizeScale||3.4)*visualScale} colour="currentColor" widthScale={dotSettings.widthScale||1} heightScale={dotSettings.heightScale||1}/>:null}
    </svg>;
  }

  function WorksheetRhythmSumItem({ item }) {
    const rhythms=item.rhythms||[item.rhythm],count=rhythms.length,xs=count===1?[60]:count===2?[37,83]:count===3?[27,60,93]:[18,46,74,102],top=34,gap=10;
    if(item.kind==="rest")return <WorksheetRhythmSumRest rhythm={rhythms[0]}/>;
    const crotchetTriplet=item.kind==="triplet"&&rhythms.every(rhythm=>rhythm==="crotchet"),beamGroupId=!crotchetTriplet&&item.kind!=="single"&&item.kind!=="rest"?`rhythm-sum-${item.id}`:null;
    const items=rhythms.map(rhythm=>({rhythm,step:4,isRest:item.kind==="rest",beamGroupId,tieToNext:false}));
    return <svg viewBox="0 0 120 86" className="h-16 w-20 overflow-visible" aria-label={item.id.replaceAll("-"," ")}>
      <BarlinesMelodyItems items={items} xs={xs} top={top} gap={gap} ink="currentColor" dottedQuaverDotOffset={1.8}/>
      {item.kind==="triplet"?(crotchetTriplet?<g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M 20 15 L 20 9 L 50 9"/><path d="M 70 9 L 100 9 L 100 15"/><text x="60" y="14" fill="currentColor" stroke="none" textAnchor="middle" fontFamily="serif" fontSize="17" fontWeight="700">3</text></g>:<text x="60" y="14" fill="currentColor" textAnchor="middle" fontFamily="serif" fontSize="17" fontWeight="700">3</text>):null}
    </svg>;
  }

  function AccidentalsStaff({ question, completed=false, muted=false }) {
    const ink = muted ? "#78716c" : "#000";
    const left = 28, right = 304, top = 48, gap = 12;
    const y = (step) => top + gap * 4 - step * (gap / 2);
    const gradientId = `accidentals-staff-fade-${question.id}-${completed ? "answer" : "question"}`;
    const drawNote = (step, accidental, x, key) => <g key={key}>
      {accidental !== null && accidental !== undefined ? <WorksheetGlyph symbolKey={accidental === 1 ? "sharpInScore" : accidental === -1 ? "flatInScore" : "naturalInScore"} x={x - gap * 2.1} y={y(step)} gap={gap} colour={ink} /> : null}
      <WorksheetGlyph symbolKey={step > 4 ? "quarterNoteStemDown" : "quarterNoteStemUp"} x={x} y={y(step)} gap={gap} colour={ink} />
    </g>;
    const showSecondNote = question.response === "text" || (completed && Number.isInteger(question.answerStep));
    const secondStep = question.response === "text" ? question.step2 : question.answerStep;
    return <svg viewBox="0 0 320 120" className="h-full max-h-28 w-full" aria-label="Accidentals notation">
      <defs>
        <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={left} x2={right} y1="0" y2="0">
          <stop offset="0%" stopColor={ink} stopOpacity="1" />
          <stop offset="72%" stopColor={ink} stopOpacity="1" />
          <stop offset="100%" stopColor={ink} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g>{[0,1,2,3,4].map((line) => <line key={line} x1={left} x2={right} y1={top + line * gap} y2={top + line * gap} stroke={`url(#${gradientId})`} strokeWidth="1.2" />)}</g>
      <WorksheetGlyph symbolKey="gClef" x={left + gap * 3.2} y={y(2)} gap={gap} colour={ink} />
      {drawNote(question.step, question.firstAccidental, 130, "first")}
      {showSecondNote && Number.isInteger(secondStep) ? drawNote(secondStep, question.response === "text" ? question.secondAccidental : question.answerAccidental, 218, "second") : null}
    </svg>;
  }

  function EnharmonicsStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000";
    const left=24, right=304, top=54, gap=12, sourceX=142, answerX=232;
    const y=(step)=>top+gap*4-step*(gap/2);
    const gradientId=`enharmonics-staff-fade-${question.id}-${completed?"answer":"question"}`;
    const drawLedger=(note,x,key)=>{const lines=[];if(note.step<=-2)lines.push(-2);if(note.step<=-4)lines.push(-4);if(note.step>=10)lines.push(10);if(note.step>=12)lines.push(12);return lines.map(step=><line key={`${key}-${step}`} x1={x-14} x2={x+14} y1={y(step)} y2={y(step)} stroke={ink} strokeWidth="1.2"/>);};
    const drawNote=(note,x,key)=><g key={key}>{drawLedger(note,x,key)}{note.accidental?<WorksheetGlyph symbolKey={note.accidental==="sharp"?"sharpInScore":"flatInScore"} x={x-gap*2.1-(note.step<=-2||note.step>=10?5:0)} y={y(note.step)} gap={gap} colour={ink}/>:null}<WorksheetGlyph symbolKey={note.step>4?"quarterNoteStemDown":"quarterNoteStemUp"} x={x} y={y(note.step)} gap={gap} colour={ink}/></g>;
    return <svg viewBox="0 0 320 132" className="h-full max-h-32 w-full" aria-label="Enharmonic equivalent notation">
      <defs><linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={left} x2={right} y1="0" y2="0"><stop offset="0%" stopColor={ink} stopOpacity="1"/><stop offset="86%" stopColor={ink} stopOpacity="1"/><stop offset="100%" stopColor={ink} stopOpacity="0"/></linearGradient></defs>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={`url(#${gradientId})`} strokeWidth="1.2"/>)}
      <WorksheetGlyph symbolKey={question.clef==="bass"?"fClef":"gClef"} x={left+gap*3.2} y={y(question.clef==="bass"?6:2)} gap={gap} colour={ink}/>
      {drawNote(question.source,sourceX,"source")}
      {completed?drawNote(question.target,answerX,"target"):null}
    </svg>;
  }

  function KeySignatureStaff({ question, muted=false }) {
    const ink=muted?"#78716c":"#000";
    const left=18, visibleRight=320, fullRight=510, top=48, gap=10, signatureX=68, timeX=101, musicStart=122, barWidth=(fullRight-musicStart)/4;
    const y=(step)=>top+gap*4-step*(gap/2);
    const fadeId=`keysig-mobile-fade-${question.id}`;
    const noteSymbol=(note)=>note.rhythm==="half"?(note.step>4?"halfNoteStemDown":"halfNoteStemUp"):(note.step>4?"quarterNoteStemDown":"quarterNoteStemUp");
    const drawLedger=(note,x,key)=>{const lines=[];for(let step=-2;step>=note.step;step-=2)lines.push(step);for(let step=10;step<=note.step;step+=2)lines.push(step);return lines.map(step=><line key={`${key}-${step}`} x1={x-11} x2={x+11} y1={y(step)} y2={y(step)} stroke={ink} strokeWidth="1"/>);};
    return <svg viewBox="0 0 320 122" className="h-full max-h-28 w-full" aria-label="Key signature excerpt">
      <defs><linearGradient id={fadeId} x1={visibleRight-52} x2={visibleRight} y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="white"/><stop offset="28%" stopColor="white"/><stop offset="100%" stopColor="black"/></linearGradient><mask id={`${fadeId}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={visibleRight} height="122"><rect x="0" y="0" width={visibleRight} height="122" fill={`url(#${fadeId})`}/></mask></defs>
      <g mask={`url(#${fadeId}-mask)`}>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={fullRight} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.2"/>)}
      <WorksheetGlyph symbolKey="gClef" x={left+gap*3.2} y={y(2)} gap={gap} colour={ink}/>
      {question.key.signature.map((item,index)=><WorksheetGlyph key={`${item.type}-${index}`} symbolKey={item.type==="sharp"?"sharpKeySignature":"flatKeySignature"} x={signatureX+index*14} y={y(item.step)} gap={gap} colour={ink}/>)}
      <WorksheetOutlineGlyph symbolKey="timeSig4" x={timeX} y={top+11} fontSize={35} colour={ink}/>
      <WorksheetOutlineGlyph symbolKey="timeSig4" x={timeX} y={top+31} fontSize={35} colour={ink}/>
      {[1,2,3].map(bar=><line key={bar} x1={musicStart+barWidth*bar} x2={musicStart+barWidth*bar} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.2"/>)}
      <WorksheetOutlineGlyph symbolKey="barlineFinal" x={fullRight} y={top+gap*4} fontSize={gap*4} colour={ink} anchor="end"/>
      {question.notes.map((note,noteIndex)=>{const notesInBar=question.notes.filter(item=>item.barIndex===note.barIndex), localIndex=notesInBar.indexOf(note), x=musicStart+barWidth*note.barIndex+barWidth*(localIndex+1)/(notesInBar.length+1);return <g key={`key-note-${noteIndex}`}>{drawLedger(note,x,`key-ledger-${noteIndex}`)}{note.writtenAccidental?<WorksheetGlyph symbolKey="sharpInScore" x={x-gap*2.1} y={y(note.step)} gap={gap} colour={ink}/>:null}<WorksheetGlyph symbolKey={noteSymbol(note)} x={x} y={y(note.step)} gap={gap} colour={ink}/></g>;})}
      </g>
    </svg>;
  }

  function NoteNamingStaff({ question, muted=false }) {
    const ink=muted?"#78716c":"#000";
    const left=20, right=304, top=51, gap=13, noteX=170;
    const y=(step)=>top+gap*4-step*(gap/2);
    const fadeId=`notenaming-staff-fade-${question.id}`;
    const ledgerSteps=[];
    if(question.step<=-2)ledgerSteps.push(-2);
    if(question.step<=-4)ledgerSteps.push(-4);
    if(question.step>=10)ledgerSteps.push(10);
    if(question.step>=12)ledgerSteps.push(12);
    const ledgerSettings=worksheetSymbolSettings("ledgerLines"), ledgerXOffset=gap*Number(ledgerSettings.xOffsetScale||0)+Number(ledgerSettings.opticalXOffset||0), ledgerYOffset=gap*Number(ledgerSettings.yOffsetScale||0)+Number(ledgerSettings.opticalYOffset||0);
    const ledgerHalfWidth=gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.ledgerLineWidthScale||2.4)*Number(ledgerSettings.widthScale||1)/2;
    const ledgerThickness=Math.max(1,gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.ledgerLineThicknessScale||.11)*Number(ledgerSettings.heightScale||1));
    const isLedgerLineNote=question.step<=-2||question.step>=10, accidentalLedgerOffset=isLedgerLineNote?-gap*.48:0;
    const accidentalX=question.noteAccidental==="sharp"?noteX-gap*2.33+accidentalLedgerOffset:noteX-gap*2.17+accidentalLedgerOffset;
    return <svg viewBox="0 0 320 132" className="relative z-10 h-full max-h-32 w-full overflow-visible" aria-label={`${question.clef} clef note to identify`}>
      <defs><linearGradient id={fadeId} x1={left} x2={right} y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor={ink} stopOpacity="1"/><stop offset="84%" stopColor={ink} stopOpacity="1"/><stop offset="100%" stopColor={ink} stopOpacity="0"/></linearGradient></defs>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={`url(#${fadeId})`} strokeWidth="1.5"/>)}
      <WorksheetGlyph symbolKey={question.clef==="bass"?"fClef":"gClef"} x={left+52/18.9*gap} y={y(question.clef==="bass"?6:2)} gap={gap} colour={ink}/>
      {ledgerSteps.map(step=><line key={step} x1={noteX-ledgerHalfWidth+ledgerXOffset} x2={noteX+ledgerHalfWidth+ledgerXOffset} y1={y(step)+ledgerYOffset} y2={y(step)+ledgerYOffset} stroke={ink} strokeWidth={ledgerThickness}/>)}
      {question.noteAccidental?<WorksheetGlyph symbolKey={question.noteAccidental==="sharp"?"sharpInScore":question.noteAccidental==="natural"?"naturalInScore":"flatInScore"} x={accidentalX} y={y(question.step)} gap={gap} colour={ink}/>:null}
      <WorksheetGlyph symbolKey={question.step>4?"quarterNoteStemDown":"quarterNoteStemUp"} x={noteX} y={y(question.step)} gap={gap} colour={ink}/>
    </svg>;
  }

  function N5ChordStaff({ question, muted=false, showNoteNames=false }) {
    const ink = muted ? "#78716c" : "#000";
    const left = 28, right = 304, top = 48, gap = 12;
    const noteXs = [112, 190, 268];
    const y = (step) => top + gap * 4 - step * (gap / 2);
    const gradientId = `n5-chord-staff-fade-${question.id}`;
    const symbolKey = (note) => note.rhythm === "half"
      ? (note.step > 4 ? "halfNoteStemDown" : "halfNoteStemUp")
      : (note.step > 4 ? "quarterNoteStemDown" : "quarterNoteStemUp");
    return <svg viewBox={`0 0 320 ${showNoteNames ? 132 : 120}`} className="h-full max-h-28 w-full" aria-label="Outlined chord notation">
      <defs>
        <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={left} x2={right} y1="0" y2="0">
          <stop offset="0%" stopColor={ink} stopOpacity="1" />
          <stop offset="72%" stopColor={ink} stopOpacity="1" />
          <stop offset="100%" stopColor={ink} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g>{[0,1,2,3,4].map((line) => <line key={line} x1={left} x2={right} y1={top + line * gap} y2={top + line * gap} stroke={`url(#${gradientId})`} strokeWidth="1.2" />)}</g>
      <WorksheetGlyph symbolKey="gClef" x={left + gap * 3.2} y={y(2)} gap={gap} colour={ink} />
      {question.chordNotes.map((note,index)=><g key={`${question.id}-chord-note-${index}`}>
        {note.step <= -2 ? <line x1={noteXs[index]-14} x2={noteXs[index]+14} y1={y(-2)} y2={y(-2)} stroke={ink} strokeWidth="1.2" /> : null}
        <WorksheetGlyph symbolKey={symbolKey(note)} x={noteXs[index]} y={y(note.step)} gap={gap} colour={ink} />
        {note.step % 2 === 0 ? <line x1={noteXs[index]-9} x2={noteXs[index]+9} y1={y(note.step)} y2={y(note.step)} stroke={ink} strokeWidth="1.2" /> : null}
        {showNoteNames ? <text x={noteXs[index]} y="126" fill={ink} fontSize="13" fontWeight="700" textAnchor="middle">{note.letter}</text> : null}
      </g>)}
    </svg>;
  }

  function AHChordStaff({ question, completed=false, muted=false }) {
    const ink = muted ? "#78716c" : "#000";
    const left=22, right=304, trebleTop=54, bassTop=139, gap=8, chordXs=[122,220], keyX=58;
    const y=(step,top)=>top+gap*4-step*(gap/2);
    const gradientId=`ah-chord-staff-fade-${question.id}`;
    const keySteps={treble:{sharp:{F:8,C:5},flat:{B:4,E:7}},bass:{sharp:{F:6,C:3},flat:{B:2,E:5}}};
    const keyEntries=Object.entries(question.key.accidentals||{});
    const drawLedger=(tone,x,top,key)=>{const lines=[];for(let ledgerStep=-2;ledgerStep>=tone.step;ledgerStep-=2)lines.push(ledgerStep);for(let ledgerStep=10;ledgerStep<=tone.step;ledgerStep+=2)lines.push(ledgerStep);return lines.map(step=><line key={`${key}-${step}`} x1={x-11} x2={x+11} y1={y(step,top)} y2={y(step,top)} stroke={ink} strokeWidth="1"/>);};
    const drawTone=(tone,x,top,key)=><g key={key}>{drawLedger(tone,x,top,key)}{tone.writtenAccidental!==null?<WorksheetGlyph symbolKey={tone.writtenAccidental===1?"sharpInScore":tone.writtenAccidental===-1?"flatInScore":"naturalInScore"} x={x-gap*2.1} y={y(tone.step,top)} gap={gap} colour={ink}/>:null}<WorksheetGlyph symbolKey={tone.step>4?"quarterNoteStemDown":"quarterNoteStemUp"} x={x} y={y(tone.step,top)} gap={gap} colour={ink}/>{tone.step%2===0?<line x1={x-7} x2={x+7} y1={y(tone.step,top)} y2={y(tone.step,top)} stroke={ink} strokeWidth="1"/>:null}</g>;
    const drawStack=(tones,x,top,key,down=false)=>{
      const offsets=tones.map(()=>0);
      for(let toneIndex=1;toneIndex<tones.length;toneIndex+=1){if(tones[toneIndex].step-tones[toneIndex-1].step===1){if(down)offsets[toneIndex-1]=-7;else offsets[toneIndex]=7;}}
      const accidentalIndices=tones.map((tone,toneIndex)=>tone.writtenAccidental!==null?toneIndex:null).filter(toneIndex=>toneIndex!==null);
      const accidentalOffset=(toneIndex)=>{if(accidentalIndices.length<=1)return 0;const accidentalIndex=accidentalIndices.indexOf(toneIndex);if(accidentalIndices.length===2)return accidentalIndex===0?gap:0;return accidentalIndex%2===1?gap:0;};
      const ys=tones.map(tone=>y(tone.step,top)), stemX=x+(down?-4:4), stemStart=down?Math.min(...ys):Math.max(...ys), stemEnd=down?Math.max(...ys)+27:Math.min(...ys)-27;
      return <g key={key}>{tones.map((tone,toneIndex)=>{const noteX=x+offsets[toneIndex];return <g key={`${key}-${toneIndex}`}>{drawLedger(tone,noteX,top,`${key}-ledger-${toneIndex}`)}{tone.writtenAccidental!==null?<WorksheetGlyph symbolKey={tone.writtenAccidental===1?"sharpInScore":tone.writtenAccidental===-1?"flatInScore":"naturalInScore"} x={x-gap*2.1-accidentalOffset(toneIndex)} y={y(tone.step,top)} gap={gap} colour={ink}/>:null}<WorksheetGlyph symbolKey="noteheadBlack" x={noteX} y={y(tone.step,top)} gap={gap} colour={ink}/>{tone.step%2===0?<line x1={noteX-7} x2={noteX+7} y1={y(tone.step,top)} y2={y(tone.step,top)} stroke={ink} strokeWidth="1"/>:null}</g>;})}<line x1={stemX} x2={stemX} y1={stemStart} y2={stemEnd} stroke={ink} strokeWidth="1.2"/></g>;
    };
    const drawKeySignature=(clef,top)=>keyEntries.map(([letter,value],index)=>{const kind=value===1?"sharp":"flat", step=keySteps[clef][kind][letter];return Number.isFinite(step)?<WorksheetGlyph key={`${clef}-${letter}`} symbolKey={value===1?"sharpInScore":"flatInScore"} x={keyX+index*gap*1.4} y={y(step,top)} gap={gap} colour={ink}/>:null;});
    const shortPosition=(inversion)=>inversion===1?"1st inv.":inversion===2?"2nd inv.":"Root";
    const tableX=20, tableY=199, columnWidth=140, rowHeight=43;
    return <svg viewBox="0 0 320 315" className="h-full max-h-[315px] w-full" aria-label="Advanced Higher chord notation">
      <defs><linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={left} x2={right} y1="0" y2="0"><stop offset="0%" stopColor={ink} stopOpacity="1"/><stop offset="84%" stopColor={ink} stopOpacity="1"/><stop offset="100%" stopColor={ink} stopOpacity="0"/></linearGradient></defs>
      {[trebleTop,bassTop].map((top,staffIndex)=><g key={top}>{[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={`url(#${gradientId})`} strokeWidth="1.1"/>)}<WorksheetGlyph symbolKey={staffIndex===0?"gClef":"fClef"} x={left+gap*3.2} y={y(staffIndex===0?2:6,top)} gap={gap} colour={ink}/>{drawKeySignature(staffIndex===0?"treble":"bass",top)}</g>)}
      <line x1={left} x2={left} y1={trebleTop} y2={bassTop+gap*4} stroke={ink} strokeWidth="1.2"/>
      <WorksheetOutlineGlyph symbolKey="brace" x={left-9} y={bassTop+gap*4} fontSize={bassTop+gap*4-trebleTop} colour={ink} widthScale="1.15" />
      {question.ahItems.map((item,itemIndex)=><g key={`ah-item-${itemIndex}`}>
        {drawStack(item.trebleTones,chordXs[itemIndex],trebleTop,`treble-${itemIndex}`,!item.trebleTones.some(tone=>tone.step<4))}
        {question.ahType==="position"||itemIndex===0||completed?drawTone(item.bassTone,chordXs[itemIndex],bassTop,`bass-${itemIndex}`):<g opacity="0.25"><WorksheetGlyph symbolKey="quarterNoteStemUp" x={chordXs[itemIndex]} y={bassTop-18} gap={gap} colour={ink}/></g>}
      </g>)}
      {completed&&question.ahType==="bass"?<rect className="ah-answer-highlight" x={chordXs[1]-22} y={y(question.ahItems[1].bassTone.step,bassTop)+(question.ahItems[1].bassTone.step>4?-10:-34)} width="44" height="44" fill="none" stroke={ink} strokeWidth="2"/>:null}
      <rect x={tableX} y={tableY} width={columnWidth*2} height={rowHeight*2} fill="white" stroke={ink} strokeWidth="1"/>
      <line x1={tableX+columnWidth} x2={tableX+columnWidth} y1={tableY} y2={tableY+rowHeight*2} stroke={ink} strokeWidth="1"/>
      <line x1={tableX} x2={tableX+columnWidth*2} y1={tableY+rowHeight} y2={tableY+rowHeight} stroke={ink} strokeWidth="1"/>
      {question.ahItems.map((item,itemIndex)=>{const filled=question.ahType==="bass"||itemIndex===0||completed, topLabel=`${item.symbol} or ${item.chordName}`, bottomLabel=shortPosition(item.inversion);return filled?<g key={`table-${itemIndex}`} fill={ink} fontSize="16" fontWeight="700" textAnchor="middle"><text x={tableX+columnWidth*(itemIndex+.5)} y={tableY+28}>{topLabel}</text><text x={tableX+columnWidth*(itemIndex+.5)} y={tableY+rowHeight+28}>{bottomLabel}</text></g>:null;})}
      {completed&&question.ahType==="position"?<rect className="ah-answer-highlight" x={tableX+columnWidth} y={tableY} width={columnWidth} height={rowHeight*2} fill="none" stroke={ink} strokeWidth="2"/>:null}
      <text x="160" y="307" fill={ink} fontSize="14" textAnchor="middle">The key is <tspan fontWeight="700">{question.key.name}</tspan>.</text>
    </svg>;
  }

  function WorksheetMelodyNotes({ steps, rhythms, xs, top, gap, ink, prefix, accidentals=[], circled=[], ties=[] }) {
    const y=(step)=>top+gap*4-step*(gap/2);
    const noteSymbol=(rhythm,step)=>rhythm==="semibreve"?"wholeNote":rhythm==="minim"||rhythm==="dotted-minim"?(step>4?"halfNoteStemDown":"halfNoteStemUp"):rhythm==="quaver"?(step>4?"eighthNoteStemDown":"eighthNoteStemUp"):(step>4?"quarterNoteStemDown":"quarterNoteStemUp");
    const groups=[];
    for(let index=0;index<rhythms.length;){
      if(rhythms[index]!=="quaver"){index+=1;continue;}
      let end=index;
      while(end+1<rhythms.length&&rhythms[end+1]==="quaver"&&!ties[end]&&end-index<3)end+=1;
      if(end>index)groups.push({start:index,end});
      index=end+1;
    }
    const groupFor=(index)=>groups.find(group=>index>=group.start&&index<=group.end);
    const stemXFor=(x,down)=>x+(down?-gap*.6+1:gap*.6-1);
    const beamFor=(group)=>{
      const groupSteps=steps.slice(group.start,group.end+1), down=groupSteps.filter(step=>step>4).length>groupSteps.length/2;
      const settings=worksheetSymbolSettings("quaverBeam"), stemLength=gap*3.1*Number(settings.heightScale||1), yOffset=gap*Number(settings.yOffsetScale||0);
      const firstX=stemXFor(xs[group.start],down), lastX=stemXFor(xs[group.end],down);
      return {down,start:{x:firstX,y:y(steps[group.start])+yOffset+(down?stemLength:-stemLength)},end:{x:lastX,y:y(steps[group.end])+yOffset+(down?stemLength:-stemLength)}};
    };
    const beamY=(beam,x)=>beam.start.y+(x-beam.start.x)/((beam.end.x-beam.start.x)||1)*(beam.end.y-beam.start.y);
    const ledger=(step,x,key)=>{const lines=[];for(let ledgerStep=-2;ledgerStep>=step;ledgerStep-=2)lines.push(ledgerStep);for(let ledgerStep=10;ledgerStep<=step;ledgerStep+=2)lines.push(ledgerStep);return lines.map(ledgerStep=><line key={`${key}-${ledgerStep}`} x1={x-gap*1.125} x2={x+gap*1.125} y1={y(ledgerStep)} y2={y(ledgerStep)} stroke={ink} strokeWidth={gap*.125}/>);};
    return <g>
      {steps.map((step,index)=>{const group=groupFor(index), x=xs[index], accidental=accidentals[index], dotted=rhythms[index]?.startsWith("dotted-"), dotY=y(step)-(Math.abs(step)%2?0:gap*.25), dotKey=Math.abs(step)%2?"augmentationDotSpace":"augmentationDotLine";if(!group)return <g key={`${prefix}-note-${index}`}>{ledger(step,x,`${prefix}-ledger-${index}`)}{accidental?<WorksheetGlyph symbolKey={accidental==="sharp"?"sharpInScore":"flatInScore"} x={x-gap*2.3} y={y(step)} gap={gap} colour={ink}/>:null}<WorksheetGlyph symbolKey={noteSymbol(rhythms[index],step)} x={x} y={y(step)} gap={gap} colour={ink}/>{dotted?<WorksheetGlyph symbolKey={dotKey} x={x+gap*1.3} y={dotY} gap={gap} colour={ink}/>:null}{circled[index]?<ellipse cx={x} cy={y(step)} rx={gap*1.45} ry={gap*1.05} fill="none" stroke={ink} strokeWidth="1.5"/>:null}</g>;const beam=beamFor(group), stemX=stemXFor(x,beam.down);return <g key={`${prefix}-note-${index}`}>{ledger(step,x,`${prefix}-ledger-${index}`)}{accidental?<WorksheetGlyph symbolKey={accidental==="sharp"?"sharpInScore":"flatInScore"} x={x-gap*2.3} y={y(step)} gap={gap} colour={ink}/>:null}<WorksheetGlyph symbolKey="noteheadBlack" x={x} y={y(step)} gap={gap} colour={ink}/><line x1={stemX} x2={stemX} y1={y(step)} y2={beamY(beam,stemX)} stroke={ink} strokeWidth={gap*.125}/>{circled[index]?<ellipse cx={x} cy={y(step)} rx={gap*1.45} ry={gap*1.05} fill="none" stroke={ink} strokeWidth="1.5"/>:null}</g>;})}
      {groups.map((group,index)=>{const beam=beamFor(group), half=gap*.21;return <polygon key={`${prefix}-beam-${index}`} points={`${beam.start.x},${beam.start.y-half} ${beam.end.x},${beam.end.y-half} ${beam.end.x},${beam.end.y+half} ${beam.start.x},${beam.start.y+half}`} fill={ink}/>;})}
    </g>;
  }

  function BarlinesMelodyItems({ items, xs, top, gap, ink, dottedQuaverDotOffset=1.3, stemUpShift=0, accidentalNoteOffset=0 }) {
    const y=(step)=>top+gap*4-step*(gap/2), noteX=(item,index)=>xs[index]+(item.writtenAccidental?accidentalNoteOffset:0), stemX=(x,down)=>x+(down?-gap*.6+1:gap*.6-1-stemUpShift);
    const ledger=(step,x,key)=>{const lines=[];for(let ledgerStep=-2;ledgerStep>=step;ledgerStep-=2)lines.push(ledgerStep);for(let ledgerStep=10;ledgerStep<=step;ledgerStep+=2)lines.push(ledgerStep);return lines.map(ledgerStep=><line key={`${key}-${ledgerStep}`} x1={x-gap*1.125} x2={x+gap*1.125} y1={y(ledgerStep)} y2={y(ledgerStep)} stroke={ink} strokeWidth={gap*.125}/>);};
    const vectorGlyph=(symbolKey,x,yPosition,key)=><WorksheetGlyph key={key} symbolKey={symbolKey} x={x} y={yPosition} gap={gap} colour={ink}/>;
    const groupIds=[...new Set(items.map(item=>item.beamGroupId).filter(Boolean))];
    const groups=groupIds.map(id=>{const indices=items.map((item,index)=>item.beamGroupId===id&&!item.isRest?index:null).filter(index=>index!==null);return {id,indices};}).filter(group=>group.indices.length>1);
    const groupFor=(index)=>groups.find(group=>group.indices.includes(index));
    const beamData=(group)=>{const average=group.indices.reduce((sum,index)=>sum+items[index].step,0)/group.indices.length, down=average>4, first=group.indices[0], last=group.indices[group.indices.length-1], length=gap*3.1;return {down,start:{x:stemX(noteX(items[first],first),down),y:y(items[first].step)+(down?length:-length)},end:{x:stemX(noteX(items[last],last),down),y:y(items[last].step)+(down?length:-length)}};};
    const beamY=(beam,x)=>beam.start.y+(x-beam.start.x)/((beam.end.x-beam.start.x)||1)*(beam.end.y-beam.start.y);
    const beamPolygon=(x1,y1,x2,y2,thickness)=>`${x1},${y1-thickness/2} ${x2},${y2-thickness/2} ${x2},${y2+thickness/2} ${x1},${y1+thickness/2}`;
    const standaloneSymbol=(item)=>item.rhythm==="semibreve"?"wholeNote":item.rhythm==="minim"||item.rhythm==="dotted-minim"?(item.step>4?"halfNoteStemDown":"halfNoteStemUp"):item.rhythm==="quaver"||item.rhythm==="dotted-quaver"?(item.step>4?"eighthNoteStemDown":"eighthNoteStemUp"):item.rhythm==="semiquaver"?(item.step>4?"sixteenthNoteStemDown":"sixteenthNoteStemUp"):(item.step>4?"quarterNoteStemDown":"quarterNoteStemUp");
    return <g>
      {items.map((item,index)=>{const x=xs[index], renderedX=noteX(item,index);if(item.isRest)return <g key={`rest-${index}`}>{vectorGlyph(worksheetRestSymbolKey(item.rhythm),x,y(4),`rest-glyph-${index}`)}{item.rhythm.startsWith("dotted-")?<WorksheetGlyph symbolKey="augmentationDotSpace" x={x+gap*1.1} y={y(4)-gap*.4} gap={gap} colour={ink}/>:null}</g>;const group=groupFor(index), dotted=item.rhythm.startsWith("dotted-"), dotY=y(item.step)-(Math.abs(item.step)%2?0:gap*.25), dotKey=Math.abs(item.step)%2?"augmentationDotSpace":"augmentationDotLine", dotOffset=item.rhythm==="dotted-quaver"?dottedQuaverDotOffset:1.3;return <g key={`note-${index}`}>{ledger(item.step,renderedX,`ledger-${index}`)}{item.writtenAccidental?<WorksheetGlyph symbolKey={item.writtenAccidental==="sharp"?"sharpInScore":"flatInScore"} x={x-gap*2.2+accidentalNoteOffset} y={y(item.step)} gap={gap} colour={ink}/>:null}{group?(()=>{const beam=beamData(group), sx=stemX(renderedX,beam.down);return <><WorksheetGlyph symbolKey="noteheadBlack" x={renderedX} y={y(item.step)} gap={gap} colour={ink}/><line x1={sx} x2={sx} y1={y(item.step)} y2={beamY(beam,sx)} stroke={ink} strokeWidth={gap*.125}/></>;})():<WorksheetGlyph symbolKey={standaloneSymbol(item)} x={renderedX} y={y(item.step)} gap={gap} colour={ink}/>} {dotted?<WorksheetGlyph symbolKey={dotKey} x={renderedX+gap*dotOffset} y={dotY} gap={gap} colour={ink}/>:null}</g>;})}
      {groups.map(group=>{const beam=beamData(group), thickness=gap*.42, secondaryOffset=(beam.down?-1:1)*gap*.72, semis=group.indices.filter(index=>items[index].rhythm==="semiquaver"), secondary=[];for(let position=0;position<semis.length;){let end=position;while(end+1<semis.length&&semis[end+1]===semis[end]+1)end+=1;const firstIndex=semis[position],lastIndex=semis[end],single=firstIndex===lastIndex,x1=stemX(noteX(items[firstIndex],firstIndex),beam.down),x2=single?x1+(group.indices.indexOf(firstIndex)>0?-gap*1.15:gap*1.15):stemX(noteX(items[lastIndex],lastIndex),beam.down);secondary.push(<polygon key={`${group.id}-secondary-${position}`} points={beamPolygon(x1,beamY(beam,x1)+secondaryOffset,x2,beamY(beam,x2)+secondaryOffset,thickness)} fill={ink}/>);position=end+1;}return <g key={group.id}><polygon points={beamPolygon(beam.start.x,beam.start.y,beam.end.x,beam.end.y,thickness)} fill={ink}/>{secondary}</g>;})}
      {items.map((item,index)=>{if(!item.tieToNext||!items[index+1]||item.isRest||items[index+1].isRest)return null;const next=items[index+1],left=noteX(item,index),right=noteX(next,index+1),above=(item.step+next.step)/2>4,base=(y(item.step)+y(next.step))/2+(above?-gap*.8:gap*.8),arch=above?-gap:gap;return <path key={`tie-${index}`} d={`M ${left} ${base} Q ${(left+right)/2} ${base+arch} ${right} ${base} Q ${(left+right)/2} ${base+arch*.72} ${left} ${base} Z`} fill={ink}/>;})}
    </g>;
  }

  function BarlinesStaff({ question, completed=false, muted=false }) {
    const q=question.barlineQuestion, ink=muted?"#78716c":"#000", left=12,right=668,gap=12,systems=q?.systemCount||1,height=systems===2?245:125;
    return <div className="flex h-full flex-col justify-center">{q?.changeBarIndex!==null&&q?.nextTimeSignature?<p className="mb-1 text-xs">Bars 1–{q.changeBarIndex} are complete. Insert the missing barlines on line 2.</p>:null}<svg viewBox={`0 0 680 ${height}`} className="h-auto w-full overflow-visible" aria-label={`${question.bars.length} bars in ${question.timeSignature}${q?.nextTimeSignature?` changing to ${q.nextTimeSignature.id}`:""}`}>
      {Array.from({length:systems},(_,systemIndex)=>{
        const top=32+systemIndex*120,firstBar=systemIndex*(q?.barsPerSystem||question.bars.length),bars=question.bars.slice(firstBar,firstBar+(q?.barsPerSystem||question.bars.length)),items=bars.flat(),key=q?.key,signature=systemIndex===0?q?.timeSignature:q?.nextTimeSignature||q?.timeSignature;
        const keyX=62,timeX=keyX+(key?.signature.length||0)*14+20,musicStart=timeX+34;
        const noteXs=[],boundaries=[],slots=barlinesCore.spacingSlots(items,right-10-musicStart,14);
        let cursor=musicStart+5,barStart=musicStart,itemIndex=0;
        bars.forEach((bar,barOffset)=>bar.forEach((item,i)=>{const spacing=BARLINES_RHYTHM_SPACING[item.rhythm]||2.2,end=i===bar.length-1,boundaryX=end&&barOffset===bars.length-1?right:cursor+slots[itemIndex]*.55;noteXs.push(item.rhythm==="semibreve-rest"?(barStart+boundaryX)/2:cursor);cursor+=slots[itemIndex++];if(end){if(barOffset<bars.length-1)boundaries.push({x:boundaryX,given:q?.changeBarIndex!==null&&systemIndex===0});barStart=boundaryX;}}));
        const y=step=>top+gap*4-step*gap/2;
        const number=(text,cy)=>String(text).split("").map((digit,i,array)=><WorksheetOutlineGlyph key={`${cy}-${i}`} symbolKey={`timeSig${digit}`} x={timeX+(i-(array.length-1)/2)*gap*1.45} y={cy} fontSize={gap*3.5} colour={ink}/>);
        return <g key={systemIndex}>{[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.2"/>)}<WorksheetGlyph symbolKey="gClef" x={40} y={y(2)} gap={gap} colour={ink}/>{key?.signature.map((item,i)=><WorksheetGlyph key={i} symbolKey={item.type==="sharp"?"sharpKeySignature":"flatKeySignature"} x={keyX+i*14} y={y(item.step)} gap={gap} colour={ink}/>)}{(systemIndex===0||q?.nextTimeSignature)?<>{number(signature?.top||question.timeSignature.split("/")[0],top+gap*1.12-1)}{number(signature?.bottom||question.timeSignature.split("/")[1],top+gap*3.12-1)}</>:null}<BarlinesMelodyItems items={items} xs={noteXs} top={top} gap={gap} ink={ink} stemUpShift={1}/>{boundaries.map((boundary,i)=>completed||boundary.given?<line key={i} x1={boundary.x} x2={boundary.x} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.6"/>:null)}{completed&&muted?boundaries.filter(boundary=>!boundary.given).map((boundary,i)=><g key={`arrow-${i}`} stroke={ink} fill="none"><path d={`M ${boundary.x} ${top-27} V ${top-11} m -5 -5 l 5 5 l 5 -5`} strokeWidth="2"/></g>):null}{systemIndex===systems-1?(level!=="N3"||completed?<WorksheetOutlineGlyph symbolKey="barlineFinal" x={right} y={top+gap*4} fontSize={gap*4} colour={ink} anchor="end"/>:null):<line x1={right} x2={right} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.6"/>}</g>;
      })}
    </svg></div>;
  }

  function TimeSignatureStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000", left=12, right=668, top=32, gap=12, clefX=40, keyX=70, y=(step)=>top+gap*4-step*(gap/2), signature=question.key?.signature||[], timeX=keyX+signature.length*gap*1.15+(signature.length?gap*1.1:0), musicStart=timeX+gap*3;
    const noteXs=[], items=question.barlineItems, barWidth=(right-musicStart)/Math.max(1,question.bars.length);
    const boundaryXs=question.bars.slice(0,-1).map((_,barIndex)=>musicStart+(barIndex+1)*barWidth);
    question.bars.forEach((bar,barIndex)=>{
      const barStart=musicStart+barIndex*barWidth+(barIndex===0?7:question.givenTimeSignature?50:12), barEnd=musicStart+(barIndex+1)*barWidth-6;
      const totalUnits=bar.reduce((sum,item)=>sum+(BARLINES_RHYTHM_SPACING[item.rhythm]||2.2),0), unitWidth=Math.max(1,barEnd-barStart)/Math.max(1,totalUnits);
      let cursor=barStart+unitWidth*.35;
      bar.forEach(item=>{noteXs.push(cursor);cursor+=(BARLINES_RHYTHM_SPACING[item.rhythm]||2.2)*unitWidth;});
    });
    const [topNumber,bottomNumber]=(question.givenTimeSignature||question.timeSignature).split("/"), answerX=musicStart+barWidth+22, timeNumber=(number,yPosition,key,x=timeX)=>number.split("").map((digit,digitIndex)=><WorksheetOutlineGlyph key={`${key}-${digitIndex}`} symbolKey={`timeSig${digit}`} x={x+(digitIndex-(number.length-1)/2)*gap*1.45} y={yPosition} fontSize={gap*3.5} colour={ink}/>);
    return <svg viewBox="0 0 680 125" className="h-full max-h-32 w-full overflow-visible" aria-label={`${question.bars.length} bars with a missing ${question.givenTimeSignature?"time change":"opening time signature"}`}>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.2"/>)}
      <WorksheetGlyph symbolKey="gClef" x={clefX} y={y(2)} gap={gap} colour={ink}/>
      {signature.map((item,index)=><WorksheetGlyph key={`${item.type}-${index}`} symbolKey={item.type==="sharp"?"sharpKeySignature":"flatKeySignature"} x={keyX+index*gap*1.15} y={y(item.step)} gap={gap} colour={ink}/>) }
      {completed||question.givenTimeSignature?<>{timeNumber(topNumber,top+gap*1.12-1,"timesig-answer-top")}{timeNumber(bottomNumber,top+gap*3.12-1,"timesig-answer-bottom")}</>:null}
      {completed&&question.givenTimeSignature?<>{timeNumber(question.timeSignature.split("/")[0],top+gap*1.12-1,"timesig-change-top",answerX)}{timeNumber(question.timeSignature.split("/")[1],top+gap*3.12-1,"timesig-change-bottom",answerX)}</>:null}
      <BarlinesMelodyItems items={items} xs={noteXs} top={top} gap={gap} ink={ink}/>
      {boundaryXs.map((x,boundaryIndex)=><line key={boundaryIndex} x1={x} x2={x} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.6"/>)}
      <WorksheetOutlineGlyph symbolKey="barlineFinal" x={right} y={top+gap*4} fontSize={gap*4} colour={ink} anchor="end"/>
    </svg>;
  }

  function TripletsStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000", left=12, right=668, top=34, gap=12, clefX=40, keyX=70, signature=question.key?.signature||[], y=(step)=>top+gap*4-step*(gap/2), timeX=keyX+signature.length*gap*1.15+(signature.length?gap*1.1:0), musicStart=timeX+gap*3.5, items=question.barlineItems, noteXs=[], barWidth=(right-musicStart)/Math.max(1,question.bars.length);
    const boundaryXs=question.bars.slice(0,-1).map((_,barIndex)=>musicStart+(barIndex+1)*barWidth);
    const spacingFor=(item)=>item.tripletRhythm==="triplet-quaver"?.95:item.tripletRhythm==="triplet-crotchet"?1.5:(BARLINES_RHYTHM_SPACING[item.rhythm]||2.2);
    question.bars.forEach((bar,barIndex)=>{const barStart=musicStart+barIndex*barWidth+8,barEnd=musicStart+(barIndex+1)*barWidth-8,totalUnits=bar.reduce((sum,item)=>sum+spacingFor(item),0),unitWidth=Math.max(1,barEnd-barStart)/Math.max(1,totalUnits);let cursor=barStart+unitWidth*.35;bar.forEach(item=>{noteXs.push(cursor);cursor+=spacingFor(item)*unitWidth;});});
    const stemX=(x,down)=>x+(down?-gap*.6+1:gap*.6-2), renderedX=(item,index)=>noteXs[index]+(item.writtenAccidental?3:0), beamY=(beam,x)=>beam.start.y+(x-beam.start.x)/((beam.end.x-beam.start.x)||1)*(beam.end.y-beam.start.y);
    const [topNumber,bottomNumber]=question.timeSignature.split("/"), timeNumber=(number,yPosition,key)=>number.split("").map((digit,digitIndex)=><WorksheetOutlineGlyph key={`${key}-${digitIndex}`} symbolKey={`timeSig${digit}`} x={timeX+(digitIndex-(number.length-1)/2)*gap*1.45} y={yPosition} fontSize={gap*3.5} colour={ink}/>), tripletMarks=question.tripletGroups.map(group=>{const indices=items.map((item,itemIndex)=>item.tripletGroupId===group.id?itemIndex:-1).filter(itemIndex=>itemIndex>=0),positions=indices.map(itemIndex=>renderedX(items[itemIndex],itemIndex)),centre=positions.reduce((sum,x)=>sum+x,0)/Math.max(1,positions.length),markCentre=positions[1]??centre,average=indices.reduce((sum,index)=>sum+items[index].step,0)/Math.max(1,indices.length),down=average>4,first=indices[0],last=indices[indices.length-1],length=gap*3.1,beam={start:{x:stemX(renderedX(items[first],first),down),y:y(items[first].step)+(down?length:-length)},end:{x:stemX(renderedX(items[last],last),down),y:y(items[last].step)+(down?length:-length)}},yOnBeam=beamY(beam,markCentre);if(group.type==="crotchet"){const x1=positions[0]-10,x2=positions[2]+10,centre=(x1+x2)/2,bracketY=top-24;return <g key={group.id} data-triplet-bracket={group.id} fill={ink} stroke={ink}><g fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={`M ${x1} ${bracketY+8} L ${x1} ${bracketY} L ${centre-12} ${bracketY}`}/><path d={`M ${centre+12} ${bracketY} L ${x2} ${bracketY} L ${x2} ${bracketY+8}`}/></g><text x={centre} y={bracketY+6} stroke="none" fontFamily="serif" fontWeight="900" fontSize="20" textAnchor="middle">3</text></g>;}return <text key={group.id} data-triplet-number={group.id} x={down?markCentre-5:markCentre+4} y={down?yOnBeam+24:yOnBeam-6} fill={ink} fontFamily="serif" fontWeight="900" fontSize="20" textAnchor="middle">3</text>;});
    return <svg viewBox="0 0 680 128" className="h-full max-h-32 w-full overflow-visible" aria-label={`${question.bars.length} bars containing ${question.tripletGroups.length} triplet group${question.tripletGroups.length===1?"":"s"}`}>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.2"/>)}
      <WorksheetGlyph symbolKey="gClef" x={clefX} y={y(2)} gap={gap} colour={ink}/>
      {signature.map((item,index)=><WorksheetGlyph key={`${item.type}-${index}`} symbolKey={item.type==="sharp"?"sharpKeySignature":"flatKeySignature"} x={keyX+index*gap*1.15} y={y(item.step)} gap={gap} colour={ink}/>) }
      {timeNumber(topNumber,top+gap*1.12-1,"triplets-time-top")}{timeNumber(bottomNumber,top+gap*3.12-1,"triplets-time-bottom")}
      <BarlinesMelodyItems items={items} xs={noteXs} top={top} gap={gap} ink={ink} stemUpShift={1} accidentalNoteOffset={3}/>
      {boundaryXs.map((x,boundaryIndex)=><line key={boundaryIndex} x1={x} x2={x} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.6"/>)}
      <WorksheetOutlineGlyph symbolKey="barlineFinal" x={right} y={top+gap*4} fontSize={gap*4} colour={ink} anchor="end"/>
      {completed?tripletMarks:null}
    </svg>;
  }

  function articulationWorksheetNotePositions(notes,start,end){
    const inner=start+10,units=notes.reduce((sum,note)=>sum+(ARTICULATION_RHYTHMS[note.rhythm]?.spacing||2.2),0),unit=Math.max(1,end-inner)/Math.max(1,units);
    let cursor=inner+unit*.35;
    const original=notes.map(note=>{const x=cursor;cursor+=(ARTICULATION_RHYTHMS[note.rhythm]?.spacing||2.2)*unit;return x;});
    const minimumGap=14;
    if(original.every((x,index)=>index===0||x-original[index-1]>=minimumGap))return original;
    const weights=notes.slice(0,-1).map(note=>ARTICULATION_RHYTHMS[note.rhythm]?.spacing||2.2),weightTotal=weights.reduce((sum,value)=>sum+value,0);
    const extra=Math.max(0,end-7-inner-minimumGap*(notes.length-1)),positions=[inner];
    weights.forEach(weight=>positions.push(positions.at(-1)+minimumGap+extra*weight/weightTotal));
    return positions;
  }
  function ArticulationStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000",left=12,right=308,top=43,gap=10,noteRadius=6.3,stemLength=32,musicStart=113,bars=question.articulationBars||[],barWidth=(right-musicStart)/Math.max(1,bars.length),y=(step)=>top+gap*4-step*(gap/2),bound=(value,min,max)=>Math.max(min,Math.min(max,value));
    const stemDown=(step)=>step>4,stemX=(x,down)=>down?x-noteRadius:x+noteRadius,beamY=(beam,x)=>beam.start.y+(x-beam.start.x)/((beam.end.x-beam.start.x)||1)*(beam.end.y-beam.start.y),beamPoints=(beam,thickness)=>`${beam.start.x-.5},${beam.start.y-thickness/2} ${beam.end.x+.5},${beam.end.y-thickness/2} ${beam.end.x+.5},${beam.end.y+thickness/2} ${beam.start.x-.5},${beam.start.y+thickness/2}`;
    const groupsFor=(notes)=>{const groups=[];let index=0;while(index<notes.length){if(notes[index].rhythm!=="quaver"||!notes[index].beamGroupId){index+=1;continue;}const start=index,id=notes[index].beamGroupId;while(index<notes.length&&notes[index].rhythm==="quaver"&&notes[index].beamGroupId===id)index+=1;if(index-1>start)groups.push({start,end:index-1});}return groups;};
    const groupFor=(groups,index)=>groups.find(group=>index>=group.start&&index<=group.end)||null;
    const positionsFor=articulationWorksheetNotePositions;
    const beamFor=(notes,xs)=>{const average=notes.reduce((sum,note)=>sum+note.step,0)/notes.length,down=average>4,settings=worksheetSymbolSettings("quaverBeam"),xOffset=gap*Number(settings.xOffsetScale||0),yOffset=gap*Number(settings.yOffsetScale||0),length=stemLength*Number(settings.heightScale||1),widthAdjust=gap*.6*(Number(settings.widthScale||1)-1),firstX=stemX(xs[0]+xOffset,down),lastX=stemX(xs[xs.length-1]+xOffset,down);return {down,start:{x:firstX-widthAdjust,y:y(notes[0].step)+yOffset+(down?length:-length)},end:{x:lastX+widthAdjust,y:y(notes[notes.length-1].step)+yOffset+(down?length:-length)}};};
    const layouts=bars.map((bar,barIndex)=>{const start=musicStart+barIndex*barWidth,end=musicStart+(barIndex+1)*barWidth;return {bar,barIndex,start,end,positions:positionsFor(bar.notes,start+7,end-8)};});
    const notePositions=new Map();
    layouts.forEach(layout=>layout.bar.notes.forEach((note,noteIndex)=>notePositions.set(note.id,{note,x:layout.positions[noteIndex],groups:groupsFor(layout.bar.notes),noteIndex,layout})));
    const actualDown=(position)=>{const group=groupFor(position.groups,position.noteIndex);if(!group)return stemDown(position.note.step);return beamFor(position.layout.bar.notes.slice(group.start,group.end+1),position.layout.positions.slice(group.start,group.end+1)).down;};
    const ledger=(step,x,key)=>{const lines=[];for(let ledgerStep=-2;ledgerStep>=step;ledgerStep-=2)lines.push(ledgerStep);for(let ledgerStep=10;ledgerStep<=step;ledgerStep+=2)lines.push(ledgerStep);const width=gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.ledgerLineWidthScale||2.4),thickness=Math.max(1,gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.ledgerLineThicknessScale||.11));return lines.map(ledgerStep=><line key={`${key}-${ledgerStep}`} x1={x-width/2} x2={x+width/2} y1={y(ledgerStep)} y2={y(ledgerStep)} stroke={ink} strokeWidth={thickness}/>);};
    const standaloneSymbol=(note,down)=>note.rhythm==="minim"?(down?"halfNoteStemDown":"halfNoteStemUp"):note.rhythm==="quaver"?(down?"eighthNoteStemDown":"eighthNoteStemUp"):(down?"quarterNoteStemDown":"quarterNoteStemUp");
    const calibratedArticulationSymbol=(symbolKey,x,yPosition,overrides={})=>{const settings={...worksheetSymbolSettings(symbolKey),...overrides},adjustedX=x+gap*Number(settings.xOffsetScale||0)+Number(settings.opticalXOffset||0),adjustedY=yPosition+gap*Number(settings.yOffsetScale||0)+Number(settings.opticalYOffset||0),fontSize=gap*Number(settings.fontSizeScale||3.4);return <WorksheetOutlineGlyph symbolKey={symbolKey} x={adjustedX} y={adjustedY} fontSize={fontSize} colour={ink} widthScale={Number(settings.widthScale||1)} heightScale={Number(settings.heightScale||1)}/>;};
    const renderMark=()=>{const positions=(question.targetNoteIds||[]).map(id=>notePositions.get(id)).filter(Boolean);if(!positions.length)return null;if(question.markingId==="staccato"||question.markingId==="accent")return <g>{positions.map(position=>{const down=actualDown(position),symbolKey=question.markingId==="staccato"?(down?"staccatoBelow":"staccatoAbove"):(down?"accentBelow":"accentAbove"),opticalYOffset=symbolKey==="staccatoAbove"?-6:symbolKey==="staccatoBelow"?2:symbolKey==="accentAbove"?-5:1;return <g key={`${question.markingId}-${position.note.id}`}>{calibratedArticulationSymbol(symbolKey,position.x,y(position.note.step),{opticalYOffset})}</g>;})}</g>;const first=positions[0],last=positions[positions.length-1],down=actualDown(first),phrase=question.markingId==="phrase",settings=worksheetSymbolSettings(phrase?"phraseMarking":(down?"slurStemDown":"slurStemUp")),direction=down?-1:1,xOffset=gap*Number(settings.xOffsetScale||0)+Number(settings.opticalXOffset||0),yOffset=gap*Number(settings.yOffsetScale||0)+Number(settings.opticalYOffset||0),fontScale=Number(settings.fontSizeScale||5),sizeRatio=bound(fontScale/5.3,.55,1.8),endpointGap=gap*(phrase?1.4:1.05)*sizeRatio,x1=first.x+xOffset,x2=last.x+xOffset,y1=y(first.note.step)+direction*endpointGap+yOffset,y2=y(last.note.step)+direction*endpointGap+yOffset,span=Math.max(gap*1.4,Math.abs(x2-x1)),handleWidth=span*.28*bound(Number(settings.widthScale||1),.35,2.5),depth=direction*gap*(phrase?2.1:1)*bound(Number(settings.heightScale||1),.35,2.5)*sizeRatio,strokeWidth=Math.max(1.1,gap*.13*sizeRatio);return <path d={`M${x1} ${y1} C${x1+handleWidth} ${y1+depth}, ${x2-handleWidth} ${y2+depth}, ${x2} ${y2}`} fill="none" stroke={ink} strokeWidth={strokeWidth} strokeLinecap="round"/>;};
    const timeSettings=worksheetSymbolSettings(`timeSig${question.timeSignature.top}${question.timeSignature.bottom}`),timeX=left+12*gap+gap*Number(timeSettings.xOffsetScale||0)+Number(timeSettings.opticalXOffset||0),timeY=y(5.3)+gap*Number(timeSettings.yOffsetScale||0)+Number(timeSettings.opticalYOffset||0),timeFontSize=gap*Number(timeSettings.fontSizeScale||3.4);
    return <svg viewBox="0 0 320 120" className="h-full max-h-28 w-full overflow-visible" aria-label={`${bars.length} bar${bars.length===1?"":"s"} showing ${question.markingId} notation`}>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.2"/>)}
      <WorksheetGlyph symbolKey="gClef" x={left+31} y={y(2)} gap={gap} colour={ink}/>
      <WorksheetOutlineGlyph symbolKey={`timeSig${question.timeSignature.top}`} x={timeX} y={timeY-timeFontSize*.14} fontSize={timeFontSize} colour={ink}/><WorksheetOutlineGlyph symbolKey={`timeSig${question.timeSignature.bottom}`} x={timeX} y={timeY+timeFontSize*.43} fontSize={timeFontSize} colour={ink}/>
      {layouts.map(layout=>{const groups=groupsFor(layout.bar.notes);return <g key={`articulation-bar-${layout.barIndex}`}>
        {layout.bar.notes.map((note,noteIndex)=>{const x=layout.positions[noteIndex],group=groupFor(groups,noteIndex);if(!group){const down=stemDown(note.step);return <g key={note.id}>{ledger(note.step,x,note.id)}<WorksheetGlyph symbolKey={standaloneSymbol(note,down)} x={x} y={y(note.step)} gap={gap} colour={ink}/></g>;}const groupNotes=layout.bar.notes.slice(group.start,group.end+1),groupXs=layout.positions.slice(group.start,group.end+1),beam=beamFor(groupNotes,groupXs),sx=stemX(x,beam.down);return <g key={note.id}>{ledger(note.step,x,note.id)}<WorksheetGlyph symbolKey="noteheadBlack" x={x} y={y(note.step)} gap={gap} colour={ink}/><line x1={sx} x2={sx} y1={y(note.step)} y2={beamY(beam,sx)} stroke={ink} strokeWidth={Math.max(1,gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.stemThicknessScale||.12))}/></g>;})}
        {groups.map((group,groupIndex)=>{const beam=beamFor(layout.bar.notes.slice(group.start,group.end+1),layout.positions.slice(group.start,group.end+1)),thickness=Math.max(1,gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.beamThicknessScale||.42));return <polygon key={`articulation-beam-${groupIndex}`} points={beamPoints(beam,thickness)} fill={ink}/>;})}
        {layout.barIndex===bars.length-1?<><line x1={layout.end-5} x2={layout.end-5} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.4"/><line x1={layout.end} x2={layout.end} y1={top-.75} y2={top+gap*4+.75} stroke={ink} strokeWidth="4"/></>:<line x1={layout.end} x2={layout.end} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.4"/>}
      </g>;})}
      {(!question.apply||completed)?renderMark():null}
    </svg>;
  }

  function DynamicsStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000",left=12,right=308,top=34,gap=10,noteRadius=6.3,stemLength=32,musicStart=113,notes=question.dynamicsBar?.notes||[],y=(step)=>top+gap*4-step*(gap/2),stemDown=(step)=>step>4,stemX=(x,down)=>down?x-noteRadius:x+noteRadius,beamY=(beam,x)=>beam.start.y+(x-beam.start.x)/((beam.end.x-beam.start.x)||1)*(beam.end.y-beam.start.y);
    const innerStart=musicStart+12,innerEnd=right-12,totalUnits=notes.reduce((sum,note)=>sum+(DYNAMICS_WORKSHEET_RHYTHMS[note.rhythm]?.spacing||1.65),0),unit=Math.max(1,innerEnd-innerStart)/Math.max(1,totalUnits);let cursor=innerStart+unit*.38;const positions=notes.map(note=>{const x=cursor;cursor+=(DYNAMICS_WORKSHEET_RHYTHMS[note.rhythm]?.spacing||1.65)*unit;return x;});
    const groups=[];let groupIndex=0;while(groupIndex<notes.length){if(notes[groupIndex].rhythm!=="quaver"||!notes[groupIndex].beamGroupId){groupIndex+=1;continue;}const start=groupIndex,id=notes[groupIndex].beamGroupId;while(groupIndex<notes.length&&notes[groupIndex].rhythm==="quaver"&&notes[groupIndex].beamGroupId===id)groupIndex+=1;if(groupIndex-1>start)groups.push({start,end:groupIndex-1});}
    const groupFor=(index)=>groups.find(group=>index>=group.start&&index<=group.end)||null,beamFor=(group)=>{const groupNotes=notes.slice(group.start,group.end+1),average=groupNotes.reduce((sum,note)=>sum+note.step,0)/groupNotes.length,down=average>4,settings=worksheetSymbolSettings("quaverBeam"),xOffset=gap*Number(settings.xOffsetScale||0),yOffset=gap*Number(settings.yOffsetScale||0),length=stemLength*Number(settings.heightScale||1),firstX=stemX(positions[group.start]+xOffset,down),lastX=stemX(positions[group.end]+xOffset,down);return {down,start:{x:firstX,y:y(notes[group.start].step)+yOffset+(down?length:-length)},end:{x:lastX,y:y(notes[group.end].step)+yOffset+(down?length:-length)}};};
    const ledger=(step,x,key)=>{const lines=[];for(let ledgerStep=-2;ledgerStep>=step;ledgerStep-=2)lines.push(ledgerStep);for(let ledgerStep=10;ledgerStep<=step;ledgerStep+=2)lines.push(ledgerStep);return lines.map(ledgerStep=><line key={`${key}-${ledgerStep}`} x1={x-gap*1.2} x2={x+gap*1.2} y1={y(ledgerStep)} y2={y(ledgerStep)} stroke={ink} strokeWidth="1.1"/>);},standalone=(note,down)=>note.rhythm==="semibreve"?"wholeNote":note.rhythm==="minim"||note.rhythm==="dottedMinim"?(down?"halfNoteStemDown":"halfNoteStemUp"):note.rhythm==="quaver"?(down?"eighthNoteStemDown":"eighthNoteStemUp"):(down?"quarterNoteStemDown":"quarterNoteStemUp");
    const dynamicSymbolKey={pp:"pianissimo",p:"piano",mp:"mezzoPiano",mf:"mezzoForte",f:"forte",ff:"fortissimo",sfz:"sforzato"},renderDynamic=()=>{if(question.dynamicId==="crescendo")return <g stroke={ink} fill="none" strokeWidth="1.5" strokeLinecap="round"><path d={`M ${musicStart+14} 103 L ${right-18} 96`}/><path d={`M ${musicStart+14} 103 L ${right-18} 110`}/></g>;if(question.dynamicId==="diminuendo")return <g stroke={ink} fill="none" strokeWidth="1.5" strokeLinecap="round"><path d={`M ${musicStart+14} 96 L ${right-18} 103`}/><path d={`M ${musicStart+14} 110 L ${right-18} 103`}/></g>;const symbolKey=dynamicSymbolKey[question.dynamicId],settings=worksheetSymbolSettings(symbolKey),x=(positions[0]||musicStart)+7+gap*Number(settings.xOffsetScale||0)+Number(settings.opticalXOffset||0),yy=106+gap*Number(settings.yOffsetScale||0)+Number(settings.opticalYOffset||0);return <WorksheetOutlineGlyph symbolKey={symbolKey} x={x} y={yy} fontSize={gap*3.45} colour={ink} widthScale={Number(settings.widthScale||1)} heightScale={Number(settings.heightScale||1)}/>;};
    const timeSettings=worksheetSymbolSettings(`timeSig${question.timeSignature.top}${question.timeSignature.bottom}`),timeX=left+12*gap+gap*Number(timeSettings.xOffsetScale||0)+Number(timeSettings.opticalXOffset||0),timeY=y(5.3)+gap*Number(timeSettings.yOffsetScale||0)+Number(timeSettings.opticalYOffset||0),timeFontSize=gap*Number(timeSettings.fontSizeScale||3.4);
    return <svg viewBox="0 0 320 120" className="h-full max-h-28 w-full overflow-visible" aria-label={`One bar showing ${question.dynamicId} notation`}>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.2"/>)}<WorksheetGlyph symbolKey="gClef" x={left+31} y={y(2)} gap={gap} colour={ink}/><WorksheetOutlineGlyph symbolKey={`timeSig${question.timeSignature.top}`} x={timeX} y={timeY-timeFontSize*.14} fontSize={timeFontSize} colour={ink}/><WorksheetOutlineGlyph symbolKey={`timeSig${question.timeSignature.bottom}`} x={timeX} y={timeY+timeFontSize*.43} fontSize={timeFontSize} colour={ink}/>
      {notes.map((note,noteIndex)=>{const x=positions[noteIndex],group=groupFor(noteIndex),dotted=note.rhythm==="dottedMinim"||note.rhythm==="dottedCrotchet",dotY=y(note.step)-(Math.abs(note.step)%2?0:gap*.25),dotKey=Math.abs(note.step)%2?"augmentationDotSpace":"augmentationDotLine";if(!group){const down=stemDown(note.step);return <g key={note.id}>{ledger(note.step,x,note.id)}<WorksheetGlyph symbolKey={standalone(note,down)} x={x} y={y(note.step)} gap={gap} colour={ink}/>{dotted?<WorksheetGlyph symbolKey={dotKey} x={x+gap*1.3} y={dotY} gap={gap} colour={ink}/>:null}</g>;}const beam=beamFor(group),sx=stemX(x,beam.down);return <g key={note.id}>{ledger(note.step,x,note.id)}<WorksheetGlyph symbolKey="noteheadBlack" x={x} y={y(note.step)} gap={gap} colour={ink}/><line x1={sx} x2={sx} y1={y(note.step)} y2={beamY(beam,sx)} stroke={ink} strokeWidth="1.2"/></g>;})}
      {groups.map((group,index)=>{const beam=beamFor(group),half=Math.max(1,gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.beamThicknessScale||.42))/2;return <polygon key={`dynamics-beam-${index}`} points={`${beam.start.x-.5},${beam.start.y-half} ${beam.end.x+.5},${beam.end.y-half} ${beam.end.x+.5},${beam.end.y+half} ${beam.start.x-.5},${beam.start.y+half}`} fill={ink}/>;})}<line x1={right-5} x2={right-5} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.4"/><line x1={right} x2={right} y1={top-.75} y2={top+gap*4+.75} stroke={ink} strokeWidth="4"/>{(!question.apply||completed)?renderDynamic():null}
    </svg>;
  }

  function RestsStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000", left=92, right=620, top=24, gap=12, clefX=120, timeX=163, musicStart=196;
    const y=(step)=>top+gap*4-step*(gap/2), items=question.restItems||[];
    const spacingFor=(item)=>item.rhythm==="missing"?Math.max(1.15,item.units/2):(BARLINES_RHYTHM_SPACING[item.rhythm]||2.2);
    const finalBarPadding=gap*3;
    const positions=window.MLH.RestsQuestionCore.notationPositions(items,musicStart,right-finalBarPadding,spacingFor);
    const visibleItems=[],visibleXs=[];
    items.forEach((item,itemIndex)=>{if(item.rhythm!=="missing"){visibleItems.push(item);visibleXs.push(positions[itemIndex]);}});
    const [topNumber,bottomNumber]=question.timeSignature.split("/");
    const timeNumber=(number,yPosition,key)=>number.split("").map((digit,digitIndex)=><WorksheetOutlineGlyph key={`${key}-${digitIndex}`} symbolKey={`timeSig${digit}`} x={timeX+(digitIndex-(number.length-1)/2)*gap*1.45} y={yPosition} fontSize={gap*3.5} colour={ink}/>);
    const answerGlyph=(box,x,key)=><g key={key}><WorksheetGlyph symbolKey={worksheetRestSymbolKey(box.answer)} x={x} y={y(4)} gap={gap} colour={ink}/>{box.answer.startsWith("dotted-")?<WorksheetGlyph symbolKey="augmentationDotSpace" x={x+gap*1.1} y={y(4)-gap*.4} gap={gap} colour={ink}/>:null}</g>;
    return <svg viewBox="16 0 680 128" className="h-full max-h-32 w-full overflow-visible" aria-label={`One bar in ${question.timeSignature} with missing rests`}>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.2"/>)}
      <WorksheetGlyph symbolKey="gClef" x={clefX} y={y(2)} gap={gap} colour={ink}/>
      {timeNumber(topNumber,top+gap*1.12-1,"rests-time-top")}{timeNumber(bottomNumber,top+gap*3.12-1,"rests-time-bottom")}
      <BarlinesMelodyItems items={visibleItems} xs={visibleXs} top={top} gap={gap} ink={ink}/>
      {items.map((item,itemIndex)=>{if(item.rhythm!=="missing")return null;const box=question.missingBoxes.find(entry=>entry.id===item.missingBoxId),x=positions[itemIndex],width=box?.isFullBar?78:48;return <g key={item.missingBoxId}><rect x={x-width/2} y={top-9} width={width} height={gap*4+17} rx="7" fill="none" stroke={ink} strokeWidth="1.6"/>{completed&&box?answerGlyph(box,x,`rests-answer-${itemIndex}`):null}</g>;})}
      <WorksheetOutlineGlyph symbolKey="barlineFinal" x={right} y={top+gap*4} fontSize={gap*4} colour={ink} anchor="end"/>
    </svg>;
  }

  function TonicStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000", left=2, right=338, top=35, gap=10.925*1.15, clefX=35, keyX=62, musicStart=85, middle=211.5;
    const y=(step)=>top+gap*4-step*(gap/2);
    const units={semibreve:3.2,minim:2.2,"dotted-crotchet":1.8,crotchet:1.3,quaver:1};
    const noteSymbol=(rhythm,down,beamed=false)=>rhythm==="semibreve"?"wholeNote":rhythm==="minim"?(down?"halfNoteStemDown":"halfNoteStemUp"):beamed?"noteheadBlack":rhythm==="quaver"?(down?"eighthNoteStemDown":"eighthNoteStemUp"):(down?"quarterNoteStemDown":"quarterNoteStemUp");
    const barPositions=(bar,start,end,barIndex)=>{const scoreStart=start+(barIndex===0?4:15),scoreEnd=end-(barIndex===1?24:4),total=bar.rhythms.reduce((sum,rhythm)=>sum+units[rhythm],0),unit=Math.max(1,scoreEnd-scoreStart)/Math.max(1,total);let cursor=scoreStart+unit*.38;return bar.rhythms.map(rhythm=>{const current=cursor;cursor+=units[rhythm]*unit;return current;});};
    const groupsFor=(rhythms)=>{const groups=[];for(let noteIndex=0;noteIndex<rhythms.length;noteIndex+=1){if(rhythms[noteIndex]!=="quaver")continue;const start=noteIndex;while(rhythms[noteIndex+1]==="quaver")noteIndex+=1;if(noteIndex>start)groups.push({start,end:noteIndex});}return groups;};
    const ledgerLines=(step,x,key)=>{const settings=worksheetSymbolSettings("ledgerLines"),xOffset=gap*Number(settings.xOffsetScale||0)+Number(settings.opticalXOffset||0),yOffset=gap*Number(settings.yOffsetScale||0)+Number(settings.opticalYOffset||0),halfWidth=gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.ledgerLineWidthScale||2.4)*Number(settings.widthScale||1)/2,thickness=Math.max(1,gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.ledgerLineThicknessScale||.11)*Number(settings.heightScale||1)),steps=[];for(let ledger=-2;ledger>=step;ledger-=2)steps.push(ledger);for(let ledger=10;ledger<=step;ledger+=2)steps.push(ledger);return steps.map(ledger=><line key={`${key}-${ledger}`} x1={x-halfWidth+xOffset} x2={x+halfWidth+xOffset} y1={y(ledger)+yOffset} y2={y(ledger)+yOffset} stroke={ink} strokeWidth={thickness}/>);};
    const noteheadSettings=worksheetSymbolSettings("noteheadBlack"),noteheadOutline=window.BRAVURA_WORKSHEET_OUTLINES?.symbols?.noteheadBlack,noteheadCentreOffset=gap*Number(noteheadSettings.xOffsetScale||0)+Number(noteheadSettings.opticalXOffset||0),noteheadHalfWidth=gap*Number(noteheadSettings.fontSizeScale||3.75)*(Number(noteheadOutline?.advance||295)/Number(window.BRAVURA_WORKSHEET_OUTLINES?.unitsPerEm||1000))*Number(noteheadSettings.widthScale||1)/2,tonicStemX=(x,down)=>x+noteheadCentreOffset+(down?-noteheadHalfWidth:noteheadHalfWidth);
    const renderBar=(bar,barIndex)=>{const start=barIndex?middle:musicStart,end=barIndex?right:middle,xs=barPositions(bar,start,end,barIndex),groups=groupsFor(bar.rhythms);return <g key={`bar-${barIndex}`}>{bar.notes.map((step,noteIndex)=>{const group=groups.find(item=>noteIndex>=item.start&&noteIndex<=item.end),down=group?bar.notes.slice(group.start,group.end+1).filter(value=>value>4).length>(group.end-group.start+1)/2:step>4,x=xs[noteIndex],stemX=tonicStemX(x,down),settings=worksheetSymbolSettings("quaverBeam"),stemLength=gap*3.1*Number(settings.heightScale||1),yOffset=gap*Number(settings.yOffsetScale||0),startStemX=group?tonicStemX(xs[group.start],down):0,endStemX=group?tonicStemX(xs[group.end],down):0,beam=group?{start:{x:startStemX,y:y(bar.notes[group.start])+yOffset+(down?stemLength:-stemLength)},end:{x:endStemX,y:y(bar.notes[group.end])+yOffset+(down?stemLength:-stemLength)}}:null,beamY=beam?beam.start.y+(stemX-beam.start.x)/((beam.end.x-beam.start.x)||1)*(beam.end.y-beam.start.y):null,dotted=bar.rhythms[noteIndex]==="dotted-crotchet",dotKey=step%2===0?"augmentationDotLine":"augmentationDotSpace",dotY=step%2===0?y(step)-gap*.25:y(step),circled=completed&&noteNameForStep(step)===question.targetLetter;return <g key={`note-${noteIndex}`}>{ledgerLines(step,x,`${barIndex}-${noteIndex}`)}{bar.accidentals[noteIndex]?<WorksheetGlyph symbolKey="sharpInScore" x={x-gap*2.1} y={y(step)} gap={gap} colour={ink}/>:null}<WorksheetGlyph symbolKey={noteSymbol(bar.rhythms[noteIndex],down,Boolean(group))} x={x} y={y(step)} gap={gap} colour={ink}/>{group?<line x1={stemX} x2={stemX} y1={y(step)} y2={beamY} stroke={ink} strokeWidth={Math.max(1,gap*Number(window.SHARED_NOTATION_CONFIG?.drawing?.stemThicknessScale||.12))}/>:null}{dotted?<WorksheetGlyph symbolKey={dotKey} x={x+gap*1.3} y={dotY} gap={gap} colour={ink}/>:null}{circled?<ellipse cx={x} cy={y(step)} rx={gap*1.45} ry={gap*1.05} fill="none" stroke={ink} strokeWidth="1.5"/>:null}{group&&group.start===noteIndex?(()=>{const half=Math.max(1,gap*.2*Number(settings.fontSizeScale||1));return <polygon points={`${beam.start.x},${beam.start.y-half} ${beam.end.x},${beam.end.y-half} ${beam.end.x},${beam.end.y+half} ${beam.start.x},${beam.start.y+half}`} fill={ink}/>;})():null}</g>;})}</g>;};
    return <svg viewBox="0 0 340 125" className="block h-auto w-full shrink-0 overflow-visible" aria-label={`Two-bar melody in ${question.key.name}`}>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.5"/>)}
      <WorksheetGlyph symbolKey="gClef" x={clefX} y={y(2)} gap={gap} colour={ink}/>{question.key.signature.map((item,index)=><WorksheetGlyph key={`${item.type}-${index}`} symbolKey={item.type==="sharp"?"sharpKeySignature":"flatKeySignature"} x={keyX+index*gap*1.15} y={y(item.step)} gap={gap} colour={ink}/>) }
      <line x1={middle} x2={middle} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.5"/><WorksheetOutlineGlyph symbolKey="barlineFinal" x={right} y={top+gap*4} fontSize={gap*4} colour={ink} anchor="end"/>
      {question.tonicBars.map(renderBar)}
    </svg>;
  }

  function MissingNotesStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000";
    if(level==="N3"||level==="N4"){
      const left=30, right=290, gap=9.6, topBar=28, bottomBar=138, clefX=49, timeX=73, musicStart=96, staveZoom=1.15;
      const y=(step,top)=>top+gap*4-step*(gap/2);
      const noteXs=missingNotesBarPositions(question.rhythms,musicStart,right,{first:true,final:true});
      const drawStave=(top,key)=><g key={key}>{[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.32"/>)}<WorksheetGlyph symbolKey="gClef" x={clefX} y={y(2,top)} gap={gap} colour={ink}/><WorksheetOutlineGlyph symbolKey={`timeSig${question.timeSignature.split("/")[0]}`} x={timeX} y={top+gap*1.125} fontSize={gap*3.5} colour={ink}/><WorksheetOutlineGlyph symbolKey="timeSig4" x={timeX} y={top+gap*3.125} fontSize={gap*3.5} colour={ink}/><WorksheetOutlineGlyph symbolKey="barlineFinal" x={right} y={top+gap*4} fontSize={gap*4} colour={ink} anchor="end"/></g>;
      const zoomTransform=(top)=>`translate(160 ${top+gap*2}) scale(${staveZoom}) translate(-160 ${-(top+gap*2)})`;
      return <svg viewBox="0 0 320 200" className="h-full max-h-48 w-full" aria-label={level==="N3"?"Completed bar above an empty repetition bar":"Sequence source bar above an empty answer stave"}>
        <g transform={zoomTransform(topBar)}>{drawStave(topBar,"source-stave")}<WorksheetMelodyNotes steps={question.sourceMelody} rhythms={question.rhythms} xs={noteXs} top={topBar} gap={gap} ink={ink} prefix="source"/></g>
        <g transform={zoomTransform(bottomBar)}>{drawStave(bottomBar,"copy-stave")}{completed?<WorksheetMelodyNotes steps={question.answerMelody} rhythms={question.rhythms} xs={noteXs} top={bottomBar} gap={gap} ink={ink} prefix="answer"/>:null}{completed&&muted?<rect className="melodic-example-answer-box" x={left-5} y={bottomBar-13} width={right-left+10} height={gap*4+26} fill="none" stroke={ink} strokeWidth="1.5"/>:null}</g>
      </svg>;
    }
    const left=18, right=320, top=55, gap=10, signatureX=65, timeX=88, musicStart=112, middle=214;
    const y=(step)=>top+gap*4-step*(gap/2);
    const fadeId=`missingnotes-staff-fade-${question.id}-${completed?"answer":"question"}`;
    const sourceXs=missingNotesBarPositions(question.rhythms,musicStart,middle,{first:true}), answerXs=missingNotesBarPositions(question.rhythms,middle,right+2,{final:true});
    return <svg viewBox="0 0 320 132" className="h-full max-h-32 w-full" aria-label="Two-bar melodic pattern with a missing second bar">
      <defs><linearGradient id={fadeId} x1="304" x2={right} y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="white"/><stop offset="35%" stopColor="white"/><stop offset="100%" stopColor="black"/></linearGradient><mask id={`${fadeId}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={right} height="132"><rect x="0" y="0" width={right} height="132" fill={`url(#${fadeId})`}/></mask></defs>
      <g mask={`url(#${fadeId}-mask)`}>
        {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right+34} y1={top+line*gap} y2={top+line*gap} stroke={ink} strokeWidth="1.2"/>)}
        <WorksheetGlyph symbolKey="gClef" x={left+gap*3.2} y={y(2)} gap={gap} colour={ink}/>
        <WorksheetOutlineGlyph symbolKey={`timeSig${question.timeSignature.split("/")[0]}`} x={timeX} y={top+11} fontSize={35} colour={ink}/>
        <WorksheetOutlineGlyph symbolKey="timeSig4" x={timeX} y={top+31} fontSize={35} colour={ink}/>
        <line x1={middle} x2={middle} y1={top} y2={top+gap*4} stroke={ink} strokeWidth="1.2"/>
        <WorksheetOutlineGlyph symbolKey="barlineFinal" x={right} y={top+gap*4} fontSize={gap*4} colour={ink} anchor="end"/>
        <WorksheetMelodyNotes steps={question.sourceMelody} rhythms={question.rhythms} xs={sourceXs} top={top} gap={gap} ink={ink} prefix="source"/>
        {!completed?<WorksheetMelodyNotes steps={question.rhythms.map(()=>2)} rhythms={question.rhythms} xs={answerXs} top={0} gap={7} ink={ink} prefix="guide"/>:<WorksheetMelodyNotes steps={question.answerMelody} rhythms={question.rhythms} xs={answerXs} top={top} gap={gap} ink={ink} prefix="answer"/>}
      </g>
    </svg>;
  }

  function TransposingStaff({ question, completed=false, muted=false }) {
    const ink=muted?"#78716c":"#000";
    const left=18, right=318, gap=10, ahOffset=level==="AH"?10:0, exampleOffset=completed&&muted?10:0, upperTop=13+ahOffset+exampleOffset, lowerTop=92+ahOffset+exampleOffset, musicStart=82, systemsSwapped=question.sourceClef==="bass"&&question.answerClef==="treble", sourceTop=(systemsSwapped?lowerTop:upperTop)+(level==="AH"&&question.sourceClef==="bass"?5:0), answerTop=(systemsSwapped?upperTop:lowerTop)+(level==="AH"&&question.answerClef==="bass"?5:0), svgHeight=question.meaning?105:level==="AH"?190+exampleOffset:completed&&muted?174:154;
    const sourceY=(step)=>sourceTop+gap*4-step*(gap/2);
    const answerY=(step)=>answerTop+gap*4-step*(gap/2);
    const fadeId=`transposing-staff-fade-${question.id}-${completed?"answer":"question"}`;
    const noteGap=.34, totalUnits=question.rhythms.reduce((sum,rhythm)=>sum+(TRANSPOSING_RHYTHM_SPACING[rhythm]||1.3),0)+Math.max(0,question.rhythms.length-1)*noteGap, unit=(right-musicStart-18)/Math.max(1,totalUnits);
    let cursor=musicStart;
    const noteXs=question.rhythms.map((rhythm,index)=>{const width=(TRANSPOSING_RHYTHM_SPACING[rhythm]||1.3)*unit,x=index===0?musicStart+7:cursor+width/2;cursor+=width+(index<question.rhythms.length-1?noteGap*unit:0);return x;});
    const tieLayer=(steps,top,prefix)=><g>{question.ties.map((tied,index)=>{if(!tied||steps[index+1]===undefined)return null;const y1=top+gap*4-steps[index]*(gap/2),y2=top+gap*4-steps[index+1]*(gap/2),stemsUp=steps[index]<=4&&steps[index+1]<=4,baseY=stemsUp?Math.max(y1,y2)+gap*.72:Math.min(y1,y2)-gap*.72,direction=stemsUp?1:-1,x1=noteXs[index]-gap*.15,x2=noteXs[index+1]+gap*.15,curve=gap*.68;return <path key={`${prefix}-tie-${index}`} d={`M ${x1} ${baseY} C ${x1+(x2-x1)*.25} ${baseY+direction*curve}, ${x1+(x2-x1)*.75} ${baseY+direction*curve}, ${x2} ${baseY} C ${x1+(x2-x1)*.75} ${baseY+direction*curve*.58}, ${x1+(x2-x1)*.25} ${baseY+direction*curve*.58}, ${x1} ${baseY} Z`} fill={ink}/>;})}</g>;
    const stave=(top,clef,key,yForStep)=><g key={key}>
      {[0,1,2,3,4].map(line=><line key={line} x1={left} x2={right} y1={top+line*gap} y2={top+line*gap} stroke={`url(#${fadeId})`} strokeWidth="1.2"/>)}
      <WorksheetGlyph symbolKey={clef==="bass"?"fClef":"gClef"} x={left+gap*3.2} y={yForStep(clef==="bass"?6:2)} gap={gap} colour={ink}/>
    </g>;
    const ottavaMark=question.marking?(()=>{const above=question.marking==="8va",labelY=above?sourceTop-14:sourceTop+gap*4+17,lineY=above?sourceTop-20:sourceTop+gap*4+14;return <g fill={ink} stroke={ink}><text x={musicStart-15} y={labelY} fontSize="13" fontFamily="Georgia, serif" fontStyle="italic" fontWeight="400" stroke="none" textAnchor="start">{question.marking}</text><line x1={musicStart+18} x2={right-28} y1={lineY} y2={lineY} strokeWidth="1" strokeDasharray="3 3"/><line x1={right-28} x2={right-28} y1={lineY} y2={lineY+(above?7:-7)} strokeWidth="1"/></g>;})():null;
    return <svg viewBox={`0 0 320 ${svgHeight}`} className={`h-full w-full overflow-visible ${question.meaning?"max-h-24":level==="AH"?"max-h-44":"max-h-36"}`} aria-label={`${question.sourceClef} clef source${question.meaning?"":` and ${question.answerClef} clef answer stave`}`}>
      <defs><linearGradient id={fadeId} gradientUnits="userSpaceOnUse" x1={left} x2={right} y1="0" y2="0"><stop offset="0%" stopColor={ink} stopOpacity="1"/><stop offset="84%" stopColor={ink} stopOpacity="1"/><stop offset="100%" stopColor={ink} stopOpacity="0"/></linearGradient></defs>
      {stave(sourceTop,question.sourceClef,"source-stave",sourceY)}
      {!question.meaning&&stave(answerTop,question.answerClef,"answer-stave",answerY)}
      {ottavaMark}
      {tieLayer(question.sourceMelody,sourceTop,"source")}
      <WorksheetMelodyNotes steps={question.sourceMelody} rhythms={question.rhythms} xs={noteXs} top={sourceTop} gap={gap} ink={ink} prefix="transposing-source" ties={question.ties}/>
      {completed&&!question.meaning?<>{tieLayer(question.answerMelody,answerTop,"answer")}<WorksheetMelodyNotes steps={question.answerMelody} rhythms={question.rhythms} xs={noteXs} top={answerTop} gap={gap} ink={ink} prefix="transposing-answer" ties={question.ties}/></>:null}
      {completed&&muted&&!question.meaning?<rect className="transposing-example-answer-box" x={left-4} y={answerTop-13} width={right-left+8} height={gap*4+26} fill="none" stroke={ink} strokeWidth="1.5"/>:null}
    </svg>;
  }

  function Staff({ question, completed=false, muted=false, showNoteNames=false }) {
    if (CONFIG.activityId === "barlines") return <BarlinesStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "timesig") return <TimeSignatureStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "triplets") return <TripletsStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "articulation") return <ArticulationStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "dynamics") return <DynamicsStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "rests") return <RestsStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "accidentals") return <AccidentalsStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "enharmonics") return <EnharmonicsStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "keysig") return <KeySignatureStaff question={question} muted={muted} />;
    if (CONFIG.activityId === "keyboard-notes") {
      const isFind = question.keyboardKey.type === "find";
      const options = window.KeyboardNotes.normaliseOptions(CONFIG.settings?.options,level);
      const keys = window.KeyboardNotes.visibleKeys(options);
      const width = options.octaves===1?336:options.includeEndC?720:672;
      const marked = keys.find(key => key.pitch === question.keyboardKey.pitch);
      return <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        {isFind && <div style={{height:60, width:"100%", flex:"0 0 60px"}}><NoteNamingStaff question={question} muted={muted}/></div>}
        <div className={`keyboard-worksheet-diagram ${isFind?"mt-2":""}`}>
          <svg viewBox={`-1 -1 ${width+2} 252`} className="keyboard-worksheet-score" width={width+2} height={252} aria-label={isFind && !completed ? "Piano keyboard" : "Piano keyboard with a marked note"}>
            {keys.filter(key=>!key.black).map(key=><rect key={key.pitch} x={key.x} width="48" height="248" rx="5" fill="white" stroke="black"/>)}
            {keys.filter(key=>key.black).map(key=><rect key={key.pitch} x={key.x} width="30" height="155" rx="5" fill="#292524" stroke="black"/>)}
            {keys.filter(key=>!key.black&&key.pitch%12===0&&(CONFIG.settings?.showC||question.keyboardKey.baseOctave!=null&&question.keyboardKey.baseOctave+key.pitch/12===4)).map(key=><text key={`label-${key.pitch}`} x={key.x+24} y="190" textAnchor="middle" fontSize="17" fontWeight="700">{question.keyboardKey.baseOctave!=null&&question.keyboardKey.baseOctave+key.pitch/12===4?"C4":"C"}</text>)}
            {(!isFind || completed) && marked && <circle cx={marked.x+(marked.black?15:24)} cy={marked.black?130:220} r="11" fill={marked.black?"white":"black"}/>}
          </svg>
        </div>
      </div>;
    }
    if (CONFIG.activityId === "notenaming") return <NoteNamingStaff question={question} muted={muted} />;
    if (CONFIG.activityId === "tonic") return <div className="tonic-staff-wrap flex min-h-0 flex-1 flex-col"><TonicStaff question={question} completed={completed} muted={muted}/><p className="text-center text-sm">The key is <strong>{question.key.name}</strong>.</p></div>;
    if (CONFIG.activityId === "transposing") return <TransposingStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "chords" && level === "N5") return <N5ChordStaff question={question} muted={muted} showNoteNames={showNoteNames} />;
    if (CONFIG.activityId === "chords" && level === "AH") return <AHChordStaff question={question} completed={completed} muted={muted} />;
    if (CONFIG.activityId === "missingnotes") return <MissingNotesStaff question={question} completed={completed} muted={muted} />;
    const ink = muted ? "#78716c" : "#000";
    const y = (step) => 72 - step * 6;
    const notes = question.sourceMelody || question.melody || [question.step];
    const positions=question.sourceMelody?notes.map((_,i)=>90+i*28):notes.map((_,i)=>112+i*(174/Math.max(1,notes.length-1)));
    const ledgerLines=(step,x,key)=>{const lines=[];for(let ledger=-2;ledger>=step;ledger-=2)lines.push(ledger);for(let ledger=10;ledger<=step;ledger+=2)lines.push(ledger);return lines.map(ledger=><line key={`${key}-${ledger}`} x1={x-12} x2={x+12} y1={y(ledger)} y2={y(ledger)} stroke={ink} strokeWidth="1"/>);};
    return <svg viewBox="0 0 320 120" className="h-full max-h-28 w-full" aria-label="Music notation">
      <g stroke={ink} strokeWidth="1">{[0,1,2,3,4].map(i=><line key={i} x1="28" x2="304" y1={48+i*12} y2={48+i*12}/>)}</g>
      <WorksheetOutlineGlyph symbolKey={question.clef==="bass" ? "fClef" : "gClef"} x={38} y={91} fontSize={58} colour={ink} anchor="start" />
      {question.sourceMelody&&<line x1="210" x2="210" y1="48" y2="96" stroke={ink}/>}
      {question.label && <text x="112" y="75" fill={ink} fontSize="20" fontWeight="700">{question.label}</text>}
      {question.stack
        ? question.stack.map((s,i)=><WorksheetOutlineGlyph key={i} symbolKey="quarterNoteStemUp" x={145} y={y(s)+7} fontSize={34} colour={ink} anchor="start" />)
        : notes.map((s,i)=><g key={i}>{ledgerLines(s,positions[i],`ledger-${i}`)}{CONFIG.activityId==="notenaming"&&question.noteAccidental?<WorksheetGlyph symbolKey={question.noteAccidental==="sharp"?"sharpInScore":question.noteAccidental==="natural"?"naturalInScore":"flatInScore"} x={positions[i]-20} y={y(s)} gap={10} colour={ink}/>:null}<WorksheetOutlineGlyph symbolKey="quarterNoteStemUp" x={positions[i]} y={y(s)+7} fontSize={34} colour={ink} anchor="start" /></g>)}
      {completed&&Number.isInteger(question.answerStep)?<WorksheetOutlineGlyph symbolKey="quarterNoteStemUp" x={230} y={y(question.answerStep)+7} fontSize={34} colour={ink} anchor="start" />:null}
      {completed&&question.sourceMelody&&question.answerMelody?.map((s,i)=><WorksheetOutlineGlyph key={`a${i}`} symbolKey="quarterNoteStemUp" x={226+i*18} y={y(s)+7} fontSize={30} colour={ink} anchor="start" />)}
      {question.marking&&!completed?<text x="175" y="43" fill={ink} fontWeight="700">{question.marking}</text>:null}
      {question.repeatSigns&&completed?<><WorksheetOutlineGlyph symbolKey="repeatLeft" x={69} y={84} fontSize={28} colour={ink} anchor="start" /><WorksheetOutlineGlyph symbolKey="repeatRight" x={270} y={84} fontSize={28} colour={ink} anchor="start" /></>:null}
      {CONFIG.activityId==="rests" && !completed ? <rect x="150" y="38" width="48" height="58" rx="6" fill="none" stroke={ink}/> : null}
      {completed && ["enharmonics","transposing","keysig","rests","accidentals","chords","articulation"].includes(CONFIG.activityId) ? <text x="240" y="110" fill={ink} fontSize="14" fontWeight="700">{question.answer || "✓"}</text> : null}
    </svg>;
  }

  const QUESTION_VARIABLE_PATTERN = /(one octave (?:higher|lower)|at the same pitch|one step (?:higher|lower)|(?:2nd|3rd|[4-9]th) (?:higher|lower)|(?:tone|semitone) (?:higher|lower)|\b(?:tone|semitone)\b|(?:root position|first inversion|second inversion|1st(?: inversion)?|2nd inversion)|(?:tonic|subdominant|dominant)|(?:staccato|slur|accent(?:ed)?|phrase mark)|(?:Scotch snap|(?:quaver|crotchet) triplets?|triplet (?:quavers|crotchets))|(?:whole bar rest|(?:dotted )?(?:semibreve|minim|crotchet|quaver|semiquaver)(?: rest)?s?)|(?:very|moderately) (?:quiet|loud)|gradually getting (?:quieter|louder)|suddenly strongly accented|\b(?:quiet|loud)\b|(?:crescendo|diminuendo|Adagio|Andante|Moderato|Allegro)|(?:sharp|flat|natural)|\b(?:p|f)\b|(?:\b[A-G](?:#|b)\b|\b[A-G][♯♭])|(?:C|G|F|D|B♭|A|E) (?:major|minor)|(?:2|3|4|5|6|7|9|12)\/(?:2|4|8|16)|bars? \d+(?:\s*(?:and|to|-|–)\s*\d+)?)/gi;
  const QUESTION_VARIABLE_ONLY_PATTERN = /^(?:one octave (?:higher|lower)|at the same pitch|one step (?:higher|lower)|(?:2nd|3rd|[4-9]th) (?:higher|lower)|(?:tone|semitone) (?:higher|lower)|(?:tone|semitone)|(?:root position|first inversion|second inversion|1st(?: inversion)?|2nd inversion)|(?:tonic|subdominant|dominant)|(?:staccato|slur|accent(?:ed)?|phrase mark)|(?:Scotch snap|(?:quaver|crotchet) triplets?|triplet (?:quavers|crotchets))|(?:whole bar rest|(?:dotted )?(?:semibreve|minim|crotchet|quaver|semiquaver)(?: rest)?s?)|(?:very|moderately) (?:quiet|loud)|gradually getting (?:quieter|louder)|suddenly strongly accented|(?:quiet|loud)|(?:crescendo|diminuendo|Adagio|Andante|Moderato|Allegro)|(?:sharp|flat|natural)|(?:p|f)|[A-G](?:♯|♭|#|b)|(?:C|G|F|D|B♭|A|E) (?:major|minor)|(?:2|3|4|5|6|7|9|12)\/(?:2|4|8|16)|bars? \d+(?:\s*(?:and|to|-|–)\s*\d+)?)$/i;

  function EmphasisedPrompt({ children }) {
    if (typeof children !== "string") return children;
    return <>{children.split(QUESTION_VARIABLE_PATTERN).map((part,index)=><React.Fragment key={`${index}-${part}`}>{QUESTION_VARIABLE_ONLY_PATTERN.test(part)?<strong>{part}</strong>:part}</React.Fragment>)}</>;
  }

  function Question({ question, number, example=false, answers=false, numbers=true, marks=true, firstPage=false, continuationPage=false }) {
    const completed = example || answers;
    const keyboardQuestion = CONFIG.activityId === "keyboard-notes";
    const compactChord = CONFIG.activityId === "chords" && level === "N5";
    const compactRepetition = CONFIG.activityId === "missingnotes" && level === "N3";
    const compactBarlines = CONFIG.activityId === "barlines";
    const compactTimeSignatures = CONFIG.activityId === "timesig";
    const compactTriplets = CONFIG.activityId === "triplets";
    const compactRests = CONFIG.activityId === "rests";
    const compactRhythmSums = CONFIG.activityId === "rhythmsums";
    const smallAHChordPrompt = CONFIG.activityId === "chords" && level === "AH";
    const smallAHTransposingPrompt = CONFIG.activityId === "transposing" && level === "AH";
    const smallAHChordPromptClass=smallAHChordPrompt?"text-xs":"";
    const fixedFullRowMark = compactTimeSignatures || compactTriplets;
    const answerIsInNotation = CONFIG.activityId === "barlines" || CONFIG.activityId === "timesig" || CONFIG.activityId === "triplets" || CONFIG.activityId === "rests" || CONFIG.activityId === "articulation" || CONFIG.activityId === "dynamics" || CONFIG.activityId === "enharmonics" || CONFIG.activityId === "missingnotes" || CONFIG.activityId === "keyboard-notes" || CONFIG.activityId === "tonic" || CONFIG.activityId === "transposing" || (CONFIG.activityId === "chords" && level === "AH");
    return <section className={`generic-question ${keyboardQuestion?"keyboard-worksheet-question":""} ${fixedFullRowMark?"relative":""} ${example ? "worksheet-example-answer text-stone-500" : ""} ${example&&CONFIG.activityId==="rhythmsums"?"rhythm-sums-example col-span-2":""}`}>{compactChord||compactRepetition||compactBarlines||compactTimeSignatures||compactTriplets||compactRests||compactRhythmSums?<div className="min-h-6 text-sm"><strong>{example ? "Example Answer" : numbers ? `${number}.` : ""}</strong></div>:<div className="flex min-h-9 items-start gap-1 text-sm" style={CONFIG.activityId==="transposing" ? {flexShrink:0} : undefined}><strong>{example ? "Example Answer" : numbers ? `${number}.` : ""}</strong><span className={`${smallAHChordPromptClass} ${smallAHTransposingPrompt?"text-xs leading-tight":""}`}><EmphasisedPrompt>{question.prompt}</EmphasisedPrompt></span></div>}{CONFIG.activityId==="rhythmsums" ? <div className="relative -top-[10px] flex flex-1 items-center justify-center gap-1 text-[1.625rem]"><WorksheetRhythmSumItem item={question.left}/><strong>{question.operator}</strong><WorksheetRhythmSumItem item={question.right}/></div> : <Staff question={question} completed={completed} muted={example} showNoteNames={example}/>}<div className={`${fixedFullRowMark?"static":"relative"} flex min-h-8 items-end justify-center ${CONFIG.activityId==="rhythmsums"?(continuationPage?"-top-[25px]":"-top-[35px]"):""}`}>{question.response!=="mark" && question.response!=="stave" ? <div className="w-4/5 border-b border-black pb-1 text-center font-semibold">{completed ? question.answer : ""}</div> : completed && !answerIsInNotation ? <strong className="text-sm">{question.answer}</strong> : null}{marks && !example ? <strong className={`absolute ${fixedFullRowMark?"right-[13px] bottom-[13px]":"right-1"} text-sm ${fixedFullRowMark?"":CONFIG.activityId==="transposing"?(level==="AH"?"bottom-2":"bottom-4"):CONFIG.activityId==="barlines"?(firstPage?"bottom-[30px]":"bottom-[22px]"):CONFIG.activityId==="rests"?"bottom-[29px]":"bottom-1"}`}>1</strong> : null}</div></section>;
  }

  const keyboardFindWorksheet = CONFIG.activityId === "keyboard-notes" && (Boolean(CONFIG.settings?.questionTypes?.find) || level === "H" || level === "AH");

  function WorksheetHeaderCard({ data, answers, showPupilDetails, className = "" }) {
    if (!data.header) return null;
    return <div className={`worksheet-header-card rounded-xl border border-black p-4 ${className}`}>
      <div className="flex items-center gap-3">
        <img src={DEF.icon} className="worksheet-header-icon h-12 w-12 shrink-0 object-contain" alt=""/>
        <window.MLH.WorksheetHeading>
          <h1 className="worksheet-header-title text-xl font-bold leading-tight">{answers ? `${data.title} - Answers` : data.title}</h1>
          {!answers && <p className="worksheet-header-instructions text-sm text-stone-700">{data.instructions}</p>}
        </window.MLH.WorksheetHeading>
      </div>
      {showPupilDetails && (data.name || data.classField || data.date) && (
        <div className="worksheet-pupil-details mt-4 flex gap-5 text-sm">
          {[["name", "Name"], ["classField", "Class"], ["date", "Date"]].map(([key, label]) => data[key] && (
            <span key={key} className={`flex min-w-0 items-end gap-2 ${key === "name" ? "flex-[2]" : "flex-1"}`}>
              <span className="shrink-0">{label}:</span>
              <span className="pupil-detail-line mb-[3px] h-px min-w-8 flex-1 bg-black"/>
            </span>
          ))}
        </div>
      )}
    </div>;
  }

  function Pages({ data, answers=false, offset=0, total=1 }) {
    const rhythmSums=CONFIG.activityId==="rhythmsums";
    const perPage = rhythmSums ? 8 : CONFIG.activityId==="barlines"&&["H","AH"].includes(level) ? 2 : DEF.large || keyboardFindWorksheet || (CONFIG.activityId === "transposing" && level === "AH") || (CONFIG.activityId === "chords" && level === "AH") ? 4 : 6;
    const examples = answers ? [] : data.examples?.length ? data.examples : data.example ? [data.example] : [];
    const items = [...examples, ...data.questions];
    const pages=[];
    if(rhythmSums&&!answers){pages.push([...examples,...data.questions.slice(0,perPage)]);for(let questionIndex=perPage;questionIndex<data.questions.length;questionIndex+=perPage)pages.push(data.questions.slice(questionIndex,questionIndex+perPage));}
    else for(let itemIndex=0;itemIndex<items.length;itemIndex+=perPage)pages.push(items.slice(itemIndex,itemIndex+perPage));
    return pages.map((items,pageIndex)=><article className="worksheet-page generic-page" key={`${answers}-${pageIndex}`}><WorksheetHeaderCard data={data} answers={answers} showPupilDetails={!answers && pageIndex === 0} className="mb-4"/><div className={`generic-grid grid flex-1 ${CONFIG.activityId==="barlines"||CONFIG.activityId==="timesig"||CONFIG.activityId==="triplets"||CONFIG.activityId==="rests"?"grid-cols-1":"grid-cols-2"} ${data.gridlines?"with-gridlines":""}`}>{items.map((q,i)=>{const example=!answers&&pageIndex===0&&i<examples.length; const n=answers?pageIndex*perPage+i+1:rhythmSums?(pageIndex===0?i-examples.length+1:perPage+(pageIndex-1)*perPage+i+1):pageIndex*perPage+i-examples.length+1; return <Question key={q.id} question={q} number={n} example={example} answers={answers} numbers={data.numbers} marks={data.marks} firstPage={!answers&&pageIndex===0} continuationPage={pageIndex>0}/>})}</div>{!answers&&pageIndex===pages.length-1&&data.marks?<div className="mt-3 flex items-end justify-end gap-3"><div className="flex justify-end gap-3 text-sm font-bold"><span className="h-8 leading-8">Total marks</span><span className="total-marks-box relative h-8 w-24 border border-black"><span className="total-marks-value absolute left-2 right-2 text-right leading-none">/ {data.questions.length}</span></span></div></div>:null}<footer className="mt-2 flex justify-between text-[10px] text-stone-400"><span>The Music Learning Hub</span><span>Page {offset+pageIndex+1} of {total}</span></footer></article>);
  }

  const PRACTICE_PAPER_OUTLINE_CACHE = new Map();

  function practicePaperOutlinedMarkup(markup) {
    if (!markup || typeof markup !== "string") return "";
    if (PRACTICE_PAPER_OUTLINE_CACHE.has(markup)) return PRACTICE_PAPER_OUTLINE_CACHE.get(markup);
    const template=document.createElement("template");
    template.innerHTML=markup.trim();
    const wrapper=template.content.firstElementChild;
    const outlineSet=window.BRAVURA_WORKSHEET_OUTLINES;
    const glyphToKey=new Map(Object.entries(window.BRAVURA_SYMBOLS||{}).map(([key,glyph])=>[glyph,key]));
    if(wrapper&&outlineSet?.symbols){
      const svgNamespace="http://www.w3.org/2000/svg";
      wrapper.querySelectorAll("text.music-symbol").forEach(textElement=>{
        const symbolKey=glyphToKey.get(textElement.textContent?.trim()), outline=outlineSet.symbols[symbolKey], x=Number(textElement.getAttribute("x")), y=Number(textElement.getAttribute("y")), fontSize=Number(textElement.getAttribute("font-size"));
        if(!outline||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(fontSize))return;
        const anchor=textElement.getAttribute("text-anchor")||"start", anchorOffset=anchor==="middle"?outline.advance/2:anchor==="end"?outline.advance:0, scale=fontSize/outlineSet.unitsPerEm;
        const outerGroup=document.createElementNS(svgNamespace,"g"), outlineGroup=document.createElementNS(svgNamespace,"g"), path=document.createElementNS(svgNamespace,"path");
        ["transform","opacity","fill","stroke","stroke-width","stroke-linejoin","stroke-linecap","pointer-events"].forEach(attribute=>{if(textElement.hasAttribute(attribute))outerGroup.setAttribute(attribute,textElement.getAttribute(attribute));});
        outlineGroup.setAttribute("transform",`translate(${x} ${y}) scale(${scale} ${-scale}) translate(${-anchorOffset} 0)`);
        path.setAttribute("d",outline.path);outlineGroup.appendChild(path);outerGroup.appendChild(outlineGroup);textElement.replaceWith(outerGroup);
      });
    }
    const outlinedMarkup=wrapper?.outerHTML||markup;
    PRACTICE_PAPER_OUTLINE_CACHE.set(markup,outlinedMarkup);
    return outlinedMarkup;
  }

  function PracticePaperScore({ paper, answers=false }) {
    const baseScale = paper.scoreHeight > 900 ? 0.7 : paper.scoreHeight > 720 ? 0.82 : paper.scoreHeight > 560 ? 0.9 : 1;
    const sixteenBars = paper.barCount > 8;
    const scoreMarkup=answers?paper.answerMarkup:paper.markup;
    const outlinedScoreMarkup=useGenericMemo(()=>practicePaperOutlinedMarkup(scoreMarkup),[scoreMarkup]);
    if (answers && !paper.answerMarkup) return <div className="my-4 rounded-lg border border-black p-4 text-center text-xs font-semibold">This answer sheet was created before completed score answers were available. Return to Practice Questions and create the worksheet again.</div>;
    return <div className={`practice-paper-score ${sixteenBars?"practice-paper-score-sixteen":""} ${answers?"practice-paper-score-answer":""}`} style={sixteenBars?{width:"90%",marginInline:"auto"}:{zoom:baseScale,width:`${100/baseScale}%`}} dangerouslySetInnerHTML={{ __html: outlinedScoreMarkup }} />;
  }

  function PracticePaperPage({ paper, data, paperIndex, answers=false, content="combined", pageNumber, totalPages }) {
    const directScoreTypes = new Set(["timeChoice", "barlines", "notes", "intervalInsert", "dynamic", "repeat", "rhythm", "rhythmFix", "scotchSnap", "accidentalPlacement", "articulationPlacement", "tripletPlacement", "transposition", "enharmonic", "higherChord", "ahChord", "ahBassLine"]);
    const markTotal = paper.parts.length;
    const showScore=content!=="questions", showQuestions=content!=="score";
    const showPupilFields=data.header&&!answers&&(level!=="AH"||pageNumber===1);
    return <article className={`worksheet-page generic-page practice-paper-page ${paper.barCount>8?"practice-paper-page-sixteen":""} ${content==="score"?"practice-paper-score-only-page":""} ${content==="questions"?"practice-paper-questions-only-page":""}`} key={`${answers?"answers":"questions"}-${content}-${paper.id}-${paperIndex}`}>
      {data.header?<div className="worksheet-header-card mb-2 rounded-xl border border-black px-4 py-3">
        <div className="flex items-center gap-3"><img src={DEF.icon} className="worksheet-header-icon h-10 w-10 shrink-0 object-contain" alt=""/><window.MLH.WorksheetHeading><h1 className="worksheet-header-title text-lg font-bold leading-tight">{answers ? `${data.title} - Answers` : data.title}</h1>{!answers&&<p className="worksheet-header-instructions text-xs text-stone-700">{data.instructions}</p>}</window.MLH.WorksheetHeading></div>
        {showPupilFields?<div className="mt-2 flex gap-5 text-xs">{data.name&&<span className="flex min-w-0 flex-[2] items-end gap-2"><span>Name:</span><span className="pupil-detail-line mb-[3px] h-px min-w-8 flex-1 bg-black"/></span>}{data.classField&&<span className="flex min-w-0 flex-1 items-end gap-2"><span>Class:</span><span className="pupil-detail-line mb-[3px] h-px min-w-8 flex-1 bg-black"/></span>}{data.date&&<span className="flex min-w-0 flex-1 items-end gap-2"><span>Date:</span><span className="pupil-detail-line mb-[3px] h-px min-w-8 flex-1 bg-black"/></span>}</div>:null}
      </div>:null}
      {showScore?<div className={`practice-paper-score-frame min-h-0 shrink ${data.gridlines?"with-gridlines":""}`}><PracticePaperScore paper={paper} answers={answers}/></div>:null}
      {showQuestions?<div className={`practice-paper-questions ${data.gridlines&&showScore?"mt-0":"mt-1"} shrink-0 ${data.gridlines?"with-gridlines":""}`}>
        {paper.parts.map((part,partIndex) => <div key={part.id} className="grid grid-cols-[22px_28px_1fr_auto] items-baseline gap-x-1 px-1 py-1 text-xs leading-tight">
          <strong>{data.paperCount>1&&partIndex===0?`${paperIndex+1}.`:""}</strong>
          <strong>{data.numbers ? `(${part.label})` : ""}</strong>
          <div>
            {!answers&&part.audio&&!/^Listen\b/.test(part.prompt)&&<strong>Listen. </strong>}
            <EmphasisedPrompt>{part.prompt}</EmphasisedPrompt>
            {!directScoreTypes.has(part.type)&&(answers
              ? <div className="practice-paper-answer-text mt-2 font-semibold text-black">{part.answer}</div>
              : <div className="practice-paper-answer-line" aria-hidden="true"/>
            )}
          </div>
          {data.marks?<strong className="self-baseline pl-2">1</strong>:null}
        </div>)}
      </div>:null}
      {showQuestions&&!answers&&data.marks?<div className="practice-paper-total-marks mt-1 flex shrink-0 justify-end gap-2 text-xs font-bold"><span className="practice-paper-total-marks-label h-6 leading-6">Total marks</span><span className="total-marks-box practice-paper-total-marks-box relative h-6 min-w-16 border border-black"><span className="total-marks-value practice-paper-total-marks-value absolute left-2 right-2 text-right leading-none">/ {markTotal}</span></span></div>:null}
      {!(level==="AH"&&showScore)&&<footer className="mt-auto flex shrink-0 justify-between pt-1 text-[9px] text-stone-400"><span>The Music Learning Hub</span><span>Page {pageNumber} of {totalPages}</span></footer>}
    </article>;
  }

  async function buildCapturedWorksheetPdf(pages, printWindow) {
    await document.fonts?.load?.("32px Bravura");
    await document.fonts?.ready;
    const worksheetImages=pages.flatMap(page=>[...page.querySelectorAll("img")]);
    await Promise.all(worksheetImages.map(image=>Promise.race([image.complete?(image.decode?image.decode().catch(()=>{}):Promise.resolve()):new Promise(resolve=>{image.addEventListener("load",resolve,{once:true});image.addEventListener("error",resolve,{once:true});}),new Promise(resolve=>setTimeout(resolve,8000))])));
    const iconSources = new Map();
    const headerIcons = await Promise.all(worksheetImages.filter(image =>
      image.classList.contains("worksheet-header-icon") && image.naturalWidth > 0
    ).map(async icon => {
      const source = icon.currentSrc || icon.src;
      if (!iconSources.has(source)) {
        const canvas = document.createElement("canvas");
        const size = 256;
        const scale = size / Math.max(icon.naturalWidth, icon.naturalHeight);
        const width = icon.naturalWidth * scale, height = icon.naturalHeight * scale;
        canvas.width = canvas.height = size;
        canvas.getContext("2d").drawImage(icon, (size-width)/2, (size-height)/2, width, height);
        iconSources.set(source, canvas.toDataURL("image/png"));
      }
      const image = icon.cloneNode(false);
      image.src = iconSources.get(source);
      await image.decode();
      return {original:icon,image};
    }));
    // Preserve the fitted SVG viewports during PDF capture.
    const keyboardScores=await Promise.all(pages.flatMap(page=>[...page.querySelectorAll("svg.keyboard-worksheet-score, svg.word-puzzle-worksheet-grid")]).map(async svg=>{
      const clone=svg.cloneNode(true),size=getComputedStyle(svg);
      clone.setAttribute("xmlns","http://www.w3.org/2000/svg");
      clone.setAttribute("width", Math.max(1, parseFloat(size.width) * 3));
      clone.setAttribute("height", Math.max(1, parseFloat(size.height) * 3));
      clone.removeAttribute("style");clone.removeAttribute("class");
      const image=new Image();image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(clone));
      image.className=svg.getAttribute("class");await image.decode();return {original:svg,image};
    }));
    const captureImages = [...headerIcons, ...keyboardScores];
    captureImages.forEach(({original,image})=>original.replaceWith(image));
    pages.forEach((page) => page.classList.add("pdf-capture"));
    try {
      const {jsPDF}=window.jspdf;
      const pdf=new jsPDF({unit:"mm",format:"a4",orientation:"portrait"});
      const sheets=new Set(pages);
      for(let index=0;index<pages.length;index+=1){
        if(printWindow&&!printWindow.pending())return null;
        if(index)pdf.addPage();
        // Keep sibling sheets for positioning and :first-of-type header rules.
        // Skip their contents so html2canvas only clones the current score.
        const page=pages[index];
        const canvas=await html2canvas(page,{
          scale:2.5,backgroundColor:"#fff",useCORS:true,
          ignoreElements:element=>element.parentElement!==page && sheets.has(element.parentElement)
        });
        try {
          if(printWindow&&!printWindow.pending())return null;
          pdf.addImage(canvas.toDataURL("image/png"),"PNG",0,0,210,297,undefined,"FAST");
        } finally {
          // Release the high-resolution bitmap before preparing another page.
          canvas.width=canvas.height=0;
        }
      }
      return pdf;
    } finally {
      for(const {original,image}of captureImages)image.replaceWith(original);
      pages.forEach((page) => page.classList.remove("pdf-capture"));
    }
  }

  async function outputCapturedWorksheetPdf({pages,title,fallbackTitle,mode}) {
    let printWindow=null;
    if(mode==="print")printWindow=window.MLH.createPdfPrintWindow();
    try {
      const pdf=await buildCapturedWorksheetPdf(pages,printWindow);
      if(!pdf)return;
      const filename = `${window.MLH.safePdfTitle(title.trim(), fallbackTitle)}.pdf`;
      pdf.setProperties({ title: filename });
      pdf.viewerPreferences({ DisplayDocTitle: true });
      if(printWindow)window.MLH.openPdfBlobForPrint(pdf.output("blob"),printWindow);
      else pdf.save(filename);
    } catch(error) {
      if(printWindow&&!printWindow.pending())return;
      printWindow?.close();
      throw error;
    }
  }

  function nextPracticeWorksheetOffset(current, count, bankLength) {
    if (bankLength < 2) return 0;
    // A full bank still needs to move when Regenerate is pressed.
    const step = Math.max(1, count % bankLength);
    return (current + step) % bankLength;
  }

  function PracticeWorksheetApp() {
    const writtenPapers = Array.isArray(CONFIG.settings?.practicePapers) ? CONFIG.settings.practicePapers : [];
    const editorState=window.MLH.readWorksheetEditorState?.(CONFIG.activityId), configFingerprint=window.MLH.worksheetSettingsFingerprint?.(CONFIG)||"";
    const initialCount = Math.max(1,Math.min(Number(editorState?.count)||1,writtenPapers.length||1));
    const [count,setCount]=useGenericState(initialCount), [bankOffset,setBankOffset]=useGenericState(0);
    const savedTitle = CONFIG.activityId === "enharmonics" && editorState?.title === "Enharmonic Equivalents · Advanced Higher" ? defaultTitle : editorState?.title;
    const writtenInstructions = "Answer each question using the music shown.";
    const savedInstructions = editorState?.audio === undefined && editorState?.instructions === writtenInstructions ? null : editorState?.instructions;
    const [title,setTitle]=useGenericState(editorState?.fingerprint===configFingerprint?savedTitle||defaultTitle:defaultTitle), [instructions,setInstructions]=useGenericState(savedInstructions??null);
    const [header,setHeader]=useGenericState(editorState?.header??true), [name,setName]=useGenericState(editorState?.name??true), [classField,setClassField]=useGenericState(editorState?.classField??false), [date,setDate]=useGenericState(editorState?.date??false), [answersOn,setAnswersOn]=useGenericState(editorState?.answers??false), [preparingMode,setPreparingMode]=useGenericState(null);
    const [previewVisible,setPreviewVisible]=useGenericState(true), refreshTimer=useGenericRef(null);
    const [audioOn,setAudioOn]=useGenericState(editorState?.fingerprint===configFingerprint&&editorState.audio===true);
    const [audioPapers,setAudioPapers]=useGenericState(null), [audioError,setAudioError]=useGenericState("");
    const [audioRequested,setAudioRequested]=useGenericState(audioOn);
    const includeAnswers=audioOn||answersOn;
    const paperBank=audioOn?(audioPapers??[]):writtenPapers;
    const previewReady=paperBank.length>0;
    const effectiveInstructions=instructions??(audioOn
      ? "Answer each question using the printed music and the music you hear."
      : writtenInstructions);

    function changeAudio(enabled) {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current=null;
      setPreviewVisible(true);
      setAudioOn(enabled);
      setBankOffset(0);
      if (enabled) {
        setAudioError("");
        setAudioRequested(true);
      }
    }

    async function loadAudioPapers(event) {
      try {
        const build=event.currentTarget.contentWindow?.MLH?.buildPracticeAudioWorksheet;
        if (!build) throw new Error("Audio questions are unavailable.");
        const config=await build(level, CONFIG.settings.audioQuestionTypes, true);
        setAudioPapers(config.settings.practicePapers);
      } catch {
        setAudioError("Audio questions could not be prepared. Try turning Audio off and on again.");
      }
    }

    const papers=Array.from({length:Math.min(count,paperBank.length)},(_,index)=>paperBank[(bankOffset+index)%paperBank.length]);
    const splitAdvancedHigherPages=level==="AH", pagesPerPaper=splitAdvancedHigherPages?2:1;
    const totalPages=papers.length*pagesPerPaper*(includeAnswers?2:1);
    const data={title,instructions:effectiveInstructions,header,name,classField,date,gridlines:false,numbers:true,marks:true,paperCount:count};
    const refresh=()=>{if(refreshTimer.current)clearTimeout(refreshTimer.current);setPreviewVisible(false);refreshTimer.current=setTimeout(()=>{setBankOffset(current=>nextPracticeWorksheetOffset(current,count,paperBank.length));setPreviewVisible(true);refreshTimer.current=null;},260);};
    useGenericEffect(()=>()=>{if(refreshTimer.current)clearTimeout(refreshTimer.current);},[]);
    const storageWarning = window.MLH.useWorksheetSettings({activityId:CONFIG.activityId,fingerprint:configFingerprint,title,instructions,header,name,classField,date,count,answers:answersOn,audio:audioOn});
    const check=(label,value,setter,disabled=false)=><label className={`flex items-center gap-2 whitespace-nowrap text-sm ${disabled?"text-stone-400 opacity-60":""}`}><input className="worksheet-checkbox" type="checkbox" checked={value} onChange={event=>setter(event.target.checked)} disabled={disabled}/>{label}</label>;
    const changeHeader=(enabled)=>{setHeader(enabled);if(!enabled){setName(false);setClassField(false);setDate(false);}};
    async function outputPdf(mode){
      if(preparingMode||!previewReady)return;
      setPreparingMode(mode);
      const practiceTitle = `${LEVEL_NAMES[level]||level} ${DEF.title}`;
      const pdfTitle = title === defaultTitle ? practiceTitle : title;
      try { await outputCapturedWorksheetPdf({pages:[...document.querySelectorAll(".generic-page")],title:pdfTitle,fallbackTitle:practiceTitle,mode}); }
      catch(error){window.alert(error?.message||"The worksheet PDF could not be created. Please try again.");}
      finally{setPreparingMode(null);}
    }
    window.MLH.worksheetHeaderMode={title:DEF.title,subtitle:CONFIG.subtitle??DEF.subtitle,icon:DEF.icon,assets:{},onExit:returnToWorksheetActivity};
    if(!writtenPapers.length)return <div className="p-8 text-center"><p className="font-semibold">Return to Practice Questions and select the worksheet button again to prepare the music.</p></div>;
    const renderPaperPages=(paper,index,answers=false)=>splitAdvancedHigherPages?[
      <PracticePaperPage key={`${answers?"answer-":""}${paper.id}-score`} paper={paper} data={data} paperIndex={index} answers={answers} content="score" pageNumber={(answers?papers.length*2:0)+index*2+1} totalPages={totalPages}/>,
      <PracticePaperPage key={`${answers?"answer-":""}${paper.id}-questions`} paper={paper} data={data} paperIndex={index} answers={answers} content="questions" pageNumber={(answers?papers.length*2:0)+index*2+2} totalPages={totalPages}/>,
    ]:[<PracticePaperPage key={`${answers?"answer-":""}${paper.id}`} paper={paper} data={data} paperIndex={index} answers={answers} pageNumber={(answers?papers.length:0)+index+1} totalPages={totalPages}/>];
    return <div className={window.MLH.shell.pageShellClass}><window.MLH.AppHeader icon={DEF.icon} title="Create a worksheet" subtitle={CONFIG.subtitle??DEF.subtitle}/><div className={`${window.MLH.shell.pageContentClass} worksheet-page-content`}><main className={`${window.MLH.shell.mainShellClass} worksheet-builder h-auto min-h-0 p-4 md:p-6`}><fieldset className="no-print m-0 min-w-0 border-0 p-0" aria-label="Worksheet settings" disabled={Boolean(preparingMode)}>{storageWarning}<div className="mb-6 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3"><h2 className="flex items-center gap-2 text-xl font-bold"><img src={DEF.icon} className="h-7 w-7 object-contain" alt=""/>{DEF.title} · {LEVEL_NAMES[level]||level}</h2><p className="mt-1 text-sm text-stone-600">Generate complete practice papers using the current activity settings.</p></div><div className="rounded-xl border border-stone-200 bg-stone-50 p-4"><h2 className="flex items-center gap-2 text-xl font-bold"><img src="ui-icons/customise.svg" className="h-6 w-6" alt=""/>Customise</h2><p className="text-sm text-stone-600">Adjust the worksheet content and layout.</p><div className="mt-4 space-y-4"><label className="block text-sm font-semibold">Title<input className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal" value={title} onChange={event=>setTitle(event.target.value)}/></label><label className="block text-sm font-semibold">Instructions<textarea ref={window.MLH.resizeWorksheetTextarea} rows="2" className="mt-1 min-h-16 w-full resize-none overflow-hidden rounded-lg border border-stone-300 px-3 py-2 font-normal" value={effectiveInstructions} onChange={event=>{window.MLH.resizeWorksheetTextarea(event.currentTarget);setInstructions(event.target.value);}}/></label><div className="flex flex-wrap gap-7">{check("Header",header,changeHeader)}{check("Name",name,setName,!header)}{check("Class",classField,setClassField,!header)}{check("Date",date,setDate,!header)}</div><label className="flex items-center justify-between border-t border-stone-200 pt-4 text-sm font-semibold">Number of Papers<select className="w-32 rounded-lg border border-stone-300 px-3 py-2" value={count} onChange={event=>setCount(Number(event.target.value))}>{Array.from({length:20},(_,index)=>index+1).map(value=><option key={value}>{value}</option>)}</select></label><div className="space-y-1"><label className="flex items-center gap-2 text-sm"><input className="worksheet-checkbox" type="checkbox" checked={audioOn} aria-describedby="practice-worksheet-audio-help" onChange={event=>changeAudio(event.target.checked)}/>Audio</label><p id="practice-worksheet-audio-help" className="pl-6 text-sm text-stone-600">Select this if you can play the music for pupils. Answer sheets are included automatically.</p></div><div className="flex items-center gap-7">{check("Include Answers",includeAnswers,setAnswersOn,audioOn)}</div><div className="grid grid-cols-3 gap-2 border-t border-stone-200 pt-4"><button onClick={refresh} disabled={!previewReady} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold"><img src="ui-icons/restart.svg" className="h-5 w-5" alt=""/>Regenerate</button><button onClick={()=>outputPdf("download")} disabled={Boolean(preparingMode)||!previewReady} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white"><img src="ui-icons/download.svg" className="h-5 w-5 invert" alt=""/>{preparingMode==="download"?"Preparing…":"Download"}</button><button onClick={()=>outputPdf("print")} disabled={Boolean(preparingMode)||!previewReady} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white"><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" className="h-4 w-4 invert" alt=""/>{preparingMode==="print"?"Preparing…":"Print"}</button></div></div></div></fieldset>{audioRequested&&!audioPapers&&!audioError&&<iframe title="Preparing audio questions" src="./practicequestions.html?worksheetAudio=1" aria-hidden="true" tabIndex={-1} className="pointer-events-none absolute h-px w-px border-0 opacity-0" onLoad={loadAudioPapers}/>}<section className="print-area worksheet-preview-panel"><div className="no-print mb-4"><h2 className="flex items-center gap-2 text-xl font-bold"><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" className="h-6 w-6" alt=""/>Preview</h2><p className="text-sm text-stone-600">Updates automatically as you change the options.</p></div>{!previewReady&&<p role={audioError?"alert":"status"} className="py-6 text-sm">{audioError||"Preparing audio questions…"}</p>}<div className={`transition-opacity duration-300 ${previewVisible?"opacity-100":"opacity-0"}`}>{papers.flatMap((paper,index)=>renderPaperPages(paper,index))}{includeAnswers?<div className="answer-sheet-start-new">{papers.flatMap((paper,index)=>renderPaperPages(paper,index,true))}</div>:null}</div></section></main></div></div>;
  }

  function conceptRecallGroups(concepts) {
    const grouped = new Map();
    concepts.forEach((concept) => {
      if (!concept?.category || !concept?.answer) return;
      if (!grouped.has(concept.category)) grouped.set(concept.category, []);
      grouped.get(concept.category).push(concept);
    });
    return [...grouped.entries()]
      .map(([category, items]) => ({ category, concepts: [...items].sort((a, b) => a.answer.localeCompare(b.answer, "en-GB", { numeric: true })) }))
      .sort((a, b) => a.category.localeCompare(b.category, "en-GB"));
  }

  function conceptRecallTitleCaseCategory(category) {
    if (category === "Serial music") return "Serial";
    return category.split(" ").map((word) => word.charAt(0).toLocaleUpperCase("en-GB") + word.slice(1)).join(" ");
  }

  function conceptRecallPageColumns(concepts, includeTips) {
    const capacity = 21;
    const pages = [];
    let columns = [[], []];
    let used = [0, 0];
    const startNewPage = () => {
      pages.push(columns);
      columns = [[], []];
      used = [0, 0];
    };
    const addGroup = (group, weight) => {
      const columnIndex = used[0] <= used[1] ? 0 : 1;
      const alternateIndex = columnIndex === 0 ? 1 : 0;
      let targetIndex = columnIndex;
      if (used[targetIndex] > 0 && used[targetIndex] + weight > capacity && used[alternateIndex] + weight <= capacity) {
        targetIndex = alternateIndex;
      }
      if (used[targetIndex] > 0 && used[targetIndex] + weight > capacity) {
        startNewPage();
        targetIndex = 0;
      }
      columns[targetIndex].push(group);
      used[targetIndex] += weight;
    };
    const weightedGroups = conceptRecallGroups(concepts).map((group) => {
      const estimatedWeight = 1.4 + group.concepts.reduce((total, concept) => {
        const hintLines = Math.max(1, Math.ceil(String(concept.hint || "").length / 42));
        return total + (includeTips ? 1.7 + (hintLines - 1) * 0.45 : 1);
      }, 0);
      return { ...group, estimatedWeight };
    }).sort((a, b) => b.estimatedWeight - a.estimatedWeight || a.category.localeCompare(b.category, "en-GB"));
    weightedGroups.forEach((group) => {
      let chunk = [];
      let chunkWeight = 1.4;
      let continued = false;
      group.concepts.forEach((concept) => {
        const hintLines = Math.max(1, Math.ceil(String(concept.hint || "").length / 42));
        const conceptWeight = includeTips ? 1.7 + (hintLines - 1) * 0.45 : 1;
        if (chunk.length && chunkWeight + conceptWeight > capacity) {
          addGroup({ category: group.category, concepts: chunk, continued }, chunkWeight);
          chunk = [];
          chunkWeight = 1.4;
          continued = true;
        }
        chunk.push(concept);
        chunkWeight += conceptWeight;
      });
      if (chunk.length) addGroup({ category: group.category, concepts: chunk, continued }, chunkWeight);
    });
    if (columns.some((column) => column.length)) pages.push(columns);
    return pages;
  }

  function ConceptRecallPage({ columns, data, answers = false, pageNumber, totalPages }) {
    const appIcon = <svg viewBox="0 0 128 128" className="h-10 w-10 shrink-0" aria-hidden="true"><path fill="#ffffff" stroke="#e5e7eb" strokeWidth="1.5" d="M 34 6 L 94 6 C 109.463974 6 122 18.536026 122 34 L 122 94 C 122 109.463974 109.463974 122 94 122 L 34 122 C 18.536028 122 6 109.463974 6 94 L 6 34 C 6 18.536026 18.536028 6 34 6 Z"/><path fill="#000000" stroke="#111827" strokeWidth="3" strokeLinejoin="round" d="M 93 57 L 82 77 L 94 77 L 89 95 L 109 69 L 97 69 L 105 57 Z"/><path fill="none" stroke="#111827" strokeWidth="6" strokeLinecap="round" d="M 37 34 L 105 34 M 37 64.5 L 73.95652 64.5 M 37 95 L 66.565216 95"/><path fill="#000000" d="M 24.5 34 C 24.5 35.932999 22.932997 37.5 21 37.5 C 19.067003 37.5 17.5 35.932999 17.5 34 C 17.5 32.067001 19.067003 30.5 21 30.5 C 22.932997 30.5 24.5 32.067001 24.5 34 Z"/><path fill="#000000" d="M 24.5 64 C 24.5 65.932999 22.932997 67.5 21 67.5 C 19.067003 67.5 17.5 65.932999 17.5 64 C 17.5 62.067001 19.067003 60.5 21 60.5 C 22.932997 60.5 24.5 62.067001 24.5 64 Z"/><path fill="#000000" d="M 24.5 95 C 24.5 96.932999 22.932997 98.5 21 98.5 C 19.067003 98.5 17.5 96.932999 17.5 95 C 17.5 93.067001 19.067003 91.5 21 91.5 C 22.932997 91.5 24.5 93.067001 24.5 95 Z"/></svg>;
    return <article className="worksheet-page generic-page flex flex-col">
      {data.header ? <div className="worksheet-header-card mb-3 rounded-xl border border-black px-4 py-3">
        <div className="flex items-center gap-3">
          {appIcon}
          <window.MLH.WorksheetHeading>
            <h1 className="worksheet-header-title text-lg font-bold leading-tight">{answers ? `${data.title} - Answers` : data.title}</h1>
            {!answers ? <p className="worksheet-header-instructions text-xs text-stone-700">{data.instructions}</p> : null}
          </window.MLH.WorksheetHeading>
        </div>
        {!answers && pageNumber === 1 ? <div className="mt-3 flex gap-5 text-xs">
          {data.name ? <span className="flex min-w-0 flex-[2] items-end gap-2"><span>Name:</span><span className="pupil-detail-line mb-[3px] h-px min-w-8 flex-1 bg-black" /></span> : null}
          {data.classField ? <span className="flex min-w-0 flex-1 items-end gap-2"><span>Class:</span><span className="pupil-detail-line mb-[3px] h-px min-w-8 flex-1 bg-black" /></span> : null}
          {data.date ? <span className="flex min-w-0 flex-1 items-end gap-2"><span>Date:</span><span className="pupil-detail-line mb-[3px] h-px min-w-8 flex-1 bg-black" /></span> : null}
        </div> : null}
      </div> : null}
      <div className="grid min-h-0 flex-1 grid-cols-2 items-start gap-3">
        {columns.map((groups, columnIndex) => <div key={columnIndex} className="space-y-3">
          {groups.map((group) => <section key={group.category} className="overflow-hidden rounded-lg border border-black bg-white">
            <h2 className="border-b border-black bg-stone-100 px-2.5 py-1.5 text-xs font-black">{conceptRecallTitleCaseCategory(group.category)}{group.continued ? " (continued)" : ""} <span className="font-semibold text-stone-500">· {group.concepts.length}</span></h2>
            <div>
              {group.concepts.map((concept, conceptIndex) => <div key={concept.id || `${group.category}-${concept.answer}`} className={`grid grid-cols-[18px_minmax(0,1fr)] gap-1.5 px-2.5 ${data.gridlines ? "border-b border-black last:border-b-0" : ""} ${data.includeTips ? "py-1.5" : "py-1"}`}>
                <span className="text-[10px] font-bold text-stone-500">{conceptIndex + 1}.</span>
                <div className="min-w-0">
                  {answers ? <div className="text-xs font-bold leading-tight">{concept.answer}</div> : <div className="h-4 border-b border-black" />}
                  {data.includeTips ? <p className="mt-1 text-[9px] leading-[1.25] text-stone-500"><span className="font-bold">Tip:</span> {concept.hint}</p> : null}
                </div>
              </div>)}
            </div>
          </section>)}
        </div>)}
      </div>
      <footer className="mt-2 flex justify-between text-[10px] text-stone-400"><span>The Music Learning Hub</span><span>Page {pageNumber} of {totalPages}</span></footer>
    </article>;
  }

  function ConceptRecallWorksheetApp() {
    const concepts = Array.isArray(CONFIG.settings?.concepts) ? CONFIG.settings.concepts : [];
    const editorState = window.MLH.readWorksheetEditorState?.(CONFIG.activityId);
    const savedOptions = editorState?.conceptRecallLayoutVersion === 2 ? editorState : null;
    const configFingerprint = window.MLH.worksheetSettingsFingerprint?.(CONFIG) || "";
    const [title, setTitle] = useGenericState(editorState?.fingerprint === configFingerprint ? editorState.title || DEF.title : DEF.title);
    const [instructions, setInstructions] = useGenericState(editorState?.instructions || DEF.instructions);
    const [header, setHeader] = useGenericState(savedOptions?.header ?? true);
    const [name, setName] = useGenericState(savedOptions?.name ?? true);
    const [classField, setClassField] = useGenericState(savedOptions?.classField ?? false);
    const [date, setDate] = useGenericState(savedOptions?.date ?? false);
    const [gridlines, setGridlines] = useGenericState(savedOptions?.gridlines ?? false);
    const [includeTips, setIncludeTips] = useGenericState(savedOptions?.tips ?? false);
    const [answersOn, setAnswersOn] = useGenericState(savedOptions?.answers ?? false);
    const [preparingMode, setPreparingMode] = useGenericState(null);
    const pages = useGenericMemo(() => conceptRecallPageColumns(concepts, includeTips), [concepts, includeTips]);
    const totalPages = pages.length * (answersOn ? 2 : 1);
    const data = { title, instructions, header, name, classField, date, gridlines, includeTips };
    const categoryCount = conceptRecallGroups(concepts).length;
    const changeHeader = (enabled) => { setHeader(enabled); if (!enabled) { setName(false); setClassField(false); setDate(false); } };
    const check = (label, value, setter, disabled = false) => <label className={`flex items-center gap-2 whitespace-nowrap text-sm ${disabled ? "text-stone-400 opacity-60" : ""}`}><input className="worksheet-checkbox" type="checkbox" checked={value} onChange={(event) => setter(event.target.checked)} disabled={disabled} />{label}</label>;

    const storageWarning = window.MLH.useWorksheetSettings({ activityId: CONFIG.activityId, fingerprint: configFingerprint, conceptRecallLayoutVersion: 2, title, instructions, header, name, classField, date, gridlines, tips: includeTips, answers: answersOn });

    async function outputPdf(mode) {
      if (preparingMode) return;
      setPreparingMode(mode);
      try { await outputCapturedWorksheetPdf({ pages: [...document.querySelectorAll(".generic-page")], title, fallbackTitle: DEF.title, mode }); }
      catch (error) { window.alert(error?.message || "The worksheet PDF could not be created. Please try again."); }
      finally { setPreparingMode(null); }
    }
    window.MLH.worksheetHeaderMode = {
      title: DEF.title,
      subtitle: CONFIG.subtitle ?? DEF.subtitle,
      icon: DEF.icon,
      assets: {},
      children: () => <div className="pointer-events-none grid grid-cols-2 gap-2 opacity-40 grayscale" aria-disabled="true" inert="">
        <section className={window.MLH.shell.scoreTileClass}>
          <div className="relative z-10 flex h-full flex-col items-center justify-center text-center">
            <span className="text-[11px] font-extrabold uppercase leading-none tracking-[.08em]">Time</span>
            <span className="mt-[5px] text-[21px] font-black leading-none tracking-[-.025em] tabular-nums">0:00</span>
          </div>
        </section>
        <section className={window.MLH.shell.scoreTileClass}>
          <div className="relative z-10 flex h-full flex-col items-center justify-center text-center">
            <span className="text-[11px] font-extrabold uppercase leading-none tracking-[.08em]">Score</span>
            <span className="mt-[5px] text-[21px] font-black leading-none tracking-[-.025em]">0/{concepts.length}</span>
          </div>
        </section>
      </div>,
      onExit: returnToWorksheetActivity
    };
    if (!concepts.length) return <div className="p-8 text-center"><p className="font-semibold">No concepts were available for this worksheet. Return to Recall and choose at least one category.</p></div>;
    return <div className={window.MLH.shell.pageShellClass}>
      <window.MLH.AppHeader icon={DEF.icon} title="Create a worksheet" subtitle={CONFIG.subtitle ?? DEF.subtitle} />
      <div className={`${window.MLH.shell.pageContentClass} worksheet-page-content`}>
        <main className={`${window.MLH.shell.mainShellClass} worksheet-builder h-auto min-h-0 p-4 md:p-6`}>
          <fieldset className="no-print m-0 min-w-0 border-0 p-0" aria-label="Worksheet settings" disabled={Boolean(preparingMode)}>{storageWarning}
            <div className="mb-6 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3"><h2 className="flex items-center gap-2 text-xl font-bold"><img src={DEF.icon} className="h-7 w-7 object-contain" alt="" />{DEF.title} · {LEVEL_NAMES[level] || level}</h2><p className="mt-1 text-sm text-stone-600">{categoryCount} categories · {concepts.length} concepts</p></div>
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
              <h2 className="flex items-center gap-2 text-xl font-bold"><img src="ui-icons/customise.svg" className="h-6 w-6" alt="" />Customise</h2>
              <p className="text-sm text-stone-600">Adjust the worksheet content and layout.</p>
              <div className="mt-4 space-y-4">
                <label className="block text-sm font-semibold">Title<input className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
                <label className="block text-sm font-semibold">Instructions<textarea ref={window.MLH.resizeWorksheetTextarea} rows="2" className="mt-1 min-h-16 w-full resize-none overflow-hidden rounded-lg border border-stone-300 px-3 py-2 font-normal" value={instructions} onChange={(event) => { window.MLH.resizeWorksheetTextarea(event.currentTarget); setInstructions(event.target.value); }} /></label>
                <div className="flex flex-wrap gap-7">{check("Header", header, changeHeader)}{check("Name", name, setName, !header)}{check("Class", classField, setClassField, !header)}{check("Date", date, setDate, !header)}</div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-stone-200 pt-4">{check("Gridlines", gridlines, setGridlines)}{check("Include Tips", includeTips, setIncludeTips)}{check("Include Answers", answersOn, setAnswersOn)}</div>
                <div className="grid grid-cols-2 gap-2 border-t border-stone-200 pt-4">
                  <button onClick={() => outputPdf("print")} disabled={Boolean(preparingMode)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white"><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" className="h-4 w-4 invert" alt="" />{preparingMode === "print" ? "Preparing…" : "Print"}</button>
                  <button onClick={() => outputPdf("download")} disabled={Boolean(preparingMode)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white"><img src="ui-icons/download.svg" className="h-5 w-5 invert" alt="" />{preparingMode === "download" ? "Preparing…" : "Download"}</button>
                </div>
              </div>
            </div>
          </fieldset>
          <section className="print-area worksheet-preview-panel">
            <div className="no-print mb-4"><h2 className="flex items-center gap-2 text-xl font-bold"><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" className="h-6 w-6" alt="" />Preview</h2><p className="text-sm text-stone-600">Updates automatically as you change the options.</p></div>
            {pages.map((columns, pageIndex) => <ConceptRecallPage key={`questions-${pageIndex}`} columns={columns} data={data} pageNumber={pageIndex + 1} totalPages={totalPages} />)}
            {answersOn ? <div className="answer-sheet-start-new">{pages.map((columns, pageIndex) => <ConceptRecallPage key={`answers-${pageIndex}`} columns={columns} data={data} answers pageNumber={pages.length + pageIndex + 1} totalPages={totalPages} />)}</div> : null}
          </section>
        </main>
      </div>
    </div>;
  }

  function WordPuzzleGrid({ puzzle, answers }) {
    const cell = 24, width = puzzle.cols * cell, height = puzzle.rows * cell;
    const isCrossword = puzzle.kind === 'crossword';
    const starts = new Map();
    if (isCrossword) puzzle.entries.forEach(entry => {
      const first = entry.cells[0];
      starts.set(`${first.row},${first.col}`, entry.number);
    });
    const cellCentre = index => index * cell + cell / 2 + .5;
    const isOpen = (row, col) => row < puzzle.rows && col < puzzle.cols
      && (!isCrossword || Boolean(puzzle.grid[row]?.[col]));
    const edges = [];
    puzzle.grid.forEach((row,r) => row.forEach((_,c) => {
      if (!isOpen(r,c)) return;
      const x=c*cell+.5, y=r*cell+.5;
      edges.push(`M${x} ${y}h${cell} M${x} ${y}v${cell}`);
      if (!isOpen(r+1,c)) edges.push(`M${x} ${y+cell}h${cell}`);
      if (!isOpen(r,c+1)) edges.push(`M${x+cell} ${y}v${cell}`);
    }));
    return <div className="word-puzzle-grid-slot" style={{aspectRatio:`${width+1} / ${height+1}`}}>
    <svg className="word-puzzle-worksheet-grid" fontFamily="Arial, sans-serif" role="img" aria-label={answers ? 'Completed puzzle' : 'Puzzle grid'} viewBox={`0 0 ${width+1} ${height+1}`} width={width+1} height={height+1}>
      <rect x=".5" y=".5" width={width} height={height} fill={isCrossword?'#e0e0e0':'#fff'}/>
      {!isCrossword && answers && puzzle.entries.map(entry => {
        const first = entry.cells[0], last = entry.cells.at(-1);
        return <line key={entry.word} x1={cellCentre(first.col)} y1={cellCentre(first.row)}
          x2={cellCentre(last.col)} y2={cellCentre(last.row)} stroke="#858585" strokeWidth="3" strokeLinecap="round"/>;
      })}
      {puzzle.grid.flatMap((row,r) => row.map((letter,c) => {
        if (!isOpen(r,c)) return null;
        const number=starts.get(`${r},${c}`);
        return <g key={`${r},${c}`}>{isCrossword && <rect x={c*cell+.5} y={r*cell+.5} width={cell} height={cell} fill="#fff"/>}{number?<text x={c*cell+2} y={r*cell+9} fontSize="8" fill="#000">{number}</text>:null}{!isCrossword||answers?<text x={c*cell+12} y={r*cell+17} textAnchor="middle" fontSize="14" fontWeight={isCrossword?'700':'400'} fill="#000">{letter}</text>:null}</g>;
      }))}
      <path d={edges.join(' ')} fill="none" stroke="#000" strokeWidth=".8"/>
    </svg></div>;
  }

  function WordPuzzlePage({ puzzle, data, answers, showPupilDetails }) {
    const wordsOnly = puzzle.kind === 'wordsearch' && data.wordsOnly;
    const groups = window.MLHWordPuzzleWorksheet.clueGroups(puzzle, wordsOnly);
    const clueHeading = puzzle.kind === 'crossword' && groups.length === 2
      ? 'Across (left) · Down (right)'
      : groups[0]?.title;
    const entryText = entry => {
      if (answers || wordsOnly) return entry.answer;
      return puzzle.kind === 'crossword' ? `${entry.clue} (${entry.word.length})` : entry.clue;
    };
    // Compact unusually long custom clue sets so the grid still has room.
    const clueHeight = Math.max(1, ...groups.map(group => group.entries.reduce((height, entry) =>
      height + Math.max(1, Math.ceil(entryText(entry).length / 42)) * 15 + 5, 26)));
    const clueScale = Math.min(1, 470 / clueHeight);
    return <article className="worksheet-page generic-page word-puzzle-worksheet-page" style={{gap:12}}>
      <WorksheetHeaderCard data={data} answers={answers} showPupilDetails={showPupilDetails}/>
      <WordPuzzleGrid puzzle={puzzle} answers={answers}/>
      {groups.length>0 && <div style={{display:'grid',flexShrink:0,gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:'6px 24px',fontSize:11*clueScale,lineHeight:1.35}}>
        {clueHeading && <h2 style={{gridColumn:'1 / -1',fontSize:13*clueScale,fontWeight:700,margin:0}}>{clueHeading}</h2>}
        {groups.map((group,index)=><section key={index}><ol style={{listStyle:'none',padding:0,margin:0}}>{group.entries.map(entry=><li key={entry.word} style={{display:'flex',gap:6,marginBottom:5*clueScale,breakInside:'avoid'}}><strong className="shrink-0 whitespace-nowrap">{puzzle.kind==='crossword'?entry.number:puzzle.entries.indexOf(entry)+1}.</strong><span style={{minWidth:0,overflowWrap:'anywhere'}}>{entryText(entry)}</span></li>)}</ol></section>)}
      </div>}
      <footer className="mt-auto text-[10px] text-stone-400">The Music Learning Hub</footer>
    </article>;
  }

  function DominoWorksheetPages({ puzzle, answers = false }) {
    const cardsPerPage = 10;
    const pages = answers ? [puzzle.solution] : Array.from({length:Math.ceil(puzzle.cards.length/cardsPerPage)},
      (_, index) => puzzle.cards.slice(index*cardsPerPage,(index+1)*cardsPerPage));
    return pages.map((cards, index) => <article key={index} className="worksheet-page word-puzzle-worksheet-page domino-worksheet-page">
      {answers && <h2 className="domino-print-heading">Answers</h2>}
      {!answers && pages.length > 1 && <h2 className="domino-print-heading domino-print-sheet">{`Sheet ${index+1} of ${pages.length}`}</h2>}
      {answers ? <ol className="domino-print-solution">{cards.map(card => <li key={card.id}>{card.term}</li>)}<li>End</li></ol>
        : <div className="domino-print-cards">{cards.map(card => <div className="domino-print-card" key={card.id}>
          <strong>{card.term}</strong><span>{card.clue}</span>
        </div>)}</div>}
      <footer className="mt-auto text-[10px] text-stone-400">The Music Learning Hub</footer>
    </article>);
  }

  function WordPuzzleWorksheetApp() {
    const isDomino = CONFIG.activityId==='dominoes';
    const bank=(isDomino?CONFIG.settings?.sets:CONFIG.settings?.puzzles)||[], fingerprint=window.MLH.worksheetSettingsFingerprint?.(CONFIG)||'';
    const saved=window.MLH.readWorksheetEditorState?.(CONFIG.activityId);
    const [title,setTitle]=useGenericState(!isDomino&&saved?.fingerprint===fingerprint?saved.title||defaultTitle:defaultTitle);
    const savedInstructions = saved?.instructions;
    const previousDefaultInstructions = {
      crossword: 'Use the Across and Down clues to complete the crossword. Ignore spaces and punctuation.',
      wordsearch: 'Find the musical concepts in the grid. Words may run in any direction. Ignore spaces and punctuation.',
    };
    const [instructions,setInstructions]=useGenericState(savedInstructions === previousDefaultInstructions[CONFIG.activityId] ? DEF.instructions : savedInstructions || DEF.instructions);
    const [count,setCount]=useGenericState(isDomino?1:Math.max(1,Math.min(bank.length,Number(saved?.count)||1)));
    const [offset,setOffset]=useGenericState(0), [answersOn,setAnswersOn]=useGenericState(saved?.answers??false);
    const [header,setHeader]=useGenericState(saved?.header??true), [name,setName]=useGenericState(saved?.name??!isDomino), [classField,setClassField]=useGenericState(saved?.classField??false), [date,setDate]=useGenericState(saved?.date??false);
    const [wordsOnly,setWordsOnly]=useGenericState(saved?.fingerprint===fingerprint&&typeof saved.wordsOnly==='boolean'?saved.wordsOnly:CONFIG.settings.editorMode==='without-clues'), [preparing,setPreparing]=useGenericState(null);
    const data={title,instructions,header,name,classField,date,wordsOnly};
    const puzzles=bank.length?Array.from({length:count},(_,i)=>bank[(offset+i)%bank.length]):[];
    const conceptCount = isDomino ? (puzzles[0]?.solution.length||1)-1 : new Set(puzzles.flatMap(puzzle => puzzle.entries.map(entry => entry.word))).size;
    const collectionSummary = `${conceptCount} ${conceptCount === 1 ? 'concept' : 'concepts'}${isDomino?' · '+(conceptCount+1)+' cards per set':''}`;
    const pages = (answers=false) => puzzles.map((puzzle,i) => isDomino
      ? <DominoWorksheetPages key={i} puzzle={puzzle} answers={answers}/>
      : <WordPuzzlePage key={`${offset}-${i}`} puzzle={puzzle} data={data} showPupilDetails={i===0&&!answers} answers={answers}/>);

    const settings=isDomino?{answers:answersOn}:{fingerprint,title,instructions,count,answers:answersOn,header,name,classField,date,wordsOnly};
    const storageWarning = window.MLH.useWorksheetSettings({activityId:CONFIG.activityId,...settings});

    async function output(mode) {
      if(preparing)return; setPreparing(mode);
      try { await outputCapturedWorksheetPdf({pages:[...document.querySelectorAll('.word-puzzle-worksheet-page')],title,fallbackTitle:DEF.title,mode}); }
      catch(error){window.alert(error?.message||'The worksheet PDF could not be created. Please try again.');}
      finally{setPreparing(null);}
    }
    window.MLH.worksheetHeaderMode={title:DEF.title,subtitle:CONFIG.subtitle??DEF.subtitle,icon:DEF.icon,onExit:returnToWorksheetActivity};
    const check=(label,checked,setter,disabled=false)=><label className="flex items-center gap-2 text-sm"><input className="worksheet-checkbox" type="checkbox" checked={checked} disabled={disabled} onChange={event=>setter(event.target.checked)}/>{label}</label>;
    if(!bank.length)return <p>No puzzle was available. Return to the game and choose a collection.</p>;
    return <div className={window.MLH.shell.pageShellClass}><window.MLH.AppHeader icon={DEF.icon} title="Create a worksheet" subtitle={CONFIG.subtitle??DEF.subtitle}/><div className={`${window.MLH.shell.pageContentClass} worksheet-page-content`}><main className={`${window.MLH.shell.mainShellClass} worksheet-builder h-auto min-h-0 p-6`}>
      <fieldset className="no-print m-0 min-w-0 border-0 p-0" aria-label="Worksheet settings" disabled={Boolean(preparing)}>{storageWarning}<div className="mb-6 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3"><h2 className="flex items-center gap-2 text-xl font-bold"><img src={DEF.icon} className="h-7 w-7 object-contain" alt=""/>{DEF.title} · {LEVEL_NAMES[level]||level}</h2><p className="mt-1 text-sm text-stone-600">{collectionSummary}</p></div>
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-4"><h2 className="flex items-center gap-2 text-xl font-bold"><img src="ui-icons/customise.svg" className="h-6 w-6" alt=""/>Customise</h2><p className="text-sm text-stone-600">Adjust the worksheet content and layout.</p><div className="mt-4 space-y-4">
          {!isDomino&&<>
          <label className="block text-sm font-semibold">Title<input className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal" value={title} onChange={event=>setTitle(event.target.value)}/></label>
          <label className="block text-sm font-semibold">Instructions<textarea ref={window.MLH.resizeWorksheetTextarea} rows="2" className="mt-1 w-full resize-none rounded-lg border border-stone-300 px-3 py-2 font-normal" value={instructions} onChange={event=>{window.MLH.resizeWorksheetTextarea(event.target);setInstructions(event.target.value);}}/></label>
          <div className="flex flex-wrap gap-7">{check('Header',header,value=>{setHeader(value);if(!value){setName(false);setClassField(false);setDate(false);}})}{check('Name',name,setName,!header)}{check('Class',classField,setClassField,!header)}{check('Date',date,setDate,!header)}</div>
          <label className="flex items-center justify-between border-t border-stone-200 pt-4 text-sm font-semibold">Number of Puzzles<select className="w-24 rounded-lg border border-stone-300 px-3 py-2" value={count} onChange={event=>setCount(Number(event.target.value))}>{bank.map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
          </>}
          {check('Include Answers',answersOn,setAnswersOn)}{CONFIG.activityId==='wordsearch'?check('Show Words Instead of Clues',wordsOnly,setWordsOnly):null}
          <div className={`grid ${isDomino?"grid-cols-2":"grid-cols-3"} gap-2 border-t border-stone-200 pt-4`}>{!isDomino&&<button className="flex h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold" onClick={()=>setOffset(value=>(value+1)%bank.length)}><img src="ui-icons/restart.svg" className="h-5 w-5" alt=""/>Regenerate</button>}<button className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white" disabled={Boolean(preparing)} onClick={()=>output('download')}><img src="ui-icons/download.svg" className="h-5 w-5 invert" alt=""/>{preparing==='download'?'Preparing…':'Download'}</button><button className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white" disabled={Boolean(preparing)} onClick={()=>output('print')}><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" className="h-4 w-4 invert" alt=""/>{preparing==='print'?'Preparing…':'Print'}</button></div>
        </div></div>
      </fieldset>
      <section className="print-area worksheet-preview-panel"><div className="no-print mb-4"><h2 className="flex items-center gap-2 text-xl font-bold"><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" className="h-6 w-6" alt=""/>Preview</h2><p className="text-sm text-stone-600">Updates automatically as you change the options.</p></div>{pages()}{answersOn?<div className="answer-sheet-start-new">{pages(true)}</div>:null}</section>
    </main></div></div>;
  }

  function GenericApp() {
    if (["crossword","wordsearch","dominoes"].includes(CONFIG.activityId)) return <WordPuzzleWorksheetApp />;
    if (CONFIG.activityId === "concept-recall") return <ConceptRecallWorksheetApp />;
    if (CONFIG.activityId === "practicequestions") return <PracticeWorksheetApp />;
    const editorState=window.MLH.readWorksheetEditorState?.(CONFIG.activityId), configFingerprint=window.MLH.worksheetSettingsFingerprint?.(CONFIG)||"";
    const initialCount=Number(editorState?.count)||(CONFIG.activityId==="rhythmsums"?15:10);
    const [count,setCount]=useGenericState(initialCount), [questions,setQuestions]=useGenericState(()=>Array.from({length:initialCount},(_,i)=>makeQuestion(i)));
    const savedGenericTitle = CONFIG.activityId === "tonic" && editorState?.title === "Scale Degrees · Higher" ? defaultTitle : editorState?.title;
    const savedInstructions = CONFIG.activityId === "barlines" && editorState?.instructions === "Insert the missing barlines. Where a time signature changes, the first line is complete; add the missing barlines on the second line." ? defaultInstructions : editorState?.instructions;
    const [title,setTitle]=useGenericState(editorState?.fingerprint===configFingerprint?savedGenericTitle||defaultTitle:defaultTitle), [instructions,setInstructions]=useGenericState(savedInstructions||defaultInstructions);
    const [header,setHeader]=useGenericState(editorState?.header??true), [name,setName]=useGenericState(editorState?.name??true), [classField,setClassField]=useGenericState(editorState?.classField??false), [date,setDate]=useGenericState(editorState?.date??false), [numbers,setNumbers]=useGenericState(editorState?.numbers??true), [marks,setMarks]=useGenericState(editorState?.marks??true), [gridlines,setGridlines]=useGenericState(editorState?.gridlines??true), [exampleOn,setExampleOn]=useGenericState(editorState?.example??true), [answersOn,setAnswersOn]=useGenericState(editorState?.answers??false), [preparingMode,setPreparingMode]=useGenericState(null);
    const [previewVisible,setPreviewVisible]=useGenericState(true), refreshTimer=useGenericRef(null);
    const examples=useGenericMemo(()=>CONFIG.activityId==="chords"&&level==="AH"?AH_WORKSHEET_TYPES.map((type,typeIndex)=>makeQuestion(-1-typeIndex,type)):[makeQuestion(-1)],[]);
    const activeExamples=exampleOn?examples:[];
    const data={questions,title,instructions,header,name,classField,date,numbers,marks,gridlines,examples:activeExamples,example:activeExamples[0]||null};
    const rhythmSums=CONFIG.activityId==="rhythmsums",perPage=rhythmSums?8:CONFIG.activityId==="barlines"&&["H","AH"].includes(level)?2:DEF.large||keyboardFindWorksheet||(CONFIG.activityId==="transposing"&&level==="AH")||(CONFIG.activityId==="chords"&&level==="AH")?4:6, qPages=rhythmSums?Math.ceil((questions.length)/perPage):Math.ceil((questions.length+activeExamples.length)/perPage), aPages=answersOn?Math.ceil(questions.length/perPage):0, total=qPages+aPages;
    const changeCount=(value)=>{const n=Number(value);setCount(n);setQuestions(current=>current.length>=n?current.slice(0,n):[...current,...Array.from({length:n-current.length},(_,i)=>makeQuestion(current.length+i))]);};
    const refresh=()=>{if(refreshTimer.current)clearTimeout(refreshTimer.current);setPreviewVisible(false);refreshTimer.current=setTimeout(()=>{setQuestions(Array.from({length:count},(_,i)=>makeQuestion(i)));setPreviewVisible(true);refreshTimer.current=null;},260);};
    useGenericEffect(()=>()=>{if(refreshTimer.current)clearTimeout(refreshTimer.current);},[]);
    const storageWarning = window.MLH.useWorksheetSettings({activityId:CONFIG.activityId,fingerprint:configFingerprint,title,instructions,header,name,classField,date,count,numbers,marks,gridlines,example:exampleOn,answers:answersOn});
    const check=(label,value,setter,disabled=false)=>{const wide=["Question Numbers","Gridlines","Include Answers"].includes(label);const option=<label className={`${wide?"col-span-2":"col-span-1"} flex items-center gap-2 whitespace-nowrap text-sm ${disabled?"text-stone-400 opacity-60":""}`}><input className="worksheet-checkbox" type="checkbox" checked={value} onChange={e=>setter(e.target.checked)} disabled={disabled}/>{label}</label>;return option;};
    const changeHeader=(enabled)=>{setHeader(enabled);if(!enabled){setName(false);setClassField(false);setDate(false);}};
    async function outputPdf(mode){
      if(preparingMode)return;
      setPreparingMode(mode);
      try { await outputCapturedWorksheetPdf({pages:[...document.querySelectorAll(".generic-page")],title,fallbackTitle:DEF.title,mode}); }
      catch(error){window.alert(error?.message||"The worksheet PDF could not be created. Please try again.");}
      finally{setPreparingMode(null);}
    }
    window.MLH.worksheetHeaderMode={title:DEF.title,subtitle:CONFIG.subtitle??DEF.subtitle,icon:DEF.icon,assets:{},onExit:returnToWorksheetActivity};
    return <div className={window.MLH.shell.pageShellClass}><window.MLH.AppHeader icon={DEF.icon} title="Create a worksheet" subtitle={CONFIG.subtitle??DEF.subtitle}/><div className={`${window.MLH.shell.pageContentClass} worksheet-page-content`}><main className={`${window.MLH.shell.mainShellClass} worksheet-builder h-auto min-h-0 p-4 md:p-6`}><fieldset className="no-print m-0 min-w-0 border-0 p-0" aria-label="Worksheet settings" disabled={Boolean(preparingMode)}>{storageWarning}<div className="mb-6 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3"><h2 className="flex items-center gap-2 text-xl font-bold"><img src={DEF.icon} className="h-7 w-7 object-contain" alt=""/>{DEF.title} · {LEVEL_NAMES[level]||level}</h2><p className="mt-1 text-sm text-stone-600">Generate a printable worksheet using the current activity and settings.</p></div><div className="rounded-xl border border-stone-200 bg-stone-50 p-4"><h2 className="flex items-center gap-2 text-xl font-bold"><img src="ui-icons/customise.svg" className="h-6 w-6" alt=""/>Customise</h2><p className="text-sm text-stone-600">Adjust the worksheet content and layout.</p><div className="mt-4 space-y-4"><label className="block text-sm font-semibold">Title<input className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal" value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="block text-sm font-semibold">Instructions<textarea ref={window.MLH.resizeWorksheetTextarea} rows="2" className="mt-1 min-h-16 w-full resize-none overflow-hidden rounded-lg border border-stone-300 px-3 py-2 font-normal" value={instructions} onChange={e=>{window.MLH.resizeWorksheetTextarea(e.currentTarget);setInstructions(e.target.value);}}/></label><div className="flex flex-wrap gap-7">{check("Header",header,changeHeader)}{check("Name",name,setName,!header)}{check("Class",classField,setClassField,!header)}{check("Date",date,setDate,!header)}</div><label className="flex items-center justify-between border-t border-stone-200 pt-4 text-sm font-semibold">Number of Questions<select className="w-32 rounded-lg border border-stone-300 px-3 py-2" value={count} onChange={e=>changeCount(e.target.value)}>{[10,15,20,25].map(n=><option key={n}>{n}</option>)}</select></label><div className="grid grid-cols-[minmax(0,1fr)_max-content_max-content] gap-x-3 gap-y-3">{check("Question Numbers",numbers,setNumbers)}{check("Marks",marks,setMarks)}{check("Gridlines",gridlines,setGridlines)}{check("Example Answer",exampleOn,setExampleOn)}{check("Include Answers",answersOn,setAnswersOn)}</div><div className="grid grid-cols-3 gap-2 border-t border-stone-200 pt-4"><button onClick={refresh} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold"><img src="ui-icons/restart.svg" className="h-5 w-5" alt=""/>Regenerate</button><button onClick={()=>outputPdf("download")} disabled={Boolean(preparingMode)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white"><img src="ui-icons/download.svg" className="h-5 w-5 invert" alt=""/>{preparingMode==="download"?"Preparing…":"Download"}</button><button onClick={()=>outputPdf("print")} disabled={Boolean(preparingMode)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white"><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" className="h-4 w-4 invert" alt=""/>{preparingMode==="print"?"Preparing…":"Print"}</button></div></div></div></fieldset><section className="print-area worksheet-preview-panel"><div className="no-print mb-4"><h2 className="flex items-center gap-2 text-xl font-bold"><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" className="h-6 w-6" alt=""/>Preview</h2><p className="text-sm text-stone-600">Updates automatically as you change the options.</p></div><div className={`transition-opacity duration-300 ${previewVisible?"opacity-100":"opacity-0"}`}><Pages data={data} total={total}/>{answersOn?<div className="answer-sheet-start-new"><Pages data={{...data,example:null}} answers offset={qPages} total={total}/></div>:null}</div></section></main></div></div>;
  }
  window.MLHGenericWorksheetApp=GenericApp;
  ReactDOM.createRoot(document.getElementById("root")).render(<GenericApp />);
})();
