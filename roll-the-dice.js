(function () {
  'use strict';

  const { createElement: h, useEffect, useRef, useState } = React;
  const H = window.MLH;
  const snakes = window.MLHSnakesAndLadders;
  const app = snakes ? 'snakes' : 'dice';
  const title = snakes ? 'Snakes and Ladders' : 'Dice';
  const subtitle = snakes ? 'Roll the die and answer music questions in a two-player race to the finish.'
    : 'Roll two dice and answer music questions to claim squares in a two-player game.';
  const diceIcon = './app-icons/roll-the-dice-icon.svg';
  const icon = snakes ? './app-icons/snakes-and-ladders-icon.svg?v=4011e8f6751c' : diceIcon;
  const levels = {
    N3: { label: 'National 3' }, N4: { label: 'National 4' }, N5: { label: 'National 5' },
    H: { label: 'Higher' }, AH: { label: 'Advanced Higher' },
  };
  const levelCodes = Object.keys(levels);
  const banks = {
    literacy: { label: 'Music Literacy', icon: './app-icons/charades-collection-music-literacy.svg' },
    concepts: { label: 'Music Concepts', icon: './ui-icons/definition.svg' },
    instruments: { label: 'Instruments', icon: './ui-icons/keyboard.svg' },
    styles: { label: 'Styles', icon: './app-icons/charades-collection-styles.svg' },
  };
  const audioPrompts = {
    instruments: 'Which instrument can you hear?',
    styles: 'What style of music can you hear?',
  };
  const bankOptions = Object.fromEntries(Object.entries(banks).map(([key, { label, icon }]) => [
    key,
    {
      icon: h('img', { src: icon, alt: '', className: key === 'literacy' ? 'rd-bank-icon rd-bank-icon-literacy' : 'rd-bank-icon' }),
      label: audioPrompts[key] ? h('span', null, label, ' ',
        h('span', { className: 'rd-audio-tag' },
          h('img', { src: './ui-icons/audio-svgrepo-com.svg?v=20260722-smaller15', alt: 'Audio' }))) : label,
    },
  ]));
  const collectionBankOptions = {
    concepts: { ...bankOptions.concepts, label: 'Definitions' },
    instruments: bankOptions.instruments,
    styles: bankOptions.styles,
  };
  const boardSize = 6;
  const diceModes = { majority: 'Majority', line: 'Line' };
  const diceFaces = [[5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];

  function diceWin(cells, mode) {
    if (cells.length !== boardSize * boardSize) return null;
    for (const player of [1, 2]) {
      if (mode === 'majority') {
        if (cells.filter(cell => cell.owner === player).length >= 19) return { player };
        continue;
      }
      const ownsSquare = index => cells[index].owner === player;
      for (let index = 0; index < boardSize; index++) {
        const row = cells.slice(index * boardSize, (index + 1) * boardSize);
        if (row.every(cell => cell.owner === player)) return { player, line: `row ${index + 1}` };
        if (row.every((_, rowIndex) => ownsSquare(rowIndex * boardSize + index))) return { player, line: `column ${index + 1}` };
      }
    }
    return null;
  }

  function definitionClue(definition, terms) {
    const names = [...new Set(terms.filter(name => name && name.length > 1))]
      .sort((a, b) => b.length - a.length)
      .map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!names.length) return definition;
    const term = '(?:' + names.join('|') + ')';
    const description = definition.replace(new RegExp('^(?:An? |The )?' + term + ' (?:(?:is|are|means?) |(?=lasts?\\b))', 'i'), '');
    const clue = description.replace(new RegExp('(?<![\\p{L}\\p{N}])' + term + '(?![\\p{L}\\p{N}])', 'giu'), '___');
    return clue.charAt(0).toLocaleUpperCase('en-GB') + clue.slice(1);
  }

  const conceptLevels = Object.fromEntries(levelCodes.map(code => [levels[code].label, code]));
  const questions = {
    literacy: window.MLHLiteracyBoardQuestions,
    concepts: window.MUSIC_CONCEPTS.concepts.map(concept => ({
      level: conceptLevels[concept.level],
      prompt: definitionClue(window.MUSIC_CONCEPTS_SIMPLE[concept.id] || concept.definition, [concept.name, ...(concept.aliases || [])]),
      answer: concept.name,
    })),
  };

  async function loadLiteracyQuestions() {
    const quiz = window.MLHMusicLiteracyQuiz;
    await quiz.ready;
    let reviews;
    try {
      const saved = localStorage.getItem(quiz.storageKey);
      if (saved) reviews = await window.MusicDictionaryQuizCore.applyReviews(quiz.bank, JSON.parse(saved).records);
    } catch {
      // The published questions remain usable if browser storage is unavailable.
    }
    questions.literacy = [...questions.literacy, ...quiz.bank.questions.flatMap(original => {
      if (['scales-key-signatures-n5', 'scales-key-signatures-ah', 'bass-line-from-chords'].includes(original.conceptId)) return [];
      const review = reviews?.get(original.id);
      if (review?.deleted) return [];
      const question = review?.question || original;
      const illustration = quiz.pictureFor(original);
      const answer = question.options?.find(option => question.answer?.correctOptionIds?.includes(option.id));
      if (!illustration?.picture || !answer?.text) return [];
      return [{ level: question.levelCode, topic: 'quiz', prompt: question.prompt, answer: answer.text, illustration }];
    })];
  }

  function shuffle(items) {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
    }
    return shuffled;
  }

  function literacyPictureKey(picture) {
    const config = typeof picture === 'string' ? { symbols: picture } : picture;
    const noteSymbols = { quarterNoteStemUp: 'q', halfNoteStemUp: 'h', wholeNote: 'w' };
    const drawnNote = config.staff === 'none' && config.scores?.length === 1
      ? /^rhythm B4\/([whq](?:\.)?)$/.exec(config.scores[0])?.[1] : null;
    const noteValue = drawnNote || noteSymbols[config.symbols];
    if (noteValue) return 'note-value:' + noteValue;
    return JSON.stringify([config.src, config.signatures, config.symbols, config.scores, config.staff || 'full']);
  }

  function selectLiteracyQuestions(items, count, usedPictures) {
    const topics = new Map();
    for (const item of shuffle(items)) {
      if (!topics.has(item.topic)) topics.set(item.topic, []);
      topics.get(item.topic).push(item);
    }
    const result = [];
    const queues = [...topics.values()];
    while (result.length < count && queues.some(queue => queue.length)) {
      for (const queue of queues) {
        const item = queue.pop();
        if (!item) continue;
        const key = literacyPictureKey(item.illustration.picture);
        if (usedPictures.has(key)) continue;
        usedPictures.add(key);
        result.push(item);
        if (result.length === count) break;
      }
    }
    return result;
  }

  function newGame(level, bank, selectedLevelOnly, collection, recordings) {
    const size = snakes ? snakes.count : boardSize * boardSize;
    const rank = levelCodes.indexOf(level);
    const clips = recordings?.[bank];
    let eligible;
    if (audioPrompts[bank]) {
      const pool = !clips ? [] : collection
        ? window.MLHBingo.collectionPool({ ...collection, concepts: shuffle(collection.concepts) }, clips)
        : window.MLHBingo.candidates(level, clips);
      eligible = pool.map(({ name, audio, level }) => ({ answer: name, audio, level }));
    } else if (collection) {
      eligible = window.MLHGameCollections.bingoConcepts(collection)
        .map(({ name, clue }) => ({ answer: name, prompt: clue }));
    } else {
      eligible = questions[bank].filter(question => question.prompt && levelCodes.includes(question.level));
    }
    const usedPictures = new Set();
    const take = bank === 'literacy'
      ? (items, count) => selectLiteracyQuestions(items, count, usedPictures)
      : (items, count) => shuffle(items).slice(0, count);
    const selected = take(collection ? eligible : eligible.filter(question => question.level === level), size);
    const earlier = collection || selectedLevelOnly ? [] : eligible.filter(question => levelCodes.indexOf(question.level) < rank);
    const board = [...selected, ...take(earlier, size - selected.length)];
    // Reuse clues only after the eligible pool has been exhausted.
    const repeatPool = board.slice();
    while (board.length < size && repeatPool.length) {
      board.push(...shuffle(repeatPool).slice(0, size - board.length));
    }
    const player = Math.random() < 0.5 ? 1 : 2;
    if (snakes) {
      return { player, target: null, revealed: false, roll: null, rollNumber: 0, ...snakes.opening(player, shuffle(board)) };
    }
    const cells = shuffle(board).map(question => ({ ...question, owner: 0 }));
    return { cells, player, target: null, revealed: false, roll: null, rollNumber: 0, message: '' };
  }

  function Die({ value, tone, rolling = false }) {
    return h('span', { className: 'rd-die ' + tone + (rolling ? ' rd-die-rolling' : ''), 'aria-hidden': true },
      value ? diceFaces[value - 1].map(pip => h('i', { key: pip, style: { gridArea: `${Math.ceil(pip / 3)} / ${(pip - 1) % 3 + 1}` } })) : null);
  }

  function renderClue(cell, selected, audioControl) {
    if (cell.audio) {
      return (selected && audioControl) || h('img', { className: 'rd-audio-icon', src: './ui-icons/audio-svgrepo-com.svg', alt: 'Audio clue' });
    }
    if (cell.illustration) {
      const { picture, description } = cell.illustration;
      return h('div', { className: 'rd-notation', role: 'img', 'aria-label': description },
        h(window.MLHLiteracyNotation.LiteracyPicture, { picture, fitInk: true, vectorSymbols: true, minScoreFrameHeight: 72 }));
    }
    return h('span', { className: 'rd-clue' }, cell.prompt);
  }

  function Board({ cells, target, audioControl }) {
    return h('table', { className: 'rd-board', 'aria-label': 'Question board' },
      h('thead', null, h('tr', null,
        h('td', { className: 'rd-board-corner' }),
        ...Array.from({ length: boardSize }, (_, index) =>
          h('th', { key: index, scope: 'col' }, h('span', { className: 'sr-only' }, 'Column ' + (index + 1)), h(Die, { value: index + 1, tone: 'rd-column' }))))),
      h('tbody', null, ...Array.from({ length: boardSize }, (_, row) =>
        h('tr', { key: row },
          h('th', { scope: 'row' }, h('span', { className: 'sr-only' }, 'Row ' + (row + 1)), h(Die, { value: row + 1, tone: 'rd-row' })),
          ...cells.slice(row * boardSize, (row + 1) * boardSize).map((cell, column) => {
            const index = row * boardSize + column;
            const selected = index === target;
            const attributes = {
              className: 'rd-square' + (selected ? ' rd-square-active' : '') + (cell.owner ? ' rd-square-claimed rd-player-' + cell.owner : ''),
            };
            return h('td', { key: column },
              h('div', attributes, renderClue(cell, selected, audioControl),
                cell.owner > 0 && h('span', { className: 'sr-only' }, `Claimed by Player ${cell.owner}`)));
          })))));
  }

  function App() {
    const params = new URLSearchParams(location.search);
    const collections = window.HubCollections;
    const [collection] = useState(() => collections.selected());
    const [level, setLevel] = useState(() => Object.hasOwn(levels, params.get('level')) ? params.get('level') : snakes ? 'H' : 'N5');
    const availableBanks = collection ? collectionBankOptions : bankOptions;
    const [bank, setBank] = useState(() => Object.hasOwn(availableBanks, params.get('questions'))
      ? params.get('questions') : (collection || snakes) ? 'concepts' : 'literacy');
    const [selectedLevelOnly, setSelectedLevelOnly] = useState(() => params.get('selectedLevelOnly') === '1');
    const [mode, setMode] = useState(() => !snakes && params.get('mode') === 'line' ? 'line' : 'majority');
    const [game, setGame] = useState(() => newGame(level, bank, selectedLevelOnly, collection));
    const [counterMove, setCounterMove] = useState(null);
    const movementTimer = useRef(null);
    const [recordings, setRecordings] = useState(null);
    const [catalogueError, setCatalogueError] = useState(false);
    const [audioRetry, setAudioRetry] = useState(0);
    const [audioState, setAudioState] = useState('idle');
    const [audioError, setAudioError] = useState(false);
    const playback = useRef(null);
    const rollSound = useRef(null);
    const [menu, setMenu] = useState('');
    const levelMenu = useRef(null);
    const settingsMenu = useRef(null);
    const audioPrompt = audioPrompts[bank];

    useEffect(() => {
      if (!audioPrompt || recordings) return undefined;
      const request = new AbortController();
      setCatalogueError(false);
      fetch('./music-dictionary/quiz-data/audio-library-selection.json', { signal: request.signal })
        .then(response => {
          if (!response.ok) throw Error('Audio catalogue unavailable');
          return response.json();
        })
        .then(({ entries }) => {
          if (request.signal.aborted) return;
          const clips = window.MLHBingo.recordings(entries);
          setRecordings(clips);
          setGame(newGame(level, bank, selectedLevelOnly, collection, clips));
        })
        .catch(() => { if (!request.signal.aborted) setCatalogueError(true); });
      return () => request.abort();
    }, [audioPrompt, audioRetry, bank, collection, level, recordings, selectedLevelOnly]);

    useEffect(() => {
      const pausePlayback = () => {
        playback.current?.pause();
        rollSound.current?.pause();
      };
      window.addEventListener('pagehide', pausePlayback);
      return () => {
        window.removeEventListener('pagehide', pausePlayback);
        pausePlayback();
        clearTimeout(movementTimer.current);
        playback.current = null;
      };
    }, []);

    H.useClickOutside([levelMenu, settingsMenu], [() => setMenu(current => current === 'level' ? '' : current), () => setMenu(current => current === 'settings' ? '' : current)]);
    useEffect(() => {
      if (!menu) return;
      const close = event => {
        if (event.key !== 'Escape') return;
        setMenu('');
        (menu === 'level' ? levelMenu : settingsMenu).current?.querySelector('button')?.focus();
      };
      document.addEventListener('keydown', close);
      return () => document.removeEventListener('keydown', close);
    }, [menu]);

    const scores = snakes ? null : [1, 2].map(player => game.cells.filter(cell => cell.owner === player).length);
    const diceResult = snakes ? null : diceWin(game.cells, mode);
    const winner = snakes ? game.winner : diceResult?.player;
    const ready = game.cells.length === (snakes ? snakes.finish : boardSize * boardSize);
    const finished = ready && (winner > 0 || (!snakes && scores[0] + scores[1] === game.cells.length));
    const current = game.cells[game.target];
    const playerName = 'Player ' + game.player;
    let guidance = game.message || `${playerName}, roll the dice.`;
    if (audioPrompt && !recordings) {
      guidance = catalogueError ? 'The audio catalogue couldn’t load.' : 'Loading audio clues…';
    } else if (!ready && bank === 'literacy') {
      guidance = 'No illustrated Music Literacy questions are available for this level. Change the level or question bank.';
    } else if (!ready) {
      guidance = !audioPrompt ? 'No questions are available. Choose another level or question bank.' : collection
        ? 'This collection has no recordings in this question bank. Choose Definitions or a different audio bank.'
        : 'There are no recordings for this level. Change the level or question bank, or turn off Selected Level Only.';
    } else if (counterMove) {
      guidance = counterMove.message;
    } else if (finished) {
      guidance = snakes ? `Player ${winner} reaches the finish and wins. Select Reset to play again.` : winner
        ? diceResult.line ? `Player ${winner} completes ${diceResult.line} and wins. Select Reset to play again.`
          : `Player ${winner} wins with ${scores[winner - 1]} squares. Select Reset to play again.`
        : 'It’s a draw. Select Reset to play again.';
    } else if (game.target !== null) {
      guidance = current.audio ? audioPrompt : current.illustration || snakes ? current.prompt
        : `${playerName}, name the highlighted concept, then select Reveal Answer.`;
    }
    const shareUrl = new URL(location.href);
    shareUrl.searchParams.set('level', level);
    shareUrl.searchParams.set('questions', bank);
    if (selectedLevelOnly) shareUrl.searchParams.set('selectedLevelOnly', '1');

    function stopAudio() {
      const clip = playback.current;
      playback.current = null;
      clip?.pause();
      setAudioState('idle');
    }

    function playAudio() {
      rollSound.current?.pause();
      setAudioError(false);
      const clip = playback.current || new Audio(current.audio);
      const failed = () => {
        if (playback.current !== clip) return;
        stopAudio();
        setAudioError(true);
      };
      if (!playback.current) {
        playback.current = clip;
        clip.addEventListener('pause', () => {
          if (playback.current === clip && clip.paused) setAudioState('idle');
        });
        clip.addEventListener('ended', () => { if (playback.current === clip) stopAudio(); }, { once: true });
        clip.addEventListener('error', failed, { once: true });
      }
      setAudioState('loading');
      clip.play().then(() => {
        if (playback.current === clip && !clip.paused) setAudioState('playing');
      }).catch(error => {
        if (error.name !== 'AbortError') failed();
      });
    }

    function pauseAudio() {
      playback.current?.pause();
      setAudioState('idle');
    }

    function reset(nextLevel = level, nextBank = bank, nextSelectedLevelOnly = selectedLevelOnly, nextMode = mode) {
      clearTimeout(movementTimer.current);
      movementTimer.current = null;
      setCounterMove(null);
      stopAudio();
      H.stopFeedbackSound();
      rollSound.current?.pause();
      setAudioError(false);
      setCatalogueError(false);
      if (audioPrompts[nextBank] && !recordings) setAudioRetry(value => value + 1);
      setLevel(nextLevel);
      setBank(nextBank);
      setSelectedLevelOnly(nextSelectedLevelOnly);
      setMode(nextMode);
      if (nextMode === mode) setMenu('');
      setGame(newGame(nextLevel, nextBank, nextSelectedLevelOnly, collection, recordings));
      const url = new URL(location.href);
      url.searchParams.set('level', nextLevel);
      url.searchParams.set('questions', nextBank);
      if (nextSelectedLevelOnly) url.searchParams.set('selectedLevelOnly', '1');
      else url.searchParams.delete('selectedLevelOnly');
      if (!snakes && nextMode === 'line') url.searchParams.set('mode', 'line');
      else if (!snakes) url.searchParams.delete('mode');
      history.replaceState(history.state, '', url);
    }

    function playRollSound() {
      const sound = rollSound.current ??= new Audio('./audio/concept-dice-roll.wav');
      sound.currentTime = 0;
      sound.play().catch(() => {});
    }

    function celebrateWin() {
      rollSound.current?.pause();
      H.playFeedbackSound(true, true, 'bronze').catch(() => {});
    }

    function moveSnakes(steps, next, { message, pause = 0, jumpTo } = {}) {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const stepDuration = 500;
      let step = 0;

      function finishMove() {
        movementTimer.current = null;
        setCounterMove(null);
        setGame(next);
        if (next.winner) celebrateWin();
      }

      function land() {
        if (!jumpTo) {
          finishMove();
          return;
        }
        const square = steps.at(-1);
        const action = jumpTo > square ? 'climbs the ladder' : 'slides down the snake';
        setCounterMove({
          square: reducedMotion ? jumpTo : square,
          jumpFrom: square,
          jumpTo: reducedMotion ? null : jumpTo,
          message: `${playerName} ${action} to ${jumpTo}.`,
        });
        movementTimer.current = setTimeout(finishMove, reducedMotion ? 650 : snakes.jumpDuration(square, jumpTo));
      }

      function advance() {
        setCounterMove({ square: steps[step++], message });
        movementTimer.current = setTimeout(step < steps.length ? advance : land, stepDuration);
      }

      setCounterMove({ square: null, message });
      movementTimer.current = setTimeout(reducedMotion ? land : advance, pause);
    }

    function rollSnakes(value) {
      const next = snakes.roll(game, value);
      const start = game.positions[game.player - 1];
      const steps = snakes.counterSteps(start, value);
      // Unlock audio on the click so the fanfare can play after the counter lands.
      if (next.winner) H.prepareFeedbackSound();
      playRollSound();
      setGame({ ...game, roll: next.roll, rollNumber: next.rollNumber });
      moveSnakes(steps, next, {
        message: 'Moving...',
        pause: 600,
        jumpTo: game.jumps[steps.at(-1)],
      });
    }

    function roll() {
      if (!ready || finished || game.target !== null || movementTimer.current !== null) return;
      const row = Math.floor(Math.random() * boardSize);
      if (snakes) {
        rollSnakes(row + 1);
        return;
      }
      playRollSound();
      const column = Math.floor(Math.random() * boardSize);
      const target = row * boardSize + column;
      setGame(state => {
        if (state.target !== null || state.cells.every(cell => cell.owner)) return state;
        const rolled = { ...state, roll: [row + 1, column + 1], rollNumber: state.rollNumber + 1 };
        if (state.cells[target].owner) {
          const player = 3 - state.player;
          return { ...rolled, player, message: `That square is already claimed. Player ${player}, roll the dice.` };
        }
        return { ...rolled, target, revealed: false, message: '' };
      });
    }

    function reveal() {
      stopAudio();
      setAudioError(false);
      setGame(state => state.target === null || state.revealed ? state : { ...state, revealed: true });
    }

    function mark(correct) {
      if (game.target === null || !game.revealed || movementTimer.current !== null) return;
      if (snakes) {
        const next = snakes.mark(game, correct);
        if (correct) setGame(next);
        else {
          const start = game.positions[game.player - 1];
          moveSnakes(snakes.counterSteps(start, game.roll[0], true), next, {
            message: `${playerName} returns to ${start}.`,
          });
        }
        return;
      }
      const player = correct ? game.player : 3 - game.player;
      const cells = game.cells.map((cell, index) => index === game.target
        ? { ...cell, owner: player } : cell);
      if (diceWin(cells, mode)) celebrateWin();
      const message = correct ? `Player ${player} claimed the square and rolls again.` : `Player ${player} takes the square and rolls next.`;
      setGame({ ...game, cells, player, target: null, revealed: false, message });
    }

    function action(label, onClick, className = '', disabled = false) {
      return h('button', { type: 'button', className: H.ToolbarButtonClass + ' ' + className, disabled, onClick }, label);
    }

    const audioControl = current?.audio && !game.revealed && h('button', {
      type: 'button',
      className: H.PlayButtonClass + ' rd-audio-play',
      onClick: audioState === 'idle' ? playAudio : pauseAudio,
    }, h('span', { className: 'hub-playback-glyph ' + (audioState === 'idle' ? 'is-play' : 'is-pause'), 'aria-hidden': true }),
    audioState === 'idle' ? 'Play' : 'Pause');

    return h('div', { className: H.shell.pageShellClass },
      h(H.AppHeader, { icon, title, subtitle, profileShareUrl: shareUrl.href, profileLabel: collection?.name || levels[level].label, profileUsesSharedSettings: false },
        h('div', { className: snakes ? 'relative' : 'rd-header-controls' },
          h('button', {
            type: 'button',
            className: H.ToolbarButtonClass + ' rd-roll',
            disabled: !ready || finished || game.target !== null || Boolean(counterMove),
            onClick: roll,
          }, h('img', { src: diceIcon, alt: '' }), h('span', null, 'Roll')),
          snakes && winner > 0 && h(H.MedalConfetti),
          !snakes && h('div', { className: 'rd-players', role: 'group', 'aria-label': 'Player scores' }, ...scores.map((score, index) =>
            h('div', { key: index, className: `rd-score rd-player-${index + 1}`, 'data-active': ready && !finished && game.player === index + 1 },
              winner === index + 1 && h(H.MedalConfetti),
              h(H.ScoreTileContent, {
                label: 'Player ' + (index + 1),
                value: score,
                subtitle: h('span', { className: 'rd-score-turn' }, 'Your turn'),
              })))))),
      h('div', { className: H.shell.pageContentClass },
        h('main', { className: H.shell.mainShellClass },
          h(H.AppToolbar, {
            className: 'rd-toolbar',
            left: h(React.Fragment, null,
              h('div', { className: 'hub-menu-anchor', ref: levelMenu },
                h(H.LevelButton, { icon: h('img', { src: './ui-icons/levels.svg', alt: '', className: 'h-5 w-5' }), activeLevel: level, activeLabel: levels[level].label, expanded: menu === 'level', ariaControls: 'rd-level-menu', dataMenuTrigger: true, onClick: () => setMenu(menu === 'level' ? '' : 'level') }),
                menu === 'level' && h(H.MenuPanel, { id: 'rd-level-menu', title: 'Level', dataMenuPanel: true },
                  h(H.LevelMenu, { levels, activeLevel: level, updateUrl: false, onSelect: next => {
                    if (next === level) setMenu('');
                    else if (collection) location.href = collections.standardLevelUrl(next);
                    else reset(next);
                  } }))),
              h('div', { className: 'hub-menu-anchor', ref: settingsMenu },
                h(H.CustomiseButton, { icon: h('img', { src: './ui-icons/customise.svg', alt: '', className: 'h-[26px] w-[26px]' }), expanded: menu === 'settings', ariaControls: 'rd-settings', dataMenuTrigger: true, onClick: () => setMenu(menu === 'settings' ? '' : 'settings') }),
                menu === 'settings' && h(H.MenuPanel, { id: 'rd-settings', title: 'Customise', dataMenuPanel: true, floating: true },
                  !snakes && h('div', { className: 'rd-settings-section', role: 'group', 'aria-label': 'Game mode' },
                    h(H.MenuSubheading, null, 'Game mode'),
                    h('div', { className: 'grid grid-cols-2 gap-2' }, ...Object.entries(diceModes).map(([key, label]) =>
                      h('button', { key, type: 'button', 'aria-pressed': mode === key,
                        className: H.ToolbarButtonClass + (mode === key ? ' rd-mode-active' : ''),
                        onClick: () => {
                          if (key !== mode) reset(level, bank, selectedLevelOnly, key);
                        },
                      }, label))),
                    h('p', { className: 'px-2 pt-2 text-xs text-stone-600' }, mode === 'line'
                      ? 'Claim all six squares in a row or column.' : 'Claim 19 squares to win.')),
                  !collection && level !== 'N3' && h('div', { className: snakes ? undefined : 'rd-settings-section', role: 'group', 'aria-label': 'Options' },
                    h(H.MenuSubheading, null, 'Options'),
                    h(H.SelectedLevelOnlyToggle, {
                      level,
                      checked: selectedLevelOnly,
                      onChange: () => reset(level, bank, !selectedLevelOnly),
                    })),
                  h('div', { className: snakes ? undefined : 'rd-settings-section', role: 'group', 'aria-label': 'Question bank' },
                    h(H.MenuSubheading, null, 'Question bank'),
                    h(H.LevelMenu, {
                      levels: availableBanks,
                      activeLevel: bank,
                      updateUrl: false,
                      onSelect: key => key === bank ? setMenu('') : reset(level, key),
                    })),
                  collections.menu(app, null, level))),
              collection && collections.clearCollectionLink(collection.name, level)),
            feedback: h('div', { className: 'rd-toolbar-game', role: 'group', 'aria-label': 'Turn and dice' },
              h('span', { className: 'sr-only', role: 'status' }, ready && !finished && `${playerName}’s turn`),
              h('div', { className: 'rd-dice', role: 'group', 'aria-label': game.roll
                ? snakes ? `Rolled ${game.roll[0]}` : `Row ${game.roll[0]}, column ${game.roll[1]}`
                : snakes ? 'Die ready' : 'Dice ready' },
                h(Die, { key: 'row-' + game.rollNumber, value: game.roll?.[0], tone: snakes ? 'rd-column' : 'rd-row', rolling: Boolean(game.roll) }),
                !snakes && h(Die, { key: 'column-' + game.rollNumber, value: game.roll?.[1], tone: 'rd-column', rolling: Boolean(game.roll) }))),
            right: h(React.Fragment, null,
              game.target !== null && !game.revealed && action('Reveal Answer', reveal),
              game.revealed && !counterMove && h('div', { className: 'rd-grading', role: 'group', 'aria-label': 'Mark answer' },
                h(H.ToolbarButton, { label: 'Correct', className: 'rd-correct', onClick: () => mark(true) }),
                h(H.ToolbarButton, { label: 'Incorrect', className: 'rd-incorrect', onClick: () => mark(false) })),
              h(H.ToolbarButton, {
                label: 'Reset',
                icon: h('img', { src: './ui-icons/restart.svg', alt: '', className: 'h-5 w-5' }),
                className: 'gap-1.5',
                textClassName: 'relative -left-[1.5px]',
                onClick: () => reset(),
              })),
          }),
          h('div', { className: 'rd-status' },
            h('p', { role: 'status' }, game.revealed && !counterMove ? h('strong', { className: 'rd-answer' }, current.answer) : guidance),
            !recordings && audioPrompt && catalogueError && action('Retry', () => setAudioRetry(value => value + 1)),
            audioError && h('p', { role: 'status' }, 'This recording couldn’t play. Select Play to try again.')),
          ready && (snakes ? h(snakes.Board, { game, movingSquare: counterMove?.square ?? null, jumpFrom: counterMove?.jumpFrom, jumpTo: counterMove?.jumpTo, audioControl, renderClue })
            : h(Board, { cells: game.cells, target: game.target, audioControl })))));
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  loadLiteracyQuestions()
    .catch(error => console.error(title + ' could not load illustrated questions.', error))
    .then(() => root.render(h(App)));
})();
