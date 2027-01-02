// Turn order, actions per turn and saved games (src/game/game.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { low, game, play, pass } = require('./helpers.js');

test('two different actions per turn, then pass the seat, including at the round boundary', () => {
  for (let n = 1; n <= 6; n++) {
    const g = game(n);
    for (const p of g.players) p.bag.gold = 9;
    for (let i = 0; i < 2 * n; i++) {
      const p = g.players[i % n];
      assert.equal(g.active, p.id);
      assert.equal(p.ap, 2);
      W.act(g, { type: 'recruit', counts: [1, 0, 0, 0] });
      assert.equal(p.ap, 2); // Recruiting is free, like trading.
      W.act(g, { type: 'research', key: i < n ? 'economy' : 'war' });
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

test('computer names tell difficulty and realm apart and fit the name field', () => {
  const names = W.races.flatMap((_, race) =>
    Object.keys(W.difficulties).flatMap((computer) =>
      [0, 1, 2, 3, 4, 5].map((i) => W.computerName({ race, computer }, i)),
    ),
  );
  assert.equal(new Set(names).size, 150);
  assert.ok(names.every((name) => /^\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+$/u.test(name) && name.length <= 18));
  assert.equal(W.computerName({ race: 4, computer: 'extreme' }, 1), 'Kaiserin Zira');
});

test('the turn log keeps every round in order of execution', () => {
  const g = game();
  const [a] = g.players;
  assert.match(g.history[0].text, /beginnt die Gründung/);
  play(g, { type: 'research', key: 'war' });
  a.army = [9, 0, 0, 0];
  Object.assign(a.bag, { food: 0, gold: 9 });
  pass(g);
  pass(g);
  const texts = g.history.slice(-5).map((h) => h.text);
  [
    /^Spieler 1 – .* erforscht/,
    /^Spieler 1 – .*gepasst/,
    /^Spieler 2 – .*gepasst/,
    /durch Hunger/,
    /^Produktion/,
  ].forEach((expected, i) => assert.match(texts[i], expected));
  while (g.round < 60) pass(g);
  assert.ok(g.history.length > 100);
  const rounds = g.history.map((h) => h.round);
  assert.deepEqual(
    [...new Set(rounds)],
    [...Array(60)].map((_, i) => i + 1),
  );
  assert.deepEqual(
    rounds,
    rounds.toSorted((x, y) => x - y),
  );
});
