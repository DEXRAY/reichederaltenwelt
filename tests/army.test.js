// Recruitment, upkeep, hunger and morale (src/game/army.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { low, game, play, pass, settlement } = require('./helpers.js');

test('recruitment replaces one non-gold component of each price with gold', () => {
  const [p] = game(1).players;
  assert.deepEqual(
    W.units.map((_, i) => W.recruitCost(p, i)),
    [{ gold: 1 }, { wood: 1, gold: 1 }, { gold: 3, ore: 1 }, { gold: 2, white: 1 }],
  );
  assert.deepEqual(
    W.units.map((u) => u.strength),
    [14, 24, 58, 42],
  );
});

test('recruitment unlocks by type and tier and charges the chosen batch atomically', () => {
  const g = game(),
    [p, b] = g.players;
  const home = g.vertices[p.home].town;
  const recruit = (index, count) =>
    play(g, { type: 'recruit', counts: W.units.map((_, i) => (i === index ? count : 0)) });
  const limits = () => W.recruitment(g, p).map((u) => u.limit);
  g.vertices[b.home].town.build.push('barracks', 'tower');
  assert.deepEqual(limits(), [1, 0, 0, 0]);
  const before = structuredClone(g);
  for (let i = 1; i < W.units.length; i++) assert.throws(() => recruit(i, 1));
  assert.throws(() => recruit(0, 2));
  assert.deepEqual(g, before);
  home.build.push('barracks', 'tower');
  assert.deepEqual(limits(), [2, 0, 0, 0]);
  home.level = 2;
  home.build.push('range', 'stable');
  assert.deepEqual(limits(), [2, 1, 0, 0]);
  const second = settlement(g, p, 2, ['forge', 'barracks', 'tower', 'range']);
  assert.deepEqual(limits(), [3, 2, 2, 0]);
  home.tower = 2;
  assert.deepEqual(limits(), [3, 2, 2, 2]);
  second.tower = 3;
  assert.deepEqual(limits(), [3, 2, 2, 4]);
  const available = structuredClone(g);
  assert.throws(() => recruit(3, 5), /Maximal/);
  assert.throws(() => recruit(2, 3), /Maximal/);
  assert.deepEqual(g, available);
  p.bag.white = 2;
  p.bag.gold = 5;
  recruit(3, 2);
  assert.equal(p.army[3], 2);
  assert.deepEqual([p.bag.gold, p.bag.white, p.bag.red, p.bag.blue], [1, 0, 0, 1]);
  assert.throws(() => recruit(1, 1), /bereits/);
});

test('mixed recruitment pays the combined cost once and grants the Orc bonus once per action', () => {
  const g = game();
  const [p] = g.players;
  p.race = 3;
  Object.assign(g.vertices[p.home].town, {
    level: 3,
    tower: 2,
    build: ['barracks', 'range', 'stable', 'tower', 'forge'],
  });
  settlement(g, p);
  Object.assign(p.bag, { ore: 4, food: 0, red: 2, gold: 8 });
  const cmd = { type: 'recruit', counts: [2, 1, 1, 1] };
  const before = structuredClone(g);
  const [risk] = W.foodRisks(g, cmd);
  assert.deepEqual(g, before);
  assert.deepEqual(risk.army, [5, 1, 1, 1]);
  assert.equal(W.supply(risk), 3);
  assert.equal(W.shortage(risk), 1);
  play(g, cmd);
  assert.deepEqual(p.army, risk.army);
  assert.deepEqual(p.bag, { ...before.players[0].bag, food: 0, ore: 3, wood: 3, gold: 0, red: 1 });
  assert.equal(p.ap, 2);
  assert.deepEqual(p.used, ['recruit']);
  assert.match(g.history.at(-1).text, /2 × Miliz, 1 × Bogenschütze, 1 × Ritter, 1 × Glutschamane/);
  assert.throws(() => play(g, cmd), /bereits/);
});

