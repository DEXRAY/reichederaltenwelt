const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../game.js');

const low = () => 0;
const high = () => 0.999;
function game(count = 2, target, soloBonuses) {
  const seats = Array.from({ length: count }, (_, id) => ({
    name: 'Spieler ' + (id + 1),
    race: id % W.races.length,
  }));
  return W.create(seats, W.map(count, low), target, soloBonuses);
}
function play(g, cmd, random = low) {
  W.act(g, cmd, random);
  if (g.handoff) g.handoff = null;
}
const pass = (g) => play(g, { type: 'pass' });

test('1–6 seats have distinct positions, equal starting terrain and a connected 61-hex map', () => {
  for (let n = 1; n <= 6; n++) {
    const g = game(n);
    assert.equal(g.cells.length, 61);
    assert.equal(new Set(g.players.map((p) => p.pos)).size, n);
    assert.equal(g.cells.filter((c) => c.type === 'dragon').length, 1);
    assert.equal(g.cells.filter((c) => c.type === 'ruin').length, 10);
    for (const c of g.cells) {
      assert.ok(W.terrain[c.type]);
      for (const i of c.near) assert.ok(g.cells[i].near.includes(c.id));
      assert.ok(c.near.length >= 3 && c.near.length <= 6);
    }
    for (const p of g.players) {
      const v = g.vertices[p.home];
      assert.equal(v.town.owner, p.id);
      assert.ok(v.cells.includes(p.pos));
      assert.deepEqual(
        v.cells.map((i) => g.cells[i].roll),
        [5, 8, 9],
      );
      assert.deepEqual(Object.keys(W.harvests(g, p)).sort(), ['food', 'stone', 'wood']);
      assert.equal(W.roads(g, p).length, 3);
      assert.equal(W.scores(g)[p.id].total, 1);
    }
  }
});

test('each people starts with exactly two extra affinity mana and one extra good', () => {
  const g = game(5);
  assert.deepEqual(g.rolls, []);
  const base = { wood: 4, stone: 3, food: 5, ore: 2, gold: 2, red: 2, blue: 2, white: 2, green: 2, dark: 2 };
  const bonuses = [
    ['white', 'gold'],
    ['green', 'wood'],
    ['blue', 'ore'],
    ['red', 'food'],
    ['dark', 'stone'],
  ];
  g.players.forEach((p, i) => {
    const [mana, key] = bonuses[i];
    assert.deepEqual(p.bag, { ...base, [mana]: 4, [key]: base[key] + 1 });
  });
  const shadow = g.players[4];
  assert.equal(W.races[shadow.race].name, 'Schattenelfen');
  assert.equal(W.spellCost(shadow, 'dark', 1).dark, 2);
  assert.equal(W.spellCost(shadow, 'red', 1).red, 4);
  shadow.tech.magic = 3;
  assert.equal(W.spellCost(shadow, 'dark', 0).dark, 1);
  g.active = shadow.id;
  play(g, { type: 'spell', key: 'dark', index: 0, enemy: 0 });
  assert.equal(shadow.bag.dark, 3);
});

