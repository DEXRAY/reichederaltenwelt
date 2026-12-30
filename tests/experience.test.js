// Hero levels, battle experience and taverns.
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { game, play, pass, settlement } = require('./helpers.js');

test('twenty levels need ever more experience and each adds ten power', () => {
  const steps = W.levelXp.slice(1).map((n, i) => n - W.levelXp[i]);
  assert.deepEqual(steps, [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11]);
  assert.equal(W.levelXp.at(-1), 119);
  W.levelXp.forEach((xp, i) => {
    assert.equal(W.level({ xp }), i + 1);
    if (i) assert.equal(W.level({ xp: xp - 1 }), i);
  });
  assert.equal(W.level({ xp: 500 }), 20);
  const [p] = game().players;
  p.xp = 119;
  assert.deepEqual(W.heroParts(p)[0], ['Stufe 20', 200]);
});

// Place both heroes side by side on ordinary fields.
function duel(ours, theirs, draws) {
  const g = game();
  const [a, b] = g.players;
  b.pos = g.cells[a.pos].near.find((i) => !W.encounter(g.cells[i]) && g.cells[i].type !== 'ore');
  a.army = ours;
  b.army = theirs;
  return { g, a, b, fight: () => play(g, { type: 'move', index: b.pos }, () => draws.shift()) };
}

test('a defeat teaches only heroes who lost troops, for attacker and defender', () => {
  const routed = duel([2, 0, 0, 0], [0, 0, 9, 0], [0, 0, 0.999]);
  routed.fight();
  assert.deepEqual([routed.a.xp, routed.b.xp], [1, 1]);
  assert.match(routed.g.history[0].text, /Niederlage.*\+1 EP\./);

  const alone = duel([0, 0, 0, 0], [0, 0, 9, 0], [0, 0, 0.999]);
  alone.fight();
  assert.deepEqual([alone.a.xp, alone.b.xp], [0, 1]);
  assert.doesNotMatch(alone.g.history[0].text, /EP/);

  const overrun = duel([0, 0, 9, 0], [2, 0, 0, 0], [0.999, 0, 0.999]);
  overrun.fight();
  assert.deepEqual([overrun.a.xp, overrun.b.xp], [2, 1]);

  const deserted = duel([0, 0, 9, 0], [0, 0, 0, 0], [0.999, 0, 0.999]);
  deserted.fight();
  assert.deepEqual([deserted.a.xp, deserted.b.xp], [2, 0]);
  assert.deepEqual(deserted.g.dispatches.at(-1).xp, [2, 0]);
});

test('a failed ruin attack grants experience only with casualties', () => {
  for (const [army, xp] of [
    [[2, 0, 0, 0], 1],
    [[0, 0, 0, 0], 0],
  ]) {
    const g = game();
    const [p] = g.players;
    const index = g.cells[p.pos].near[0];
    Object.assign(g.cells[index], { type: 'ruin', rank: 4, theme: 'undead' });
    p.army = army;
    const draws = [0, 0.999, 0.999];
    play(g, { type: 'move', index }, () => draws.shift());
    assert.notEqual(p.pos, index);
    assert.equal(p.xp, xp);
  }
});

test('at most three taverns count, each round and for every victory but not for defeats', () => {
  const taverns = (g, p) => Array.from({ length: 4 }, () => settlement(g, p, 1, ['tavern']));
  const won = duel([0, 0, 9, 0], [2, 0, 0, 0], [0.999, 0, 0.999]);
  taverns(won.g, won.a);
  won.fight();
  assert.equal(won.a.xp, 2 + W.tavernLimit);

  const held = duel([2, 0, 0, 0], [0, 0, 9, 0], [0, 0, 0.999]);
  taverns(held.g, held.b);
  held.fight();
  assert.equal(held.b.xp, 1 + W.tavernLimit);

  const lost = duel([2, 0, 0, 0], [0, 0, 9, 0], [0, 0, 0.999]);
  taverns(lost.g, lost.a);
  lost.fight();
  assert.equal(lost.a.xp, 1);

  const g = game();
  taverns(g, g.players[0]);
  pass(g);
  pass(g);
  assert.equal(g.players[0].xp, W.tavernLimit);
});

test('the tree of life grants five experience and one glory', () => {
  const g = game();
  const [p] = g.players;
  p.race = 1;
  p.bag.green = 9;
  Object.assign(g.vertices[p.home].town, { level: 3, build: ['tower'], tower: 3 });
  play(g, { type: 'spell', key: 'green', index: 4 });
  assert.equal(p.xp, 5);
  assert.equal(p.honors.Lebensbaum, 1);
});