test('invalid batches, locked units, per-type limits and shared costs reject the whole order', () => {
  const g = game();
  const [p] = g.players;
  p.bag.ore = 2;
  g.vertices[p.home].town.build.push('barracks', 'range');
  settlement(g, p, 2, ['forge', 'stable']);
  const before = structuredClone(g);
  for (const counts of [
    [],
    [1],
    [1, 0, 0, 0, 1],
    [0, 0, 0, 0],
    [1, -1, 0, 0],
    [1, 0.5, 0, 0],
    [1, 0, 0, 1],
    [1, 2, 0, 0],
    [1, 1, 1, 0],
  ]) {
    assert.throws(() => play(g, { type: 'recruit', counts }));
    assert.deepEqual(g, before);
  }
});

test('training capacity is not capped at three and requires payment for every soldier', () => {
  const g = game(),
    [p] = g.players;
  const t = g.vertices[p.home].town;
  t.level = 2;
  t.build = Array(4).fill('range');
  settlement(g, p, 1, ['barracks']);
  const cmd = { type: 'recruit', counts: [0, 4, 0, 0] };
  const before = structuredClone(g);
  assert.throws(() => play(g, cmd), /Vorräte/);
  assert.deepEqual(g, before);
  p.bag.gold = 4;
  play(g, cmd);
  assert.equal(p.army[1], 4);
  assert.equal(p.bag.gold, 0);
});

test('each people recruits named mages with only its own mana, including in mixed orders', () => {
  const names = new Set();
  for (const [race, r] of W.races.entries()) {
    const g = game(1),
      [p] = g.players;
    p.race = race;
    Object.assign(g.vertices[p.home].town, { level: 2, tower: 2, build: ['barracks', 'tower'] });
    settlement(g, p);
    names.add(W.unitName(p, 3));
    assert.equal(W.unitName(p, 3), r.mage);
    assert.deepEqual(W.recruitCost(p, 3, 2), { gold: 4, [r.mana]: 2 });
    const cmd = { type: 'recruit', counts: [1, 0, 0, 1] };
    p.bag[r.mana] = 0;
    const before = structuredClone(g);
    assert.throws(() => play(g, cmd), /Vorräte/);
    assert.deepEqual(g, before);
    p.bag[r.mana] = 1;
    play(g, cmd);
    assert.deepEqual(p.bag, { ...before.players[0].bag, [r.mana]: 0, gold: 0 });
    assert.ok(g.history.at(-1).text.includes(r.mage));
    assert.equal(p.army[3], 1);
  }
  assert.equal(names.size, 5);
  assert.equal(W.units[3].strength, 42);
});

test('upkeep spares a small guard, splits after logistics and gives odd points to gold', () => {
  const g = game(1),
    [p] = g.players;
  for (const [n, gold, food] of [
    [0, 0, 0],
    [1, 1, 0],
    [3, 1, 0],
    [4, 1, 1],
    [7, 2, 1],
    [10, 2, 2],
    [13, 3, 2],
  ]) {
    p.army[0] = n + W.freeSupply;
    assert.deepEqual(W.upkeep(p), { gold, food });
  }
  p.army = [1, 0, 1, 0];
  assert.deepEqual(W.upkeep(p), { gold: 0, food: 0 });
  p.army = [16, 0, 0, 0];
  p.tech.war = 2;
  assert.deepEqual(W.upkeep(p), { gold: 2, food: 2 });
  p.army[0] = 0;
  p.bag.gold = 0;
  pass(g);
  assert.equal(p.moralePenalty, 0);
});

