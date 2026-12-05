(() => {
  'use strict';

  const { createElement: h, useEffect, useReducer, useRef, useState } = React;
  const H = window.MLH;
  const { LEVELS, RHYTHMS } = window.READING_RHYTHMS_CORE;
  const { shuffle } = window.IGCore;
  const levels = Object.fromEntries(Object.entries(LEVELS).map(([id, { label }]) => [id, { label }]));
  const title = 'Rhythm Snap';
  const subtitle = 'Match notes, rests, names and beat counts in a two-player game of Snap.';
  const icon = './app-icons/rhythm-snap-icon.svg?v=95b9df4572c5';
  const cardTypes = { note: 'Note shapes', beats: 'Beat counts', name: 'Note names', rest: 'Rests' };
  const allTypes = Object.keys(cardTypes);
  const cardTypeGlyphs = {
    note: h('span', { 'aria-hidden': true, className: 'mc-bravura rs-type-notation rs-type-note' }, window.BRAVURA_SYMBOLS.eighthNoteStemUp),
    beats: h('span', { 'aria-hidden': true, className: 'text-[14px] font-black leading-none tracking-tight' }, '123'),
    name: h('span', { 'aria-hidden': true, className: 'text-[12px] font-black leading-none' }, 'ABC'),
    rest: h('span', { 'aria-hidden': true, className: 'mc-bravura rs-type-notation' }, window.BRAVURA_SYMBOLS.eighthRest),
  };
  const noteTokens = {
    crotchet: 'q', minim: 'h', 'dotted-minim': 'h.', semibreve: 'w',
    quaver: 'e', semiquaver: 's', 'dotted-crotchet': 'q.', 'dotted-quaver': 'e.',
  };
  const playerKeys = ['A', 'L'];

  function newRound(level, types) {
    const byValue = shuffle(LEVELS[level].rhythmIds.map(id => shuffle(types.map(type => ({ id, type })))));
    const baseCount = byValue.length * types.length;
    const copies = Array.from({ length: 2 }, () =>
      types.flatMap((_, index) => shuffle(byValue.map(cards => cards[index]))))
      .flat()
      .slice(0, Math.max(0, 52 - baseCount));
    // Keep several adjacent matches in each shuffled deck, including at the highest levels.
    const groups = byValue.flatMap((cards, index) => index < 3
      ? [cards.slice(0, 2), ...cards.slice(2).map(card => [card])]
      : cards.map(card => [card]));
    const deck = shuffle([...groups, ...copies.map(card => [card])]).flat();
    const turn = Math.random() < 0.5 ? 0 : 1;
    const hands = [0, 1].map(player => deck.filter((_, index) => (turn + index) % 2 === player));
    return { hands, turn, pile: [], faces: [null, null], scores: [0, 0], transfer: null, finished: false, message: null };
  }

  function isMatch([first, second]) {
    return Boolean(first && second && RHYTHMS[first.id].durationBeats === RHYTHMS[second.id].durationBeats);
  }

  function roundReducer(round, action) {
    switch (action.type) {
      case 'reset':
        return action.round;
      case 'transfer-tick':
        if (round.transfer !== action.transfer) return round;
        return { ...round, transfer: action.left === null ? null : { ...round.transfer, left: action.left } };
      case 'flip': {
        if (round.finished || action.player !== round.turn) return round;
        const message = isMatch(round.faces) ? { text: 'Missed snap!' } : null;
        const player = round.turn;
        const card = round.hands[player][0];
        if (!card) return { ...round, finished: true, message };
        const hands = round.hands.map((hand, index) => index === player ? hand.slice(1) : hand);
        const faces = round.faces.map((face, index) => index === player ? card : face);
        return {
          ...round, hands, faces, pile: [...round.pile, card], turn: 1 - player,
          message, transfer: null,
        };
      }
      case 'snap': {
        if (round.finished || !round.faces.every(Boolean)) return round;
        const match = isMatch(round.faces);
        const recipient = match ? action.player : 1 - action.player;
        const message = {
          text: match ? `Snap! Well done player ${action.player + 1}` : 'False snap!',
          player: recipient,
        };
        return {
          ...round, pile: [], faces: [null, null], message,
          scores: round.scores.map((score, player) => player === recipient ? score + round.pile.length : score),
          transfer: { player: recipient, total: round.pile.length, left: round.pile.length },
          finished: round.hands.every(hand => hand.length === 0),
        };
      }
      default:
        return round;
    }
  }

  function Face({ card }) {
    if (!card) return h('span', { className: 'rs-card-empty' }, 'No card');
    const { label, durationBeats } = RHYTHMS[card.id];
    if (card.type === 'name') return h('span', { className: 'rs-card-name' }, label);
    if (card.type === 'beats') return h('strong', { className: 'rs-card-value' }, durationBeats);

    const rest = card.type === 'rest';
    const token = noteTokens[card.id];
    const picture = {
      scores: [`${rest ? 'treble r' : 'rhythm B4'}/${token}`],
      staff: rest ? 'full' : 'none',
      dotOffset: token === 'e.' && !rest ? 8 : 0,
      ...(rest ? { noteShift: 4 } : { stemShift: 0.15, stemShiftY: -0.5 }),
    };
    return h('div', { className: 'rs-notation', role: 'img', 'aria-label': label + (rest ? ' rest' : ' note') },
      h(window.MLHLiteracyNotation.LiteracyPicture, { picture, fitInk: true, vectorSymbols: true, minScoreFrameHeight: rest ? 64 : 46 }));
  }

  function pointerIcon(name) {
    return h('img', { src: `./ui-icons/${name}.svg`, alt: '', className: 'h-5 w-5' });
  }

  function App() {
    const params = new URLSearchParams(location.search);
    const [level, setLevel] = useState(() => Object.hasOwn(levels, params.get('level')) ? params.get('level') : 'N5');
    const [types, setTypes] = useState(() => {
      const requested = params.get('cards')?.split(',') || [];
      const selected = allTypes.filter(type => requested.includes(type));
      return selected.length >= 2 ? selected : allTypes;
    });
    const [round, dispatch] = useReducer(roundReducer, null, () => newRound(level, types));
    const [menu, setMenu] = useState('');
    const levelMenu = useRef(null);
    const settingsMenu = useRef(null);
    const { finished, scores } = round;
    const deckEmpty = round.hands.every(hand => hand.length === 0);
    const winningPlayer = !finished || scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1;
    const canSnap = !finished && round.faces.every(Boolean);
    const transfer = round.transfer;
    const transferring = transfer?.left > 0;

    H.useClickOutside([levelMenu, settingsMenu], [
      () => setMenu(previous => previous === 'level' ? '' : previous),
      () => setMenu(previous => previous === 'settings' ? '' : previous),
    ]);

    useEffect(() => {
      if (!transfer) return;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const delay = !transfer.left ? 1100 : reducedMotion ? 0 : Math.max(95, Math.min(350, 2400 / transfer.total));
      const left = !transfer.left ? null : reducedMotion ? 0 : transfer.left - 1;
      const timer = setTimeout(() => dispatch({ type: 'transfer-tick', transfer, left }), delay);
      return () => clearTimeout(timer);
    }, [transfer]);

    useEffect(() => {
      if (winningPlayer !== null) H.playFeedbackSound(true, true, 'bronze').catch(() => {});
    }, [winningPlayer]);

    function snap(player) {
      if (!canSnap || menu) return;
      if (deckEmpty) H.prepareFeedbackSound();
      dispatch({ type: 'snap', player });
    }

    useEffect(() => {
      function handleKey(event) {
        if (event.key === 'Escape' && menu) {
          setMenu('');
          (menu === 'level' ? levelMenu : settingsMenu).current?.querySelector('button')?.focus();
          return;
        }
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
          event.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
        const player = playerKeys.indexOf(event.key.toUpperCase());
        if (player < 0 || !canSnap || menu) return;
        event.preventDefault();
        snap(player);
      }
      document.addEventListener('keydown', handleKey);
      return () => document.removeEventListener('keydown', handleKey);
    }, [canSnap, menu, deckEmpty]);

    function settingsUrl(nextLevel, nextTypes) {
      const url = new URL(location.href);
      url.searchParams.set('level', nextLevel);
      if (nextTypes.length === allTypes.length) url.searchParams.delete('cards');
      else url.searchParams.set('cards', nextTypes.join(','));
      url.searchParams.delete('layout');
      return url;
    }

    function reset(nextLevel = level, nextTypes = types, keepMenu = false) {
      H.stopFeedbackSound();
      setLevel(nextLevel);
      setTypes(nextTypes);
      if (!keepMenu) setMenu('');
      dispatch({ type: 'reset', round: newRound(nextLevel, nextTypes) });
      history.replaceState(history.state, '', settingsUrl(nextLevel, nextTypes));
    }

    function toggleType(type) {
      const next = allTypes.filter(key => key === type ? !types.includes(key) : types.includes(key));
      if (next.length >= 2) reset(level, next, true);
    }

    function flip(player) {
      if (deckEmpty) H.prepareFeedbackSound();
      dispatch({ type: 'flip', player });
    }

    function flipButton(player) {
      return h(H.ToolbarButton, {
        label: finished ? 'Play Again' : deckEmpty ? 'End Round' : 'Flip',
        className: 'rs-primary',
        disabled: !finished && player !== round.turn,
        onClick: finished ? () => reset() : () => flip(player),
      });
    }

    function snapButton(player) {
      return h('button', { type: 'button', className: 'rs-snap', disabled: !canSnap || Boolean(menu),
        onClick: () => snap(player), 'aria-label': `Player ${player + 1} Snap`, 'aria-keyshortcuts': playerKeys[player] }, 'Snap');
    }

    function playerControls(player) {
      return h('div', { className: 'rs-player-controls', role: 'group', 'aria-label': `Player ${player + 1} actions` },
        flipButton(player), snapButton(player));
    }

    function cardView(card, player) {
      const receivingPile = transfer?.player === player;
      return h('div', { className: `rs-card rs-player-${player + 1}`, key: player,
        'data-empty': !card && !receivingPile, 'data-fresh': Boolean(card) && round.turn !== player,
        'aria-label': `Player ${player + 1} card`, role: 'group' },
      receivingPile
        ? h('strong', { className: 'rs-card-value rs-pile-gain', 'aria-hidden': true }, '+' + (transfer.total - transfer.left))
        : h(Face, { card, key: card ? card.id + '/' + card.type : 'empty' }));
    }

    function playerCardTotal(player) {
      const stillTransferring = transfer?.player === player ? transfer.left : 0;
      return round.hands[player].length + scores[player] - stillTransferring;
    }

    function pileCount() {
      return h('div', { className: 'rs-deck' },
        h('strong', { className: 'rs-deck-icon' }, transferring ? transfer.left : round.pile.length),
        h('span', null, 'Pile'));
    }

    const turn = finished
      ? winningPlayer === null ? 'Draw.' : `Player ${winningPlayer + 1} wins with ${scores[winningPlayer]} cards!`
      : deckEmpty ? 'Last pair. Call Snap if the cards match.' : `Player ${round.turn + 1}, flip a card.`;
    return h('div', { className: H.shell.pageShellClass },
      h(H.AppHeader, { icon, title, subtitle, profileShareUrl: settingsUrl(level, types).href,
        profileLabel: levels[level].label, profileUsesSharedSettings: false }),
      h('div', { className: H.shell.pageContentClass },
        h('main', { className: H.shell.mainShellClass },
          h(H.AppToolbar, {
            className: 'rs-toolbar',
            left: h(React.Fragment, null,
              h('div', { className: 'hub-menu-anchor', ref: levelMenu },
                h(H.LevelButton, { icon: pointerIcon('levels'), activeLevel: level, activeLabel: levels[level].label,
                  dataMenuTrigger: true, expanded: menu === 'level', ariaControls: 'rs-levels',
                  onClick: () => setMenu(menu === 'level' ? '' : 'level') }),
                menu === 'level' && h(H.MenuPanel, { id: 'rs-levels', title: 'Level', dataMenuPanel: true },
                  h(H.LevelMenu, { levels, activeLevel: level, updateUrl: false,
                    onSelect: next => next === level ? setMenu('') : reset(next) }))),
              h('div', { className: 'hub-menu-anchor', ref: settingsMenu },
                h(H.CustomiseButton, { icon: h('img', { src: './ui-icons/customise.svg', alt: '', className: 'h-[26px] w-[26px]' }),
                  dataMenuTrigger: true, expanded: menu === 'settings', ariaControls: 'rs-settings',
                  onClick: () => setMenu(menu === 'settings' ? '' : 'settings') }),
                menu === 'settings' && h(H.MenuPanel, { id: 'rs-settings', title: 'Customise', variant: 'customise', dataMenuPanel: true },
                  h(H.MenuSubheading, null, 'Card types'),
                  h('div', { className: 'rs-types' }, ...Object.entries(cardTypes).map(([type, label]) =>
                    h(H.MenuToggleRow, { key: type, label, glyph: cardTypeGlyphs[type], profileKey: false, checked: types.includes(type),
                      disabled: types.includes(type) && types.length === 2, onChange: () => toggleType(type) }))),
                  h('p', { className: 'hub-level-scope-description' }, 'Keep at least two card types.')))),
            feedback: h('div', { className: 'rs-feedback', role: 'status' },
              round.message && h('span', {
                className: round.message.player == null ? undefined : `rs-player-${round.message.player + 1}`,
              }, round.message.text)),
            right: h(H.ToolbarButton, { icon: pointerIcon('restart'), label: 'Reset', className: 'gap-1.5', onClick: () => reset() }),
          }),
          h('div', { className: 'rs-status', role: 'status' }, turn),
          h('div', { className: 'rs-table' },
            pileCount(),
            ...round.hands.map((_, player) => h('div', {
              key: 'score-' + player, className: `rs-score rs-player-${player + 1}`,
              'data-active': !finished && round.turn === player,
            }, winningPlayer === player && h(H.MedalConfetti), h(H.ScoreTileContent, {
              label: 'Player ' + (player + 1), value: playerCardTotal(player),
              subtitle: h('span', { className: 'rs-score-subtitle' }, 'Cards left'),
            }))),
            ...round.faces.map((card, player) => h('div', { className: `rs-seat rs-player-${player + 1}`, key: player },
              cardView(card, player), playerControls(player)))),
          h('p', { className: 'rs-rules' },
            'Take turns flipping cards. Call Snap on a match to take the pile. A false Snap gives the pile to your opponent. The player who collects the most cards wins.'))));
  }

  ReactDOM.createRoot(document.getElementById('root')).render(h(App));
})();
