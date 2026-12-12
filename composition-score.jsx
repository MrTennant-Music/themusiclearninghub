/* Full-score engraving adapted from Practice Questions' calibrated Bravura symbols,
   staff steps, ledger lines, chord seconds, beam polygons and stem proportions. */
(function(){
 const {useMemo,useRef,useState,useEffect}=React,M=window.MLH.CompositionScoreModel,CFG=window.SHARED_NOTATION_CONFIG,G=window.BRAVURA_SYMBOLS;
 const gap=CFG.stave.lineGap,WIDTH=1120,LEFT=110,RIGHT=1098;
 const percussionStemOffset=gap*3.75*295/2000-gap*CFG.drawing.stemThicknessScale/2;
 const stemOffset=row=>row.clef==='percussion'?percussionStemOffset:gap*.6-1;
 const yFor=(step,top)=>top+gap*4-step*gap/2;
 let measureCanvas;
 function textWidth(text,size=22){
  if(typeof document!=='undefined'&&document.createElement){
   measureCanvas=measureCanvas||document.createElement('canvas');const context=measureCanvas.getContext('2d');
   context.font=`600 ${size}px ui-sans-serif,system-ui,sans-serif`;return context.measureText(text).width;
  }
  return String(text).length*size*.64;
 }
 function ScoreEditable({value,label,x,y,fontSize=22,box=false,onCommit,frameWidth=1120}){
  const [draft,setDraft]=useState(value),[error,setError]=useState(''),cancel=useRef(false);
  useEffect(()=>{setDraft(value);setError('');},[value]);
  useEffect(()=>{if(!error)return;const timer=setTimeout(()=>setError(''),2000);return()=>clearTimeout(timer);},[error]);
  const width=Math.max(box?40:24,Math.ceil(textWidth(draft||' ',fontSize))+(box?16:4)),left=box?x-8:x;
  return <g className={box?'studio-score-chord-box':'studio-score-instrument-label'}>
   {box&&<rect x={left} y={y-17.5} width={width} height="35" rx="4" fill="#fff" stroke="#111" strokeWidth="1"/>}
   <text x={box?left+width/2:x} y={y} textAnchor={box?'middle':'start'} dominantBaseline="central" className={box?'studio-score-chord-name':'studio-score-part-name'}>{draft}</text>
   {onCommit&&<foreignObject className="studio-score-edit-overlay" x={left} y={y-17.5} width={width} height="35"><input xmlns="http://www.w3.org/1999/xhtml" className={`studio-score-inline-editor ${box?'is-chord':'is-instrument'}`} style={{fontSize}} aria-label={label} aria-invalid={!!error} title={error||label} value={draft} maxLength={40} onFocus={e=>e.currentTarget.select()} onChange={e=>{setDraft(e.target.value);setError('');e.target.setCustomValidity('');}} onBlur={e=>{
    if(cancel.current){cancel.current=false;return;}
    if(draft===value)return;
    try{onCommit(draft);setError('');}catch(error){setDraft(value);setError(error.message);e.currentTarget.setCustomValidity('');}
   }} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel.current=true;setDraft(value);setError('');e.currentTarget.setCustomValidity('');e.currentTarget.blur();}}}/></foreignObject>}
   {error&&<foreignObject className="studio-score-edit-overlay studio-score-validation" x={Math.max(0,Math.min(left,frameWidth-300))} y={y+22} width="300" height="80"><div xmlns="http://www.w3.org/1999/xhtml" role="alert" className="studio-score-validation-message">{error}</div></foreignObject>}
  </g>;
 }
 function ScoreTempo({value,pulse,onCommit}){
  const [draft,setDraft]=useState(String(value)),cancel=useRef(false);
  useEffect(()=>setDraft(String(value)),[value]);
  return <input className="studio-score-tempo-number" aria-label="Score tempo" type="text" inputMode="decimal" value={draft} style={{width:`calc(${Math.max(3,draft.length)}ch + 8px)`}} maxLength={6} onFocus={e=>e.currentTarget.select()} onChange={e=>{if(/^\d{0,3}(?:\.\d{0,2})?$/.test(e.target.value))setDraft(e.target.value);}} onBlur={()=>{if(cancel.current){cancel.current=false;return;}const tempo=Number(draft);if(!Number.isFinite(tempo)||tempo<30/pulse||tempo>300/pulse){setDraft(String(value));return;}if(tempo!==value)onCommit?.(tempo);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel.current=true;setDraft(String(value));e.currentTarget.blur();}}}/>;
 }
 function Glyph({name,x,y,size,anchor='middle',...props}){
  const conf=CFG.symbols[name]||{},font=size||gap*(conf.fontSizeScale||3.75),dx=size?0:gap*(conf.xOffsetScale||0)+(conf.opticalXOffset||0),dy=size?0:gap*(conf.yOffsetScale||0)+(conf.opticalYOffset||0);
  const width=size?1:conf.widthScale||1,height=size?1:conf.heightScale||1,px=x+dx,py=y+dy;
  const actual=name==='noteheadBlackStemUp'||name==='noteheadBlackStemDown'?'noteheadBlack':name==='wholeNote'?'noteheadWhole':name;
  return <text className="studio-score-glyph" x={px} y={py} fontSize={font} textAnchor={anchor} transform={`translate(${px} ${py}) scale(${width} ${height}) translate(${-px} ${-py})`} {...props}>{G[actual]}</text>;
 }
 function Brace({x,y,height}){
  return <svg x={x} y={y} width="18" height={height} viewBox="2 0 80 997" preserveAspectRatio="none" aria-hidden="true"><path d={window.BRAVURA_WORKSHEET_OUTLINES.symbols.brace.path} fill="#111"/></svg>;
 }
 function signatureWidth(score){return 46+Math.abs(score.signature.fifths)*15+38;}
 function makeSystems(score){
  const systems=[];
  const labelWidth=Math.max(0,...score.staff.filter(row=>row.label).map(row=>textWidth(row.label,14)));
  const widestNotes=Math.max(RIGHT-LEFT,signatureWidth(score)+22+Math.max(...score.bars.map(bar=>bar.minWidth))*Math.min(4,score.barCount))+WIDTH-RIGHT;
  const labelLeft=Math.max(LEFT,Math.ceil((labelWidth*widestNotes/1136+40)/(1-Math.min(.8,labelWidth/1136))));
  const start=labelLeft+signatureWidth(score)+22;
  for(let bar=0;bar<score.barCount;){
   const count=Math.min(bar===0&&score.hasPickup?5:4,score.barCount-bar);
   const selected=score.bars.slice(bar,bar+count),sum=Math.max(...selected.map(b=>b.minWidth))*count,right=Math.max(RIGHT+labelLeft-LEFT,start+sum),available=right-start;
   let left=start;
   const bars=selected.map(data=>{
    const weights=selected.map(b=>b.isPickup?Math.max(.35,b.duration/score.barBeats):1),width=available*weights[selected.indexOf(data)]/weights.reduce((a,b)=>a+b,0),scoreStart=left+(data.index===0?4:15),scoreEnd=left+width-(data.index===score.barCount-1?24:4);
    const units=data.slots.reduce((n,s)=>n+s.weight+s.pre,0),unit=Math.max(1,scoreEnd-scoreStart)/Math.max(1,units),positions=new Map();let cursor=scoreStart+unit*.38;
    data.slots.forEach(slot=>{cursor+=slot.pre*unit;positions.set(slot.tick,cursor);cursor+=slot.weight*unit;});
    const value={...data,left,right:left+width,positions};left+=width;return value;
   });systems.push({first:bar,bars,start,right,left:labelLeft,width:right+WIDTH-RIGHT});bar+=count;
  }
  return systems;
 }
 function rowLayout(score){
  const rows=[];let top=72;
  score.staff.forEach((staff,index)=>{
   const steps=staff.voices.flatMap(v=>v.flatMap(bar=>bar.flatMap(n=>n.pitches.map(p=>M.step(p,staff.clef)))));
   const above=Math.max(38,(Math.max(8,...steps)-8)*gap/2+22),below=Math.max(30,-Math.min(0,...steps)*gap/2+22);
   if(index){const prev=rows.at(-1);top=prev.top+gap*4+prev.below+above+(staff.id==='piano-lower'?12:26);}
   rows.push({...staff,top,above,below});
  });
  return {rows,height:rows.length?rows.at(-1).top+gap*4+rows.at(-1).below+30:0};
 }
 function Staff({row,score,system}){
  const LEFT=system.left,top=row.top,percussion=row.clef==='percussion',sharp=score.signature.fifths>0;
  const signatureSteps=sharp?[8,5,9,6,3,7,4]:[4,7,3,6,2,5,1];
  return <g data-staff={row.id}>
   {[0,1,2,3,4].map(line=><line key={line} className="studio-score-staff-line" x1={LEFT} x2={system.right} y1={top+line*gap} y2={top+line*gap}/>)}
   <Glyph name={percussion?'unpitchedPercussionClef1':row.clef==='bass'?'fClef':'gClef'} x={LEFT+32} y={percussion?yFor(4,top):yFor(row.clef==='bass'?6:2,top)} size={percussion?gap*4:undefined}/>
   {!percussion&&signatureSteps.slice(0,Math.abs(score.signature.fifths)).map((step,index)=><Glyph key={index} name={sharp?'sharp':'flat'} x={LEFT+52+index*15} y={yFor(step-(row.clef==='bass'?2:0),top)} size={gap*3.4}/>)}
   {(score.isPickup||(system.first===0&&(score.showInitialTimeSignature!==false||!row.id.startsWith('melody'))))&&<g><Glyph name={'timeSig'+score.timeSignature.split('/')[0]} x={system.start-27} y={top+gap} size={gap*4}/><Glyph name={'timeSig'+score.timeSignature.split('/')[1]} x={system.start-27} y={top+gap*3} size={gap*4}/></g>}
   <line x1={LEFT} x2={LEFT} y1={top} y2={top+4*gap} stroke="#111" strokeWidth="1.25"/>
   {system.bars.map(bar=><g key={bar.index}><line x1={bar.right} x2={bar.right} y1={top-(score.finalBarline&&bar.index===score.barCount-1?.5:0)} y2={top+gap*4+(score.finalBarline&&bar.index===score.barCount-1?.5:0)} stroke="#111" strokeWidth={score.finalBarline&&bar.index===score.barCount-1?4:1.35}/>{score.finalBarline&&bar.index===score.barCount-1&&<line x1={bar.right-5} x2={bar.right-5} y1={top} y2={top+gap*4} stroke="#111" strokeWidth="1.4"/>}</g>)}
  </g>;
 }
 function beamGroups(tokens,score){
  const groups=[],pulse=score.compound?6:4;let group=[];
  const flush=()=>{if(group.length>1)groups.push(group);group=[];};
  for(const token of tokens){
   if(token.rest||token.base>.5){flush();continue;}
   const prev=group.at(-1);if(prev&&(prev.tick+prev.ticks!==token.tick||Math.floor(prev.tick/pulse)!==Math.floor(token.tick/pulse)))flush();group.push(token);
  }flush();return groups;
 }
 function restName(token){return token.measureRest?'wholeRest':token.base>=4?'wholeRest':token.base>=2?'halfRest':token.base>=1?'quarterRest':token.base>=.5?'eighthRest':'sixteenthRest';}
 function ledgerSteps(step){const result=[];for(let n=-2;n>=step;n-=2)result.push(n);for(let n=10;n<=step;n+=2)result.push(n);return result;}
 function NoteToken({token,x,row,down,endY,multi,voice}){
  const top=row.top,thickness=gap*CFG.drawing.stemThicknessScale;
  if(token.rest){const dy=multi&&!token.staffSilence?(voice%2?gap:-gap):0;return <g data-score-rest={row.id}><Glyph name={restName(token)} x={token.measureRest?x:x} y={yFor(token.measureRest?6:4,top)+dy} size={gap*4}/>{token.dots>0&&<Glyph name="augmentationDot" x={x+gap} y={yFor(5,top)+dy} size={gap*3.4}/>}</g>;}
  const tones=token.pitches.map(p=>({...p,step:M.step(p,row.clef)})).sort((a,b)=>a.step-b.step),steps=tones.map(p=>p.step),ys=steps.map(s=>yFor(s,top));
  const stemX=x+(down?-stemOffset(row):stemOffset(row)),tip=endY??(down?Math.max(...ys)+gap*3.1:Math.min(...ys)-gap*3.1+(row.clef==='percussion'&&tones.some(p=>p.trackId==='hat'||p.trackId==='openHat')?5:0)),startY=down?Math.min(...ys):Math.max(...ys);
  // Practice Questions uses complete Bravura notes for unbeamed rhythms: the
  // stem and head are one outline, rather than approximating their attachment.
  const integrated=row.clef!=='percussion'&&tones.length===1&&endY===undefined&&token.base<4&&!tones.some(p=>p.head==='x'||p.head==='circleX');
  const fullNote=(token.base>=2?'halfNote':token.base>=1?'quarterNote':token.base>=.5?'eighthNote':'sixteenthNote')+(down?'StemDown':'StemUp');
  let accidentalIndex=0,cluster=0;
  return <g data-score-note="true" data-tick={token.tick} data-pitch-count={tones.length} data-integrated-note={integrated}>
   {tones.map((pitch,index)=>{
    cluster=index>0&&pitch.step-tones[index-1].step===1?cluster+1:0;
    const offset=cluster%2?(down?-gap*1.15:gap*1.15):0,y=yFor(pitch.step,top),head=pitch.head==='circleX'?'noteheadCircleX':pitch.head==='x'?'noteheadXBlack':token.base>=4?'wholeNote':token.base>=2?'noteheadHalf':down?'noteheadBlackStemDown':'noteheadBlackStemUp';
    const a=pitch.accidental,accidental=a===null||a===undefined?null:a===0?'natural':a>0?(a===2?'doubleSharp':'sharp'):(a===-2?'doubleFlat':'flat');
    const accX=x-23-(accidental?accidentalIndex++*12:0);
    return <g key={pitch.midi+':'+index}><title>{pitch.trackId?(M.kit[pitch.trackId]?.name||`MIDI Percussion ${pitch.midi}`):`${pitch.letter}${pitch.alter>0?'♯'.repeat(pitch.alter):'♭'.repeat(-pitch.alter)}${pitch.octave}`}</title>
     {(row.clef!=='percussion'||pitch.trackId==='crash')&&ledgerSteps(pitch.step).map(step=><line key={step} x1={x+offset-gap*1.2} x2={x+offset+gap*1.2} y1={yFor(step,top)} y2={yFor(step,top)} stroke="#111" strokeWidth={gap*CFG.drawing.ledgerLineThicknessScale}/>)}
     {accidental&&<Glyph name={accidental} x={accX} y={y} size={gap*3.4}/>}
     <Glyph name={integrated&&!offset?fullNote:head} x={x+offset} y={y} {...(row.clef==='percussion'?{size:gap*3.75,transform:`translate(${x+offset} ${y}) scale(${pitch.head==='x'?295/290:pitch.head==='circleX'?295/249:1} 1) translate(${-x-offset} ${-y})`}:{})} data-note-symbol={integrated&&!offset?fullNote:head}/>
     {pitch.open&&<circle data-score-open-hi-hat="true" cx={x+offset} cy={Math.min(y-gap*1.4,tip-gap*.8)} r={gap*.3} fill="white" stroke="#111" strokeWidth={gap*.11}/>}
     {token.dots>0&&<Glyph name="augmentationDot" x={x+gap*1.5+Math.max(0,offset)} y={pitch.step%2===0?y-gap/2:y} size={gap*3.4}/>}
    </g>;
   })}
   {token.staccato&&<Glyph name={down?'staccatoBelow':'staccatoAbove'} x={x} y={down?Math.max(...ys)+18:Math.min(...ys)-18} size={gap*3.4}/>}
   {token.base<4&&!integrated&&<line x1={stemX} x2={stemX} y1={startY+(row.clef==='percussion'?(!down&&tones.every(p=>p.head==='x'||p.head==='circleX')&&tones.some(p=>p.trackId==='hat'||p.trackId==='openHat')?-5:0):(down?.5:-.5))} y2={tip} stroke="#111" strokeWidth={thickness}/>}
   {token.base<1&&endY===undefined&&!integrated&&<Glyph data-score-flag="true" name={(token.base<.5?'flag16th':'flag8th')+(down?'Down':'Up')} x={stemX} y={tip} size={gap*4} anchor="start"/>}
  </g>;
 }
 function Voice({voice,row,score,system,index,playing,beat}){
  const multi=row.voices.length>1,forced=row.clef==='percussion'||multi?index%2===1:null,output=[];
  system.bars.forEach((bar,bi)=>{
   const sharedRests=row.clef==='percussion'||row.id==='piano-lower'||row.id.startsWith('midi-');
   const tokens=sharedRests?[...voice[bar.index].filter(token=>!token.rest),...(index===0?M.staffSilences(row.voices,bar.index,bar.barTicks??score.barTicks,score.compound).flatMap(token=>bar.isPickup&&token.measureRest?M.splitSpan(0,bar.barTicks,bar.barTicks+1,score.compound,true).map(chunk=>({...token,...chunk,measureRest:false,staffSilence:true})):({...token,staffSilence:true})):[])].sort((a,b)=>a.tick-b.tick):voice[bar.index],groups=beamGroups(tokens,score),stems=new Map(),groupDirections=new Map();
   groups.forEach(group=>{
    const notes=group.flatMap(n=>n.pitches),down=forced??(notes.filter(p=>M.step(p,row.clef)>=4).length>notes.length/2);
    const stemX=t=>bar.positions.get(t.tick)+(down?-stemOffset(row):stemOffset(row)),ys=t=>t.pitches.map(p=>yFor(M.step(p,row.clef),row.top));
    const edge=t=>down?Math.max(...ys(t)):Math.min(...ys(t)),length=gap*(row.clef==='percussion'?3.75:3.1);
    const x1=stemX(group[0]),x2=stemX(group.at(-1));
    let y1=edge(group[0])+(down?length:-length),y2=edge(group.at(-1))+(down?length:-length);
    const slope=Math.max(-.11,Math.min(.11,(y2-y1)/(x2-x1||1))),centre=(y1+y2)/2;
    y1=centre-slope*(x2-x1)/2;y2=centre+slope*(x2-x1)/2;
    const at=x=>y1+(x-x1)/(x2-x1||1)*(y2-y1);
    let shift=0;
    group.forEach(t=>{const desired=edge(t)+(down?1:-1)*gap*(row.clef==='percussion'?3.5:2.45),delta=desired-at(stemX(t));shift=down?Math.max(shift,delta):Math.min(shift,delta);});
    const hiHatDrop=row.clef==='percussion'&&!down&&notes.some(p=>p.trackId==='hat'||p.trackId==='openHat')?5:0;
    y1+=shift+hiHatDrop;y2+=shift+hiHatDrop;
    group.forEach(t=>{stems.set(t,at(stemX(t)));groupDirections.set(t,down);});
    const thickness=gap*CFG.drawing.beamThicknessScale;
    const cap=gap*CFG.drawing.stemThicknessScale/2;
    const beam=(start,end,offset=0,key='main')=><polygon key={key} data-score-beam="true" points={`${start-cap},${at(start)+offset-thickness/2} ${end+cap},${at(end)+offset-thickness/2} ${end+cap},${at(end)+offset+thickness/2} ${start-cap},${at(start)+offset+thickness/2}`} fill="#111"/>;
    const outputBeams=[beam(x1,x2)];
    for(let i=0;i<group.length;i++){
     if(group[i].base>=.5)continue;
     let end=i;while(end+1<group.length&&group[end+1].base<.5)end++;
     const startX=stemX(group[i]),neighbourX=stemX(group[i===0?1:i-1]);
     // Match Rhythmic Dictation's inward secondary-beam hook for dotted pairs.
     const hookLength=Math.max(gap*.4,Math.min(gap*2.2,Math.abs(neighbourX-startX)*.55)-(i>0?gap*.5:0));
     const endX=end>i?stemX(group[end]):startX+Math.sign(neighbourX-startX)*hookLength;
     outputBeams.push(beam(Math.min(startX,endX),Math.max(startX,endX),(down?-1:1)*(gap*.85-2),'secondary-'+i));i=end;
    }
    output.push(<g key={`beam-${bar.index}-${group[0].tick}`}>{outputBeams}</g>);
   });
   tokens.forEach((token,ti)=>{
    const down=groupDirections.get(token)??forced??(token.pitches.length?token.pitches.reduce((n,p)=>n+M.step(p,row.clef),0)/token.pitches.length>4:false),x=token.measureRest?(bar.left+bar.right)/2:bar.positions.get(token.tick);
    const active=playing&&beat*4>=(bar.beatStart??bar.index*score.barBeats)*4+token.tick&&beat*4<(bar.beatStart??bar.index*score.barBeats)*4+token.tick+token.ticks;
    output.push(<g key={`${bar.index}-${ti}`} className={active?'studio-score-active-note':''}><NoteToken token={token} row={row} x={x} down={down} endY={stems.get(token)} multi={multi&&!token.staffSilence} voice={index}/></g>);
    const next=tokens[ti+1]||voice[bar.index+1]?.[0],nextBar=system.bars[bi+1];
    const tie=(x1,x2,pitch,key)=>{
     const y=yFor(M.step(pitch,row.clef),row.top)+(down?-1:1)*gap*.28,mid=(x1+x2)/2,stretch=Math.max(1.4,Math.min(7.2,Math.abs(x2-x1)/(gap*2)));
     return <text key={key} data-score-tie="true" className="studio-score-glyph" x="0" y="0" fontSize="58" textAnchor="middle" transform={`translate(${mid} ${y}) scale(${stretch} 1)${down?' rotate(180)':''}`}>{G.tie||'\uE1FD'}</text>;
    };
    if(token.tieTo&&!token.rest){const end=next&&next.eventId===token.eventId&&tokens[ti+1]?bar.positions.get(next.tick):nextBar&&next?.eventId===token.eventId?nextBar.positions.get(0):bar.right-8;token.pitches.forEach((p,i)=>output.push(tie(x,end,p,`tie-${bar.index}-${ti}-${i}`)));}
    if(token.tieFrom&&bi===0&&ti===0)token.pitches.forEach((p,i)=>output.push(tie(bar.left+3,x,p,`incoming-${i}`)));
   });
  });return <g data-voice={index}>{output}</g>;
 }
 function ScoreSystemContent({score,system,layout,playing=false,beat=-1,onChange,barNumberOffset=0,selectedBeat=null,onSelectBar}){
  const LEFT=system.left,rows=layout.rows,pianoUpper=rows.find(row=>row.id==='piano-upper'),pianoLower=rows.find(row=>row.id==='piano-lower'),pianoTop=pianoUpper?.top,pianoBottom=pianoLower? pianoLower.top+gap*4:undefined;
  return <svg onClick={onSelectBar?e=>{if(e.target.closest('.studio-score-edit-overlay,foreignObject'))return;const rect=e.currentTarget.getBoundingClientRect(),x=(e.clientX-rect.left)*system.width/rect.width;const bar=system.bars.find(bar=>x>=bar.left&&x<bar.right);if(bar)onSelectBar(bar.beatStart??bar.index*score.barBeats);}:undefined} data-system-first={system.first} className="studio-score-system" style={{'--score-part-size':`${14*system.width/1136}px`}} viewBox={`0 0 ${system.width} ${layout.height}`} role="group" aria-label={`Score bars ${(system.bars.find(b=>!b.isPickup)?.originalIndex??system.first)+barNumberOffset+1} to ${(system.bars.at(-1).originalIndex??system.bars.at(-1).index)+barNumberOffset+1}: ${rows.filter(row=>row.label).map(row=>row.label==='Piano'?'piano grand staff':row.label==='Drums'?'drums':row.label).join(', ')}`}>
   {system.bars.filter(bar=>playing?beat>=(bar.beatStart??bar.index*score.barBeats)&&beat<(bar.beatStart??bar.index*score.barBeats)+(bar.duration??score.barBeats):selectedBeat!==null&&selectedBeat>=(bar.beatStart??bar.index*score.barBeats)&&selectedBeat<(bar.beatStart??bar.index*score.barBeats)+(bar.duration??score.barBeats)).map(bar=><rect key={bar.index} className="studio-score-playing-bar" x={bar.left} y={rows[0].top-4} width={bar.right-bar.left} height={rows.at(-1).top+gap*4-rows[0].top+8} rx="4" fill="#dbeafe" fillOpacity=".55"/>)}
   {onSelectBar&&system.bars.map(bar=><rect key={'select-'+bar.index} className="studio-score-bar-target" role="button" tabIndex="0" aria-label={bar.isPickup?'Select anacrusis for playback':`Select bar ${(bar.originalIndex??bar.index)+barNumberOffset+1} for playback`} aria-pressed={!playing&&selectedBeat===(bar.beatStart??bar.index*score.barBeats)} x={bar.left} y={rows[0].top-4} width={bar.right-bar.left} height={rows.at(-1).top+gap*4-rows[0].top+8} fill="transparent" style={{cursor:'pointer'}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectBar(bar.beatStart??bar.index*score.barBeats);}}}/>)}
   {rows.map(row=><g key={row.id}><Staff row={row} score={score} system={system}/>{(row.label||onChange&&row.id!=='piano-lower')&&<ScoreEditable value={row.label} label={`Instrument name: ${row.id==='piano-upper'?'Piano':row.id==='drums'?'Drums':row.label||'Melody'}`} x={10} y={row.id==='piano-upper'?(pianoTop+pianoBottom)/2:row.top+gap*2.6} fontSize={14*system.width/1136} onCommit={onChange?value=>onChange(current=>({...current,scoreInstrumentNames:{...current.scoreInstrumentNames,[row.id]:value}}),false):null}/>}{row.voices.map((voice,index)=><Voice key={index} voice={voice} row={row} score={score} system={system} index={index} playing={playing} beat={beat}/>)}</g>)}
   <line data-system-start="true" x1={LEFT} x2={LEFT} y1={rows[0].top} y2={rows.at(-1).top+gap*4} stroke="#111" strokeWidth="1.25"/>
   {pianoUpper&&pianoLower&&<Brace x={LEFT-22} y={pianoTop} height={pianoBottom-pianoTop}/>}
   {pianoUpper&&pianoLower&&[LEFT,...system.bars.filter(b=>(!score.finalBarline||b.index!==score.barCount-1)).map(b=>b.right)].map((x,i)=><line key={i} x1={x} x2={x} y1={pianoTop} y2={pianoBottom} stroke="#111" strokeWidth="1.25"/>)}
   {pianoUpper&&pianoLower&&system.bars.filter(bar=>score.finalBarline&&bar.index===score.barCount-1).map(bar=><g key={bar.index} data-piano-final-barline="true"><line x1={bar.right} x2={bar.right} y1={pianoTop-.5} y2={pianoBottom+.5} stroke="#111" strokeWidth="4"/><line x1={bar.right-5} x2={bar.right-5} y1={pianoTop} y2={pianoBottom} stroke="#111" strokeWidth="1.4"/></g>)}
   {system.bars.map(bar=><g key={bar.index}><text x={bar.left} y={rows[0].top-52} className="studio-score-bar-number">{bar.isPickup?'':(bar.originalIndex??bar.index)+barNumberOffset+1}</text>{bar.chords.filter(chord=>chord.symbol!=='-').map((chord,i)=><ScoreEditable key={i} box frameWidth={system.width} value={chord.symbol} label={`Chord symbol, bar ${(bar.originalIndex??bar.index)+barNumberOffset+1}, beat ${chord.tick/4+1}`} x={bar.positions.get(chord.tick)??bar.left+24} y={rows[0].top-28.5} onCommit={onChange?value=>{window.MLH.ChordGenerator.parse(value);onChange(current=>M.editChord(current,bar.originalIndex??bar.index,chord.tick,value));}:null}/>)}</g>)}
  </svg>;
 }
 const displayOptions=[['title','Title'],['composer','Composer'],['tempo','Tempo'],['chords','Chord Symbols'],['melody','Melody'],['piano','Piano'],['drums','Drums']];
 const displayFor=project=>Object.fromEntries(displayOptions.map(([key])=>[key,project.scoreDisplay?.[key]!==false]));
 const ScoreSystem=React.memo(ScoreSystemContent,(a,b)=>a.score===b.score&&a.system===b.system&&a.layout===b.layout&&a.playing===b.playing&&a.selectedBeat===b.selectedBeat&&a.barNumberOffset===b.barNumberOffset&&!!a.onSelectBar===!!b.onSelectBar&&!!a.onChange===!!b.onChange&&(!b.playing||Math.floor(a.beat*4)===Math.floor(b.beat*4)));
 function CompositionScoreMenu({project,onChange}){
  const [open,setOpen]=useState(false),anchor=useRef(null),display=displayFor(project);
  useEffect(()=>{
   if(!open)return;
   const dismiss=event=>{if(!anchor.current?.contains(event.target))setOpen(false);};
   const escape=event=>{
    if(event.key!=='Escape'||event.defaultPrevented||event.isComposing)return;
    event.preventDefault();
    setOpen(false);
    anchor.current?.querySelector('button[aria-expanded]')?.focus({preventScroll:true});
   };
   document.addEventListener('keydown',escape);
   window.addEventListener('pointerdown',dismiss);
   window.addEventListener('focusin',dismiss);
   return ()=>{
    document.removeEventListener('keydown',escape);
    window.removeEventListener('pointerdown',dismiss);
    window.removeEventListener('focusin',dismiss);
   };
  },[open]);
  return <div className="studio-score-menu-anchor" ref={anchor}><button type="button" aria-expanded={open} aria-controls="studio-score-customise-menu" onClick={()=>setOpen(value=>!value)}><img src="ui-icons/customise.svg" width="20" height="20" alt="" aria-hidden="true"/>Customise</button>{open&&<div className="studio-score-customise-menu" id="studio-score-customise-menu" role="group" aria-label="Score display options"><h3>Customise</h3><div><window.MLH.MenuSubheading>Show</window.MLH.MenuSubheading></div>{displayOptions.map(([key,label])=><button key={key} type="button" className="hub-toggle-row" role="switch" aria-checked={display[key]} onClick={()=>onChange({scoreDisplay:{...display,[key]:!display[key]}})}><span className="hub-toggle-label">{label}</span><span className={`hub-toggle-track ${display[key]?'is-on':''}`} aria-hidden="true"><span className="hub-toggle-thumb"/></span></button>)}</div>}</div>;
 }
 function CompositionScore({project,onChange,playing=false,beat=-1,showHeading=true,barNumberOffset=0,finalBarline=true,selectedBeat=null,onSelectBar}){
  const display=displayFor(project);
  const score=useMemo(()=>{
   let full=M.build(project);
   if(project.upbeatBeats){
    const pickup=M.build(project,undefined,{pickup:true,allStaves:true}),normalBars=full.bars;
    const staff=full.staff.map(row=>{const first=pickup.staff.find(r=>r.id===row.id);return {...row,voices:Array.from({length:Math.max(row.voices.length,first?.voices.length||0)},(_,i)=>[first?.voices[i]?.[0]||[],...(row.voices[i]||normalBars.map(()=>[]))])};});
    full={...full,hasPickup:true,showInitialTimeSignature:true,staff,barCount:full.barCount+1,bars:[{...pickup.bars[0],index:0,isPickup:true,beatStart:-project.upbeatBeats,duration:project.upbeatBeats,barTicks:pickup.barTicks},...normalBars.map(bar=>({...bar,index:bar.index+1,originalIndex:bar.index,beatStart:bar.index*full.barBeats,duration:full.barBeats}))]};
   }
   const staff=full.staff.filter(row=>row.id.startsWith('melody')?display.melody:row.id==='drums'?display.drums:display.piano);
   const bars=full.bars.map(bar=>{const slots=M.spacingSlots(staff,bar.index,bar.barTicks??full.barTicks);return {...bar,slots,minWidth:Math.max(slots.reduce((n,s)=>n+s.min,0)+48,...(display.chords?bar.chords:[]).map((chord,index)=>{const next=bar.chords[index+1]?.tick??full.barTicks;return (textWidth(chord.symbol)+32)*full.barTicks/(next-chord.tick)+48;})),chords:display.chords?bar.chords:[]};});
   return {...full,staff,bars,finalBarline};
  },[project,finalBarline]),systems=useMemo(()=>makeSystems(score),[score]),layout=useMemo(()=>rowLayout(score),[score]);
  const paper=useRef(null),activeSystem=playing?(systems.find(system=>system.bars.some(bar=>beat>=(bar.beatStart??bar.index*score.barBeats)&&beat<(bar.beatStart??bar.index*score.barBeats)+(bar.duration??score.barBeats)))?.first??0):-2;
  useEffect(()=>{
   if(!playing)return;
   const system=paper.current?.querySelector(`[data-system-first="${activeSystem}"]`),dialog=paper.current?.closest('.studio-score-dialog');
   if(!system||!dialog)return;
   const toolbar=dialog.querySelector('.studio-score-dialog-toolbar'),offset=(toolbar?.getBoundingClientRect().height||0)+16;
   dialog.scrollTop=Math.max(0,system.getBoundingClientRect().top-dialog.getBoundingClientRect().top+dialog.scrollTop-offset);
  },[playing,activeSystem,layout.height]);
  const pulse = score.compound ? 1.5 : 1, displayTempo = score.pulseTempo;
  return <div ref={paper} className="studio-score" role="document" aria-label="Arrangement score">{showHeading&&(display.title||display.composer||display.tempo)&&<header className="studio-score-heading">{display.title&&<input className="studio-score-title" aria-label="Score title" readOnly={!onChange} value={['My progression','Title'].includes(project.title)?'':project.title||''} placeholder="Title" maxLength="120" onChange={e=>onChange?.({title:e.target.value})}/>} {display.composer&&<input className="studio-score-composer" aria-label="Composer" readOnly={!onChange} value={project.composer||''} placeholder="Composer" maxLength="120" onChange={e=>onChange?.({composer:e.target.value})}/>} {display.tempo&&<p className="studio-score-tempo">{pulse===1.5?"♩.":"♩"} = {onChange?<ScoreTempo value={displayTempo} pulse={pulse} onCommit={tempo=>onChange({tempo:tempo*pulse})}/>:<span>{displayTempo}</span>}{score.swing&&pulse===1?' · Swing':''}</p>}</header>}{score.staff.length?systems.map(system=><ScoreSystem key={system.first} score={score} system={system} layout={layout} playing={playing} beat={beat} selectedBeat={selectedBeat} onSelectBar={onSelectBar} onChange={onChange} barNumberOffset={barNumberOffset}/>):<p className="studio-score-empty">Choose a part in Customise to show it on the score.</p>}</div>;
 }
 function ScoreToolbar({playing,loading,onPlay,onClose,source,error,onError,children}){
  const [exporting,setExporting]=useState(false);
  async function savePdf(){
   if(exporting)return;
   setExporting(true);
   onError('');
   try{await window.MLH.downloadCompositionScore(source());}
   catch(err){onError(err.message||'The score could not be saved. Please try again.');}
   finally{setExporting(false);}
  }
  return <>
   <div className="studio-score-dialog-toolbar">
    <div className="row studio-score-actions">
     <button type="button" className="primary" onClick={onPlay}>
      {loading?'Cancel':<><span className={`hub-playback-glyph ${playing?'is-stop':'is-play'}`} aria-hidden="true"></span><span>{playing?'Stop':'Play'}</span></>}
     </button>
     <button type="button" onClick={savePdf} disabled={exporting} aria-busy={exporting}>
      <img src="ui-icons/download.svg" width="20" height="20" alt="" aria-hidden="true"/>Download PDF
     </button>
     {children}
    </div>
    <h2>View Score</h2>
    <button type="button" className="dialog-close" aria-label="Close" title="Close" autoFocus onClick={onClose}>×</button>
   </div>
   {error&&<p role="alert" className="toast error">{error}</p>}
  </>;
 }
 window.MLH.CompositionScoreToolbar=ScoreToolbar;
 window.MLH.CompositionScore=CompositionScore;
 window.MLH.CompositionScoreMenu=CompositionScoreMenu;
})();
