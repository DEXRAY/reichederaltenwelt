// Turn order, actions per turn and saved games (src/game/game.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { low, game, play } = require('./helpers.js');

test('two different actions per turn, then pass the seat, including at the round boundary', () => {
  for (let n = 1; n <= 6; n++) {
    const g = game(n);
    for (const p of g.players) p.bag.gold = 3;
    for (let i = 0; i < 2 * n; i++) {
      const p = g.players[i % n];
      assert.equal(g.active, p.id);
      assert.equal(p.ap, 2);
      W.act(g, { type: 'recruit', counts: [1, 0, 0, 0] });
      assert.equal(g.handoff, null);
      assert.equal(g.active, p.id);
      assert.equal(p.ap, 1);
      const before = structuredClone(g);
      assert.throws(() => W.act(g, { type: 'recruit', counts: [0, 1, 0, 0] }), /bereits/);
      assert.deepEqual(g, before);
      W.act(g, { type: 'road', edges: [W.roads(g, p)[0]] }, low);
      assert.equal(g.active, (i + 1) % n);
      assert.ok(g.handoff);
      assert.throws(() => W.act(g, { type: 'pass' }));
      g.handoff = null;
    }
    assert.equal(g.round, 3);
  }
});

test('a saved turn remembers used actions and rejects mismatched or missing versions', () => {
  const g = game();
  play(g, { type: 'research', key: 'magic' });
  const loaded = W.restore(JSON.parse(JSON.stringify(g)));
  assert.equal(loaded.players[0].ap, 1);
  assert.throws(() => play(loaded, { type: 'research', key: 'war' }), /bereits/);
  for (const version of [undefined, 2, '1.9', '1.18', '1.21', '1.23', '1.24', '1.25', '2.0']) {
    const old = { ...g, version };
    assert.throws(() => W.restore(old), /Spielversion/);
    assert.throws(() => play(old, { type: 'pass' }), /Spielversion/);
  }
});
