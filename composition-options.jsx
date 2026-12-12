(function(){
  // File actions unmount their menu before React opens the dialog. Remember
  // the permanent trigger on the editor, including clicks in portalled menus.
  function useStudioDialog(modal,onDismiss){
    const opener=React.useRef(null),dismiss=React.useRef(onDismiss);
    dismiss.current=onDismiss;
    React.useEffect(()=>{
      if(!modal)return;
      const dialog=document.querySelector('.cg .dialog[role="dialog"]');
      if(!dialog)return;
      const previous=opener.current||document.activeElement;
      if(!dialog.contains(document.activeElement)){
        dialog.querySelector('button:enabled,input:enabled:not([hidden]),select:enabled')?.focus({preventScroll:true});
      }
      const key=event=>{
        if(event.defaultPrevented||event.isComposing)return;
        if(event.key==='Escape'){
          event.preventDefault();
          dismiss.current();
        }else if(event.key==='Tab')window.MLH.cycleDialogFocus(event,dialog);
      };
      // A score has a sticky toolbar and HTML inputs inside SVG. WebKit can
      // focus these without scrolling them into the visible part of the score.
      const toolbar=dialog.querySelector('.studio-score-dialog-toolbar');
      let scrollFrame;
      const revealField=event=>{
        const field=event.target;
        if(!field.matches('input,textarea,select')||toolbar.contains(field))return;
        window.cancelAnimationFrame(scrollFrame);
        scrollFrame=window.requestAnimationFrame(()=>{
          if(document.activeElement!==field)return;
          const area=dialog.getBoundingClientRect(),box=field.getBoundingClientRect();
          const scale=area.height/dialog.offsetHeight;
          if(!scale)return;
          const top=toolbar.getBoundingClientRect().bottom+6*scale,bottom=area.bottom-6*scale;
          if(box.top<top)dialog.scrollTop+=(box.top-top)/scale;
          else if(box.bottom>bottom)dialog.scrollTop+=(box.bottom-bottom)/scale;
        });
      };
      if(toolbar)dialog.addEventListener('focusin',revealField);
      window.addEventListener('keydown',key);
      return ()=>{
        window.cancelAnimationFrame(scrollFrame);
        dialog.removeEventListener('focusin',revealField);
        window.removeEventListener('keydown',key);
        if(!document.querySelector('.cg .dialog[role="dialog"]')){
          if(previous?.isConnected)previous.focus({preventScroll:true});
          opener.current=null;
        }
      };
    },[modal]);
    return event=>{
      if(modal)return;
      opener.current=event.target.closest('.studio-dropdown')
        ? event.currentTarget.querySelector('.studio-menu-buttons [data-menu-trigger][aria-expanded="true"]')
        : event.target.closest('button,[role="button"],input,select');
    };
  }
  function CompositionOptions({title,actions,children}){
    return <div className="composition-options">
      <div className="toolbar composition-options-header">
        <div className="composition-options-content composition-instrument-toolbar" role="group" aria-label={`${title} settings`}>{children}</div>
        <div className="row composition-heading-actions">{actions}</div>
      </div>
    </div>;
  }
  function studioMidiTitle(value){
    return value.trim().replace(/\.midi?$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').trim();
  }
  function StudioFileMenuContent({onReset,onOpen,onScore,onDownload,onPlan,onAudio}){return (<div id="studio-file-menu" role="group" aria-label="File"><><div className="file-actions"><button className="hub-toggle-row studio-file-action" onClick={onReset}><img src="ui-icons/restart.svg" alt=""/><span className="hub-toggle-label">Reset</span></button><button className="hub-toggle-row studio-file-action" onClick={onOpen}><img src="ui-icons/download.svg" alt="" style={{transform:'rotate(180deg)'}}/><span className="hub-toggle-label">Import</span></button><button className="hub-toggle-row studio-file-action" onClick={onScore}><svg className="studio-score-menu-icon" width="22" height="22" viewBox="0 0 32 36" aria-hidden="true"><g stroke="currentColor" strokeWidth="1">{[10,14,18,22,26].map(y=><line key={y} x1="1" x2="31" y1={y} y2={y}/>)}</g><text x="8" y="22" transform="translate(0 -1.63636)" fontFamily="Bravura" style={{fontSize:24}} fill="currentColor">{window.BRAVURA_SYMBOLS.gClef}</text></svg><span className="hub-toggle-label">View Score</span></button><button className="hub-toggle-row studio-file-action studio-download-action" onClick={onDownload}><img src="ui-icons/download.svg" alt=""/><span className="hub-toggle-label">Download MIDI</span></button><button className="hub-toggle-row studio-file-action studio-download-action" onClick={onAudio}><img src="ui-icons/audio-svgrepo-com.svg" alt="" style={{transform:'scale(1.2)'}}/><span className="hub-toggle-label">Download Audio</span></button></div><p className="muted file-note">Your session is saved automatically in this browser.</p></></div>);}
  function StudioCustomiseFields({project,names,tempoDraft,onTempoChange,onTempoCommit,onTap,onKeyChange,onMetreChange,onBarsChange,onSwingChange,onTemplateChange,mixed={},children}){const CG=window.MLH.ChordGenerator,pulse=CG.metrePulse(project.timeSignature);return (<div id="studio-customise-menu" role="group" aria-label="Customise"><div className="composition-settings">
 <div className="settings-body"><div className="song-settings-card"><label className="hub-toggle-row studio-menu-setting"><span className="hub-toggle-label"><span className="studio-key-accidentals" aria-hidden="true"><img src="ui-icons/sharp.svg" alt=""/><img src="ui-icons/flat.svg" alt=""/></span>Key</span><select aria-label="Key" value={mixed.key?'mixed':`${project.key}:${project.mode}`} onChange={e=>{const [key,mode]=e.target.value.split(':');onKeyChange(Number(key),mode);}}>{mixed.key&&<option value="mixed" disabled>Mixed</option>}{['major','minor'].map(mode=><optgroup key={mode} label={mode==='major'?'Major keys':'Minor keys'}>{names.map((name,key)=><option key={key} value={`${key}:${mode}`}>{CG.notation(CG.keyName(key,mode))} {mode}</option>)}</optgroup>)}{!['major','minor'].includes(project.mode)&&<option value={mixed.key?'mixed':`${project.key}:${project.mode}`}>{names[project.key]} {project.mode}</option>}</select></label>
 <div className="hub-toggle-row studio-menu-setting"><label className="hub-toggle-label" htmlFor="cg-tempo"><img src="ui-icons/metronome.svg" alt="" aria-hidden="true"/>{pulse===1.5?"♩. BPM":"BPM"}</label><div className="studio-tempo-controls"><input id="cg-tempo" aria-label="Tempo" title={pulse===1.5?"Dotted crotchets per minute":"Crotchets per minute"} className="tempo" type="number" min={30/pulse} max={300/pulse} step="any" value={tempoDraft} placeholder={mixed.tempo?'Mixed':undefined} onChange={e=>onTempoChange(e.target.value)} onBlur={onTempoCommit} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}/><button type="button" onClick={onTap} title="Tap the beat to set the tempo">Tap</button></div></div>
 <label className="hub-toggle-row studio-menu-setting"><span className="hub-toggle-label"><img src={`ui-icons/composition-time-${['2/4','3/4','4/4','5/4','6/8','9/8','12/8'].includes(project.timeSignature)?project.timeSignature.replace('/','-'):'4-4'}.svg`} alt="" aria-hidden="true"/>Metre</span><select aria-label="Metre" value={mixed.metre?'mixed':project.timeSignature} onChange={e=>onMetreChange(e.target.value)}>{mixed.metre&&<option value="mixed" disabled>Mixed</option>}{Array.from(new Set(['2/4','3/4','4/4','6/8',project.timeSignature])).map(value=><option key={value} value={value}>{value}</option>)}</select></label>
 <label className="hub-toggle-row studio-menu-setting"><span className="hub-toggle-label"><img src="ui-icons/four-squares.svg?v=filled" alt="" aria-hidden="true"/>Bars</span><select aria-label="Bars" value={mixed.bars?'mixed':project.progressionBars||4} onChange={e=>onBarsChange(Number(e.target.value))}>{mixed.bars&&<option value="mixed" disabled>Mixed</option>}<option value="4">4</option><option value="8">8</option></select></label>
 <button type="button" className="hub-toggle-row studio-swing-toggle" role="switch" disabled={pulse===1.5} title={pulse===1.5?"6/8 already groups quavers in threes":undefined} aria-checked={mixed.swing?'mixed':project.swing>0} onClick={()=>onSwingChange(mixed.swing||project.swing<=0?60:0)}><span className="hub-toggle-label"><img src="ui-icons/assessment-cover-quavers.svg" alt="" aria-hidden="true"/>Swing</span><span className={`hub-toggle-track ${project.swing>0?'is-on':''}`} aria-hidden="true"><span className="hub-toggle-thumb"/></span></button>
 <label className="hub-toggle-row studio-menu-setting"><span className="hub-toggle-label"><img src="ui-icons/worksheet.svg?v=20261103-worksheet-svg-2" alt="" aria-hidden="true"/>Template</span><select aria-label="Template" title={window.MLH.CompositionTemplates?.list.find(item=>item.id===project.templateId)?.title||'Load an eight-bar melody and chords'} value={mixed.template?'mixed':project.templateId||''} onChange={e=>onTemplateChange(e.target.value)}>{mixed.template&&<option value="mixed" disabled>Mixed</option>}<option value="">None</option>{['Pop','Classical','Traditional'].map(group=><optgroup key={group} label={group}>{(window.MLH.CompositionTemplates?.list||[]).filter(item=>item.group===group).map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</optgroup>)}</select></label>
 {children}
 </div></div>
</div></div>);}
  function DownloadAudioDialog({project,events,onClose}){
   const [name,setName]=React.useState(''),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
   const alive=React.useRef(true);React.useEffect(()=>()=>{alive.current=false;},[]);
   async function save(e){e.preventDefault();if(busy||!name.trim())return;setBusy(true);setError('');try{
    const blob=await window.MLH.ChordAudio.wav(project,events?{events}:{});if(!alive.current)return;
    const filename=name.trim().replace(/\.wav$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-')||'Composition',url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename+'.wav';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);onClose();
   }catch(e){if(alive.current)setError(e.message||'Audio could not be prepared. Please try again.');}finally{if(alive.current)setBusy(false);}}
   return ReactDOM.createPortal(<div className="cg studio-all-modal"><div className="sheet" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><div className="dialog studio-section-dialog" role="dialog" aria-modal="true" aria-label="Download Audio"><button className="dialog-close" aria-label="Close" onClick={onClose}>×</button><h2>Download Audio</h2><form className="audio-download-form" onSubmit={save}><label className="file-name-label muted" htmlFor="audio-download-name">File Name</label><input id="audio-download-name" type="text" value={name} maxLength="100" required autoFocus disabled={busy} onChange={e=>setName(e.target.value)} style={{width:'100%',boxSizing:'border-box'}}/>{error&&<p role="alert" className="toast error">{error}</p>}<div className="actions"><button type="button" onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={busy||!name.trim()}>{busy?'Preparing Audio…':'Download Audio'}</button></div><p role="status" className="muted">{busy?'Preparing your instruments and rendering the audio…':''}</p></form></div></div></div>,document.fullscreenElement||document.body);
  }
  window.MLH=window.MLH||{};
  window.MLH.useStudioDialog=useStudioDialog;
  window.MLH.studioMidiTitle=studioMidiTitle;
  window.MLH.CompositionOptions=CompositionOptions;
  window.MLH.DownloadAudioDialog=DownloadAudioDialog;
  window.MLH.StudioFileMenuContent=StudioFileMenuContent;
  window.MLH.StudioCustomiseFields=StudioCustomiseFields;
})();
