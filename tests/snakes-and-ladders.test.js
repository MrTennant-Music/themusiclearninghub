const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = readFileSync(join(__dirname, '../snakes-and-ladders.js'), 'utf8');
const window = {};
let seed = 1;
const math = Object.create(Math);
math.random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 0x100000000;
};
runInNewContext(source, { window, React: { createElement() {} }, Math: math });
const rules = window.MLHSnakesAndLadders;
const questions = Array.from({ length: rules.count }, (_, index) => ({ answer: `Clue ${index + 1}` }));
const start = () => ({ ...rules.opening(1, questions), player: 1, target: null, revealed: false, rollNumber: 0 });

test('random jumps keep clear of question tiles and leave a route to Finish', () => {
  const layouts = new Set();
  const clueLayouts = new Set();
  const longRoutes = new Set();
  for (let sample = 0; sample < 500; sample++) {
    const game = start();
    layouts.add(JSON.stringify(game.jumps));
    const questionAt = square => Boolean(game.cells[square - 1]);
    const clueSquares = game.cells.flatMap((question, index) => question ? [index + 1] : []);
    clueLayouts.add(clueSquares.join(','));
    assert.equal(clueSquares.length, rules.count);
    assert.equal(new Set(game.cells.filter(Boolean)).size, rules.count);
    assert.ok(!questionAt(1) && !questionAt(rules.finish));
    const jumps = Object.entries(game.jumps).map(([from, to]) => [Number(from), to]);
    assert.equal(jumps.filter(([from, to]) => from < to).length, 2);
    assert.equal(jumps.filter(([from, to]) => from > to).length, 2);
    assert.equal(new Set(jumps.flat()).size, 8);
    for (const [from, to] of jumps) {
      assert.ok(from > 1 && from < rules.finish && to > 1 && to < rules.finish);
      assert.ok(!questionAt(from) && !questionAt(to));
      const [lower, upper] = from < to ? [from, to] : [to, from];
      const rowsApart = Math.floor((upper - 1) / 6) - Math.floor((lower - 1) / 6);
      if (rowsApart === 2) assert.ok(!questionAt(lower + 6) && !questionAt(upper - 6));
      if (rowsApart >= 3) {
        longRoutes.add(`${from < to ? 'ladder' : 'snake'}-${rowsApart}`);
        assert.equal((upper - lower) % 6, 0);
        for (let square = lower + 6; square < upper; square += 6) assert.ok(!questionAt(square));
      }
    }
    const reachable = new Set([1]);
    for (const square of reachable) {
      for (let value = 1; value <= 6; value++) {
        const landed = rules.squareAfterSteps(square, value);
        reachable.add(game.jumps[landed] ?? landed);
      }
    }
    assert.ok(reachable.has(rules.finish));
  }
  assert.ok(layouts.size > 1);
  assert.ok(clueLayouts.size > 1);
  assert.deepEqual([...longRoutes].sort(), ['ladder-3', 'ladder-4', 'snake-3', 'snake-4']);
});

test('a question locks rolling until it is revealed and marked', () => {
  const game = { ...start(), cells: Array(rules.finish).fill(null) };
  game.cells[2] = questions[0];
  const question = rules.roll(game, 2);
  assert.equal(question.target, 2);
  assert.equal(rules.roll(question, 6), question);
  assert.equal(rules.mark(question, true), question);
  const revealed = { ...question, revealed: true };
  const correct = rules.mark(revealed, true);
  const incorrect = rules.mark(revealed, false);
  assert.equal(correct.positions[0], 3);
  assert.equal(incorrect.positions[0], 1);
  for (const result of [correct, incorrect]) {
    assert.equal(result.player, 2);
    assert.equal(result.target, null);
  }
});

test('snakes, ladders, exact finish and overshoot resolve at the correct squares', () => {
  const game = { ...start(), cells: Array(rules.finish).fill(null), jumps: { 2: 8, 9: 4 } };
  const ladder = rules.roll(game, 1);
  const snake = rules.roll({ ...game, positions: [8, 1] }, 1);
  assert.equal(ladder.positions[0], 8);
  assert.equal(snake.positions[0], 4);
  assert.equal(ladder.message, 'Player 2, roll the die.');
  assert.equal(snake.message, 'Player 2, roll the die.');
  assert.equal(rules.roll({ ...game, positions: [35, 1] }, 3).positions[0], 34);
  const won = rules.roll({ ...game, positions: [35, 1] }, 1);
  assert.equal(won.winner, 1);
  assert.equal(won.positions[0], 36);
  assert.equal(rules.roll(won, 1), won);
});

test('an incorrect answer retraces the roll square by square, including a bounce off Finish', () => {
  assert.equal(Array.from(rules.counterSteps(1, 2)).join(','), '2,3');
  assert.equal(Array.from(rules.counterSteps(1, 2, true)).join(','), '2,1');
  assert.equal(Array.from(rules.counterSteps(35, 4)).join(','), '36,35,34,33');
  assert.equal(Array.from(rules.counterSteps(35, 4, true)).join(','), '34,35,36,35');
});