test('two different actions per turn, then pass the seat, including at the round boundary', () => {
  for (let n = 1; n <= 6; n++) {
    const g = game(n);
    for (let i = 0; i < 2 * n; i++) {
      const p = g.players[i % n];
      assert.equal(g.active, p.id);
      assert.equal(p.ap, 2);
      W.act(g, { type: 'recruit', index: 0, count: 1 });
      assert.equal(g.handoff, null);
      assert.equal(g.active, p.id);
      assert.equal(p.ap, 1);
      const before = structuredClone(g);
      assert.throws(() => W.act(g, { type: 'recruit', index: 1, count: 1 }), /bereits/);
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

test('production applies three rolls to everyone, seven triggers a shared event', () => {
  const g = game();
  const before = g.players.map((p) => ({ ...p.bag }));
  pass(g);
  const values = [0, 0.5, 0, 0.5, 0, 0.999, 0];
  play(g, { type: 'pass' }, () => values.shift());
  assert.deepEqual(g.rolls, [5, 5, 7]);
  for (const p of g.players) {
    const type = g.cells[g.vertices[p.home].cells[0]].type;
    assert.equal(p.bag[type], before[p.id][type] + 2 - (type === 'food' ? 1 : 0));
    assert.equal(p.bag.gold, before[p.id].gold + 2);
  }
  assert.equal(g.events.length, 1);
});

test('harvest counts shared tiles only once, scales with upgrades, production and economy', () => {
  const g = game(),
    [p] = g.players;
  const v = g.vertices[p.home],
    c = g.cells[v.cells[2]];
  const key = c.type;
  assert.equal(W.harvests(g, p)[key].total, 1);
  v.town.level = 2;
  g.rolls = [c.roll, c.roll, 7];
  const k = c.points.find(
    (k) =>
      !g.vertices[k].town &&
      g.vertices[k].cells.length === 3 &&
      g.vertices[k].cells.filter((i) => v.cells.includes(i)).length === 1,
  );
  g.vertices[k].town = { owner: p.id, level: 1, build: [] };
  const others = g.vertices[k].cells.filter((i) => i !== c.id);
  for (const id of others) {
    g.cells[id].type = key;
    g.cells[id].roll = 12;
  }
  assert.deepEqual(W.harvests(g, p)[key], { fields: 3, levels: 4, hits: 1, research: 0, total: 5 });
  const old = p.bag[key];
  play(g, { type: 'harvest', key });
  assert.equal(p.bag[key], old + 5);
  assert.throws(() => play(g, { type: 'harvest', key: 'stone' }));
  assert.equal(p.ap, 2);
  v.town.build.push('forge');
  assert.equal(W.harvests(g, p).ore, undefined);
  assert.equal(W.harvests(g, p)[key].total, 5);
});

test('only connected tiles yield harvests, including mana, and research rewards these fields', () => {
  const g = game(),
    [p] = g.players;
  const v = g.vertices[p.home];
  const c = g.cells[v.cells[0]];
  c.type = 'dark';
  v.town.level = 2;
  v.town.build.push('tower', 'forge', 'forge');
  p.tech.magic = 1;
  p.tech.economy = 3;
  g.rolls = [c.roll];
  assert.equal(W.harvests(g, p).ore, undefined);
  assert.equal(W.harvests(g, p).dark.total, 4);
  for (const id of v.cells.slice(1)) {
    const key = g.cells[id].type;
    assert.equal(W.harvests(g, p)[key].total, key === 'food' ? 2 : 3);
  }
  play(g, { type: 'harvest', key: 'dark' });
  assert.equal(p.bag.dark, 6);
  pass(g);
  const rolls = [0, 0.5, 0, 0.5, 0, 0];
  play(g, { type: 'pass' }, () => rolls.shift());
  assert.equal(p.income.gold, 3);
  assert.equal(p.income.dark, 4);
  assert.equal(p.income.ore, 2);
});

test('market uses the real rate, peer exchanges are atomic, either is free once per seat', () => {
  const g = game(),
    [a, b] = g.players;
  const swap = { type: 'trade', partner: 'market', give: 'wood', take: 'gold' };
  assert.throws(() => play(g, { ...swap, amount: 0, receive: 99 }));
  play(g, swap);
  assert.equal(a.bag.wood, 1);
  assert.equal(a.bag.gold, 4);
  assert.equal(a.ap, 2);
  assert.throws(() =>
    play(g, { type: 'trade', partner: 1, give: 'wood', take: 'food', amount: 1, receive: 1 }),
  );
  pass(g);
  const deal = { type: 'trade', partner: 0, give: 'food', take: 'gold', amount: 3, receive: 2 };
  const before = structuredClone(g);
  for (const override of [
    { amount: -3 },
    { amount: 1.2 },
    { receive: 5 },
    { partner: 1 },
    { amount: 500 },
    { take: 'food' },
  ])
    assert.throws(() => play(g, { ...deal, ...override }));
  assert.deepEqual(g, before);
  play(g, deal);
  assert.deepEqual([a.bag.gold, a.bag.food, b.bag.gold, b.bag.food], [2, 8, 4, 2]);
  assert.equal(b.ap, 2);
  assert.equal(g.active, 1);
});

test('market capacity and price scale with owned markets, even for humans with banking', () => {
  for (const [count, price, capacity] of [
    [0, 3, 1],
    [1, 2, 2],
    [2, 2, 3],
    [3, 2, 4],
  ]) {
    const g = game(),
      [p, b] = g.players;
    p.tech.economy = 3;
    const t = g.vertices[p.home].town;
    t.level = 2;
    t.build = Array(count).fill('market');
    g.vertices[b.home].town.build.push('market');
    p.bag.wood = 30;
    const cmd = { type: 'trade', partner: 'market', give: 'wood', take: 'stone', receive: capacity };
    const before = structuredClone(g);
    for (const override of [{ amount: 1 }, { receive: capacity + 1 }, { receive: 0 }, { receive: 1.5 }])
      assert.throws(() => play(g, { ...cmd, ...override }));
    assert.deepEqual(g, before);
    play(g, cmd);
    assert.equal(p.bag.wood, 30 - price * capacity);
    assert.equal(p.bag.stone, 3 + capacity);
    assert.equal(p.ap, 2);
    assert.throws(() => play(g, cmd), /bereits/);
  }
});

test('a market basket can mix goods and requires the entire stock upfront', () => {
  const g = game(),
    [p] = g.players;
  g.vertices[p.home].town.build.push('market', 'market');
  const pair = { give: 'wood', take: 'ore' };
  const swap = (exchanges) => play(g, { type: 'trade', partner: 'market', exchanges });
  const before = structuredClone(g);
  assert.throws(() => swap([pair, pair, pair]), /fehlen/);
  assert.throws(() => swap([pair, pair, { give: 'food', take: 'food' }]));
  assert.throws(() => swap([]));
  assert.throws(() => swap([pair, { give: 'food', take: 'ore', receive: 3 }]));
  assert.deepEqual(g, before);
  swap([pair, pair, { give: 'food', take: 'stone' }]);
  assert.deepEqual([p.bag.wood, p.bag.food, p.bag.ore, p.bag.stone], [0, 3, 4, 4]);
});

test('one road per action and turn, then a different construction is legal', () => {
  const g = game(),
    [p, b] = g.players;
  const [first, other] = W.roads(g, p);
  assert.throws(() => play(g, { type: 'road', edges: [first, other] }));
  assert.throws(() => play(g, { type: 'road', edges: [W.roads(g, b)[0]] }));
  assert.equal(p.bag.wood, 4);
  const initial = W.roads(g, p);
  play(g, { type: 'road', edges: [first] });
  assert.equal(p.bag.wood, 3);
  assert.equal(p.ap, 1);
  assert.equal(W.sites(g, p).length, 0);
  const second = W.roads(g, p).find((e) => !initial.includes(e));
  assert.throws(() => play(g, { type: 'road', edges: [second] }));
  pass(g);
  pass(g);
  play(g, { type: 'road', edges: [second] });
  const key = W.sites(g, p)[0];
  play(g, { type: 'village', key });
  assert.equal(W.towns(g, p).length, 2);
  assert.equal(W.scores(g)[0].total, 4);
  pass(g);
  p.bag.wood = 2;
  p.bag.food = 3;
  play(g, { type: 'upgrade', key });
  assert.equal(W.scores(g)[0].parts['Städte'], 2);
  assert.equal(W.scores(g)[0].total, 5);
});

test('duplicate buildings respect slot limits and give one resource per copy starting next round', () => {
  const g = game(),
    [p] = g.players;
  const build = (item) => play(g, { type: 'building', item, key: p.home });
  build('mill');
  assert.throws(() => build('farm'));
  pass(g);
  pass(g);
  assert.equal(p.bag.wood, 3);
  build('mill');
  assert.equal(W.buildingCounts(g, p).mill, 2);
  const { wood, food } = p.bag;
  pass(g);
  pass(g);
  assert.equal(p.bag.wood, wood + 2);
  assert.equal(p.bag.food, food - 1);
  Object.assign(p.bag, { wood: 5, stone: 5 });
  assert.throws(() => build('forge'));
});

test('each tower produces just the affinity mana, independently of other colors or owners', () => {
  const g = game(5);
  for (const p of g.players) g.vertices[p.home].town.build.push('tower', 'tower');
  for (const _ of g.players) pass(g);
  for (const p of g.players) {
    for (const key of Object.keys(W.schools)) {
      const expected = key === W.races[p.race].mana ? 3 + Number(p.race === 1) : 0;
      assert.equal(p.income[key], expected);
    }
  }
});

test('recruitment unlocks by type and tier and charges the chosen batch atomically', () => {
  const g = game(),
    [p, b] = g.players;
  const home = g.vertices[p.home].town;
  const recruit = (index, count) => play(g, { type: 'recruit', index, count });
  const limits = () => W.recruitment(g, p).map((u) => u.limit);
  g.vertices[b.home].town.build.push('barracks', 'tower');
  assert.deepEqual(limits(), [1, 0, 0, 0, 0]);
  const before = structuredClone(g);
  for (let i = 1; i < 5; i++) assert.throws(() => recruit(i, 1));
  assert.throws(() => recruit(0, 2));
  assert.deepEqual(g, before);
  home.build.push('barracks', 'tower');
  assert.deepEqual(limits(), [2, 1, 0, 0, 0]);
  home.level = 2;
  home.build.push('range', 'stable');
  assert.deepEqual(limits(), [2, 1, 1, 0, 1]);
  const second = Object.values(g.vertices).find((v) => !v.town);
  second.town = { owner: p.id, level: 2, build: ['forge', 'barracks', 'tower', 'range'] };
  assert.deepEqual(limits(), [3, 2, 2, 1, 2]);
  const available = structuredClone(g);
  assert.throws(() => recruit(4, 3), /Maximal/);
  assert.throws(() => recruit(3, 2), /Maximal/);
  assert.deepEqual(g, available);
  recruit(4, 2);
  assert.equal(p.army[4], 2);
  assert.deepEqual([p.bag.gold, p.bag.red, p.bag.blue], [1, 0, 0]);
  assert.throws(() => recruit(1, 1), /bereits/);
});

test('training capacity is not capped at three and requires payment for every soldier', () => {
  const g = game(),
    [p] = g.players;
  const t = g.vertices[p.home].town;
  t.level = 2;
  t.build = Array(4).fill('barracks');
  const cmd = { type: 'recruit', index: 1, count: 4 };
  const before = structuredClone(g);
  assert.throws(() => play(g, cmd), /Vorräte/);
  assert.deepEqual(g, before);
  p.bag.ore = 4;
  play(g, cmd);
  assert.equal(p.army[1], 5);
  assert.equal(p.bag.ore, 0);
});

test('magic accumulates across rounds and barriers block hostile spells without charging', () => {
  const g = game(),
    [a, b] = g.players;
  a.bag.blue = 4;
  play(g, { type: 'spell', key: 'blue', index: 2 });
  assert.throws(() => play(g, { type: 'spell', key: 'green', index: 0 }));
  pass(g);
  assert.throws(() => play(g, { type: 'spell', key: 'red', index: 0, enemy: 0 }));
  assert.equal(b.bag.red, 2);
  pass(g);
  pass(g);
  assert.equal(a.bag.white, 5);
  assert.ok(!a.effects.barrier);
  play(g, { type: 'spell', key: 'red', index: 0, enemy: 0 });
  assert.equal(a.army[0], 1);
  assert.equal(b.bag.red, 0);
});

test('all 25 spells consume the specified mana and exactly one action', () => {
  assert.equal(Object.values(W.spells).flat().length, 25);
  for (const key in W.spells)
    W.spells[key].forEach(([, cost], index) => {
      const g = game(),
        [p] = g.players;
      p.bag[key] = cost;
      play(g, { type: 'spell', key, index, enemy: 1 });
      assert.equal(p.bag[key], 0);
      assert.equal(g.active, 0);
      assert.equal(p.ap, 1);
    });
});

test('ruin rewards and difficulty rise by rank, occupation lasts the whole following round', () => {
  const g = game(),
    [p] = g.players;
  const pos = p.pos;
  const levels = [1, 2, 3].map((rank) => W.encounter(g.cells.find((c) => c.rank === rank)));
  for (const [i, level] of levels.entries()) {
    if (!i) continue;
    const prev = levels[i - 1];
    assert.ok(level.xp > prev.xp && level.gold > prev.gold && level.fame > prev.fame);
    assert.ok(W.matchup(g, p, level).defense.total > W.matchup(g, p, prev).defense.total);
  }
  const index = g.cells[pos].near[0];
  Object.assign(g.cells[index], { type: 'ruin', rank: 1, roll: null });
  assert.throws(() => play(g, { type: 'move', index: 60 }));
  play(g, { type: 'move', index });
  assert.equal(W.scores(g)[0].parts['Ruine I'], 1);
  assert.equal(p.xp, 2);
  assert.equal(p.pos, index);
  assert.equal(p.used[0], 'attack');
  assert.equal(p.freeFrom, 3);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(W.reach(g, p), []);
    assert.deepEqual(W.sieges(g, p), []);
    assert.throws(() => play(g, { type: 'move', index: pos }));
    pass(g);
    pass(g);
  }
  play(g, { type: 'move', index: pos });
  assert.throws(() => play(g, { type: 'move', index }));
  pass(g);
  pass(g);
  play(g, { type: 'move', index });
  assert.equal(p.honors['Ruine I'], 1);
});

test('failed expedition binds hero on site, survivors stay and hero can retry after recovery', () => {
  const g = game(),
    [p] = g.players;
  const index = g.cells[p.pos].near[0];
  const c = g.cells[index];
  Object.assign(c, { type: 'ruin', rank: 3, roll: null });
  const initial = W.size(W.encounter(c));
  play(g, { type: 'move', index });
  assert.equal(p.pos, c.id);
  assert.ok(W.bound(g, p));
  assert.ok(W.size(W.encounter(c)) < initial);
  assert.deepEqual(p.honors, {});
  pass(g);
  pass(g);
  pass(g);
  pass(g);
  p.army[3] = 12;
  play(g, { type: 'move', index });
  assert.equal(p.honors['Ruine III'], 3);
  assert.equal(W.encounter(c), null);
});

test('counter units beat a more expensive army; mixed stacks get weighted bonuses', () => {
  const g = game(),
    [a, b] = g.players;
  b.race = a.race;
  for (const [i, unit] of W.units.entries()) {
    a.army = W.units.map((_, j) => Number(j === i));
    b.army = W.units.map((_, j) => Number(j === unit.beats));
    const { attack, defense } = W.matchup(g, a, b);
    assert.equal(attack.factors[i], 1.5);
    assert.equal(defense.factors[unit.beats], 0.7);
  }
  a.army = [0, 3, 0, 0, 0];
  b.army = [0, 0, 0, 1, 0];
  const { attack, defense } = W.matchup(g, a, b);
  assert.ok(attack.base < defense.base);
  assert.ok(attack.total > defense.total);
  b.army[4] = 2;
  const mix = W.matchup(g, a, b).attack.factors[1];
  assert.ok(mix > 0.7 && mix < 1.5);
});

test('attrition grows with battle size and applies to winners and losers', () => {
  const g = game(),
    [p, b] = g.players;
  b.pos = g.cells[p.pos].near[0];
  g.cells[b.pos].type = 'food';
  p.army = [0, 0, 18, 0, 0];
  b.army = [18, 0, 0, 0, 0];
  play(g, { type: 'move', index: b.pos });
  assert.ok(W.size(b) < W.size(p));
  assert.ok(W.size(p) < 18);
  assert.ok(W.size(b) < 16);
  assert.match(g.history[0].text, /Bogenschütze.*Gegenseite.*Miliz/);
  assert.throws(() => play(g, { type: 'siege', key: b.home }), /bereits/);
});

test('combat moves the victor onto the target and retreats the opponent', () => {
  const g = game(),
    [p, other] = g.players;
  const index = g.cells[p.pos].near[0];
  other.pos = index;
  p.army[3] = 3;
  play(g, { type: 'move', index });
  assert.equal(p.pos, index);
  assert.notEqual(other.pos, index);
  assert.equal(p.xp, 2);
  assert.equal(other.army[0], 0);
  assert.ok(W.size(p) < 6);
});

test('capital majority needs two consecutive round endings; victory stops play', () => {
  const g = game(),
    [p, other] = g.players;
  p.pos = g.vertices[other.home].cells[0];
  p.army[3] = 3;
  play(g, { type: 'siege', key: other.home }, high);
  assert.equal(W.control(g, p).length, 2);
  assert.equal(W.scores(g)[0].parts['Fremde Hauptstädte'], 3);
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  assert.equal(p.reign, 1);
  pass(g);
  pass(g);
  assert.equal(g.win.reason, 'Militärsieg');
  assert.equal(g.win.id, 0);
  assert.throws(() => W.act(g, { type: 'pass' }));
});

test('solo play awards no ranking bonuses or capital victory and checks glory at round end', () => {
  const g = game(1, 2);
  const [p] = g.players;
  pass(g);
  pass(g);
  assert.equal(g.round, 3);
  assert.equal(g.win, null);
  assert.equal(p.reign, 0);
  assert.equal(W.scores(g)[0].total, 1);
  play(g, { type: 'upgrade', key: p.home });
  assert.equal(g.win, null);
  pass(g);
  assert.equal(g.win.reason, 'Ruhmessieg');
  assert.equal(g.win.id, 0);
});

test('optional solo rankings match an unchanged opponent and count towards victory', () => {
  const solo = game(1, 7, true);
  const multiplayer = game(2, 7);
  for (const g of [solo, multiplayer]) {
    const [p] = g.players;
    assert.equal(W.scores(g)[0].total, 1);
    play(g, { type: 'road', edges: [W.roads(g, p)[0]] });
    assert.equal(W.scores(g)[0].parts['Größtes Straßennetz'], 2);
    p.xp++;
    assert.equal(W.scores(g)[0].parts['Erfahrenster Held'], 2);
    p.army[0]++;
    assert.equal(W.scores(g)[0].total, 7);
    p.army[0]--;
    assert.equal(W.scores(g)[0].parts['Stärkste Armee'], 0);
  }
  assert.deepEqual(W.scores(solo)[0], W.scores(multiplayer)[0]);
  const restored = W.restore(JSON.parse(JSON.stringify(solo)));
  play(restored, { type: 'recruit', index: 0, count: 1 });
  assert.equal(restored.win.reason, 'Ruhmessieg');
  delete solo.soloBonuses;
  assert.equal(W.scores(W.restore(solo))[0].total, 1);
});

test('custom glory targets survive saves and still require an outright lead', () => {
  const g = W.restore(JSON.parse(JSON.stringify(game(2, 20))));
  g.players[0].honors.Lebensbaum = 14;
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  for (const p of g.players) p.honors.Lebensbaum = 19;
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  g.players[1].honors.Lebensbaum++;
  pass(g);
  pass(g);
  assert.equal(g.win.id, 1);
});

test('glory targets must be positive integers and older saves default to 15', () => {
  for (const target of [0, -1, 1.5, NaN, Infinity])
    assert.throws(() => game(1, target), /Ruhmziel/);
  const old = game();
  delete old.target;
  assert.equal(W.restore(old).target, 15);
});

test('15 glory wins only at the end of a round with a sole leader', () => {
  const g = game();
  for (const p of g.players) p.honors.Lebensbaum = 14;
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  play(g, { type: 'recruit', index: 0, count: 1 });
  assert.equal(g.win, null);
  pass(g);
  pass(g);
  assert.equal(g.win.reason, 'Ruhmessieg');
  assert.equal(g.win.id, 0);
});

test('logistics halves normal upkeep, and missing food costs units', () => {
  const g = game();
  const p = g.players[0];
  p.army[0]++;
  assert.equal(W.supply(p), 2);
  p.tech.war = 2;
  assert.equal(W.supply(p), 1);
  p.bag.food = 0;
  pass(g);
  pass(g);
  assert.deepEqual(p.army, [2, 1, 0, 0, 0]);
  assert.equal(p.bag.food, 0);
});

test('a peaceful glory win is reachable from starting supplies and natural mana production', () => {
  const g = game();
  const p = g.players[0];
  play(g, { type: 'building', item: 'tower', key: p.home });
  for (let i = 0; i < 80 && !g.win; i++) {
    if (g.active === 0 && !p.used.includes('spell') && p.bag.white >= 10)
      play(g, { type: 'spell', key: 'white', index: 4 });
    else if (g.active === 0 && !p.used.includes('spell') && p.bag.green >= 8)
      play(g, { type: 'spell', key: 'green', index: 4 });
    else pass(g);
  }
  assert.equal(g.win.reason, 'Ruhmessieg');
  assert.equal(g.win.id, 0);
});

test('food warning predicts recruitment and trade losses without executing the command', () => {
  const g = game(),
    [p, b] = g.players;
  p.bag.food = 2;
  const recruit = { type: 'recruit', index: 0, count: 1 };
  const before = structuredClone(g);
  const [risk] = W.foodRisks(g, recruit);
  assert.equal(W.shortage(risk), 1);
  assert.deepEqual(before, g);
  play(g, recruit);
  assert.equal(W.shortage(p), 1);
  assert.equal(W.foodRisks(g, { type: 'pass' }).length, 1);
  play(g, { type: 'harvest', key: 'food' });
  assert.equal(W.shortage(p), 0);
  const trade = { type: 'trade', partner: 1, give: 'gold', take: 'food', amount: 1, receive: b.bag.food };
  assert.equal(W.foodRisks(g, trade)[0].id, 1);
});

test('a saved turn remembers used actions, a legacy save keeps points and production', () => {
  const g = game();
  play(g, { type: 'research', key: 'magic' });
  const loaded = W.restore(JSON.parse(JSON.stringify(g)));
  assert.equal(loaded.players[0].ap, 1);
  assert.throws(() => play(loaded, { type: 'research', key: 'war' }), /bereits/);
  delete g.version;
  for (const p of g.players) {
    delete p.used;
    delete p.honors;
    p.fame = 4;
    p.harvested = true;
    p.ap = 4;
  }
  const before = { ...g.players[0].bag };
  const restored = W.restore(g);
  assert.equal(restored.players[0].ap, 2);
  assert.equal(W.scores(restored)[0].total, 5);
  assert.deepEqual(restored.players[0].bag, before);
  assert.throws(() => play(restored, { type: 'harvest', key: 'wood' }));
});

test('forecast matches all 36 played battles including defender ties, without changing game state', () => {
  const g = game(),
    [p, other] = g.players;
  other.pos = g.cells[p.pos].near[0];
  g.cells[other.pos].type = 'food';
  other.race = p.race;
  p.army = [5, 4, 0, 1, 1];
  other.army = [...p.army];
  const before = structuredClone(g);
  const forecast = W.forecast(g, p, other);
  assert.deepEqual(g, before);
  assert.equal(forecast.chance, 15 / 36);
  const totals = { victory: [], defeat: [] };
  for (let a = 1; a <= 6; a++) {
    for (let d = 1; d <= 6; d++) {
      const played = structuredClone(g);
      const rolls = [a, d];
      W.act(played, { type: 'move', index: other.pos }, () => (rolls.shift() - 0.5) / 6);
      const [us, them] = played.players;
      const outcome = us.pos === other.pos ? 'victory' : 'defeat';
      totals[outcome].push([W.size(p) - W.size(us), W.size(other) - W.size(them)]);
    }
  }
  assert.equal(totals.victory.length, 15);
  for (const [result, entries] of Object.entries(totals)) {
    const mean = (i) => entries.reduce((n, row) => n + row[i], 0) / entries.length;
    assert.deepEqual(forecast[result], { ours: mean(0), theirs: mean(1) });
  }
  assert.ok(forecast.victory.ours < forecast.defeat.ours);
});

test('impossible results have no conditional average, distinct from zero losses', () => {
  const g = game(),
    [p, other] = g.players;
  const site = W.encounter(g.cells.find((c) => c.rank === 3));
  p.army.fill(0);
  const certainDefeat = W.forecast(g, p, site);
  assert.equal(certainDefeat.chance, 0);
  assert.equal(certainDefeat.victory, null);
  assert.equal(certainDefeat.defeat.ours, 0);
  p.army[3] = 30;
  const certainWin = W.forecast(g, p, site);
  assert.equal(certainWin.chance, 1);
  assert.equal(certainWin.defeat, null);
  assert.equal(certainWin.victory.theirs, W.size(site));
  p.army = [...other.army];
  p.race = other.race;
  g.cells[other.pos].type = 'food';
  assert.ok(W.forecast(g, p, other, other.home).chance < W.forecast(g, p, other).chance);
});
