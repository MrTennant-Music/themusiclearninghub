/* The Label game is a pair of side labels and draggable pins, not an immediate
   right/wrong token quiz. See the reconstruction notes for source evidence. */
(function () {
  'use strict';
  const { useState, useRef, useEffect } = React;
  const M = window.IGDiagramModel;
  const textContext = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  function labelLines(text) {
    const explicitLines = String(text).split(/\r?\n|,\s*(?=Fret \d+\s*$)/i);
    if (explicitLines.length > 1) return explicitLines.map(line => line.trim());
    if (!textContext) return M.lines(text);
    textContext.font = '600 22px ui-sans-serif, system-ui, sans-serif';
    const lines = [];
    for (const word of String(text).split(/\s+/)) {
      const last = lines.at(-1);
      if (last && textContext.measureText(last + ' ' + word).width <= 141) lines[lines.length - 1] += ' ' + word;
      else lines.push(word);
    }
    return lines;
  }
  function LabelledDiagram({ activity, options = {}, onComplete, onProgress, onSubmitAnswers, onReviewExit, reviewActionRef, onInteractionSound, clock = { schedule: (callback, delay) => setTimeout(callback, delay), cancel: job => clearTimeout(job) } }) {
    const items = activity.items, review = !!options.diagramReview;
    const [state, setState] = useState(() => ({ placements: review ? {...options.diagramSubmission?.placements} : {}, order: options.diagramSubmission?.order || items.map(item => item.id) }));
    const [selected, setSelected] = useState(null), [drag, setDrag] = useState(null), [marked, setMarked] = useState(review), [notice, setNotice] = useState('');
    const [revealed, setRevealed] = useState(() => review ? items.map(item => item.id) : []);
    const svg = useRef(null), pointer = useRef(null), endTimer = useRef(null), ended = useRef(false);
    const layout = M.arrange(items, state.placements, state.order);
    const imageSource = React.useMemo(() => M.displayImage(activity.diagram?.src), [activity.diagram?.src]);
    useEffect(() => { onProgress?.({ correct: 0, total: items.length, answers: [] }); return () => clock.cancel(endTimer.current); }, []);
    if (!activity.diagram?.src) return <div className="ig-learning"><p>Add a diagram image and label positions in the editor.</p></div>;
    function place(labelId, targetId) {
      if (marked || review || !labelId) return;
      setState(previous => {
        const placements = M.assign(previous.placements, labelId, targetId);
        return { placements, order: M.arrange(items, placements, previous.order).order };
      });
      onInteractionSound?.('drop');
      setSelected(null);
      setNotice(targetId ? 'Label placed. You can move it again before submitting.' : 'Label returned to its starting position.');
    }
    function point(event) {
      return M.scenePoint(svg.current.getBoundingClientRect(), event, svg.current.viewBox?.baseVal);
    }
    function pick(event, id, keepOffset = false) {
      if (marked || review || pointer.current || event.button !== 0) return;
      event.preventDefault(); event.stopPropagation();
      onInteractionSound?.('button');
      const p = point(event);
      const slot=layout.slots[id],assigned=items.find(target=>target.id===state.placements[id]);
      const pin=assigned?M.target(assigned):{x:slot.side?slot.x-28:slot.x+slot.width+28,y:slot.y+slot.height/2};
      pointer.current = { id, start: p, offset:keepOffset?{x:pin.x-p.x,y:pin.y-p.y}:{x:0,y:0}, moved: false, pointerId: event.pointerId };
      svg.current.setPointerCapture(event.pointerId);
      setSelected(id);
    }
    function pickPin(event, id) {
      const occupiedTarget = state.placements[id];
      if (!marked && selected && selected !== id && occupiedTarget && event.button === 0) {
        event.preventDefault(); event.stopPropagation();
        place(selected, occupiedTarget);
        return;
      }
      pick(event, id, true);
    }
    function placeSelected(event) {
      if(marked||review||!selected||event.button!==0)return;
      const targetId=M.nearest(items,point(event));
      if(!targetId)return;
      event.preventDefault();
      place(selected,targetId);
    }
    function pinKey(event, id) {
      const occupiedTarget = state.placements[id];
      if (!marked && selected && selected !== id && occupiedTarget && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        place(selected, occupiedTarget);
        return;
      }
      key(event, id);
    }
    function move(event) {
      const current = pointer.current;
      if (!current || current.pointerId !== event.pointerId) return;
      const p = point(event);
      if (!current.moved && Math.hypot(p.x - current.start.x, p.y - current.start.y) > 4) { current.moved = true; onInteractionSound?.('lift'); }
      if (current.moved) { event.preventDefault(); setDrag({ id: current.id, point: {x:p.x+current.offset.x,y:p.y+current.offset.y} }); }
    }
    function release(event) {
      const current = pointer.current;
      if (!current || current.pointerId !== event.pointerId) return;
      pointer.current = null;
      if (svg.current.hasPointerCapture(event.pointerId)) svg.current.releasePointerCapture(event.pointerId);
      if (current.moved) { const p=point(event); place(current.id, M.nearest(items, {x:p.x+current.offset.x,y:p.y+current.offset.y})); }
      setDrag(null);
    }
    function key(event, id) {
      if (marked || review) return;
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onInteractionSound?.('button'); setSelected(previous => previous === id ? null : id); }
      if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); place(id, null); }
      if (event.key === 'Escape') setSelected(null);
    }
    function submit() {
      if (marked || ended.current) return;
      onSubmitAnswers?.();
      ended.current = true;
      const answers = layout.order.map(id => {
        const item = items.find(candidate => candidate.id === id);
        const target = items.find(candidate => candidate.id === state.placements[id]);
        return { prompt: target?.answer || item.answer, expected: target?.answer || item.answer, answer: target ? item.answer : '', correct: M.isCorrectTarget(items,id,target?.id), targetId: target?.id || null, labelId: id };
      });
      setMarked(true); setSelected(null); setDrag(null); pointer.current = null;
      let count = 0;
      function revealNext() {
        count++;
        const checked = answers.slice(0, count);
        const correct = checked.filter(answer => answer.correct).length;
        const summary = { correct, total: items.length, answers: checked, diagramState: { placements: {...state.placements}, order: [...layout.order] } };
        setRevealed(checked.map(answer => answer.labelId));
        onProgress?.(summary);
        endTimer.current = clock.schedule(count < answers.length ? revealNext : () => onComplete?.(summary), count < answers.length ? 600 : 900);
      }
      endTimer.current = clock.schedule(revealNext, 200);
    }
    const labelParts = items.map(item => {
      const slot = layout.slots[item.id];
      const assigned = items.find(target => target.id === state.placements[item.id]);
      const pin = drag?.id === item.id ? drag.point : assigned ? M.target(assigned) : { x: slot.side ? slot.x - 28 : slot.x + slot.width + 28, y: slot.y + slot.height / 2 };
      const correct = M.isCorrectTarget(items,item.id,state.placements[item.id]);
      const rainbow = ['#dc2626', '#c2410c', '#a16207', '#15803d', '#0369a1', '#4338ca', '#7e22ce', '#be185d'];
      const accent = rainbow[items.findIndex(answer => answer.id === item.id) % rainbow.length];
      const checked = review || revealed.includes(item.id);
      const colour = checked ? (correct ? '#15803d' : '#b91c1c') : accent;
      const fill = checked ? (correct ? '#dcfce7' : '#fee2e2') : colour;
      const ink = checked ? (correct ? '#166534' : '#991b1b') : 'var(--ig-game-button-ink, #fff)';
      const textLines = labelLines(item.answer);
      const fontSize = Math.min(22, (slot.height - 16) / (textLines.length * 1.12), 250 / Math.max(...textLines.map(line => line.length)));
      return { item, slot, pin, colour, fill, ink, correct, checked, textLines, fontSize };
    });
    return <div className="ig-learning ig-pin-diagram">
      <svg ref={svg} viewBox="0 0 960 600" className="ig-pin-scene" aria-label="Labels" onClick={placeSelected} onPointerMove={move} onPointerUp={release} onPointerCancel={event => { if(pointer.current?.pointerId===event.pointerId){pointer.current = null; setDrag(null);} }} onLostPointerCapture={event => { if(pointer.current?.pointerId===event.pointerId){pointer.current = null; setDrag(null);} }}>
        <defs><filter id="ig-answer-box-shadow" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="5" stdDeviation="3" floodColor="#000" floodOpacity=".24" /></filter><filter id="ig-pin-shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="2" stdDeviation="1.2" floodOpacity=".2" /></filter></defs>
        <rect width="960" height="600" fill="transparent" />
        <image className="ig-pin-image" href={imageSource} x={M.image.x} y={M.image.y} width={M.image.width} height={M.image.height} preserveAspectRatio="xMidYMid meet" />
        {items.map((item, index) => {
          const p = M.target(item);
          return <g key={item.id} className="ig-pin-target" role="button" tabIndex={marked || review ? -1 : 0} aria-label={`Target ${index + 1}`} onClick={event => { event.stopPropagation(); if (!marked && !selected) onInteractionSound?.('button'); if (selected) { event.preventDefault(); place(selected, item.id); } }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); place(selected, item.id); } }}><circle cx={p.x} cy={p.y} r="18" fill="transparent" /><circle cx={p.x} cy={p.y} r="7.5" fill="#fff" stroke="#000" strokeWidth="4" /></g>;
        })}
        <g className="ig-pin-connectors" pointerEvents="none">{labelParts.map(({ item, slot, pin, colour }) => <line key={item.id} x1={slot.side ? slot.x : slot.x + slot.width} y1={slot.y + slot.height / 2} x2={pin.x} y2={pin.y} stroke={colour} strokeWidth="6" />)}</g>
        {labelParts.map(({ item, slot, pin, colour, fill, ink, correct, checked, textLines, fontSize }) => <g key={item.id}>
          <g className={`ig-pin-label${selected === item.id ? ' is-selected' : ''}`} role="button" tabIndex={marked || review ? -1 : 0} aria-label={item.answer} aria-pressed={selected === item.id} onPointerDown={event => pick(event, item.id)} onKeyDown={event => key(event, item.id)} style={{ '--ig-pin-colour': colour }}>
            <rect className="ig-pin-card" x={slot.x} y={slot.y} width={slot.width} height={slot.height} rx="12" fill={fill} filter="url(#ig-answer-box-shadow)" />
            <rect className="ig-pin-selection" x={slot.x + 3} y={slot.y + 3} width={slot.width - 6} height={slot.height - 6} rx="9" fill="none" />
            <text x={slot.x + slot.width / 2} y={slot.y + slot.height / 2 - (textLines.length - 1) * fontSize * .56} textAnchor="middle" dominantBaseline="middle" fill={ink} fontSize={fontSize}>
              {textLines.map((line, index) => <tspan x={slot.x + slot.width / 2} dy={index ? fontSize * 1.12 : 0} key={index}>{line}</tspan>)}
            </text>
            {checked && <rect x={slot.x} y={slot.y} width={slot.width} height={slot.height} rx="12" fill={colour} fillOpacity=".12" pointerEvents="none" />}
            {checked && <g className="ig-pin-feedback" transform={`translate(${slot.x + slot.width - 17} ${slot.y + 17})`} role="img" aria-label={correct ? 'Correct' : 'Incorrect'} pointerEvents="none">
              <circle cx="0" cy="0" r="13" fill={colour} filter="url(#ig-pin-shadow)"/>
              <path d={correct ? 'M-7 0 -2 5 7 -5' : 'M-5 -5 5 5 M5 -5 -5 5'} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            </g>}
          </g>
          <g className={`ig-pin-handle${selected===item.id?' is-selected':''}`} aria-pressed={selected===item.id} role="button" tabIndex={marked || review ? -1 : 0} aria-label={`Move pin: ${item.answer}`} onPointerDown={event => pickPin(event, item.id)} onKeyDown={event => pinKey(event, item.id)}><circle cx={pin.x} cy={pin.y} r={selected===item.id?26:18} fill="transparent" /><circle cx={pin.x} cy={pin.y} r={selected===item.id?16:10} fill={colour} stroke={selected===item.id?'#fff':'none'} strokeWidth="3" filter="url(#ig-pin-shadow)" /></g>
        </g>)}

      </svg>
      {review && onReviewExit && <button type="button" ref={reviewActionRef} className="ig-learning-primary ig-check-action" onClick={onReviewExit}>Results</button>}
      {!review && <button type="button" className="ig-learning-primary ig-check-action" aria-label="Submit" disabled={marked || Object.keys(state.placements).length === 0} onClick={submit}>Submit</button>}
      <p className="ig-pin-status" role="status">{notice || (selected ? 'Choose a target, or drag the pin to the image.' : '')}</p>
    </div>;
  }
  window.IGLabelledDiagram = LabelledDiagram;
})();