test('food and pay are assessed together, hunger removes the weakest and morale lasts one round', () => {
  const g = game(),
    [a, b] = g.players;
  a.army = [4, 1, 3, 2];
  b.army = [10, 0, 0, 0];
  Object.assign(a.bag, { gold: 1, food: 0 });
  Object.assign(b.bag, { gold: 0, food: 2 });
  // The warning names exactly the units that are gone afterwards.
  assert.deepEqual(W.starving(a), [2, 0, 0, 0]);
  assert.deepEqual(W.starving(b), [0, 0, 0, 0]);
  pass(g);
  assert.equal(a.bag.gold, 1);
  assert.equal(a.moralePenalty, 0);
  pass(g);
  assert.deepEqual(a.army, [2, 1, 3, 2]);
  assert.equal(a.bag.gold, 0);
  assert.equal(a.moralePenalty, 0.25);
  assert.equal(b.bag.food, 1);
  assert.equal(W.size(b), 10);
  assert.equal(b.moralePenalty, 0.5);
  assert.ok(g.history.some(({ text }) => text.includes('Moral −25 %')));
  assert.equal(W.strength(b) - W.heroPower(b), 70);
  pass(g);
  Object.assign(b.bag, { gold: 3, food: 1 });
  play(g, { type: 'recruit', counts: [1, 0, 0, 0] });
  assert.equal(W.strength(b) - W.heroPower(b), 72);
  pass(g);
  assert.equal(b.moralePenalty, 0);
  assert.equal(b.bag.gold, 0);
  assert.equal(W.strength(b) - W.heroPower(b), 145);
  assert.equal(a.moralePenalty, 0.5);
  assert.deepEqual(a.army, [0, 1, 3, 2]);
});

test('a third of pay missing uses the original army and retains full precision', () => {
  const g = game(1),
    [p] = g.players;
  p.army[0] = 16;
  Object.assign(p.bag, { gold: 2, food: 1 });
  pass(g);
  assert.equal(p.army[0], 15);
  assert.equal(W.upkeep(p).gold, 2);
  assert.equal(p.moralePenalty, 1 / 6);
  assert.equal(W.moraleText(p.moralePenalty), 'Moral −16,7 %');
  assert.equal(W.strength(p) - W.heroPower(p), 137);
});

test('morale scales training and unit bonuses on both sides but leaves heroes and walls intact', () => {
  const g = game(),
    [a, b] = g.players;
  for (const p of [a, b]) {
    p.army = [1, 1, 1, 1];
    p.tech.war = 1;
  }
  const before = W.forecast(g, a, b, b.home);
  a.moralePenalty = 0.25;
  b.moralePenalty = 0.5;
  const after = W.forecast(g, a, b, b.home);
  for (const [side, penalty, walls] of [
    ['attack', 0.25, 0],
    ['defense', 0.5, 40],
  ]) {
    const { total, hero } = before[side];
    assert.equal(after[side].hero, hero);
    const loss = Math.round((total - hero - walls) * penalty);
    assert.equal(after[side].total, total - loss);
    assert.equal(new Map(after[side].parts).get(W.moraleText(penalty)), -loss);
  }
  a.pos = g.vertices[b.home].cells.find((i) => i !== b.pos);
  const report = W.act(g, { type: 'siege', key: b.home }, low);
  assert.ok(report.includes(`${after.attack.total + 10} gegen ${after.defense.total + 10}`));
});

test('elite costs double in supply, logistics saves a third and missing food costs units', () => {
  const g = game();
  const p = g.players[0];
  p.army = [6, 0, 1, 1];
  assert.equal(W.supply(p), 3);
  p.tech.war = 2;
  assert.equal(W.supply(p), 2);
  p.bag.food = 0;
  pass(g);
  pass(g);
  assert.deepEqual(p.army, [5, 0, 1, 1]);
  assert.equal(p.bag.food, 0);
});

test('food warning predicts recruitment and trade losses without executing the command', () => {
  const g = game(),
    [p, b] = g.players;
  p.army[0] = 6; // Recruiting the seventh soldier increases upkeep.
  p.bag.food = 0;
  b.army[0] = 7;
  const recruit = { type: 'recruit', counts: [1, 0, 0, 0] };
  const before = structuredClone(g);
  const [risk] = W.foodRisks(g, recruit);
  assert.equal(W.shortage(risk), 1);
  assert.deepEqual(before, g);
  play(g, recruit);
  assert.equal(W.shortage(p), 1);
  assert.equal(W.foodRisks(g, { type: 'pass' }).length, 1);
  const trade = { type: 'trade', partner: 1, give: 'gold', take: 'food', amount: 1, receive: b.bag.food };
  assert.equal(W.foodRisks(g, trade)[0].id, 1);
});
