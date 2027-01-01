// Structured battle, spell and hunger events behind the realm report.
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { high, game, play, pass } = require('./helpers.js');

const besiege = (g, p, home) => (p.pos = g.vertices[home].cells[0]);

test('a conquered capital is recorded with both sides and their losses', () => {
  const g = game(3);
  const [a, b] = g.players;
  besiege(g, a, b.home);
  a.army = [0, 0, 9, 0];
  play(g, { type: 'siege', key: b.home }, high);
  const entry = g.dispatches.at(-1);
  assert.equal(g.vertices[b.home].town.control, a.id);
  assert.deepEqual(
    [entry.type, entry.from, entry.to, entry.town, entry.won, entry.round],
    ['battle', 0, 1, b.home, true, 1],
  );
  assert.equal(entry.losses[1], 2 - W.size(b));
  assert.equal(entry.losses[0], 9 - W.size(a));
  assert.ok(entry.power[0] > entry.power[1]);
});

test('a repelled field attack is recorded for the defender', () => {
  const g = game();
  const [a, b] = g.players;
  a.army = [0, 0, 0, 0];
  b.army = [0, 0, 9, 0];
  a.pos = W.reach(g, b).find((i) => W.reach(g, { ...a, pos: b.pos }).includes(i)) ?? a.pos;
  assert.ok(W.reach(g, a).includes(b.pos));
  // Equal dice without a reversal at the extreme odds.
  const draws = [0, 0, 0.999];
  play(g, { type: 'move', index: b.pos }, () => draws.shift());
  const { to, target, town, won } = g.dispatches.at(-1);
  assert.deepEqual({ to, target, town, won }, { to: 1, target: null, town: null, won: false });
});

test('events cover two rounds and the seen mark is set when a turn ends', () => {
  const g = game();
  const [a, b] = g.players;
  b.bag.green = 5;
  g.vertices[b.home].town.build.push('tower');
  pass(g);
  assert.equal(a.dispatchSeen, 0);
  play(g, { type: 'spell', key: 'green', index: 2, variant: 'thicket', enemy: 0 });
  const [thicket] = g.dispatches;
  assert.ok(thicket.id > a.dispatchSeen);
  pass(g);
  assert.equal(b.dispatchSeen, thicket.id);
  assert.equal(g.round, 2);
  assert.deepEqual(g.dispatches, [thicket]);
  pass(g);
  pass(g);
  assert.equal(a.dispatchSeen, thicket.id);
  assert.equal(g.round, 3);
  assert.deepEqual(g.dispatches, []);
});

test('hunger is recorded in the round that caused it', () => {
  const g = game();
  const [a] = g.players;
  a.army = [9, 0, 0, 0];
  a.bag.food = 0;
  a.bag.gold = 9;
  pass(g);
  pass(g);
  const { type, to, lost, round } = g.dispatches[0];
  assert.deepEqual({ type, to, lost, round }, { type: 'hunger', to: 0, lost: '1 × Miliz', round: 1 });
  assert.equal(W.size(a), 8);
});
