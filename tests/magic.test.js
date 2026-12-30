// Spells, curses and mage towers (src/game/magic.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { game, play, pass, settlement } = require('./helpers.js');

test('magic accumulates across rounds and barriers block hostile spells without charging', () => {
  const g = game(),
    [a, b] = g.players;
  g.vertices[a.home].town.build.push('tower');
  Object.assign(g.vertices[a.home].town, { level: 2, tower: 2 });
  b.race = 3;
  b.bag.red = 2;
  a.bag.blue = 4;
  play(g, { type: 'spell', key: 'blue', index: 2 });
  assert.throws(() => play(g, { type: 'spell', key: 'green', index: 0 }));
  pass(g);
  assert.throws(() => play(g, { type: 'spell', key: 'red', index: 0, enemy: 0 }));
  assert.deepEqual(a.activeSpells, [{ caster: 0, key: 'blue', index: 2, effect: 'barrier' }]);
  assert.deepEqual(
    g.dispatches.map(({ from, to, key }) => [from, to, key]),
    [[0, 0, 'blue']],
  );
  assert.equal(b.bag.red, 2);
  pass(g);
  pass(g);
  assert.equal(a.bag.white, 3);
  assert.ok(!a.effects.barrier);
  play(g, { type: 'spell', key: 'red', index: 0, enemy: 0 });
  assert.equal(a.army[0], 1);
  assert.equal(b.bag.red, 0);
  assert.deepEqual(a.activeSpells, []);
  const { id, ...bolt } = g.dispatches.at(-1);
  assert.deepEqual(bolt, {
    round: 2,
    type: 'spell',
    from: 1,
    to: 0,
    key: 'red',
    index: 0,
    result: '1 Einh. verloren.',
  });
});

test('all 25 spells consume the specified mana and exactly one action', () => {
  assert.equal(Object.values(W.spells).flat().length, 25);
  for (const key in W.spells)
    W.spells[key].forEach(([, cost], index) => {
      const g = game(),
        [p] = g.players;
      p.race = W.races.findIndex((r) => r.mana === key);
      p.bag[key] = W.spellCost(p, key, index)[key];
      const t = g.vertices[p.home].town;
      const level = W.requiredTower[key][index];
      if (level > 0) {
        if (level > 1) Object.assign(t, { level: level - 1, build: ['tower'], tower: level - 1 });
        const before = structuredClone(g);
        assert.throws(() => play(g, { type: 'spell', key, index, enemy: 1 }), /Magierturm/);
        assert.deepEqual(g, before);
        Object.assign(t, { level, build: ['tower'], tower: level });
      }
      play(g, { type: 'spell', key, index, enemy: 1 });
      assert.equal(p.bag[key], 0);
      assert.equal(g.active, 0);
      assert.equal(p.ap, 1);
    });
});

test('summoning and mind control select the right units in the new roster', () => {
  for (const [key, index, expected] of [
    ['green', 2, [5, 0, 0, 0]],
    ['white', 3, [2, 0, 1, 0]],
    ['dark', 4, [2, 3, 0, 0]],
    ['blue', 3, [2, 0, 1, 0]],
  ]) {
    const g = game(),
      [p, b] = g.players;
    b.army = [1, 1, 1, 1];
    p.race = W.races.findIndex((r) => r.mana === key);
    p.bag[key] = W.spellCost(p, key, index)[key];
    Object.assign(g.vertices[p.home].town, { level: 3, build: ['tower'], tower: 3 });
    play(g, { type: 'spell', key, index, enemy: b.id });
    assert.deepEqual(p.army, expected);
    assert.deepEqual(b.army, key === 'blue' ? [1, 1, 0, 1] : [1, 1, 1, 1]);
  }
});

test('tower levels require local upgrades and expansion, reuse one slot and unlock a peaceful win', () => {
  const g = game(1, 9);
  const p = g.players[0],
    t = g.vertices[p.home].town;
  const tower = { type: 'tower', key: p.home };
  play(g, { type: 'building', item: 'tower', key: p.home });
  assert.throws(() => play(g, tower), /bereits/);
  pass(g);
  assert.throws(() => play(g, tower), /Stadt/);
  t.level = 2;
  assert.throws(() => play(g, tower), /Siedlungen/);
  settlement(g, p);
  Object.assign(p.bag, { stone: 8, ore: 6, gold: 8 });
  play(g, tower);
  assert.equal(t.tower, 2);
  assert.equal(p.bag.gold, 5);
  pass(g);
  assert.throws(() => play(g, tower), /Metropole/);
  t.level = 3;
  assert.throws(() => play(g, tower), /Siedlungen/);
  settlement(g, p);
  t.build.push('wall', 'barracks', 'forge');
  play(g, tower);
  assert.equal(t.build.length, 4);
  assert.equal(W.maxTower(g, p), 3);
  assert.equal(W.scores(g)[0].parts['Magierturm III'], 2);
  assert.equal(p.bag.gold, 0);
  pass(g);
  assert.throws(() => play(g, tower), /voll/);
  for (let r = g.round; !g.win && r <= 10; r++) {
    if (!p.honors['Göttliches Licht'] && p.bag.white >= 10)
      play(g, { type: 'spell', key: 'white', index: 4 });
    pass(g);
  }
  assert.equal(p.honors['Göttliches Licht'], 2);
  assert.equal(g.win.reason, 'Ruhmessieg');
});

test('basic resource spells only bridge small shortages, even with magic research', () => {
  for (const [key, index, item] of [
    ['blue', 0, 'ore'],
    ['green', 0, 'food'],
    ['green', 1, 'wood'],
  ]) {
    const g = game(1),
      [p] = g.players;
    g.vertices[p.home].town.build.push('tower');
    p.race = W.races.findIndex((r) => r.mana === key);
    p.bag[key] = 3;
    p.tech.magic = 3;
    const before = p.bag[item];
    play(g, { type: 'spell', key, index });
    assert.equal(p.bag[item], before + 1);
    assert.equal(p.ap, 1);
  }
  const g = game(1),
    [p] = g.players;
  Object.assign(g.vertices[p.home].town, { level: 3, build: ['tower'], tower: 3 });
  p.race = 2;
  Object.assign(p.bag, { blue: 9, wood: 4, stone: 2, food: 0, ore: 0, gold: 1 });
  play(g, { type: 'spell', key: 'blue', index: 4 });
  assert.deepEqual(
    Object.keys(W.goods).map((k) => p.bag[k]),
    [4, 3, 1, 0, 1],
  );
});

test('stacked curses retain both casters until healing, including after reload', () => {
  let g = game(3);
  g.players[2].race = 0;
  g.players[2].bag.white = 2;
  for (let i = 0; i < 2; i++) {
    g.players[i].race = 4;
    g.players[i].bag.dark = 2;
    play(g, { type: 'spell', key: 'dark', index: 0, enemy: 2 });
    pass(g);
  }
  g = W.restore(JSON.parse(JSON.stringify(g)));
  const p = g.players[2];
  assert.deepEqual(
    p.activeSpells.map((s) => s.caster),
    [0, 1],
  );
  assert.equal(p.effects.curse, 80);
  play(g, { type: 'spell', key: 'white', index: 0 });
  assert.deepEqual(p.activeSpells, []);
  assert.equal(p.effects.curse, 0);
});
