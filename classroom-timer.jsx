const {useState, useEffect, useRef} = React;
const CT = window.ClassroomTimerCore;
const STORAGE = 'mlh:classroom-timer:v1';
const DEFAULT_OPTIONS = {milliseconds:false, autoRestart:false};
const ALARM_VOLUME = 100;
const EXTRA_MINUTES = [1,3,5];
function loadTimers() {
  const sharedSetup = window.MLH.profileInitial('timerSetup', []);
  if (sharedSetup.length) {
    const timers = sharedSetup.filter(setup => setup && typeof setup === 'object').slice(0, 24).map((setup, index) => {
      let timer = CT.create(`timer-${index + 1}`, String(setup.label || `Timer ${index + 1}`).slice(0, 60), setup.sound);
      timer = CT.action(timer, 'duration', Date.now(), setup.duration);
      if (setup.mode === 'stopwatch') timer = CT.action(timer, 'mode', Date.now(), 'stopwatch');
      return { ...timer, alarmMode: setup.alarmMode === 'alert' ? 'alert' : 'continuous' };
    });
    return { timers, options: { ...DEFAULT_OPTIONS } };
  }
  try {
    const saved=JSON.parse(localStorage.getItem(STORAGE));
    const options={milliseconds:Boolean(saved?.options?.milliseconds),autoRestart:Boolean(saved?.options?.autoRestart)};
    return {timers:CT.restore(saved?.timers,Date.now(),options.autoRestart),options};
  } catch { return {timers:[CT.create('timer-1','Timer 1')],options:{...DEFAULT_OPTIONS}}; }
}
function SmallGlyph({kind}) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind==='plus'?<path d="M12 5v14M5 12h14"/>:kind==='close'?<path d="m6 6 12 12M6 18 18 6"/>:kind==='pause'?<><path d="M8 5v14M16 5v14" strokeWidth="4"/></>:kind==='sound'?<><path d="M11 4 6 8H3v8h3l5 4zM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/></>:null}
  </svg>;
}

// One audio context is unlocked by a user gesture and shared by every alarm.
class TimerAlarms {
  constructor(onError,onAlertEnd=()=>{}) { this.ctx=null; this.active=new Map(); this.onError=onError; this.onAlertEnd=onAlertEnd; }
  async unlock(quiet=false) {
    try {
      if(this.ctx?.state==='running'){this.onError('');return true;}
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio) throw Error('Alarm audio is unavailable in this browser.');
      if(!this.ctx||this.ctx.state==='closed') this.ctx=new Audio();
      await this.ctx.resume();
      if(this.ctx.state!=='running') throw Error('Alarm audio could not start. Try Start again.');
      for(const active of this.active.values())if(!active.bus)active.bus=this.play(active.sound,active.volume);
      this.onError('');
      return true;
    } catch(error) { if(!quiet)this.onError(error.message);return false; }
  }
  play(sound,volume) {
    if(sound==='silent'||!volume||this.ctx?.state!=='running') return null;
    const ctx=this.ctx, bus=ctx.createGain(),start=ctx.currentTime+.015;
    bus.gain.value=volume/100*.24;bus.connect((globalThis.MLH?.audioOutput?.(ctx) || ctx.destination));
    const notes={chime:[[784,0,.7],[988,.24,.7],[1175,.48,1]],bell:[[660,0,1.6],[1320,0,.9],[1980,0,.35]],digital:[[880,0,.12],[880,.2,.12],[880,.4,.12],[1100,.7,.25]],marimba:[[523,0,.35],[659,.18,.35],[784,.36,.55],[1047,.54,.65]]}[sound]||[];
    let end=start;
    notes.forEach(([frequency,offset,duration])=>{
      const oscillator=ctx.createOscillator(),gain=ctx.createGain(),at=start+offset;
      oscillator.type=sound==='digital'?'square':sound==='marimba'?'triangle':'sine';
      oscillator.frequency.value=frequency;
      gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(sound==='digital'?.35:.8,at+.008);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
      oscillator.connect(gain);gain.connect(bus);oscillator.start(at);oscillator.stop(at+duration+.03);
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};end=Math.max(end,at+duration);
    });
    setTimeout(()=>{try{bus.disconnect();}catch{}},Math.max(0,(end-ctx.currentTime+.1)*1000));
    return bus;
  }
  stop(id) { const active=this.active.get(id);if(active){clearInterval(active.interval);clearTimeout(active.timeout);window.MLH.releaseAudioGain(active.bus);this.active.delete(id);} }
  sync(timers,volume,now=Date.now()) {
    const finished=new Set(timers.filter(t=>(t.status==='finished'&&!t.acknowledged||t.alarmMode==='alert'&&t.alertUntil>now)&&t.sound!=='silent'&&volume>0).map(t=>t.id));
    for(const id of this.active.keys()) if(!finished.has(id)) this.stop(id);
    timers.filter(t=>finished.has(t.id)).forEach(timer=>{
      const signature=`${timer.sound}:${volume}:${timer.alarmMode}:${timer.alarmCycle||0}`;
      if(this.active.get(timer.id)?.signature===signature) return;
      this.stop(timer.id);
      const active={signature,sound:timer.sound,volume,bus:this.play(timer.sound,volume),interval:null,timeout:null};
      active.interval=setInterval(()=>{window.MLH.releaseAudioGain(active.bus);active.bus=this.play(timer.sound,volume);},2500);
      if(timer.alarmMode==='alert')active.timeout=setTimeout(()=>{this.stop(timer.id);this.onAlertEnd(timer.id);},timer.alertUntil?Math.max(0,timer.alertUntil-now):5000);
      this.active.set(timer.id,active);
    });
  }
  close() {
    for(const id of this.active.keys())this.stop(id);
    if(this.ctx) (globalThis.MLH?.closeAudioContext?.(this.ctx) || this.ctx.close()).catch(()=>{});
  }
}

