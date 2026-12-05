(() => {
  'use strict';

  const { createElement: h } = React;
  const rows = 6;
  const columns = 6;
  const finish = rows * columns;
  const squareHeight = 96;
  const artColumnWidth = 174;
  const artRowHeight = squareHeight + 5;
  const spriteHeight = 64;
  const counterSize = 36;
  const counterGap = 3;
  const jumpDuration = (start, destination) => 1250 + Math.max(0, Math.abs(rowOf(destination) - rowOf(start)) - 2) * 250;
  const oneRowSnakeOffsets = [0, 0, 4, 7, 10, 12, 10, 6, 0, -6, -10, -12, -10, -8, -4, -1, 0];
  const twoRowSnakeOffsets = [0, 2, 6, 6, 0, -9, -14, -10, 0, 10, 14, 8, 0, -6, -6, -2, 0];
  const questionCount = 12;
  const rowOf = square => Math.floor((square - 1) / columns);
  const columnOf = square => (square - 1) % columns;

  function canDrawJump(lower, upper) {
    return rowOf(upper) > rowOf(lower) && Math.abs(columnOf(upper) - columnOf(lower)) <= 1;
  }

  function shortJump(firstRow, lastRow, firstColumn, excluded = []) {
    const available = Array.from({ length: (lastRow - firstRow + 1) * 3 }, (_, index) =>
      (firstRow + Math.floor(index / 3)) * columns + firstColumn + index % 3 + 1)
      .filter(square => square !== 1 && square !== finish && !excluded.includes(square));
    const pairs = available.flatMap(lower => available.filter(upper => canDrawJump(lower, upper))
      .map(upper => [lower, upper]));
    return pairs[Math.floor(Math.random() * pairs.length)];
  }

  function leftJumps() {
    if (Math.random() < 0.5) return [shortJump(0, 2, 0), shortJump(3, 5, 0)];

    // Reserve the second column for the long jump. Leave the short jump at the
    // opposite end, sharing at most an outer row with the long jump.
    const fromBottom = Math.random() < 0.5;
    const span = 3 + Math.floor(Math.random() * 2);
    const firstRow = fromBottom ? 0 : rows - 1 - span;
    const longJump = [firstRow * columns + 2, (firstRow + span) * columns + 2];
    const short = fromBottom ? shortJump(4, 5, 0, longJump) : shortJump(0, 1, 0, longJump);
    return [longJump, short];
  }

  function randomJumps() {
    const pairs = [...leftJumps(), shortJump(0, 2, 3), shortJump(3, 5, 3)];
    const indices = pairs.map((_, index) => index);
    const ladders = new Set(Array.from({ length: 2 }, () =>
      indices.splice(Math.floor(Math.random() * indices.length), 1)[0]));
    return Object.fromEntries(pairs.map(([lower, upper], index) =>
      ladders.has(index) ? [lower, upper] : [upper, lower]));
  }

  function createCells(questions, jumps) {
    const blocked = new Set([1, finish]);
    for (const [source, destination] of Object.entries(jumps)) {
      const lower = Math.min(Number(source), destination);
      const upper = Math.max(Number(source), destination);
      const firstRow = rowOf(lower);
      const lastRow = rowOf(upper);
      const span = lastRow - firstRow;
      const firstX = (columnOf(lower) + 0.5) * artColumnWidth;
      const dx = (columnOf(upper) - columnOf(lower)) * artColumnWidth;
      const padding = spriteHeight / 2;
      // Reserve both columns wherever the artwork crosses a square boundary.
      for (let row = firstRow; row <= lastRow; row++) {
        const entry = firstX + dx * Math.max(0, (row - firstRow - 0.5) / span);
        const exit = firstX + dx * Math.min(1, (row - firstRow + 0.5) / span);
        const left = Math.floor((Math.min(entry, exit) - padding) / artColumnWidth);
        const right = Math.floor((Math.max(entry, exit) + padding) / artColumnWidth);
        for (let column = left; column <= right; column++) {
          blocked.add(row * columns + column + 1);
        }
      }
    }
    const cells = Array(finish).fill(null);
    const openSquares = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: columns }, (_, column) => row * columns + column + 1)
        .filter(square => !blocked.has(square)));
    let openRows = [];
    for (const question of questions) {
      // Give each row a turn before placing more questions in the same row.
      if (!openRows.length) openRows = openSquares.filter(squares => squares.length);
      if (!openRows.length) break;
      const [squares] = openRows.splice(Math.floor(Math.random() * openRows.length), 1);
      const [square] = squares.splice(Math.floor(Math.random() * squares.length), 1);
      cells[square - 1] = question;
    }
    return cells;
  }

  function opening(player, questions) {
    const jumps = randomJumps();
    return {
      positions: [1, 1],
      jumps,
      cells: questions.length === questionCount ? createCells(questions, jumps) : [],
      winner: 0,
      message: `Player ${player}, roll the die.`,
    };
  }

  function squareAfterSteps(position, steps) {
    const attempted = position + steps;
    return attempted > finish ? 2 * finish - attempted : attempted;
  }

  function counterSteps(start, value, returning = false) {
    const trail = Array.from({ length: value + 1 }, (_, step) => squareAfterSteps(start, step));
    return (returning ? trail.reverse() : trail).slice(1);
  }

  function roll(state, value) {
    if (state.target !== null || state.winner) return state;
    const { player } = state;
    const other = 3 - player;
    const rolled = { ...state, roll: [value], rollNumber: state.rollNumber + 1 };
    const start = state.positions[player - 1];
    const landed = squareAfterSteps(start, value);
    if (state.cells[landed - 1]) {
      return { ...rolled, target: landed - 1, message: '' };
    }
    const destination = state.jumps[landed] ?? landed;
    const positions = state.positions.map((position, index) => index === player - 1 ? destination : position);
    if (destination === finish) return { ...rolled, positions, winner: player };
    return { ...rolled, positions, player: other, message: `Player ${other}, roll the die.` };
  }

  function mark(state, correct) {
    if (state.target === null || !state.revealed) return state;
    const { player, target } = state;
    const other = 3 - player;
    const positions = state.positions.map((position, index) => correct && index === player - 1 ? target + 1 : position);
    return {
      ...state, positions, player: other, target: null, revealed: false,
      message: `Player ${player} ${correct ? 'stays on' : 'returns to'} ${positions[player - 1]}. Player ${other}, roll the die.`,
    };
  }

  function squareAt(row, column) {
    const fromBottom = rows - 1 - row;
    return fromBottom * columns + column + 1;
  }

  function squareCentre(square) {
    return {
      x: (columnOf(square) + 0.5) * artColumnWidth,
      y: (rows - rowOf(square) - 0.5) * artRowHeight,
    };
  }

  function jumpGeometry(start, destination) {
    const { x, y } = squareCentre(start);
    const dx = (columnOf(destination) - columnOf(start)) * artColumnWidth;
    const dy = (rowOf(start) - rowOf(destination)) * artRowHeight;
    const rowSpan = Math.abs(dy) / artRowHeight;
    return { x, y, dx, dy, rowSpan, length: Math.hypot(dx, dy) };
  }

  function snakeCentreline({ dx, rowSpan, length }) {
    if (rowSpan <= 2) {
      const offsets = rowSpan === 1 && dx === 0 ? oneRowSnakeOffsets : twoRowSnakeOffsets;
      return offsets.map((offset, index) => [length * index / (offsets.length - 1), offset]);
    }
    const samples = Math.ceil(length / 5);
    return Array.from({ length: samples + 1 }, (_, index) => {
      const progress = index / samples;
      const bend = Math.sin(2 * Math.PI * rowSpan * progress);
      return [length * progress, bend * 15 * (1 - progress)];
    });
  }

  function longJumpArt(geometry, ladder, highlighted) {
    const { length } = geometry;
    const colour = highlighted ? `var(--sl-${ladder ? 'ladder' : 'snake'}-colour)` : '#171717';
    if (ladder) {
      const intervals = Math.round(length / 22);
      const rungs = Array.from({ length: intervals + 1 }, (_, index) => `M${length * index / intervals},-10 V10`);
      return h('path', {
        d: [`M-8,-10 H${length + 8}`, `M-8,10 H${length + 8}`, ...rungs].join(' '),
        style: { stroke: colour }, strokeWidth: 5, strokeLinecap: 'round', fill: 'none',
      });
    }
    const centreline = snakeCentreline(geometry);
    const outline = direction => centreline.map(([x, y], index) => {
      const remaining = 1 - index / (centreline.length - 1);
      return `${x},${y + direction * 9 * remaining ** 0.8}`;
    });
    return h('g', { style: { fill: colour } },
      h('polygon', { points: [...outline(1), ...outline(-1).reverse()].join(' ') }),
      h('circle', { r: 10.5 }));
  }

  function jumpArt([source, destination], highlightedSquare) {
    const start = Number(source);
    const geometry = jumpGeometry(start, destination);
    const { x, y, dx, dy, length, rowSpan } = geometry;
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    const attributes = { key: start, transform: `translate(${x} ${y}) rotate(${angle})` };
    const ladder = destination > start;
    const highlighted = start === highlightedSquare;
    if (rowSpan > 2) return h('g', attributes, longJumpArt(geometry, ladder, highlighted));

    const spriteIndex = (rowSpan - 1) * 2 + Number(dx !== 0);
    const spriteWidth = Math.round(length) + 32;
    return h('g', attributes, h('svg', {
      x: -16, y: -spriteHeight / 2, width: spriteWidth, height: spriteHeight,
      viewBox: `0 ${spriteIndex * spriteHeight} ${spriteWidth} ${spriteHeight}`,
      preserveAspectRatio: 'none', overflow: 'hidden',
    }, h('image', {
      href: ladder ? './music-games/artwork/board-ladders.png?v=f73e7ad841bb' : './music-games/artwork/board-snakes.png?v=15936950e571',
      filter: highlighted ? `url(#sl-${ladder ? 'ladder' : 'snake'}-highlight)` : undefined,
      width: Math.round(Math.hypot(artColumnWidth, artRowHeight * 2)) + 32, height: spriteHeight * 4,
    })));
  }

  function jumpCounter(start, destination, player, otherSquare) {
    const geometry = jumpGeometry(start, destination);
    const { x, y, dx, dy, length } = geometry;
    function restingPoint(square) {
      const centre = squareCentre(square);
      const sharedSquareOffset = player === 1 && square === otherSquare ? counterSize + counterGap : 0;
      const edgeInset = counterSize / 2 + 6.5;
      return [centre.x + artColumnWidth / 2 - edgeInset - sharedSquareOffset, centre.y - artRowHeight / 2 + edgeInset];
    }
    const centreline = destination > start ? [[0, 0], [length, 0]] : snakeCentreline(geometry);
    const route = centreline.map(([along, offset]) => [
      x + (dx * along - dy * offset) / length,
      y + (dy * along + dx * offset) / length,
    ]);
    const path = 'M' + [restingPoint(start), ...route, restingPoint(destination)].map(point => point.join(',')).join(' L');
    return h('g', { className: `sl-jump-piece rd-player-${player}` },
      h('circle', { r: (counterSize - 1) / 2 }),
      h('text', { y: 6 }, player),
      h('animateMotion', { path, dur: `${jumpDuration(start, destination)}ms`, fill: 'freeze' }));
  }

  function Board({ game, movingSquare, jumpFrom, jumpTo, audioControl, renderClue }) {
    const { cells, positions, player, target, jumps } = game;
    const board = h('table', { className: 'sl-board', 'aria-label': 'Snakes and Ladders board' },
      h('tbody', null, ...Array.from({ length: rows }, (_, row) =>
        h('tr', { key: row }, ...Array.from({ length: columns }, (_, column) => {
          const square = squareAt(row, column);
          const index = square - 1;
          const selected = index === target;
          const cell = cells[index];
          const destination = jumps[square];
          const jump = destination > square ? 'Ladder' : 'Snake';
          const label = square === 1 ? 'Start' : square === finish ? 'Finish' : square;
          const occupants = positions.flatMap((position, seat) => {
            if (jumpTo && seat + 1 === player) return [];
            const location = seat + 1 === player ? movingSquare ?? (target !== null ? target + 1 : position) : position;
            return location === square ? [seat + 1] : [];
          });
          return h('td', { key: column, className: cell ? 'sl-clue-square' : undefined }, h('div', {
            className: 'rd-square sl-square' + (selected ? ' rd-square-active' : '') +
              (square === 1 || square === finish ? ' sl-end' : ''),
          },
          h('span', { className: 'sl-number' }, label),
          destination && h('span', { className: 'sr-only' }, `${jump} to square ${destination}`),
          cell && renderClue(cell, selected, audioControl)),
          occupants.length > 0 && h('div', { className: 'sl-tokens' }, ...occupants.map(seat =>
            h('span', { key: seat, className: `sl-token rd-player-${seat}` +
              (movingSquare !== null && seat === player ? ' sl-token-moving' : ''),
              'data-active': seat === (game.winner || player), 'aria-label': `Player ${seat}` }, seat))));
        })))));
    const viewBox = `0 0 ${columns * artColumnWidth} ${rows * artRowHeight}`;
    return h('div', { className: 'sl-board-frame', style: {
      '--sl-square-height': `${squareHeight}px`,
      '--sl-counter-size': `${counterSize}px`,
      '--sl-counter-gap': `${counterGap}px`,
    } }, board,
      h('svg', { className: 'sl-board-art', 'aria-hidden': true, preserveAspectRatio: 'none', viewBox },
        h('defs', null, ...['ladder', 'snake'].map(kind =>
          h('filter', { key: kind, id: `sl-${kind}-highlight` },
            h('feFlood', { style: { floodColor: `var(--sl-${kind}-colour)` } }),
            h('feComposite', { in2: 'SourceAlpha', operator: 'in' })))),
        Object.entries(jumps).map(jump => jumpArt(jump, jumpFrom))),
      jumpTo && h('svg', { className: 'sl-board-art sl-jump-counter', 'aria-hidden': true, preserveAspectRatio: 'none',
        viewBox }, jumpCounter(movingSquare, jumpTo, player, positions[2 - player])));
  }

  window.MLHSnakesAndLadders = {
    finish, jumpDuration, count: questionCount, opening, squareAfterSteps, counterSteps, roll, mark, Board,
  };
})();
