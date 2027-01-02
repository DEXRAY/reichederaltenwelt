// Cost calculations only. Running the balance series is always a separate command.
const test = require('node:test');
const assert = require('node:assert/strict');
const { budget } = require('../scripts/strategies.js');
const { summarize, verdicts } = require('../scripts/levels.js');

test('analysis reserves the current archer price plus the upkeep of the resulting army', () => {
  const p = { army: [5, 0, 0, 0], race: 0, tech: { war: 0 } };
  const order = { type: 'recruit', counts: [0, 1, 0, 0] };
  assert.deepEqual(budget(p, order), { wood: 1, gold: 2, food: 0 });
  assert.deepEqual(budget({ ...p, race: 3 }, order), { wood: 1, gold: 2, food: 1 });
  assert.deepEqual(p.army, [5, 0, 0, 0]);
});

test('analysis adds upkeep to a purchase even when the price includes food and gold', () => {
  const p = { army: [10, 0, 0, 0], tech: { war: 0 } };
  const price = { gold: 1, food: 2, wood: 1 };
  assert.deepEqual(budget(p, { type: 'building' }, price), { gold: 3, food: 3, wood: 1 });
  assert.deepEqual(price, { gold: 1, food: 2, wood: 1 });
});

// Games in which the winners take turns as listed.
const mode = (players, target, winners) => ({
  players,
  target,
  results: winners.map((winner) => ({
    round: target,
    reason: 'Ruhmessieg',
    seats: Array.from({ length: players }, (_, race) => ({ race, won: race === winner })),
  })),
});

test('a race may trade a weakness in one mode for a strength in another', () => {
  const repeat = (list) => Array.from({ length: 200 }, () => list).flat();
  const series = [mode(5, 24, repeat([0, 0, 2, 3, 4])), mode(5, 48, repeat([1, 1, 2, 3, 4]))];
  const summary = summarize(series);
  assert.deepEqual(
    summary.modes.map((x) => x.shares),
    [
      [2, 0, 1, 1, 1],
      [0, 2, 1, 1, 1],
    ],
  );
  assert.deepEqual(summary.overall.shares, [1, 1, 1, 1, 1]);
  const notes = verdicts(summary);
  // Overall even, but too far apart within a single length.
  assert.match(notes[0], /^Menschen: 5 Spieler · 24 Ruhm 2,00, 5 Spieler · 48 Ruhm 0,00$/);
  assert.match(notes[2], /im Rahmen/);
});

test('every mode counts the same and few games never prove an imbalance', () => {
  const series = [
    mode(5, 24, Array(50).fill([0, 1, 2, 3, 4]).flat()),
    mode(5, 36, [0, 0, 1, 2, 3]),
    mode(2, 24, [0, 1]),
    { players: 2, target: 36, results: [] },
  ];
  const { modes, groups, overall } = summarize(series);
  assert.equal(modes.length, 3);
  assert.equal(modes[0].games, 250);
  assert.deepEqual(
    groups.map(({ players, target }) => [players, target]),
    [
      ['alle', 24],
      ['alle', 36],
      [5, 'alle'],
      [2, 'alle'],
    ],
  );
  assert.ok(Math.abs(overall.shares[0] - (1 + 2 + 1) / 3) < 1e-9);
  assert.match(verdicts({ modes, groups, overall })[0], /^Menschen: unsicher gesamt 1,33/);
});