function TimerCard({timer,now,options,dispatch,patch,remove,canRemove,preview}) {
  const [settings,setSettings]=useState(false),menu=useRef(null);
  window.MLH.useClickOutside([menu],[()=>setSettings(false)]);
  useEffect(()=>{if(!settings)return;const close=e=>{if(e.key==='Escape')setSettings(false);};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[settings]);
  const value=CT.valueAt(timer,now),isTimer=timer.mode==='timer',editing=isTimer&&timer.status==='idle';
  const fraction=isTimer?Math.min(1,value/Math.max(1,timer.duration)):(value%60000)/60000;
  const angle=fraction*Math.PI*2-Math.PI/2;
  const parts=[Math.floor(timer.duration/60000),Math.floor(timer.duration/1000)%60];
  const limits=[Math.floor(CT.MAX_DURATION/60000),59];
  const title=timer.label.trim()||(isTimer?'Timer':'Stopwatch');
  const readout=CT.format(value,options.milliseconds,isTimer);
  const precise=readout.length>5;
  const alarmMenuId=`alarm-menu-${timer.id}`;
  const completionMessage=timer.status==='finished'&&!timer.acknowledged?`${title} finished`:timer.alarmMode==='alert'&&timer.alertUntil>now?`${title} finished and restarted`:'';
  function duration(index,input){
    const updated=[...parts];
    updated[index]=Math.max(0,Math.min(limits[index],Math.floor(Number(input)||0)));
    dispatch(timer.id,'duration',updated[0]*60000+updated[1]*1000);
  }
  return <section className={`ct-card ${timer.status==='finished'?'ct-finished':''}`} aria-label={title}>
    <div className="ct-card-head">
      <input className="ct-name" aria-label={`Label for ${timer.id}`} maxLength="60" value={timer.label} onChange={e=>patch(timer.id,{label:e.target.value})}/>
      {canRemove&&<button className="ct-button ct-icon-button" aria-label={`Remove ${title}`} onClick={()=>remove(timer.id)}><SmallGlyph kind="close"/></button>}
    </div>
    <div className="ct-mode-row">
    <div className="ct-mode" role="group" aria-label={`Mode for ${title}`}>
      {['timer','stopwatch'].map(mode=><button key={mode} aria-pressed={timer.mode===mode} onClick={()=>{if(mode!==timer.mode)dispatch(timer.id,'mode',mode);}}>{mode==='timer'?'Timer':'Stopwatch'}</button>)}
    </div>
      {isTimer&&<div className="hub-menu-anchor relative" ref={menu}>
        <button className="ct-button ct-alarm-button" aria-label={`Alarm for ${title}`} title="Alarm sound" aria-expanded={settings} aria-controls={alarmMenuId} aria-haspopup="true" data-menu-trigger onClick={()=>setSettings(v=>!v)}><SmallGlyph kind="sound"/></button>
        {settings&&<window.MLH.MenuPanel id={alarmMenuId} title="Alarm" variant="customise" dataMenuPanel>
          <div className="ct-setting ct-alarm-setting"><label htmlFor={`sound-${timer.id}`}>Sound</label><div className="ct-sound-row"><select id={`sound-${timer.id}`} value={timer.sound} onChange={e=>patch(timer.id,{sound:e.target.value})}>{Object.entries(CT.sounds).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><button className="ct-button ct-icon-button" aria-label={`Preview ${timer.sound} alarm`} disabled={timer.sound==='silent'} onClick={()=>preview(timer.sound)}><span className="hub-playback-glyph is-play" aria-hidden="true"></span></button></div></div>
          <div className="ct-setting ct-alarm-setting"><label htmlFor={`alarm-mode-${timer.id}`}>Mode</label><select id={`alarm-mode-${timer.id}`} value={options.autoRestart?'alert':timer.alarmMode} disabled={options.autoRestart} title={options.autoRestart?'Alert mode is required while automatic restart is on':undefined} onChange={e=>patch(timer.id,{alarmMode:e.target.value})}><option value="continuous">Continuous</option><option value="alert">Alert (5 seconds)</option></select></div>
        </window.MLH.MenuPanel>}
      </div>}
    </div>
    <span className="ct-sr-only" role="status" aria-live="polite" aria-atomic="true">{completionMessage}</span>
    <div className="ct-dial">
      <svg viewBox="0 0 300 300" aria-hidden="true">
        <circle cx="150" cy="150" r="140" fill="white" stroke="#e7e5e4"/>
        <g className="ct-ring-art">
        <circle className="ct-dial-track" cx="150" cy="150" r="133" fill="none" strokeWidth="7"/>
        <circle className="ct-progress" cx="150" cy="150" r="133" fill="none" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${fraction*835.664} 835.664`} transform="rotate(-90 150 150)"/>
        {Array.from({length:12},(_,i)=><line key={i} className="ct-tick" x1="150" x2="150" y1="27" y2="36" transform={`rotate(${i*30} 150 150)`}/>)}
        <circle cx={150+133*Math.cos(angle)} cy={150+133*Math.sin(angle)} r="5" fill="#111" stroke="white" strokeWidth="2"/>
        </g>
        <g className="ct-pie-art">
          <circle cx="150" cy="150" r="133" fill="#f0eeec"/>
          <circle className="ct-pie-progress" cx="150" cy="150" r="66.5" fill="none" strokeWidth="133" pathLength="1" strokeDasharray={`${fraction} 1`} transform="rotate(-90 150 150)"/>
        </g>
      </svg>
      <div className="ct-readout">
        {editing?<div className="ct-duration">{['Minutes','Seconds'].map((label,i)=><React.Fragment key={label}>{i>0&&<span aria-hidden="true">:</span>}<label><input className={parts[i]>=100?'ct-duration-wide':undefined} type="number" min="0" max={limits[i]} aria-label={`${label} for ${title}`} value={String(parts[i]).padStart(2,'0')} onFocus={e=>e.target.select()} onChange={e=>duration(i,e.target.value)}/>{label}</label></React.Fragment>)}</div>
          :<output role="timer" aria-live="off" className={`ct-time ${precise?'ct-precise':''}`} aria-label={`${title}: ${readout}`}>{readout}</output>}
        <div className="ct-status" role="status">{timer.status==='paused'?'Paused':timer.status==='running'?(isTimer?'Remaining':'Elapsed'):''}</div>
      </div>
    </div>
    <div className="ct-extras">{isTimer&&EXTRA_MINUTES.map(minutes=><button key={minutes} className="ct-button" onClick={()=>dispatch(timer.id,'add',minutes*60000)} title={`Add ${minutes} ${minutes===1?'minute':'minutes'}`} aria-label={`+${minutes} ${minutes===1?'min':'mins'} to ${title}`}>+{minutes}<span className="ct-extra-unit"> {minutes===1?'min':'mins'}</span></button>)}</div>
    <div className="ct-actions">
      <button className="ct-button ct-reset" aria-label={`Reset ${title}`} title="Reset" onClick={()=>dispatch(timer.id,'reset')}><img src="./ui-icons/restart.svg" alt=""/></button>
      <button className="ct-button ct-primary" disabled={editing&&timer.duration===0} onClick={()=>dispatch(timer.id,timer.status==='running'?'pause':timer.status==='finished'&&!timer.acknowledged?'dismiss':'start')}>
        {timer.status==='running'&&<SmallGlyph kind="pause"/>}
        {timer.status==='running'?'Pause':timer.status==='finished'&&!timer.acknowledged?'Dismiss':timer.status==='paused'?'Resume':'Start'}
      </button>
    </div>
  </section>;
}

function ClassroomTimerApp(){
  const [initial]=useState(loadTimers),[timers,setTimers]=useState(initial.timers),[options,setOptions]=window.MLH.useProfileState("options", initial.options);
  const [now,setNow]=useState(Date.now),[customise,setCustomise]=useState(false),[error,setError]=useState('');
  const menu=useRef(null),timersRef=useRef(timers),optionsRef=useRef(options),lastAnimationRef=useRef(0),alarms=useRef(null),previewBus=useRef(null);
  if(!alarms.current)alarms.current=new TimerAlarms(setError,id=>setTimers(list=>list.map(t=>t.id===id?{...t,alertUntil:0,...(t.status==='finished'&&t.alarmMode==='alert'?{acknowledged:true}:{})}:t)));
  timersRef.current=timers;
  optionsRef.current=options;
  window.MLH.useClickOutside([menu],[()=>setCustomise(false)]);
  function patch(id,values){setTimers(list=>list.map(t=>t.id===id?{...t,...values,...(optionsRef.current.autoRestart?{alarmMode:'alert'}:{})}:t));}
  function dispatch(id,type,amount){
    const target=timersRef.current.find(t=>t.id===id);
    if((type==='start'||type==='add')&&target?.mode==='timer'&&target.sound!=='silent')void prepareAlarmAudio();
    if(type!=='start')alarms.current.stop(id);
    const time=Date.now();setNow(time);setTimers(list=>list.map(t=>t.id===id?CT.action(t,type,time,amount,optionsRef.current.autoRestart):t));
  }
  function remove(id){alarms.current.stop(id);setTimers(list=>list.filter(t=>t.id!==id));}
  async function prepareAlarmAudio(){await alarms.current.unlock();}
  async function preview(sound){await prepareAlarmAudio();previewBus.current?.disconnect();previewBus.current=alarms.current.play(sound,ALARM_VOLUME);}
  function tick(){
    if(!timersRef.current.some(t=>t.status==='running'))return;
    const time=Date.now();
    if(timersRef.current.some(t=>CT.advance(t,time,optionsRef.current.autoRestart)!==t))setTimers(list=>list.map(t=>CT.advance(t,time,optionsRef.current.autoRestart)));
    setNow(time);
  }
  useEffect(()=>{
    const prepare=()=>{if(alarms.current.ctx?.state!=='running')void alarms.current.unlock(true);};
    // Only a restored countdown may need to sound before the first interaction.
    if (timersRef.current.some(timer => timer.mode === 'timer' && timer.sound !== 'silent' &&
      (timer.status === 'running' || timer.status === 'finished' && !timer.acknowledged))) prepare();
    const events=['pointerdown','pointerup','keydown'];
    events.forEach(event=>document.addEventListener(event,prepare));
    return()=>events.forEach(event=>document.removeEventListener(event,prepare));
  },[]);
  useEffect(()=>{
    try{localStorage.setItem(STORAGE,JSON.stringify({timers,options}));}catch{}
    alarms.current.sync(timers,ALARM_VOLUME);
  },[timers,options]);
  useEffect(()=>{
    const interval=setInterval(()=>{if(document.hidden||Date.now()-lastAnimationRef.current>250)tick();},100);
    const visible=()=>{tick();};document.addEventListener('visibilitychange',visible);
    return()=>{clearInterval(interval);document.removeEventListener('visibilitychange',visible);alarms.current.close();};
  },[]);
  useEffect(()=>{
    let frame,last=0;
    const draw=time=>{if(time-last>=30&&timersRef.current.some(t=>t.status==='running')){lastAnimationRef.current=Date.now();tick();last=time;}frame=requestAnimationFrame(draw);};
    frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
  },[]);
  useEffect(()=>{const close=e=>{if(e.key==='Escape')setCustomise(false);};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[]);
  function option(values){setOptions(current=>({...current,...values}));if(values.autoRestart)setTimers(list=>list.map(t=>({...t,alarmMode:'alert'})));}
  return <div className={window.MLH.shell.pageShellClass}>
    <window.MLH.AppHeader profileState={{ options, timerSetup: timers.map(({ label, mode, duration, sound, alarmMode }) => ({ label, mode, duration, sound, alarmMode })) }} icon="./app-icons/classroom-timer-icon.svg?v=20261102-app-tile" title="Classroom Timer" subtitle="Keep classroom activities on track with timers and stopwatches." profileUsesSharedSettings={false} profileShowLabel={false}/>
    <div className={window.MLH.shell.pageContentClass}><main className={window.MLH.shell.mainShellClass}>
      <window.MLH.AppToolbar left={<div className="hub-menu-anchor relative" ref={menu}>
        <window.MLH.CustomiseButton icon={<img src="./ui-icons/customise.svg" alt="" className="h-[26px] w-[26px]"/>} onClick={()=>setCustomise(v=>!v)} dataMenuTrigger expanded={customise} ariaControls="classroom-timer-customise-menu"/>
        {customise&&<window.MLH.MenuPanel id="classroom-timer-customise-menu" title="Customise" variant="customise" dataMenuPanel>
          <window.MLH.MenuToggleRow profileKey="" showGlyph={false} label="Show Milliseconds" checked={options.milliseconds} onChange={()=>option({milliseconds:!options.milliseconds})}/>
          <window.MLH.MenuToggleRow profileKey="" showGlyph={false} label="Restart Automatically" checked={options.autoRestart} onChange={()=>option({autoRestart:!options.autoRestart})}/>
        </window.MLH.MenuPanel>}
      </div>} right={<button className="ct-button" disabled={timers.length>=24} onClick={()=>setTimers(list=>{let n=1;while(list.some(t=>t.id===`timer-${n}`))n++;const timer=CT.create(`timer-${n}`,`Timer ${n}`);return [...list,{...timer,...(optionsRef.current.autoRestart?{alarmMode:'alert'}:{})}];})}><SmallGlyph kind="plus"/>Add Timer</button>}/>
      <div className="ct-stage"><div className={`ct-grid ${timers.length===1?'ct-single':''} ${timers.length>2?'ct-compact':''} ${timers.length>6?'ct-packed':''}`} style={{'--ct-columns':Math.ceil(timers.length/6)}}>
        {timers.map(timer=><TimerCard key={timer.id} timer={timer} now={now} options={options} dispatch={dispatch} patch={patch} remove={remove} canRemove={timers.length>1} preview={preview}/>)}
      </div>{error&&<p className="ct-error" role="alert">{error}</p>}</div>
    </main></div>
  </div>;
}
ReactDOM.createRoot(document.getElementById('root')).render(<ClassroomTimerApp/>);
