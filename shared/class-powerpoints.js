(function () {
  'use strict';
  const { createElement: h, useEffect, useLayoutEffect, useRef, useState } = React;
  const H = window.MLH;
  const { readingOrder, answerBoxes, isListeningQuestion, demonstrationAudioBoxes, markAnswer, currentGrade,
    selectedOptions, wordSelectionGrade, slideScore, deckScore, sectionNavigation, migrateSplitDeckProgress } = window.MLHPowerPointsLayout;
  const playbackGlyph = mode => h('span', { className: 'hub-playback-glyph is-' + mode, 'aria-hidden': true });
  const assetRoute = './class-powerpoints/';
  // The local static preview serves the converted decks directly. The dedicated
  // viewer (/powerpoints) and public pages use the normal materials handler.
  const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
    location.pathname.endsWith('/powerpoints.html');
  let route = localPreview ? './.class-powerpoints/' : assetRoute;
  const storageKey = 'mlh:class-powerpoints:1';
  const glyph = (name, className = 'h-5 w-5') => h('img', { src: './ui-icons/' + name + '.svg', alt: '', className });
  const collectionGlyphs = {
    '20th-century-music': './music-dictionary/quiz-icons/modern-twentieth-century.png',
    'baroque-and-early-music': './music-dictionary/quiz-icons/baroque-candles.png',
    'baroque-music': './music-dictionary/quiz-icons/baroque-candles.png',
    'classical-and-romantic-music': './music-dictionary/quiz-icons/classical-piano.png',
    'elements-of-music': './ui-icons/trebleclef.svg',
    'history-of-music': './app-icons/charades-collection-styles.svg',
    'instruments-of-the-orchestra': './music-dictionary/quiz-icons/instruments-ensembles-orchestra.png',
    'jazz-and-popular-music': './music-dictionary/quiz-icons/jazz-saxophone.png',
    'renaissance-music': './music-dictionary/quiz-icons/renaissance-lute.png',
    'scottish-music': './music-dictionary/quiz-icons/scotland.svg',
    'vocal-music': './music-dictionary/quiz-icons/vocal-music-singer-soft.png',
    'world-music': './music-dictionary/quiz-icons/world-music-globe.png',
  };
  function readProgress() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      if (data?.decks && typeof data.decks === 'object') return data;
    } catch {}
    return { decks: {} };
  }
  function store(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }
  const splitAnswerSlides = {
    'n5-instruments-of-the-orchestra': ['474'],
    'n5-vocal-music': ['512', '531'],
    'n5-jazz-and-popular-music': ['621'],
  };

  function migrateSplitAnswers(progress, deck, slideId) {
    const record = progress.decks[deck.id];
    const previous = record?.saved?.[slideId];
    const fields = deck.slides.find(slide => slide.id === slideId)?.questions;
    if (!previous || previous.answerFormat === 'split' || !fields?.every(field => field.options)) return progress;
    const answers = {};
    const graded = {};
    for (const [index, value] of Object.entries(previous.answers || {})) {
      if (typeof value !== 'string') continue;
      const row = Number(index);
      let start = row * 2;
      let choices;
      if (slideId === '512') {
        // The former first field contained two excerpts.
        if (row > 0) start += 2;
        choices = [...value.matchAll(/\b(unison|harmony)\b[\s,;/&-]*(?:and\s+)?(accompanied|a[\s-]*cappella)\b/gi)]
          .slice(0, row === 0 ? 2 : 1)
          .flatMap(match => [match[1], match[2].replace('-', ' ')]);
      } else if (slideId === '474') {
        const instrument = value.replace(/\b(?:untuned|tuned|and)\b/gi, '').replace(/[^a-z]/gi, '');
        choices = [instrument, value.match(/\b(?:untuned|tuned)\b/i)?.[0]];
      } else {
        choices = value.split(/[,;/]|\band\b/i).slice(0, 2).map(choice => choice.trim());
      }
      choices.forEach((choice, offset) => {
        if (!choice) return;
        const key = start + offset;
        const option = fields[key]?.options.find(item => markAnswer(choice, item) ||
          item.replace(/\s/g, '').toLowerCase() === choice.toLowerCase());
        if (!option) return;
        answers[key] = option;
        if (previous.graded?.[index]?.submitted === value) graded[key] = { submitted: option };
      });
    }
    return { ...progress, decks: { ...progress.decks, [deck.id]: {
      ...record, saved: { ...record.saved, [slideId]: { ...previous, answers, graded, answerFormat: 'split' } },
    } } };
  }
  async function fetchData(path, init) {
    const options = { cache: 'no-store', ...init };
    let response = await fetch(route + path, options);
    if (response.status === 404 && path === 'catalog.json' && route !== assetRoute) {
      response = await fetch(assetRoute + path, options);
      if (response.ok) route = assetRoute;
    }
    if (!response.ok) throw Object.assign(new Error('The class materials could not be loaded.'), { status: response.status });
    return response.json();
  }
  function removePageBadges(doc) {
    // The converter preserves two printed page-badge templates on the 720 × 540 slides.
    if (doc.documentElement.getAttribute('viewBox') !== '0 0 720 540') return false;
    const shapes = [...doc.querySelectorAll('path[transform="matrix(1,0,0,-1,0,540)"]')];
    let changed = false;
    for (const path of shapes) {
      const data = path.getAttribute('d') || '';
      const rectangle = /^M[\d.]+ ([\d.]+)H([\d.]+)V([\d.]+)H([\d.]+)V[\d.]+H[\d.]+Z$/.exec(data);
      const squareBadge = rectangle && Number(rectangle[2]) >= 665 && Number(rectangle[2]) <= 667 &&
        Math.abs(Number(rectangle[4]) - 720) < 1 && Math.abs(Number(rectangle[3]) - Number(rectangle[1]) - 39.714) < 0.01 &&
        Number(rectangle[3]) >= 510 && Number(rectangle[3]) <= 526;
      const roundedBadge = /^M(?:629\.32|646\.328) (515\.(?:254|367))V\1C/.test(data);
      if (!squareBadge && !roundedBadge) continue;
      if (roundedBadge) {
        const shadow = path.previousElementSibling;
        const shadowImage = shadow?.querySelector('image');
        if (shadow?.getAttribute('opacity') === '.33' &&
            shadowImage?.getAttribute('xlink:href')?.endsWith('/2b1d781a2074ed74306654ee8c52286a.jpg')) shadow.remove();
      }
      path.remove();
      changed = true;
    }
    for (const text of doc.querySelectorAll('text[transform="matrix(1 0 -0 1 0 540)"]')) {
      const spans = [...text.children];
      if (spans.length === 0 || !/^\d{1,3}$/.test(text.textContent.trim())) continue;
      const x = Number(spans[0].getAttribute('x')?.split(/\s+/)[0]);
      const y = Number(spans[0].getAttribute('y'));
      const squareNumber = text.getAttribute('fill') === '#ffffff' && text.getAttribute('font-size') === '20.013' &&
        x >= 672 && x < 700 && y >= -498 && y <= -480;
      // The same rounded badge starts farther left when the number has two digits.
      const roundedNumber = text.getAttribute('font-size') === '28.006' && x >= 638 && x <= 670 &&
        (y === -483.902 || y === -483.789);
      if (!squareNumber && !roundedNumber) continue;
      text.remove();
      changed = true;
    }
    return changed;
  }

  function removeVideoFrames(doc, media) {
    const videos = media.filter(item => item.type === 'video' && item.box);
    if (!videos.length) return false;
    const { width, height } = doc.documentElement.viewBox.baseVal;
    const videoEdges = videos.map(({ box: [x, y, w, h] }) =>
      [x * width / 100, y * height / 100, (x + w) * width / 100, (y + h) * height / 100]);
    let changed = false;
    // Imported picture frames are strokes just outside the video rectangle.
    // Remove them and their masked shadow so the shared frame applies once.
    for (const path of doc.querySelectorAll('path[fill="none"][transform="matrix(1,0,0,-1,0,540)"]')) {
      const stroke = path.getAttribute('stroke');
      const weight = path.getAttribute('stroke-width');
      if (!(stroke === '#c8c6bd' && weight === '8.5038') && !(stroke === '#ffffff' && weight === '7.00146')) continue;
      const points = path.getAttribute('d').match(/[\d.]+/g)?.map(Number);
      if (points?.length !== 6 || points[0] !== points[4] || points[1] !== points[5]) continue;
      const edges = [points[0], height - points[1], points[2], height - points[3]];
      if (!videoEdges.some(box => edges.every((edge, i) => Math.abs(edge - box[i]) < 5))) continue;
      const frame = path.previousElementSibling ? path : path.parentElement;
      const shadowLayer = frame.previousElementSibling?.previousElementSibling;
      const shadow = shadowLayer?.matches('g[opacity]') ? shadowLayer : shadowLayer?.querySelector('g[opacity]');
      if (shadow?.querySelector('g[mask] image') && !shadow.querySelector('text,path')) shadow.remove();
      path.remove();
      changed = true;
    }
    return changed;
  }

  function prepareSlideArtwork(source, hideChoiceHeading = false, media = []) {
    if (route !== assetRoute) source = source.replaceAll(assetRoute + 'pictures/', route + 'pictures/');
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    if (doc.documentElement.namespaceURI !== 'http://www.w3.org/2000/svg' ||
        doc.documentElement.localName !== 'svg') throw new Error('Invalid slide artwork');
    let changed = removePageBadges(doc);
    changed = removeVideoFrames(doc, media) || changed;
    if (hideChoiceHeading) {
      for (const text of [...doc.getElementsByTagNameNS('http://www.w3.org/2000/svg', 'text')]) {
        if (/^(?:\(\)|✓|\(✓\))$/.test(text.textContent.trim())) {
          text.remove();
          changed = true;
        }
      }
    }
    const spans = [...doc.getElementsByTagNameNS('http://www.w3.org/2000/svg', 'tspan')];
    for (let i = 1; i < spans.length - 1; i += 1) {
      const span = spans[i];
      if (span.textContent !== 'ffee') continue;
      const previous = spans.slice(Math.max(0, i - 2), i).map(item => item.textContent).join('');
      const following = spans[i + 1].textContent;
      if (!((/(?:^|[^\p{L}])di$/iu.test(previous) && /^ren/i.test(following)) ||
          (/(?:^|[^\p{L}])e$/iu.test(previous) && /^ct/i.test(following)))) continue;
      span.textContent = 'ffe';
      const positions = span.getAttribute('x')?.trim().split(/\s+/);
      if (positions?.length === 4) span.setAttribute('x', [positions[0], positions[1], positions[3]].join(' '));
      changed = true;
    }
    // PDF exports pin every character to advances from the original font.
    // Keep each line anchored while letting the Hub font space its own letters.
    changed = spaceSlideText(doc) || changed;
    return changed ? new XMLSerializer().serializeToString(doc.documentElement) : source;
  }

  function spaceSlideText(doc) {
    const measure = document.createElement('canvas').getContext('2d');
    if (!measure) return false;
    const family = getComputedStyle(document.body).fontFamily;
    const lines = [];
    for (const text of doc.querySelectorAll('text[transform="matrix(1 0 -0 1 0 540)"]')) {
      const span = text.firstElementChild;
      const value = span?.textContent;
      const size = Number(text.getAttribute('font-size'));
      const positions = span?.getAttribute('x')?.trim().split(/\s+/).map(Number);
      const baseline = span?.getAttribute('y');
      if (text.children.length !== 1 || span.localName !== 'tspan' || !value || !size ||
          !positions?.length || positions.some(x => !Number.isFinite(x)) || !baseline) continue;
      measure.font = [text.getAttribute('font-style') || 'normal', text.getAttribute('font-weight') || 'normal',
        size + 'px', family].join(' ');
      const start = positions[0];
      const end = positions.at(-1) + measure.measureText([...value].at(-1)).width;
      const previous = lines.at(-1);
      const last = previous?.runs.at(-1);
      const run = { text, span, width: measure.measureText(value).width, end };
      if (last && text.previousElementSibling === last.text && previous.baseline === baseline &&
          previous.size === size && start > previous.start && Math.abs(start - last.end) <= size * .27) {
        previous.runs.push(run);
      } else {
        lines.push({ start, baseline, size, runs: [run] });
      }
    }
    for (const { runs, start, baseline } of lines) {
      const head = runs[0].text;
      head.setAttribute('x', start);
      head.setAttribute('y', baseline);
      for (const { text, span } of runs) {
        span.removeAttribute('x');
        span.removeAttribute('y');
        if (text === head) continue;
        for (const attr of ['fill', 'font-weight', 'font-style']) {
          span.setAttribute(attr, text.getAttribute(attr) || (attr === 'fill' ? '#000' : 'normal'));
        }
        head.append(span);
        text.remove();
      }
      const available = runs.at(-1).end - start;
      const natural = runs.reduce((total, run) => total + run.width, 0);
      if (available > 0 && natural > available + 1) {
        head.setAttribute('textLength', available.toFixed(2));
        head.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    }
    return lines.length > 0;
  }

  function position(box) {
    const [x, y, width, height] = box;
    return { left: x + '%', top: y + '%', width: width + '%', height: height + '%' };
  }

  function wordTargets(canvas, { startsWith, wordCount }) {
    const lines = [...canvas.querySelectorAll('.pp-slide-art svg text')];
    const start = lines.findIndex(line => line.textContent.trimStart().startsWith(startsWith));
    const bounds = canvas.getBoundingClientRect();
    if (start === -1 || !bounds.width || !bounds.height) return [];
    const words = [];
    for (const line of lines.slice(start)) {
      const matrix = line.getScreenCTM();
      if (!matrix) return [];
      for (const match of line.textContent.matchAll(/\p{L}+(?:[’']\p{L}+)*/gu)) {
        const first = match.index;
        const last = first + match[0].length - 1;
        if (last >= line.getNumberOfChars()) return [];
        const left = line.getStartPositionOfChar(first).matrixTransform(matrix);
        const right = line.getEndPositionOfChar(last).matrixTransform(matrix);
        const glyph = line.getExtentOfChar(first);
        const top = new DOMPoint(glyph.x, glyph.y).matrixTransform(matrix);
        words.push({
          label: match[0],
          box: [
            (left.x - bounds.left) / bounds.width * 100,
            (top.y - bounds.top) / bounds.height * 100,
            (right.x - left.x) / bounds.width * 100,
            (left.y - top.y) / bounds.height * 100 + 1.45,
          ],
        });
      }
      if (words.length === wordCount) return words;
      if (words.length > wordCount) break;
    }
    return [];
  }

  function submitPosition(canvas, boxes) {
    if (!canvas || !boxes.length || boxes.some(box => !box)) return null;
    const bounds = canvas.getBoundingClientRect();
    const horizontalScale = bounds.width / canvas.offsetWidth;
    const verticalScale = bounds.height / canvas.offsetHeight;
    const right = Math.max(...boxes.map(([x, , width]) => x + width));
    const bottom = Math.max(...boxes.map(([, y, , height]) => y + height));
    const buttonRight = bounds.left + bounds.width * right / 100;
    const buttonLeft = buttonRight - 88 * horizontalScale;
    const buttonTop = bounds.top + bounds.height * bottom / 100 + 12 * verticalScale;
    const buttonBottom = buttonTop + 44 * verticalScale;
    if (buttonLeft < bounds.left || buttonBottom > bounds.bottom - 12 * verticalScale) return null;
    const objects = canvas.querySelectorAll('.pp-positioned, svg :is(text, image, path, rect, line, polyline, polygon, circle, ellipse)');
    for (const object of objects) {
      if (object.closest('defs')) continue;
      const rect = object.getBoundingClientRect();
      // Slide-sized backgrounds are the surface the button sits on.
      if (rect.width >= bounds.width * .98 && rect.height >= bounds.height * .98) continue;
      if (rect.left < buttonRight && rect.right > buttonLeft && rect.top < buttonBottom && rect.bottom > buttonTop) return null;
    }
    return { right: (100 - right) + '%', top: 'calc(' + bottom + '% + 12px)' };
  }

  function Stat({ label, value, subtitle, fill, fillColor }) {
    return h('section', { className: H.shell.scoreTileClass, 'aria-label': label + ' ' + value },
      h(H.ScoreTileFill, { percent: fill, color: fillColor }),
      h(H.ScoreTileContent, { label, value, subtitle }));
  }

  function ScoreStat({ value, accuracy, onReset }) {
    const [open, setOpen] = useState(false);
    const tile = useRef(null);
    const trigger = useRef(null);
    H.useClickAway(tile, () => setOpen(false));

    function close() {
      setOpen(false);
      trigger.current?.focus();
    }

    return h('section', {
      ref: tile,
      className: H.shell.scoreTileClass + (open ? ' ' + H.shell.scoreTileActiveClass : ''),
      onKeyDown: event => { if (open && event.key === 'Escape') close(); },
    },
      h(H.ScoreTileFill, { percent: accuracy }),
      h(H.ScoreTileContent, { label: 'Score', value, subtitle: 'Accuracy: ' + accuracy + '%' }),
      h('button', {
        ref: trigger, type: 'button', className: 'absolute inset-0 z-20 w-full rounded-xl',
        'aria-label': 'Score ' + value + ', accuracy ' + accuracy + '%, score options',
        'aria-expanded': open, 'aria-controls': open ? 'pp-reset-score' : undefined,
        onClick: () => setOpen(current => !current),
      }),
      open && h('button', {
        id: 'pp-reset-score', type: 'button',
        className: 'fixed-popover-button score-reset-button absolute left-1/2 top-full z-[120] mt-2 flex w-full items-center justify-center rounded-xl border border-[#dc2626] bg-[#dc2626] px-3 py-2 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(0,0,0,0.28)]',
        style: { animation: 'medalPopupIn .28s cubic-bezier(.22,1.25,.32,1)' },
        onClick: () => { onReset(); close(); },
      }, 'Reset'));
  }

  function Loading({ label }) {
    return h('div', { className: 'pp-loading', role: 'status' },
      h('img', { src: './ui-icons/load.svg', alt: '' }),
      h('span', { className: 'sr-only' }, label));
  }

  function LoadError({ message, retry }) {
    return h('div', { className: 'pp-load-error' },
      h('p', { role: 'status' }, message),
      h('button', { type: 'button', className: H.ToolbarButtonClass, onClick: retry }, 'Try again'));
  }

  function Menu({ id, label, icon, current, items = [], content, open, setMenu, className = '', position = 'left-0' }) {
    const expanded = open === id;
    const anchor = useRef(null);
    const panelId = 'pp-menu-' + id;
    useEffect(() => {
      if (!expanded) return;
      function outside(event) {
        if (!anchor.current?.contains(event.target) && !document.getElementById(panelId)?.contains(event.target)) setMenu('');
      }
      function escape(event) {
        if (event.key === 'Escape') {
          setMenu('');
          anchor.current?.querySelector('button')?.focus();
        }
      }
      document.addEventListener('pointerdown', outside);
      document.addEventListener('keydown', escape);
      return () => {
        document.removeEventListener('pointerdown', outside);
        document.removeEventListener('keydown', escape);
      };
    }, [expanded, panelId, setMenu]);
    const toggle = () => setMenu(expanded ? '' : id);
    const buttonProps = {
      icon: icon && glyph(icon, 'h-[26px] w-[26px]'), expanded,
      ariaControls: panelId, dataMenuTrigger: true, onClick: toggle,
    };
    const trigger = id === 'level'
      ? h(H.LevelButton, { ...buttonProps, activeLabel: label, activeLevel: current })
      : h(H.ToolbarButton, { ...buttonProps, label, className: 'pp-section-trigger' });
    return h('div', { className: 'pp-menu-anchor ' + className, ref: anchor },
      trigger,
      expanded && h(H.MenuPanel, { id: panelId, position, variant: 'level', dataMenuPanel: true },
        content || h('div', { className: 'pp-menu-items' }, items.map(item => h('button', {
          type: 'button', key: item.id, className: 'pp-menu-pick', 'aria-current': item.checked ? 'true' : undefined,
          onClick: () => {
            anchor.current?.querySelector('button')?.focus();
            setMenu('');
            item.action();
          },
        }, item.label, item.checked && glyph('tick'))))));
  }

  async function loadSlideArtwork(slide, signal) {
    const response = await fetch(route + slide.src, { signal });
    if (!response.ok) throw new Error('This slide could not be loaded.');
    return prepareSlideArtwork(await response.text(), slide.questions?.some(field => field.optionSeparator), slide.media);
  }

  function Slide({ deck, slide, initialArtwork, saved, save, pageRef, mediaRef, videoRef, stopMedia, expanded }) {
    const [svg, setSvg] = useState(initialArtwork || '');
    const [error, setError] = useState('');
    const [review, setReview] = useState(null);
    const [keyIndex, setKeyIndex] = useState(saved.reviewed ? 0 : null);
    const [artworkAttempt, setArtworkAttempt] = useState(0);
    const [keyAttempt, setKeyAttempt] = useState(0);
    const [clipIndex, setClip] = useState(0);
    const [audioPlaying, setAudioPlaying] = useState(false);
    const [audioError, setAudioError] = useState(false);
    const [audioBoxes, setAudioBoxes] = useState([]);
    const [videoIndex, setVideo] = useState(null);
    const [videoError, setVideoError] = useState(false);
    const [submitStyle, setSubmitStyle] = useState(null);
    const [words, setWords] = useState([]);
    const canvasRef = useRef(null);
    const mediaRequest = useRef(0);
    const fields = slide.questions || [];
    const wordSelection = slide.wordSelection;
    const selectedWords = saved.wordSelection?.selected || [];
    const wordGrade = wordSelection && wordSelectionGrade(saved.wordSelection, wordSelection.correct);
    const reviewSources = slide.review ? [slide.review, ...(slide.additionalReviews || [])] : [];
    const reviewSource = saved.reviewed && keyIndex != null ? reviewSources[keyIndex] : null;
    const showingKey = Boolean(reviewSource);
    const keyArtwork = review?.source === reviewSource ? review.svg : '';
    const answers = saved.answers || {};
    const graded = saved.graded || {};
    const clips = readingOrder(slide.media.filter(item => item.type === 'audio'));
    const videos = readingOrder(slide.media.filter(item => item.type === 'video'));
    const boxes = answerBoxes(fields, clips, slide.title);
    const listeningQuestion = isListeningQuestion(slide);
    useLayoutEffect(() => {
      if (!svg || listeningQuestion || !slide.media.some(item => item.type === 'audio')) return;
      let mounted = true;
      function measure() {
        const canvas = canvasRef.current;
        if (!mounted || !canvas) return;
        const bounds = canvas.getBoundingClientRect();
        const textBoxes = [...canvas.querySelectorAll('.pp-slide-art svg text')].flatMap(text => {
          const rect = text.getBoundingClientRect();
          if (!text.textContent.trim() || !rect.width || !rect.height) return [];
          return [[(rect.left - bounds.left) / bounds.width * 100, (rect.top - bounds.top) / bounds.height * 100,
            rect.width / bounds.width * 100, rect.height / bounds.height * 100]];
        });
        const videos = slide.media.filter(item => item.type === 'video' && item.box).map(item => item.box);
        const clips = readingOrder(slide.media.filter(item => item.type === 'audio'));
        setAudioBoxes(demonstrationAudioBoxes(clips, [...textBoxes, ...videos], canvas.offsetWidth, canvas.offsetHeight));
      }
      measure();
      document.fonts.ready.then(measure);
      return () => { mounted = false; };
    }, [svg, slide, listeningQuestion, expanded]);
    useLayoutEffect(() => {
      if (svg) setSubmitStyle(showingKey ? null : submitPosition(canvasRef.current, boxes));
    }, [svg, slide, showingKey, expanded]);
    useLayoutEffect(() => {
      if (!svg || !wordSelection) return;
      let mounted = true;
      function measure() {
        if (mounted && canvasRef.current) setWords(wordTargets(canvasRef.current, wordSelection));
      }
      measure();
      document.fonts.ready.then(measure);
      return () => { mounted = false; };
    }, [svg, wordSelection, expanded]);
    useLayoutEffect(() => () => { mediaRequest.current += 1; }, []);
    useEffect(() => {
      if (initialArtwork && !artworkAttempt) return;
      const controller = new AbortController();
      loadSlideArtwork(slide, controller.signal).then(setSvg).catch(cause => {
        if (cause.name !== 'AbortError') setError('This slide could not be loaded.');
      });
      return () => controller.abort();
    }, [slide, initialArtwork, artworkAttempt]);

    useEffect(() => {
      if (!reviewSource) return;
      const controller = new AbortController();
      fetch(route + reviewSource, { signal: controller.signal }).then(response => {
        if (!response.ok) throw new Error();
        return response.text();
      }).then(source => setReview({ source: reviewSource, svg: prepareSlideArtwork(source) })).catch(cause => {
        if (cause.name !== 'AbortError') setReview({ source: reviewSource, svg: null });
      });
      return () => controller.abort();
    }, [reviewSource, keyAttempt]);
    function answerInput(field, index, inline) {
      const key = String(index);
      const feedback = currentGrade(saved, key, field.answer, field);
      const multiline = !field.answer && !field.singleLine;
      const props = {
        value: field.options && !field.options.includes(answers[key]) ? '' : answers[key] || '',
        'data-result': feedback ? (feedback.correct ? 'correct' : 'incorrect') : undefined,
        'aria-invalid': feedback && !feedback.correct ? true : undefined,
        'aria-describedby': feedback ? 'pp-feedback-' + key : undefined,
        onChange: event => save({ ...saved, answers: { ...answers, [key]: event.target.value } }),
      };
      if (field.maxChoices > 1) {
        const selected = (answers[key] || '').split(', ');
        return h('div', { key, className: 'pp-response pp-choice-group ' + (inline ? 'pp-positioned pp-inline-input' : 'pp-field'),
          style: inline ? position(boxes[index]) : undefined, role: 'group', 'aria-label': field.label },
          h('span', { className: inline ? 'sr-only' : undefined }, field.label),
          h('div', { className: 'pp-choice-group-inputs' }, Array.from({ length: field.maxChoices }, (_, slot) =>
            h('select', { ...props, key: slot, value: selected[slot] || '', 'aria-label': field.label + ', choice ' + (slot + 1),
              onChange: event => {
                const next = Array.from({ length: field.maxChoices }, (_, i) => i === slot ? event.target.value : selected[i] || '');
                save({ ...saved, answers: { ...answers, [key]: next.join(', ') } });
              } },
            h('option', { value: '' }, field.optionPlaceholder || 'Select an answer'),
            field.options.map(option => h('option', { key: option, value: option, disabled: option !== selected[slot] && selected.includes(option) }, option))))));
      }
      return h('label', { key, className: 'pp-response ' + (inline ? 'pp-positioned pp-inline-input' : 'pp-field') +
        (inline && field.singleLine ? ' pp-compact-answer' : ''),
        style: inline ? position(boxes[index]) : undefined },
      h('span', { className: inline ? 'sr-only' : undefined }, field.label),
      field.options ? h('select', props,
        h('option', { value: '' }, field.optionPlaceholder || 'Select an answer'),
        field.options.map(option => h('option', { key: option, value: option },
          field.optionSeparator ? option.split(' ').join(field.optionSeparator) : option)))
        : h(multiline ? 'textarea' : 'input', { ...props, type: multiline ? undefined : 'text',
          rows: multiline ? 3 : undefined, autoComplete: 'off', maxLength: multiline ? 1500 : 200,
          placeholder: inline && field.singleLine ? undefined :
            inline ? field.label.replace(/^(?:Excerpt|Example) \d+\s*[,·]\s*/, '') : 'Enter your answer' }));
    }

    function boxedOptions(field, fieldIndex) {
      const multiple = field.maxChoices > 1 || field.allThatApply;
      const picked = selectedOptions(field, answers[fieldIndex]);
      const key = selectedOptions(field, field.answer);
      const grade = currentGrade(saved, fieldIndex, field.answer, field);
      const full = picked.length >= (field.maxChoices || field.options.length);
      return h('div', { key: fieldIndex, role: multiple ? 'group' : 'radiogroup',
        className: 'pp-boxed-options', 'aria-label': field.label },
      field.options.map((option, index) => {
        const selected = picked.includes(option);
        const result = grade && (key.includes(option) ? (selected ? 'correct' : 'missed') : selected ? 'incorrect' : undefined);
        return h('label', { key: option, 'data-result': result || undefined, style: position(field.optionBoxes[index]) },
          h('input', { type: multiple ? 'checkbox' : 'radio', name: 'slide-choice-' + fieldIndex,
            className: 'sr-only', checked: selected, disabled: multiple && full && !selected,
            'aria-describedby': grade ? 'pp-feedback-' + fieldIndex : undefined,
            onChange: event => {
              const next = multiple ? field.options.filter(item => item === option ? event.target.checked : picked.includes(item)).join(', ') : option;
              save({ ...saved, answers: { ...answers, [fieldIndex]: next } });
            } }),
          h('span', { className: 'sr-only' }, option),
          h('span', { className: 'pp-boxed-indicator' + (field.squareBoxes ? ' pp-square-indicator' : '') +
            (field.optionSeparator ? ' pp-chord-indicator' : ''), 'aria-hidden': true },
            result === 'incorrect' ? '×' : null));
      }));
    }

    function canMark(field, value) {
      if (!field.options) return Boolean(value?.trim());
      const count = selectedOptions(field, value).length;
      return field.allThatApply ? count > 0 : count === (field.maxChoices || 1);
    }
    async function nextClip(index) {
      const request = ++mediaRequest.current;
      const audio = mediaRef.current;
      if (!audio) return;
      setAudioError(false);
      setVideoError(false);
      const isPlayingClip = clipIndex === index && !audio.paused;
      if (!audio.paused || (videoRef.current && !videoRef.current.paused)) await stopMedia();
      if (request !== mediaRequest.current || !audio.isConnected || isPlayingClip) return;
      if (clipIndex !== index && clips[clipIndex].file === clips[index].file) audio.currentTime = 0;
      if (clipIndex !== index || videoIndex != null) {
        ReactDOM.flushSync(() => {
          setClip(index);
          setVideo(null);
        });
      }
      if (audio.ended) audio.currentTime = 0;
      try { await audio.play(); }
      catch (error) {
        if (request === mediaRequest.current && error.name !== 'AbortError') setAudioError(true);
      }
    }
    async function nextVideo(index) {
      const request = ++mediaRequest.current;
      setVideoError(false);
      setAudioError(false);
      if ([mediaRef.current, videoRef.current].some(media => media && !media.paused)) await stopMedia();
      if (request !== mediaRequest.current) return;
      ReactDOM.flushSync(() => setVideo(index));
      const video = videoRef.current;
      if (!video) return;
      video.focus({ preventScroll: true });
      // Native controls are available if the browser requires another gesture.
      video.play().catch(error => {
        if (request === mediaRequest.current && error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
          setVideo(null);
          setVideoError(true);
        }
      });
    }
    function showSlideView(index) {
      if (index !== keyIndex) setKeyIndex(index);
      canvasRef.current?.scrollIntoView({ block: 'start' });
    }
    function toggleWord(index) {
      const selected = selectedWords.includes(index)
        ? selectedWords.filter(word => word !== index)
        : [...selectedWords, index].sort((a, b) => a - b);
      if (selected.length <= wordSelection.correct.length) {
        save({ ...saved, wordSelection: { ...saved.wordSelection, selected } });
      }
    }
    function submit(event) {
      event.preventDefault();
      mediaRequest.current += 1;
      stopMedia();
      if (wordSelection) {
        if (selectedWords.length) save({ ...saved, wordSelection: { selected: selectedWords, submitted: selectedWords } });
        return;
      }
      const next = {};
      fields.forEach((field, index) => {
        const value = (answers[index] || '').trim();
        if (field.answer && canMark(field, value)) next[index] = { submitted: answers[index], correct: markAnswer(value, field.answer, field) };
      });
      if (reviewSources.length) showSlideView(0);
      save({ answers, graded: next, reviewed: reviewSources.length > 0 });
    }
    const artwork = showingKey ? keyArtwork : svg;
    const choiceBounds = fields.length === 1 && fields[0].options ? fields[0].optionBoxes || boxes.filter(Boolean) : [];
    const optionsBottom = Math.max(0, ...choiceBounds.map(([, y, , height]) => y + height));
    const choiceActions = optionsBottom > 0 && optionsBottom < 86;
    const positionedSubmit = !choiceActions && submitStyle;
    const submitButton = h('button', { type: 'submit', className: 'pp-primary' + (positionedSubmit ? ' pp-submit-inline' : ''),
      style: positionedSubmit || undefined, disabled: !fields.some((field, index) => canMark(field, answers[index])) }, 'Submit');
    const gradedFields = fields.flatMap((field, index) => {
      const grade = currentGrade(saved, index, field.answer, field);
      return grade ? [{ field, index, grade }] : [];
    });
    const dropdownResults = gradedFields.filter(({ field }) => field.options && !field.optionBoxes)
      .map(({ field, index, grade }) => h('span', { key: index, id: 'pp-feedback-' + index },
        field.label + (grade.correct ? ' · Correct. ' : ' · Incorrect. ')));
    const feedbackItems = gradedFields.filter(({ field }) => !field.options || field.optionBoxes)
      .map(({ field, index, grade }) => {
        const expected = selectedOptions(field, field.answer);
        const matched = selectedOptions(field, answers[index]).filter(option => expected.includes(option)).length;
        const answer = field.options && !field.maxChoices
          ? field.options.find(option => markAnswer(option, field.answer)) || field.answer : field.answer;
        const correctAnswer = field.optionSeparator ? answer.split(' ').join(field.optionSeparator) : answer;
        const result = field.maxChoices > 1 ? matched + ' of ' + expected.length + ' correct' : grade.correct ? 'Correct' : 'Incorrect';
        return h('li', { key: index, id: 'pp-feedback-' + index, 'data-result': grade.correct ? 'correct' : 'incorrect' },
          h('strong', null, field.label + ' · ' + result),
          !grade.correct && h('div', null, (field.maxChoices > 1 || field.allThatApply ? 'Correct answers: ' : 'Correct answer: ') + correctAnswer));
      });
    const feedback = feedbackItems.length > 0 && h('ul', { className: 'pp-review', 'aria-live': 'polite' }, feedbackItems);
    function audioButton(index, listed = false) {
      const playing = audioPlaying && clipIndex === index;
      const label = playing ? 'Pause' : 'Play';
      return h('button', { key: index, className: 'pp-audio-play' + (listeningQuestion ? ' pp-audio-icon-only' : ''),
        type: 'button', 'aria-label': label + ' audio ' + (index + 1), onClick: () => nextClip(index) },
        playbackGlyph(playing ? 'pause' : 'play'), !listeningQuestion && (listed ? label + ' ' + (index + 1) : label));
    }
    const audioTray = svg && !listeningQuestion && audioBoxes.includes(null) &&
      h('div', { className: 'pp-audio-tray', role: 'group', 'aria-label': 'Audio clips' },
        audioBoxes.map((box, index) => box === null && audioButton(index, clips.length > 1)));
    const canvas = h('div', { className: 'pp-slide-canvas', ref: canvasRef },
        artwork ? h('div', { className: 'pp-slide-art', 'aria-label': showingKey ? 'Answer key' : undefined,
          dangerouslySetInnerHTML: { __html: artwork } }) :
          (showingKey ? keyArtwork === null : error) ? h(LoadError, {
            message: showingKey ? 'The answer key could not be loaded.' : error,
            retry: showingKey ? () => { setReview(null); setKeyAttempt(attempt => attempt + 1); }
              : () => { setError(''); setArtworkAttempt(attempt => attempt + 1); },
          }) :
            h(Loading, { label: showingKey ? 'Loading answers' : 'Loading slide' }),
        svg && clips.map((clip, index) => {
          const box = listeningQuestion ? clip.box : audioBoxes[index];
          return box && h('div', { key: index, className: 'pp-positioned pp-clip-trigger', style: position(box) },
            audioButton(index));
        }),
        svg && videos.map((video, index) => h('div', { key: index, className: 'pp-positioned pp-video', style: position(video.box) },
          videoIndex === index ? h('video', { src: route + video.file, ref: videoRef, controls: true, playsInline: true,
            'aria-label': 'Video ' + (index + 1), onError: () => { setVideo(null); setVideoError(true); } }) :
            h('button', { type: 'button', className: 'ig-preview-play', onClick: () => nextVideo(index), 'aria-label': 'Play video ' + (index + 1) }, playbackGlyph('play')))),
        svg && !showingKey && fields.map((field, index) => boxes[index] && answerInput(field, index, true)),
        svg && !showingKey && fields.map((field, index) => field.optionBoxes && boxedOptions(field, index)),
        words.length > 0 && h('div', { role: 'group', className: 'pp-word-targets', 'aria-label': 'Underline chord-change words' },
          words.map(({ box, label }, offset) => {
            const index = offset + 1;
            const selected = selectedWords.includes(index);
            const correct = wordSelection.correct.includes(index);
            const result = wordGrade && (selected ? (correct ? 'correct' : 'incorrect') : correct ? 'missed' : undefined);
            return h('button', {
              key: index, type: 'button', style: position(box), 'aria-pressed': selected,
              'aria-label': label + ', word ' + index + (result ? ', ' + result : ''),
              'data-result': result || undefined, onClick: () => toggleWord(index),
            });
          })),
        svg && choiceActions && h('div', { className: 'pp-boxed-controls', style: { top: (optionsBottom + 4) + '%' } },
          submitButton, feedback),
        positionedSubmit && submitButton);
    const keyAvailable = saved.reviewed && reviewSources.length > 0;
    const questions = svg && !choiceActions && fields.length > 0 && (!positionedSubmit || feedbackItems.length > 0 || keyAvailable) &&
      h('section', { className: 'pp-questions', 'aria-label': 'Slide answers' },
        showingKey && fields.some(field => !field.answer) && h('p', { role: 'status' }, 'Compare your response with the answer key.'),
        (showingKey || fields.some((field, index) => !field.optionBoxes && !boxes[index])) && h('div', { className: fields.some(field => !field.answer) ? 'pp-self-check-field' : 'pp-fields' },
          fields.map((field, index) => (showingKey || (!field.optionBoxes && !boxes[index])) && answerInput(field, index, false))),
        (!positionedSubmit || keyAvailable) && h('div', { className: 'pp-question-buttons' },
          keyAvailable && h('div', { className: 'pp-answer-key-controls', role: 'group', 'aria-label': 'Slide view' },
            h('button', { type: 'button', className: H.ToolbarButtonClass,
              'aria-pressed': !showingKey, onClick: () => showSlideView(null) }, 'Question'),
            ...reviewSources.map((source, index) => h('button', { key: source, type: 'button', className: H.ToolbarButtonClass,
              'aria-pressed': keyIndex === index, onClick: () => showSlideView(index) },
            reviewSources.length === 1 ? 'Answer key' : 'Answer key ' + (index + 1)))),
          !positionedSubmit && submitButton),
        feedback);
    const wordControls = wordSelection && svg && (words.length
      ? h('div', { className: 'pp-word-controls' },
        h('p', { role: 'status' }, wordGrade
          ? wordGrade.correct + ' of ' + wordGrade.answered + ' chord changes found. Dotted underlines show missed changes.'
          : selectedWords.length + ' of ' + wordSelection.correct.length + ' words selected'),
        h('button', { type: 'submit', className: 'pp-primary', disabled: selectedWords.length === 0 }, 'Submit'))
      : h('p', { className: 'pp-notice', role: 'status' }, 'The word selection could not be loaded.'));
    const marks = slideScore(slide, saved);
    const passed = marks.correct * 2 >= marks.total;
    return h('form', { className: 'pp-deck-view', 'data-deck': deck.id, onSubmit: submit },
      h('audio', { ref: mediaRef, src: clips[clipIndex] ? route + clips[clipIndex].file : undefined, preload: 'none', hidden: true,
        onPlay: () => setAudioPlaying(true), onPause: () => setAudioPlaying(false), onEnded: () => setAudioPlaying(false) }),
      (audioError || videoError) && h('p', { className: 'pp-notice', role: 'status' },
        audioError ? 'Audio could not play. Try the play button again.' : 'Video could not play. Try the play button again.'),
      h('div', { className: 'sr-only', role: 'status' }, dropdownResults),
      h('div', { className: 'pp-slide', ref: pageRef, role: 'group', 'aria-label': slide.title || deck.title },
        canvas, audioTray, wordControls, questions,
        h('div', { role: 'status', className: 'pp-marks-status' },
          svg && marks.answered > 0 && marks.total > 0 && h('p', {
            className: 'pp-marks-total', 'data-passed': passed,
          },
          marks.correct + (marks.correct === 1 ? ' mark' : ' marks') + ' out of ' + marks.total,
          h('span', { className: 'sr-only' }, passed ? ' Pass.' : ' Below pass.')))));
  }

  function App() {
    const [catalog, setCatalog] = useState(null);
    const [progress, setProgress] = useState(readProgress);
    const [level, setLevel] = useState(progress.level || 'N5');
    const deckId = progress.deck || null;
    const [deck, setContent] = useState(null);
    const [screen, setScreen] = useState('loading');
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [menu, setMenu] = useState('');
    const [expanded, setExpanded] = useState(false);
    const pageRef = useRef(null);
    const preparedPage = useRef(null);
    const audioRef = useRef(null);
    const videoRef = useRef(null);
    const moving = useRef(false);
    const linkSelection = useRef(new URLSearchParams(location.search));

    useEffect(() => {
      if (!expanded || menu) return;
      function exitExpandedView(event) {
        if (event.key === 'Escape') setExpanded(false);
      }
      document.addEventListener('keydown', exitExpandedView);
      return () => document.removeEventListener('keydown', exitExpandedView);
    }, [expanded, menu]);

    useEffect(() => {
      const controller = new AbortController();
      async function open() {
        const { signal } = controller;
        if (new URLSearchParams(location.hash.slice(1)).has('access')) {
          history.replaceState(history.state, '', location.pathname + location.search);
        }
        const list = await fetchData('catalog.json', { signal });
        const requestedLevel = linkSelection.current.get('level');
        const requestedDeck = linkSelection.current.get('deck');
        const sharedLevel = Object.hasOwn(list.levels, requestedLevel) ? requestedLevel : null;
        const sharedDeck = list.decks.find(item => item.id === requestedDeck && item.level === sharedLevel);
        setProgress(current => {
          const migrated = migrateSplitDeckProgress(current, list.decks);
          return sharedLevel ? { ...migrated, level: sharedLevel, deck: sharedDeck?.id || null } : migrated;
        });
        if (sharedLevel) {
          setLevel(sharedLevel);
        } else if (!list.levels[level]) {
          const firstLevel = Object.keys(list.levels)[0];
          setLevel(firstLevel);
          setProgress(current => ({ ...current, level: firstLevel }));
        }
        setCatalog(list);
        setScreen('ready');
      }
      open().catch(error => {
        if (error.name !== 'AbortError') setScreen('error');
      });
      return () => controller.abort();
    }, [loadAttempt]);

    useEffect(() => {
      if (screen !== 'ready' || !catalog || !deckId) return;
      if (!catalog.decks.some(item => item.id === deckId)) {
        setProgress(current => ({ ...current, deck: null }));
        return;
      }
      const controller = new AbortController();
      setContent(null);
      fetchData('decks/' + deckId + '.json', { signal: controller.signal }).then(content => {
        setProgress(current => (splitAnswerSlides[deckId] || []).reduce(
          (next, slideId) => migrateSplitAnswers(next, content, slideId), current));
        setContent(content);
      }).catch(error => {
        if (error.name === 'AbortError') return;
        setScreen('error');
      });
      return () => controller.abort();
    }, [catalog, deckId, screen]);

    useEffect(() => { store(storageKey, JSON.stringify(progress)); }, [progress]);

    const record = progress.decks[deckId] || {};
    const savedSlideId = deck?.slideRedirects?.[record.slide] || record.slide;
    const slide = deck?.slides.find(item => item.id === savedSlideId) || deck?.slides[0];
    const index = deck?.slides.indexOf(slide) ?? -1;
    const navigation = deck && sectionNavigation(deck.slides, deck.sections, index);
    const saved = (record.saved || {})[slide?.id] || {};
    const { correct, answered, accuracy } = deckScore(deck?.slides || [], record.saved);
    function updateDeck(change) {
      setProgress(previous => ({
        ...previous,
        decks: { ...previous.decks, [deckId]: change(previous.decks[deckId] || {}) },
      }));
    }
    function resetScore() {
      updateDeck(current => ({ ...current, saved: {} }));
    }
    function save(result) {
      const response = splitAnswerSlides[deck.id]?.includes(slide.id)
        ? { ...result, answerFormat: 'split' } : result;
      updateDeck(current => ({ ...current, saved: { ...current.saved, [slide.id]: response } }));
    }
    async function stopMedia() {
      await Promise.all([audioRef.current, videoRef.current].filter(media => media && !media.paused).map(media => H.fadeOutAudio(media)));
    }
    async function moveTo(target) {
      if (!target || target.id === slide?.id || moving.current) return;
      const page = pageRef.current;
      moving.current = true;
      try {
        await stopMedia();
        if (page !== pageRef.current) return;
        const fade = document.startViewTransition &&
          !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const artwork = fade && await loadSlideArtwork(target).catch(() => '');
        if (page !== pageRef.current) return;
        if (!artwork) {
          updateDeck(current => ({ ...current, slide: target.id }));
          return;
        }
        const root = document.documentElement;
        root.dataset.ppSlideFade = '';
        const chrome = document.querySelector(expanded ? '.pp-toolbar' : 'header');
        root.style.setProperty('--pp-fade-header-edge', (chrome?.getBoundingClientRect().bottom || 0) + 'px');
        await document.startViewTransition(() => {
          if (page !== pageRef.current) return;
          preparedPage.current = { slide: target, artwork };
          ReactDOM.flushSync(() => updateDeck(current => ({ ...current, slide: target.id })));
        }).finished;
      } finally {
        delete document.documentElement.dataset.ppSlideFade;
        document.documentElement.style.removeProperty('--pp-fade-header-edge');
        moving.current = false;
      }
    }
    async function choose(levelCode, id = null) {
      await stopMedia();
      preparedPage.current = null;
      setExpanded(false);
      setMenu('');
      setContent(null);
      setLevel(levelCode);
      setProgress(current => ({ ...current, level: levelCode, deck: id }));
    }
    function arrow(forward) {
      return h('button', { type: 'button', className: H.ToolbarButtonClass + ' pp-arrow',
        'aria-label': forward ? 'Next slide' : 'Previous slide', disabled: !deck?.slides[index + (forward ? 1 : -1)],
        onClick: () => moveTo(deck.slides[index + (forward ? 1 : -1)]),
      }, glyph('next', forward ? 'h-6 w-6' : 'h-6 w-6 rotate-180'));
    }

    const validDecks = catalog?.decks.filter(item => item.level === level) || [];
    const menuProps = { open: menu, setMenu };
    const slidePercentage = deck?.slides.length ? Math.round(100 * (index + 1) / deck.slides.length) : 0;
    const shareUrl = new URL(location.pathname, location.origin);
    shareUrl.searchParams.set('level', level);
    if (deckId) shareUrl.searchParams.set('deck', deckId);
    return h('div', { className: H.shell.pageShellClass },
      h(H.AppHeader, { icon: './app-icons/powerpoints-icon.svg', title: 'PowerPoints',
        subtitle: 'Work through classroom presentations and listening exercises.',
        profileShowQr: screen === 'ready', profileUsesSharedSettings: false, profileShareUrl: shareUrl.href,
        profileLabel: deck?.title || catalog?.levels[level] },
        deck && h('div', { className: 'pp-stat-row' },
          h(ScoreStat, { key: deck.id, value: correct + '/' + answered, accuracy, onReset: resetScore }),
          h(Stat, { label: 'Slide', value: (index + 1) + '/' + deck.slides.length,
            subtitle: 'Progress: ' + slidePercentage + '%', fill: slidePercentage, fillColor: 'rgba(87,83,78,.15)' }))),
      h('div', { className: H.shell.pageContentClass },
        h('main', { className: H.shell.mainShellClass + ' pp-shell' +
          (expanded && screen === 'ready' && deck ? ' pp-shell-expanded' : '') },
          screen === 'loading' ? h(Loading, { label: 'Loading PowerPoints' }) :
          screen === 'error' ? h(LoadError, {
            message: 'PowerPoints could not be loaded.',
            retry: () => {
              setScreen('loading');
              setLoadAttempt(attempt => attempt + 1);
            },
          }) :
            h(React.Fragment, null,
              h('div', { className: 'hub-toolbar pp-toolbar' },
                h('div', { className: 'hub-toolbar-left' },
                  deckId ? h('button', { type: 'button', className: H.ToolbarButtonClass + ' gap-2',
                    onClick: () => choose(level), title: 'Choose another PowerPoint' },
                    glyph('next', 'h-[27.8px] w-[27.8px] rotate-180'), h('span', null, 'PowerPoints')) :
                  h(Menu, { ...menuProps, id: 'level', label: catalog.levels[level] || 'Level', current: level, icon: 'levels',
                    content: h(H.LevelMenu, { activeLevel: level, updateUrl: false,
                      levels: Object.fromEntries(Object.entries(catalog.levels).map(([code, label]) => [code, { label }])),
                      onSelect: code => { setMenu(''); choose(code); },
                    }) })),
                deck ? h('div', { className: 'hub-toolbar-feedback' },
                  arrow(false),
                  h(Menu, { ...menuProps, id: 'section', label: navigation.current.title, position: 'left-1/2 -translate-x-1/2',
                    items: navigation.stops.map(({ index: target, title }, position) => ({
                      id: deck.slides[target].id, label: (position + 1) + '. ' + title, checked: target === navigation.current.index,
                      action: () => moveTo(deck.slides[target]),
                    })) }),
                  arrow(true)) : !deckId && h('h2', { className: 'pp-catalog-title' }, 'Choose PowerPoint'),
                h('div', { className: 'hub-toolbar-right' }, deck && h('button', {
                  type: 'button', className: H.ToolbarButtonClass,
                  'aria-label': expanded ? 'Exit full screen' : 'Full screen',
                  onClick: () => setExpanded(value => !value),
                },
                h('svg', { className: 'h-5 w-5', viewBox: '0 0 24 24', 'aria-hidden': true },
                  h('path', { d: expanded
                    ? 'M4 9h5V4 M20 9h-5V4 M4 15h5v5 M20 15h-5v5'
                    : 'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',
                    fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }))))),
              deck && slide ? h(Slide, { key: deck.id + ':' + slide.id, deck, slide,
                initialArtwork: preparedPage.current?.slide === slide ? preparedPage.current.artwork : undefined,
                saved, save, pageRef, mediaRef: audioRef, videoRef, stopMedia, expanded }) :
                deckId ? h(Loading, { label: 'Loading presentation' }) :
                  h('section', { className: 'pp-catalog', 'aria-label': 'PowerPoints for ' + (catalog.levels[level] || 'this level') },
                    validDecks.map(item => h('button', { key: item.id, type: 'button', onClick: () => choose(level, item.id) },
                      h('img', { src: collectionGlyphs[item.id.slice(item.level.length + 1)] || './ui-icons/concept-collections.svg', alt: '' }),
                      h('span', null, h('strong', null, item.title), h('small', null, item.count + ' slides')),
                      h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true },
                        h('path', { d: 'M9 5l7 7-7 7', fill: 'none', stroke: 'currentColor',
                          strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' })))))))));
  }

  ReactDOM.createRoot(document.getElementById('root')).render(h(App));
})();
