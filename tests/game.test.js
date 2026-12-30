const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');

const low = () => 0;
const high = () => 0.999;
function game(count = 2, target, soloBonuses) {
  const seats = Array.from({ length: count }, (_, id) => ({
    name: 'Spieler ' + (id + 1),
    race: id % W.races.length,
  }));
  // Small controlled economy for isolated action tests. Opening tests use the unmodified deck.
  const g = W.create(seats, W.map(count, low), target, soloBonuses, low);
  const corners = ['-5,-5', '5,5', '0,-10', '0,10', '5,-5', '-5,5'];
  for (const key of corners.slice(0, count)) {
    g.vertices[key].cells.forEach((id, i) =>
      Object.assign(g.cells[id], { type: ['wood', 'stone', 'food'][i], roll: [5, 8, 9][i], rank: undefined }),
    );
    const edge = W.startRoads(g, key)[0];
    W.act(g, { type: 'place', key, edge }, low);
    delete g.roads[edge].owner;
  }
  // These mid-game scenarios need enough stock to pay for several actions.
  for (const p of g.players)
    Object.assign(
      p.bag,
      { wood: 4, stone: 3, food: 5, ore: 2, gold: 2 },
      [{ gold: 3 }, { wood: 5 }, { ore: 3 }, { food: 6 }, { stone: 4 }][p.race],
    );
  g.setup = null;
  g.active = 0;
  return g;
}
function play(g, cmd, random = low) {
  W.act(g, cmd, random);
  if (g.handoff) g.handoff = null;
}
const pass = (g) => play(g, { type: 'pass' });
function settlement(g, p, level = 1, build = []) {
  const v = Object.values(g.vertices).find((v) => !v.town && v.cells.length === 3);
  v.town = { owner: p.id, level, build };
  return v.town;
}

test('the base stock is one of every good and two affinity mana and one per neighboring color for all five peoples', () => {
  const g = W.create(
    W.races.map((r, race) => ({ race, name: r.name })),
    W.map(5, low),
    24,
    false,
    low,
  );
  assert.deepEqual(g.rolls, []);
  for (const p of g.players) {
    assert.deepEqual(p.army, [2, 0, 0, 0]);
    for (const k in W.goods) assert.equal(p.bag[k], 1);
    for (const k in W.schools)
      assert.equal(p.bag[k], k === W.races[p.race].mana ? 2 : Number(W.affinities(p).includes(k)));
  }
  g.setup = null;
  const shadow = g.players[4];
  assert.equal(W.races[shadow.race].name, 'Schattenelfen');
  assert.equal(W.spellCost(shadow, 'dark', 1).dark, 2);
  assert.equal(W.spellCost(shadow, 'red', 1).red, 4);
  shadow.tech.magic = 3;
  assert.equal(W.spellCost(shadow, 'dark', 0).dark, 1);
  g.active = shadow.id;
  play(g, { type: 'spell', key: 'dark', index: 0, enemy: 0 });
  assert.equal(shadow.bag.dark, 1);
});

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

test('production applies three rolls to everyone, seven triggers a shared event', () => {
  const g = game();
  const before = g.players.map((p) => ({ ...p.bag }));
  pass(g);
  const values = [0, 0.5, 0, 0.5, 0, 0.999, 0];
  play(g, { type: 'pass' }, () => values.shift());
  assert.deepEqual(g.rolls, [5, 5, 7]);
  for (const p of g.players) {
    const type = g.cells[g.vertices[p.home].cells[0]].type;
    assert.equal(p.bag[type], before[p.id][type] + 2);
    assert.equal(p.bag.gold, before[p.id].gold); // Gold rush pays back the first upkeep.
  }
  assert.equal(g.events.length, 1);
});

test('an unoccupied shared field pays each adjacent settlement to its own player', () => {
  const g = game(),
    [a, b] = g.players;
  a.pos = g.vertices[a.home].cells[1];
  const c = g.cells[g.vertices[a.home].cells[0]];
  for (const other of g.cells) if (other !== c && other.roll) other.roll = 12;
  const start = c.points.indexOf(a.home);
  const city = c.points[(start + 2) % 6],
    metro = c.points[(start + 4) % 6];
  g.vertices[city].town = { owner: a.id, level: 2, build: [] };
  g.vertices[metro].town = { owner: b.id, level: 3, build: [] };
  assert.equal(W.productiveFields(g, a).get(c.id), 3);
  assert.equal(W.productiveFields(g, b).get(c.id), 2);
  const rolls = [0, 0.5, 0, 0, 0, 0];
  pass(g);
  play(g, { type: 'pass' }, () => rolls.shift());
  assert.equal(a.income.wood, 3);
  assert.equal(b.income.wood, 2);
  assert.deepEqual(a.gains.find((row) => row.source === 'Wald · Wurf 5').items, { wood: 3 });
});

test('a hero blocks repeated field hits for all rivals, leaving farms and own settlements productive', () => {
  const g = game(3),
    [a, b, owner] = g.players;
  const home = g.vertices[a.home];
  const field = g.cells[home.cells[2]];
  const start = field.points.indexOf(a.home);
  for (const c of g.cells) if (c.roll) c.roll = 12;
  field.roll = 2;
  home.town.build.push('farm');
  g.vertices[field.points[(start + 2) % 6]].town = { owner: b.id, level: 2, build: [] };
  g.vertices[field.points[(start + 4) % 6]].town = { owner: owner.id, level: 3, build: [] };
  a.pos = home.cells[0];
  owner.pos = field.id;
  a.tech.economy = 1;
  for (const p of g.players) pass(g);
  assert.deepEqual(g.rolls, [2, 2, 2]);
  assert.equal(a.income.food, 1);
  assert.equal(a.income.gold, 0);
  assert.deepEqual(a.gains, [{ source: 'Bauernhof', items: { food: 1 } }]);
  assert.deepEqual(a.blockedHits, [{ id: field.id, blocker: owner.id, lost: 3 }]);
  assert.equal(b.income.food, 0);
  assert.deepEqual(b.blockedHits, [{ id: field.id, blocker: owner.id, lost: 6 }]);
  assert.equal(owner.income.food, 6);
  assert.deepEqual(owner.blockedHits, []);
  owner.pos = g.vertices[owner.home].cells[0];
  for (const p of g.players) pass(g);
  assert.equal(a.income.food, 3);
  assert.equal(b.income.food, 6);
  assert.deepEqual(a.blockedHits, []);
});

test('blockades are local and do not trigger hit bonuses for forest or mana', () => {
  const g = game(3),
    [p, a, b] = g.players;
  const [forest, free, mana] = g.vertices[p.home].cells;
  Object.assign(g.cells[forest], { roll: 2 });
  Object.assign(g.cells[free], { roll: 2, type: 'food' });
  Object.assign(g.cells[mana], { roll: 2, type: 'mana' });
  p.pos = free;
  a.pos = forest;
  b.pos = mana;
  Object.assign(p.tech, { economy: 2, magic: 1 });
  for (const player of g.players) pass(g);
  assert.equal(p.income.food, 3);
  assert.equal(p.income.gold, 1);
  assert.equal(p.income.wood, 0);
  for (const key of Object.keys(W.schools)) assert.equal(p.income[key], 0);
  assert.ok(W.fieldTypes(g, p).has('wood'));
  assert.ok(W.fieldTypes(g, p).has('mana'));
});

test('research adds a single bonus per matching resource and round regardless of repeat hits', () => {
  const g = game(1),
    [p] = g.players;
  const v = g.vertices[p.home];
  v.town.level = 3;
  for (const id of v.cells) g.cells[id].roll = 5;
  p.tech.economy = 2;
  const rolls = [0, 0.5, 0, 0.5, 0, 0];
  play(g, { type: 'pass' }, () => rolls.shift());
  assert.equal(p.income.wood, 5);
  assert.equal(p.income.stone, 5);
  assert.equal(p.income.food, 4);
  assert.deepEqual(p.gains.find((row) => row.source === 'Forstwirtschaft').items, { wood: 1, stone: 1 });
  pass(g);
  assert.equal(p.income.wood + p.income.stone, 0);
});

test('building capacity is one, two or four by settlement tier and enforced before payment', () => {
  for (const [level, slots] of [
    [1, 1],
    [2, 2],
    [3, 4],
  ]) {
    const g = game(1),
      [p] = g.players;
    const t = g.vertices[p.home].town;
    t.level = level;
    t.build = ['wall', 'market', 'mill'].slice(0, slots - 1);
    play(g, { type: 'building', key: p.home, item: 'barracks' });
    assert.equal(t.build.length, slots);
    pass(g);
    const before = structuredClone(g);
    assert.throws(() => play(g, { type: 'building', key: p.home, item: 'farm' }));
    assert.deepEqual(g, before);
  }
});

test('market uses the real rate, peer exchanges are atomic, either is free once per seat', () => {
  const g = game(),
    [a, b] = g.players;
  const swap = { type: 'trade', partner: 'market', exchanges: [{ give: 'wood', take: 'gold' }] };
  assert.throws(() => play(g, { ...swap, exchanges: [{ ...swap.exchanges[0], amount: 0, receive: 99 }] }));
  play(g, swap);
  assert.equal(a.bag.wood, 0);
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
  assert.deepEqual(
    a.gains.filter((row) => row.source === 'Markt' || row.source.startsWith('Handel')),
    [
      { source: 'Markt', items: { gold: 1 } },
      { source: 'Handel · Spieler 2', items: { food: 3 } },
    ],
  );
  assert.deepEqual(b.gains.at(-1), { source: 'Handel · Spieler 1', items: { gold: 2 } });
  assert.deepEqual([a.bag.gold, a.bag.food, b.bag.gold, b.bag.food], [2, 8, 4, 2]);
  assert.equal(b.ap, 2);
  assert.equal(g.active, 1);
});

test('market capacity and price scale with owned markets, even for humans with banking', () => {
  for (const [count, price, capacity] of [
    [0, 4, 1],
    [1, 3, 2],
    [2, 3, 3],
    [3, 2, 3],
  ]) {
    const g = game(),
      [p, b] = g.players;
    p.tech.economy = 3;
    const t = g.vertices[p.home].town;
    t.level = 2;
    t.build = Array(count).fill('market');
    g.vertices[b.home].town.build.push('market');
    p.bag.wood = 30;
    const cmd = {
      type: 'trade',
      partner: 'market',
      exchanges: [{ give: 'wood', take: 'stone', receive: capacity }],
    };
    const before = structuredClone(g);
    for (const override of [{ amount: 1 }, { receive: capacity + 1 }, { receive: 0 }, { receive: 1.5 }])
      assert.throws(() => play(g, { ...cmd, exchanges: [{ ...cmd.exchanges[0], ...override }] }));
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
  p.bag.wood = 6;
  const pair = { give: 'wood', take: 'ore' };
  const swap = (exchanges) => play(g, { type: 'trade', partner: 'market', exchanges });
  const before = structuredClone(g);
  assert.throws(() => swap([pair, pair, pair]), /fehlen/);
  assert.throws(() => swap([pair, pair, { give: 'food', take: 'food' }]));
  assert.throws(() => swap([]));
  assert.throws(() => swap([pair, { give: 'food', take: 'ore', receive: 3 }]));
  assert.deepEqual(g, before);
  swap([pair, pair, { give: 'food', take: 'stone' }]);
  assert.deepEqual([p.bag.wood, p.bag.food, p.bag.ore, p.bag.stone], [0, 2, 4, 4]);
});

test('one road per action and turn, then a different construction is legal', () => {
  const g = game(),
    [p, b] = g.players;
  const [first, other] = W.roads(g, p);
  p.bag.stone = 0;
  assert.throws(() => play(g, { type: 'road', edges: [first] }), /Vorräte/);
  assert.equal(p.ap, 2);
  assert.equal(g.roads[first].owner, undefined);
  p.bag.stone = 3;
  assert.throws(() => play(g, { type: 'road', edges: [first, other] }));
  assert.throws(() => play(g, { type: 'road', edges: [W.roads(g, b)[0]] }));
  assert.equal(p.bag.wood, 4);
  const initial = W.roads(g, p);
  play(g, { type: 'road', edges: [first] });
  assert.equal(p.bag.wood, 3);
  assert.equal(p.bag.stone, 2);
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
  assert.equal(W.scores(g)[0].total, 2);
  pass(g);
  p.bag.wood = 2;
  p.bag.stone = 3;
  p.bag.food = 3;
  play(g, { type: 'upgrade', key });
  assert.equal(W.scores(g)[0].parts['Städte'], 2);
  assert.equal(W.scores(g)[0].total, 3);
});

test('every construction spends the shared build action but still permits a road', () => {
  for (const type of ['building', 'tower', 'village', 'upgrade']) {
    const g = game();
    const [p] = g.players;
    p.bag.stone = 5;
    let key = p.home;
    if (type === 'upgrade') settlement(g, p);
    if (type === 'tower') {
      settlement(g, p);
      Object.assign(g.vertices[key].town, { level: 2, build: ['tower'] });
    }
    if (type === 'village') {
      const first = W.roads(g, p);
      g.roads[first[0]].owner = p.id;
      g.roads[W.roads(g, p).find((e) => !first.includes(e))].owner = p.id;
      key = W.sites(g, p)[0];
    }
    play(g, { type, key, ...(type === 'building' ? { item: 'market' } : {}) });
    assert.equal(p.ap, 1);
    assert.ok(W.actionUsed(p, 'build'));
    const before = structuredClone(g);
    for (const second of ['village', 'upgrade', 'building', 'tower']) {
      assert.throws(() => play(g, { type: second, key: p.home, item: 'market' }), /bereits genutzt/);
    }
    assert.deepEqual(g, before);
    const edge = W.roads(g, p)[0];
    play(g, { type: 'road', edges: [edge] });
    assert.equal(g.roads[edge].owner, p.id);
    assert.equal(p.ap, 0);
  }
});

test('production buildings need a local biome, pay on even rounds and cannot be stacked', () => {
  const g = game(1),
    [p] = g.players;
  g.vertices[p.home].town.level = 2;
  p.bag.stone = 4;
  const build = (item) => play(g, { type: 'building', item, key: p.home });
  assert.throws(() => build('mint'), /Feld/);
  build('mill');
  assert.throws(() => build('farm'), /bereits/);
  assert.equal(p.bag.wood, 1);
  pass(g);
  assert.equal(p.bag.wood, 2);
  assert.throws(() => build('mill'), /vorhanden/);
  assert.throws(() => build('forge'), /Gebirge/);
  assert.deepEqual(W.buildingIncome(g, p, 3), {});
  assert.deepEqual(W.buildingIncome(g, p, 4), { wood: 1 });
  pass(g);
  const v = g.vertices[p.home];
  g.cells[v.cells.find((i) => g.cells[i].type === 'food')].type = 'ore';
  build('forge');
  assert.deepEqual(W.buildingIncome(g, p, 4), { wood: 1, ore: 1 });
  for (const level of [1, 2, 3]) {
    v.town.level = level;
    assert.deepEqual(W.buildingIncome(g, p, 5), {});
    assert.deepEqual(W.buildingIncome(g, p, 6), { wood: 1, ore: 1 });
  }
});

test('repeated rolls pay both settlements each time and trading guilds pay once', () => {
  const g = game(1),
    [p] = g.players,
    v = g.vertices[p.home];
  const c = g.cells[v.cells[0]];
  const key = c.points.find((k) => !g.vertices[k].town);
  g.vertices[key].town = { owner: p.id, level: 2, build: [] };
  for (const other of g.cells) if (other !== c && other.roll) other.roll = 12;
  p.tech.economy = 1;
  const values = [0, 0.5, 0, 0.5, 0, 0];
  play(g, { type: 'pass' }, () => values.shift());
  assert.equal(p.income[c.type], 6);
  assert.equal(p.income.gold, 1);
  pass(g);
  pass(g);
  assert.equal(p.income.gold, 0);
});

test('mana is granted at setup but not as automatic income in later rounds', () => {
  const g = game(5);
  for (const c of g.cells) if (c.roll) Object.assign(c, { type: 'stone', roll: 10 });
  for (let round = 2; round <= 5; round++) {
    for (const _ of g.players) pass(g);
    for (const p of g.players) {
      const mana = W.races[p.race].mana;
      assert.equal(p.bag[mana], 2);
      assert.equal(p.income[mana], 0);
      assert.ok(!p.gains.some((gain) => gain.source === 'Volksmana'));
    }
  }
});

test('each tower produces just the affinity mana, independently of other colors or owners', () => {
  const g = game(5);
  for (const p of g.players) g.vertices[p.home].town.build.push('tower');
  for (const _ of g.players) pass(g);
  for (const p of g.players) {
    for (const key of Object.keys(W.schools)) {
      const expected = key === W.races[p.race].mana ? 1 + Number(p.race === 1) : 0;
      assert.equal(p.income[key], expected);
    }
  }
});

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
  assert.deepEqual(limits(), [3, 2, 1, 0]);
  home.tower = 2;
  assert.deepEqual(limits(), [3, 2, 1, 1]);
  second.tower = 3;
  assert.deepEqual(limits(), [3, 2, 1, 2]);
  const available = structuredClone(g);
  assert.throws(() => recruit(3, 3), /Maximal/);
  assert.throws(() => recruit(2, 2), /Maximal/);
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
  assert.equal(W.supply(risk), 4);
  assert.equal(W.shortage(risk), 2);
  play(g, cmd);
  assert.deepEqual(p.army, risk.army);
  assert.deepEqual(p.bag, { ...before.players[0].bag, food: 0, ore: 3, wood: 3, gold: 0, red: 1 });
  assert.equal(p.ap, 1);
  assert.deepEqual(p.used, ['recruit']);
  assert.match(g.history[0].text, /2 × Miliz, 1 × Bogenschütze, 1 × Ritter, 1 × Glutschamane/);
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

test('moving to any free resource field gives exactly two of the destination good', () => {
  for (const key of Object.keys(W.goods)) {
    const g = game(1);
    const [p] = g.players;
    const dest = g.cells[g.cells[p.pos].near[0]];
    Object.assign(dest, { type: key, roll: 6, rank: undefined });
    const before = { ...p.bag };
    play(g, { type: 'move', index: dest.id });
    assert.equal(p.pos, dest.id);
    assert.deepEqual(p.bag, { ...before, [key]: before[key] + 2 });
    assert.deepEqual(p.gains.at(-1), { source: 'Bewegung · ' + W.terrain[key], items: { [key]: 2 } });
    assert.match(g.history[0].text, /erreicht. \+2 /);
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
  assert.deepEqual(a.hits, []);
  assert.equal(b.bag.red, 2);
  pass(g);
  pass(g);
  assert.equal(a.bag.white, 3);
  assert.ok(!a.effects.barrier);
  play(g, { type: 'spell', key: 'red', index: 0, enemy: 0 });
  assert.equal(a.army[0], 1);
  assert.equal(b.bag.red, 0);
  assert.deepEqual(a.activeSpells, []);
  assert.equal(a.hits[0].caster, 1);
  assert.equal(a.hits[0].key, 'red');
  pass(g);
  assert.deepEqual(a.hits, []);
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
    assert.ok(g.history[0].text.includes(r.mage));
    assert.equal(p.army[3], 1);
  }
  assert.equal(names.size, 5);
  assert.equal(W.units[3].strength, 42);
});

test('all ruins have a faction, distinct troop names and the same composition per tier after reload', () => {
  const g = W.create([{ name: 'Spieler', race: 0 }], W.map(1, low));
  const ruins = g.cells.filter((c) => c.type === 'ruin');
  assert.equal(ruins.length, 14);
  for (const tile of ruins) {
    const site = W.encounter(tile);
    assert.ok(Object.hasOwn(W.monsterThemes, tile.theme));
    assert.equal(site.kind, 'Monster');
    assert.deepEqual(site.army, W.expeditions[tile.rank].army);
    assert.equal(site.name, W.expeditions[tile.rank].name);
    const names = W.units.map((unit, i) => W.unitName(site, i));
    assert.equal(new Set(names).size, W.units.length);
    assert.ok(names.every((n, i) => n && n !== W.units[i].name));
  }
  assert.deepEqual(W.restore(structuredClone(g)), g);
});

test('only monsters grant hero and mage bonuses, independently of troop counters', () => {
  const g = game(),
    [p, opponent] = g.players;
  const ordinary = { army: W.expeditions[3].army };
  g.round = 15;
  for (const mages of [0, 1, 3]) {
    p.army = [3, 3, 2, mages];
    const base = W.forecast(g, p, ordinary);
    assert.equal(base.attack.vsMonsters, 0);
    for (const theme of Object.keys(W.monsterThemes)) {
      const site = W.encounter({ type: 'ruin', rank: 3, theme });
      const preview = W.forecast(g, p, site);
      assert.deepEqual(preview.defense, base.defense);
      assert.deepEqual(preview.attack.factors, base.attack.factors);
      assert.equal(preview.attack.total - base.attack.total, 10 + 10 * mages);
      assert.equal(preview.attack.vsMonsters, 10 + 10 * mages);
    }
    for (const other of [opponent, W.encounter({ type: 'dragon' })]) {
      assert.equal(W.matchup(g, p, other).attack.vsMonsters, 0);
    }
  }
});

test('militia and mages are neutral in either direction, including their monster counterparts', () => {
  const g = game(),
    [p, b] = g.players;
  for (const [i, j] of [
    [0, 3],
    [3, 0],
  ]) {
    p.army = W.units.map((_, k) => Number(k === i));
    b.army = W.units.map((_, k) => Number(k === j));
    for (const opponent of [b, W.encounter({ type: 'ruin', rank: 3, theme: 'undead', guards: b.army })]) {
      const { attack, defense } = W.matchup(g, p, opponent);
      assert.equal(attack.factors[i], 1);
      assert.equal(defense.factors[j], 1);
    }
  }
});

test('monster previews agree with combat, survivors retain names and Orc glory uses the ruin tier', () => {
  const g = game(1),
    [p] = g.players;
  p.race = 3;
  p.army = [4, 2, 1, 1];
  const index = g.cells[p.pos].near[0];
  const c = g.cells[index];
  Object.assign(c, { type: 'ruin', rank: 3, theme: 'bandits', roll: null });
  const f = W.forecast(g, p, W.encounter(c));
  play(g, { type: 'move', index }, high);
  assert.ok(g.history[0].text.includes(f.attack.total + 60 + ' gegen ' + (f.defense.total + 60)));
  assert.ok(c.guards);
  pass(g);
  const loaded = W.restore(structuredClone(g));
  const site = W.encounter(loaded.cells[index]);
  assert.equal(site.title, 'Ruine III · Räuber');
  assert.deepEqual(site.army, c.guards);
  loaded.players[0].army = [0, 4, 8, 4];
  play(loaded, { type: 'move', index }, high);
  assert.equal(loaded.players[0].honors['Ruine III'], 2);
  assert.equal(W.racialGlory(loaded, loaded.players[0]), 1);
  assert.equal(W.encounter(loaded.cells[index]), null);
});

test('ruin experience, gold and difficulty rise by rank, victory spends the hero action until next round', () => {
  const g = game(),
    [p] = g.players;
  const pos = p.pos;
  const levels = [1, 2, 3, 4].map((rank) => W.encounter({ type: 'ruin', rank }));
  for (const [i, level] of levels.entries()) {
    if (!i) continue;
    const prev = levels[i - 1];
    assert.ok(level.xp > prev.xp && level.gold > prev.gold);
    assert.ok(W.matchup(g, p, level).defense.total > W.matchup(g, p, prev).defense.total);
  }
  const index = g.cells[pos].near[0];
  Object.assign(g.cells[index], { type: 'ruin', rank: 1, roll: null });
  assert.throws(() => play(g, { type: 'move', index: 60 }));
  play(g, { type: 'move', index }, high);
  assert.equal(W.scores(g)[0].parts['Ruine I'], 1);
  assert.equal(p.xp, 2);
  assert.equal(p.pos, index);
  assert.equal(p.used[0], 'attack');
  assert.deepEqual(W.reach(g, p), []);
  assert.throws(() => play(g, { type: 'move', index: pos }), /bereits genutzt/);
  assert.equal(p.ap, 1);
  pass(g);
  pass(g);
  assert.ok(W.reach(g, p).includes(pos));
  play(g, { type: 'move', index: pos });
  pass(g);
  pass(g);
  play(g, { type: 'move', index });
  assert.equal(p.honors['Ruine I'], 1);
});

test('clearing every rank converts the tile in place and pays adjacent villages on the next roll', () => {
  for (const [rank, rolls] of [
    [1, [3, 11]],
    [2, [4, 10]],
    [3, [5, 9]],
    [4, [6, 8]],
  ]) {
    for (const [i, roll] of rolls.entries()) {
      const g = game(1),
        [p] = g.players;
      const index = g.vertices[p.home].cells.find((id) => id !== p.pos);
      const c = g.cells[index];
      Object.assign(c, { type: 'ruin', rank, theme: 'bandits', guards: [1, 0, 0, 0], roll: null });
      assert.ok(!W.productiveFields(g, p).has(index));
      const draws = [0.9, 0, 0.9, 0.65, i ? 0.9 : 0];
      play(g, { type: 'move', index }, () => draws.shift());
      assert.equal(p.honors[W.expeditions[rank].name], rank <= 2 ? 1 : 2);
      assert.equal(c.type, 'ore');
      assert.equal(c.roll, roll);
      assert.equal(W.encounter(c), null);
      for (const key of ['rank', 'guards', 'theme', 'cleared']) assert.ok(!(key in c));
      assert.equal(W.productiveFields(g, p).get(index), 1);
      const restored = W.restore(structuredClone(g));
      const dice = [(Math.floor(roll / 2) - 0.5) / 6, (Math.ceil(roll / 2) - 0.5) / 6, 0, 0, 0, 0];
      play(restored, { type: 'pass' }, () => dice.shift());
      assert.equal(restored.players[0].bag.ore, p.bag.ore + 1);
    }
  }
});

test('the dragon survives every failed attack, even a reversed victory', () => {
  for (const knights of [0, 20]) {
    const g = game(1),
      [p] = g.players;
    const c = g.cells.find((c) => c.type === 'dragon');
    p.pos = c.near[0];
    p.army = [0, 0, knights, 0];
    const site = W.encounter(c),
      preview = W.forecast(g, p, site);
    assert.equal(W.size(site), 1);
    assert.equal(W.armyText(site.army, site), '1 × Drache');
    assert.equal(preview.defense.total, 554);
    assert.equal(preview.victory.theirs, 1);
    assert.equal(preview.defeat.theirs, 0);
    play(g, { type: 'move', index: c.id }, knights ? low : high);
    assert.deepEqual(W.encounter(c), site);
    assert.match(g.history[0].text, /Gegenseite · keine/);
    if (knights) assert.match(g.history[0].text, /Schicksalswende/);
  }
});

test('defeating the dragon leaves an empty, unproductive lair with no repeat encounter', () => {
  const g = game(1),
    [p] = g.players;
  const c = g.cells.find((c) => c.type === 'dragon');
  p.pos = c.near[0];
  p.army = [0, 0, 20, 0];
  const before = structuredClone(c);
  play(g, { type: 'move', index: c.id }, high);
  assert.deepEqual(c, { ...before, cleared: true });
  assert.equal(W.encounter(c), null);
  assert.equal(p.honors.Drachenhort, 4);
  assert.match(g.history[0].text, /Gegenseite · 1 × Drache/);
});

test('a surprise victory reports every surviving defender of the ruin as lost', () => {
  const g = game(1),
    [p] = g.players;
  const c = g.cells.find((c) => c.rank === 4);
  p.pos = c.near[0];
  p.army.fill(0);
  c.guards = [1, 1, 3, 1];
  const site = W.encounter(c);
  assert.equal(W.forecast(g, p, site).victory.theirs, 6);
  play(g, { type: 'move', index: c.id }, low);
  assert.match(g.history[0].text, /Schicksalswende/);
  assert.ok(g.history[0].text.includes('Gegenseite · ' + W.armyText(site.army, site)));
  assert.equal(W.encounter(c), null);
});

test('a failed expedition spends the hero action and allows a retry next round', () => {
  const g = game(),
    [p] = g.players;
  const origin = p.pos,
    index = g.cells[origin].near[0];
  const c = g.cells[index];
  Object.assign(c, { type: 'ruin', rank: 3, roll: null });
  p.army = [4, 2, 2, 0];
  const initial = W.size(W.encounter(c));
  play(g, { type: 'move', index }, high);
  assert.equal(p.pos, origin);
  assert.deepEqual(W.reach(g, p), []);
  assert.throws(() => play(g, { type: 'move', index: g.cells[origin].near[1] }), /bereits genutzt/);
  assert.ok(W.size(W.encounter(c)) < initial);
  assert.equal(c.type, 'ruin');
  assert.equal(c.rank, 3);
  assert.equal(c.roll, null);
  assert.deepEqual(p.honors, {});
  pass(g);
  pass(g);
  p.army[2] = 12;
  play(g, { type: 'move', index }, high);
  assert.equal(p.honors['Ruine III'], 2);
  assert.equal(W.encounter(c), null);
  assert.equal(c.type, 'gold');
  assert.equal(c.roll, 9);
  assert.equal(c.guards, undefined);
});

test('a lone hero can attack every expedition in the first round and pays the action cost', () => {
  for (const rank of [1, 2, 3, 4, 'dragon']) {
    const g = game(1),
      [p] = g.players;
    const index = g.cells[p.pos].near[0];
    const c = g.cells[index];
    Object.assign(c, { type: rank === 'dragon' ? 'dragon' : 'ruin', rank, theme: undefined });
    p.army.fill(0);
    assert.ok(W.reach(g, p).includes(index));
    const { chance, defeat } = W.forecast(g, p, W.encounter(c));
    assert.ok(chance > 0);
    assert.equal(defeat.ours, 0);
    play(g, { type: 'move', index }, high);
    assert.equal(p.ap, 1);
    assert.deepEqual(p.used, ['attack']);
  }
});

test('each troop pairing grants only its specified bonuses in attack and defense', () => {
  const g = game(),
    [a, b] = g.players;
  assert.deepEqual(
    W.units.map((u) => u.name),
    ['Miliz', 'Bogenschütze', 'Ritter', 'Kampfmagier'],
  );
  const bonuses = [[], [0], [0, 1], []];
  for (const i of W.units.keys()) {
    for (const j of W.units.keys()) {
      a.army = W.units.map((_, k) => Number(k === i));
      b.army = W.units.map((_, k) => Number(k === j));
      const { attack, defense } = W.matchup(g, a, b);
      assert.equal(
        attack.factors[i],
        bonuses[i].includes(j) ? 1 + W.units[i].counter / W.units[i].strength : 1,
      );
      assert.equal(
        defense.factors[j],
        bonuses[j].includes(i) ? 1 + W.units[j].counter / W.units[j].strength : 1,
      );
      assert.equal(attack.archers, 0);
      assert.equal(defense.archers, j === 1 ? 10 : 0);
      assert.equal(attack.mages + defense.mages, 0);
      const siege = W.matchup(g, a, b, b.home);
      assert.equal(siege.attack.mages, i === 3 ? 20 : 0);
      assert.equal(siege.defense.mages, j === 3 ? 20 : 0);
    }
  }
  a.army = [0, 1, 1, 0];
  b.army = [1, 1, 0, 0];
  const { attack } = W.matchup(g, a, b);
  assert.deepEqual(attack.counters, [0, 13, 30, 0]);
  assert.deepEqual(attack.factors, [1, 1 + 13 / 24, 1 + 30 / 58, 1]);
});

test('counters add a fixed number per pair and never depend on enemy strength shares', () => {
  const g = game(),
    [a, b] = g.players;
  for (const [ours, theirs, counters] of [
    [[0, 5, 0, 0], [3, 0, 0, 0], [0, 39, 0, 0]],
    [[0, 5, 0, 0], [3, 0, 9, 9], [0, 39, 0, 0]],
    [[0, 2, 0, 0], [9, 0, 0, 0], [0, 26, 0, 0]],
    [[0, 0, 4, 0], [1, 2, 5, 0], [0, 0, 90, 0]],
    [[3, 2, 2, 3], [2, 0, 0, 0], [0, 26, 60, 0]],
    [[3, 2, 2, 3], [0, 0, 0, 0], [0, 0, 0, 0]],
  ]) {
    a.army = ours;
    b.army = theirs;
    assert.deepEqual(W.matchup(g, a, b).attack.counters, counters);
    assert.deepEqual(W.matchup(g, b, a).defense.counters, counters);
  }
});

test('hero power is itemized and all listed parts add up to the battle strength of both sides', () => {
  const g = game(),
    [p, enemy] = g.players;
  p.race = 0;
  p.xp = 7;
  p.tech.war = 3;
  p.effects.boost = 80;
  p.effects.curse = 40;
  p.army = [2, 2, 1, 1];
  enemy.army = [3, 1, 1, 1];
  enemy.effects.shield = 100;
  g.vertices[enemy.home].town.build.push('wall');
  assert.deepEqual(W.heroParts(p), [
    ['Stufe 3', 30],
    ['Menschen', 10],
    ['Flammenschwert', 80],
    ['Fluch', -40],
  ]);
  assert.equal(W.heroPower(p), 80);
  assert.equal(W.strength(p), 80 + 176 + 30);
  assert.equal(new Map(W.matchup(g, p, enemy).attack.parts).get('Berufssoldaten'), 30);
  const monster = W.encounter({ type: 'ruin', rank: 3, theme: 'undead' });
  for (const [other, key] of [[enemy], [enemy, enemy.home], [monster]]) {
    for (const side of Object.values(W.matchup(g, p, other, key)))
      assert.equal(
        side.parts.reduce((n, [, value]) => n + value, 0),
        side.total,
      );
  }
  assert.equal(W.matchup(g, p, monster).attack.hero, 90);
  assert.equal(W.matchup(g, p, monster).defense.hero, 0);
  // A curse can cancel the hero but never drags the total below zero.
  Object.assign(p, { xp: 0, army: [0, 0, 0, 0] });
  p.tech.war = 0;
  p.effects.boost = 0;
  assert.equal(W.strength(p), 0);
  assert.equal(W.heroPower(p), 0);
});

test('starting armies average two wins in three against tier I across the five peoples', () => {
  const g = game(5);
  for (const p of g.players) {
    assert.deepEqual(p.army, [2, 0, 0, 0]);
    for (const theme of Object.keys(W.monsterThemes)) {
      const f = W.forecast(g, p, W.encounter({ type: 'ruin', rank: 1, theme }));
      assert.equal(f.chance, [26, 21, 26, 26, 21][p.race] / 36);
      assert.equal(f.victory.theirs, 3);
    }
  }
});

test('ruins progress from militia to archers to knights and a single mage', () => {
  const g = game(1),
    [p] = g.players;
  p.army = [0, 0, 1, 0];
  for (const [rank, army, total] of [
    [1, [3, 0, 0, 0], 42],
    [2, [6, 2, 0, 0], 152],
    [3, [3, 6, 1, 0], 304],
    [4, [2, 2, 5, 1], 428],
  ]) {
    const site = W.encounter({ type: 'ruin', rank });
    assert.deepEqual(site.army, army);
    assert.equal(W.matchup(g, p, site).defense.total, total);
    assert.equal(W.forecast(g, p, site).victory.theirs, W.size(site));
  }
  const site = W.encounter({ type: 'ruin', rank: 2 });
  p.army = [8, 0, 0, 0];
  const militia = W.forecast(g, p, site);
  assert.equal(militia.defense.total, 178);
  assert.equal(militia.chance, 3 / 36);
  p.army = [0, 0, 2, 0];
  assert.equal(W.forecast(g, p, site).chance, 0.95);
});

test('strength from professional soldiers follows surviving troops and never boosts a lone hero', () => {
  const g = game(),
    [p, b] = g.players;
  for (const army of [
    [0, 0, 0, 0],
    [1, 0, 0, 0],
    [2, 1, 3, 2],
  ]) {
    p.army = army;
    p.tech.war = 0;
    const before = W.strength(p),
      hero = W.heroPower(p);
    for (const level of [1, 2, 3]) {
      p.tech.war = level;
      const bonus = W.size(p) * 5;
      assert.equal(W.strength(p), before + bonus);
      assert.equal(W.heroPower(p), hero);
      for (const side of [W.matchup(g, p, b).attack, W.matchup(g, b, p).defense]) {
        assert.equal(new Map(side.parts).get('Berufssoldaten') || 0, bonus);
      }
    }
  }
});

test('both armies round total losses up and lose their weakest units first', () => {
  for (const [army, survivors, defending = survivors] of [
    [
      [3, 0, 0, 0],
      [1, 0, 0, 0],
    ],
    // The defense bonus saves one additional archer.
    [
      [2, 2, 1, 1],
      [0, 1, 1, 1],
      [0, 2, 1, 1],
    ],
    [
      [1, 1, 1, 1],
      [0, 0, 1, 1],
    ],
    [
      [1, 0, 3, 1],
      [0, 0, 3, 0],
    ],
    [
      [0, 0, 3, 1],
      [0, 0, 2, 0],
    ],
  ]) {
    const g = game(),
      [p, b] = g.players;
    b.pos = g.cells[p.pos].near[0];
    g.cells[b.pos].type = 'food';
    b.race = p.race;
    p.army = [...army];
    b.army = [...army];
    play(g, { type: 'move', index: b.pos }, high);
    assert.deepEqual(p.army, survivors);
    assert.deepEqual(b.army, defending);
  }
});

test('attrition grows with battle size and applies to winners and losers', () => {
  const g = game(),
    [p, b] = g.players;
  b.pos = g.cells[p.pos].near[0];
  g.cells[b.pos].type = 'food';
  p.army = [0, 18, 0, 0];
  b.army = [18, 0, 0, 0];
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
  p.army[2] = 3;
  play(g, { type: 'move', index }, high);
  assert.equal(p.pos, index);
  assert.notEqual(other.pos, index);
  assert.equal(p.xp, 2);
  assert.equal(other.army[0], 0);
  assert.ok(W.size(p) < 6);
});

test('movement rules out subsequent attacks and sieges, but not a construction', () => {
  const g = game();
  const [p, other] = g.players;
  settlement(g, p);
  p.army[2] = 3;
  const [index, origin, enemy] = g.vertices[other.home].cells;
  p.pos = origin;
  other.pos = enemy;
  Object.assign(g.cells[index], { type: 'wood', roll: 5, rank: undefined });
  play(g, { type: 'move', index });
  assert.equal(p.pos, index);
  assert.deepEqual(W.sieges(g, p), []);
  assert.deepEqual(W.reach(g, p), []);
  const before = structuredClone(g);
  assert.throws(() => play(g, { type: 'siege', key: other.home }), /bereits genutzt/);
  assert.throws(() => play(g, { type: 'move', index: enemy }), /bereits genutzt/);
  assert.deepEqual(g, before);
  play(g, { type: 'building', key: p.home, item: 'market' });
  assert.ok(g.vertices[p.home].town.build.includes('market'));
});

test('a lone hero can besiege in round one, and a majority earns points until the chosen target', () => {
  const g = game(2, 5),
    [p, other] = g.players;
  p.pos = g.vertices[other.home].cells[0];
  p.army.fill(0);
  p.effects.boost = 100;
  assert.deepEqual(W.sieges(g, p), [other.home]);
  play(g, { type: 'siege', key: other.home }, high);
  assert.deepEqual(W.reach(g, p), []);
  assert.throws(() => play(g, { type: 'move', index: g.cells[p.pos].near[0] }), /bereits genutzt/);
  assert.equal(W.control(g, p).length, 2);
  assert.equal(W.scores(g)[0].total, 1);
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  assert.equal(p.dominion, 2);
  pass(g);
  pass(g);
  assert.equal(p.dominion, 4);
  assert.equal(g.win.reason, 'Militärsieg');
  assert.equal(g.win.id, 0);
  assert.throws(() => W.act(g, { type: 'pass' }));
});

test('controlling exactly half the capitals never earns dominion or immediate glory', () => {
  const g = game(4);
  const [p, other, third] = g.players;
  g.vertices[other.home].town.control = p.id;
  for (const player of g.players) pass(g);
  assert.equal(W.scores(g)[p.id].total, 1);
  assert.equal(p.dominion, 0);
  g.vertices[third.home].town.control = p.id;
  for (const player of g.players) pass(g);
  assert.equal(p.dominion, 2);
  assert.equal(W.restore(structuredClone(g)).players[p.id].dominion, 2);
});

test('liberation immediately cancels dominion, even before the next scoring', () => {
  const g = game(),
    [p, other] = g.players;
  g.vertices[other.home].town.control = p.id;
  pass(g);
  pass(g);
  assert.equal(p.dominion, 2);
  pass(g);
  other.army[2] = 4;
  play(g, { type: 'siege', key: other.home }, high);
  assert.equal(p.dominion, 0);
  assert.equal(g.round, 2);
});

test('solo play awards no ranking bonuses or capital victory and checks glory at round end', () => {
  const g = game(1, 2);
  const [p] = g.players;
  assert.equal(W.scores(g)[0].total, 1);
  g.target = 3;
  settlement(g, p);
  play(g, { type: 'upgrade', key: p.home });
  assert.equal(g.win, null);
  pass(g);
  assert.equal(p.dominion, 0);
  assert.equal(g.win.reason, 'Ruhmessieg');
  assert.equal(g.win.id, 0);
  assert.equal(g.round, 1);
});

test('optional solo rankings match an unchanged opponent and count towards victory', () => {
  const solo = game(1, 7, true);
  const multiplayer = game(2, 7);
  for (const g of [solo, multiplayer]) {
    const [p] = g.players;
    assert.equal(W.scores(g)[0].total, 1);
    play(g, { type: 'road', edges: [W.roads(g, p)[0]] });
    assert.equal(W.scores(g)[0].parts['Längste Straße'], 0);
    for (let i = 1; i < 4; i++) g.roads[W.roads(g, p)[0]].owner = p.id;
    assert.equal(W.scores(g)[0].parts['Längste Straße'], 2);
    p.xp = 6;
    assert.equal(W.scores(g)[0].parts['Erfahrenster Held'], 2);
    p.army = [8, 0, 0, 0];
    p.bag.food = 6;
    assert.equal(W.scores(g)[0].total, 7);
    p.army[0]--;
    assert.equal(W.scores(g)[0].parts['Stärkste Armee'], 0);
  }
  assert.deepEqual(W.scores(solo)[0], W.scores(multiplayer)[0]);
  const restored = W.restore(JSON.parse(JSON.stringify(solo)));
  play(restored, { type: 'recruit', counts: [1, 0, 0, 0] });
  assert.equal(restored.win.reason, 'Ruhmessieg');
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

test('glory targets must be positive integers', () => {
  for (const target of [0, -1, 1.5, NaN, Infinity]) assert.throws(() => game(1, target), /Ruhmziel/);
});

test('24 glory wins only at the end of a round with a sole leader', () => {
  const g = game();
  assert.equal(g.target, 24);
  for (const p of g.players) p.honors.Lebensbaum = 22;
  for (const p of g.players) settlement(g, p);
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  play(g, { type: 'upgrade', key: g.players[0].home });
  assert.equal(g.win, null);
  pass(g);
  pass(g);
  assert.equal(g.win.reason, 'Ruhmessieg');
  assert.equal(g.win.id, 0);
});

test('every mode can end after the first round once its victory condition is met', () => {
  for (let n = 1; n <= 6; n++) {
    const g = game(n, 1);
    for (const k of g.homes) g.vertices[k].town.control = 0;
    for (let i = 0; i < n; i++) pass(g);
    assert.equal(g.round, 1);
    assert.equal(g.win.reason, n === 1 ? 'Ruhmessieg' : 'Militärsieg');
  }
});

test('upkeep splits after logistics and gives odd points to gold', () => {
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
    p.army[0] = n;
    assert.deepEqual(W.upkeep(p), { gold, food });
  }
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
  a.army = [1, 1, 3, 2];
  b.army = [7, 0, 0, 0];
  Object.assign(a.bag, { gold: 1, food: 0 });
  Object.assign(b.bag, { gold: 0, food: 2 });
  pass(g);
  assert.equal(a.bag.gold, 1);
  assert.equal(a.moralePenalty, 0);
  pass(g);
  assert.deepEqual(a.army, [0, 0, 3, 2]);
  assert.equal(a.bag.gold, 0);
  assert.equal(a.moralePenalty, 0.25);
  assert.equal(b.bag.food, 1);
  assert.equal(W.size(b), 7);
  assert.equal(b.moralePenalty, 0.5);
  assert.ok(g.history.some(({ text }) => text.includes('Moral −25 %')));
  assert.equal(W.strength(b) - W.heroPower(b), 49);
  pass(g);
  Object.assign(b.bag, { gold: 3, food: 1 });
  play(g, { type: 'recruit', counts: [1, 0, 0, 0] });
  assert.equal(W.strength(b) - W.heroPower(b), 56);
  pass(g);
  assert.equal(b.moralePenalty, 0);
  assert.equal(b.bag.gold, 0);
  assert.equal(W.strength(b) - W.heroPower(b), 112);
  assert.equal(a.moralePenalty, 0.5);
  assert.deepEqual(a.army, [0, 0, 3, 0]);
});

test('a third of pay missing uses the original army and retains full precision', () => {
  const g = game(1),
    [p] = g.players;
  p.army[0] = 13;
  Object.assign(p.bag, { gold: 2, food: 1 });
  pass(g);
  assert.equal(p.army[0], 12);
  assert.equal(W.upkeep(p).gold, 2);
  assert.equal(p.moralePenalty, 1 / 6);
  assert.equal(W.moraleText(p.moralePenalty), 'Moral −16,7 %');
  assert.equal(W.strength(p) - W.heroPower(p), 140);
});

test('morale scales training and unit bonuses on both sides but leaves heroes and walls intact', () => {
  const g = game(),
    [a, b] = g.players;
  for (const p of [a, b]) {
    p.army = [1, 1, 1, 1];
    p.tech.war = 1;
    p.effects.boost = 10;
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
  p.army = [3, 0, 1, 1];
  assert.equal(W.supply(p), 3);
  p.tech.war = 2;
  assert.equal(W.supply(p), 2);
  p.bag.food = 0;
  pass(g);
  pass(g);
  assert.deepEqual(p.army, [2, 0, 1, 1]);
  assert.equal(p.bag.food, 0);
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

test('food warning predicts recruitment and trade losses without executing the command', () => {
  const g = game(),
    [p, b] = g.players;
  p.army[0] = 3; // Recruiting the fourth soldier increases upkeep.
  p.bag.food = 0;
  b.army[0] = 4;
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

test('forecast matches all 36 played battles including defender ties, without changing game state', () => {
  const g = game(),
    [p, other] = g.players;
  other.pos = g.cells[p.pos].near[0];
  g.cells[other.pos].type = 'food';
  other.race = p.race;
  p.army = [9, 0, 1, 1];
  other.army = [...p.army];
  const before = structuredClone(g);
  const forecast = W.forecast(g, p, other);
  assert.deepEqual(g, before);
  assert.equal(forecast.chance, 15 / 36);
  const totals = { victory: [], defeat: [] };
  for (let a = 1; a <= 6; a++) {
    for (let d = 1; d <= 6; d++) {
      const played = structuredClone(g);
      const rolls = [a, d, 3];
      W.act(played, { type: 'move', index: other.pos }, () => (rolls.shift() - 0.5) / 6);
      const [us, them] = played.players;
      const outcome = us.pos === other.pos ? 'victory' : 'defeat';
      totals[outcome].push([W.size(p) - W.size(us), W.size(other) - W.size(them)]);
    }
  }
  assert.equal(totals.victory.length, 15);
  for (const [result, entries] of Object.entries(totals)) {
    const mean = (i) => entries.reduce((n, row) => n + row[i], 0) / entries.length;
    assert.deepEqual(forecast[result], { ours: Math.ceil(mean(0)), theirs: Math.ceil(mean(1)) });
  }
  assert.ok(forecast.victory.ours < forecast.defeat.ours);
});

test('extreme forces have a real 5 percent upset chance in either direction', () => {
  const g = game(),
    [p, other] = g.players;
  const index = g.cells[p.pos].near[0];
  other.pos = index;
  p.army[2] = 30;
  const dominant = W.forecast(g, p, other);
  assert.equal(dominant.chance, 0.95);
  assert.equal(W.forecast(g, other, p).chance, 0.05);
  assert.ok(dominant.defeat && dominant.victory);
  for (const [draw, shouldWin] of [
    [0.049, false],
    [0.051, true],
  ]) {
    const played = structuredClone(g);
    play(played, { type: 'move', index }, () => draw);
    assert.equal(played.players[0].pos === index, shouldWin);
    assert.equal(played.history[0].text.includes('Schicksalswende'), !shouldWin);
  }
  p.army = [...other.army];
  p.race = other.race;
  g.cells[other.pos].type = 'food';
  assert.ok(W.forecast(g, p, other, other.home).chance < W.forecast(g, p, other).chance);
});

test('each people earns up to three points for its own path', () => {
  const g = game(5);
  const [human, elf, dwarf, orc, shadow] = g.players;
  for (const p of g.players) assert.equal(W.racialGlory(g, p), 0);
  g.vertices[human.home].town.level = 2;
  for (const level of [3, 2, 2, 3]) settlement(g, human, level);
  const elfCells = new Set();
  for (const [key, v] of Object.entries(g.vertices)) {
    if (
      v.town ||
      v.cells.length < 3 ||
      v.cells.some((i) => elfCells.has(i) || g.cells[i].points.some((k) => g.vertices[k].town))
    )
      continue;
    v.town = { owner: elf.id, level: 1, build: [] };
    for (const i of v.cells) elfCells.add(i);
    if (elfCells.size === 6) break;
  }
  assert.equal(elfCells.size, 6);
  [...elfCells].forEach((i, j) =>
    Object.assign(g.cells[i], { roll: 6, type: ['wood', 'stone', 'food', 'ore', 'gold', 'mana'][j] }),
  );
  dwarf.tech = { war: 3, economy: 3, magic: 3 };
  orc.honors = { 'Ruine I': 5, 'Ruine II': 4, 'Ruine III': 2 };
  Object.assign(g.vertices[shadow.home].town, { level: 3, build: ['tower'], tower: 3 });
  const scores = W.scores(g);
  for (const p of g.players) assert.equal(scores[p.id].parts['Volksbonus ' + W.races[p.race].name], 3);
  assert.equal(scores[2].total, 13);
  assert.equal(scores[4].total, 8);
  orc.honors['Ruine IV'] = 2;
  assert.equal(W.scores(g)[3].parts['Volksbonus Orks'], 3);
  delete orc.honors['Ruine I'];
  assert.equal(W.scores(g)[3].parts['Volksbonus Orks'], 3);
});

test('warehouse limits apply per resource after upkeep, before the next production', () => {
  const g = game(1),
    [p] = g.players;
  assert.deepEqual(W.capacity(g, p), { goods: 8, mana: 5 });
  p.army[0] = 4;
  Object.assign(p.bag, { wood: 11, food: 10, gold: 9, blue: 9, white: 5 });
  assert.deepEqual(W.surplus(g, p), { wood: 3, food: 1, blue: 4 });
  play(g, { type: 'road', edges: [W.roads(g, p)[0]] });
  assert.equal(p.bag.wood, 10);
  pass(g);
  assert.equal(p.bag.gold, 8);
  assert.deepEqual([p.bag.wood, p.bag.food, p.bag.blue, p.bag.white], [8, 8, 5, 5]);
  assert.ok(g.history.some((h) => h.text.includes('2 Holz, 1 Nahrung, 4 Arkan')));
  const t = g.vertices[p.home].town;
  Object.assign(t, { level: 3, build: ['tower'], tower: 3 });
  assert.deepEqual(W.capacity(g, p), { goods: 8, mana: 11 });
  for (let i = 0; i < 4; i++) settlement(g, p, 3);
  assert.deepEqual(W.capacity(g, p), { goods: 12, mana: 11 });
});

test('all settlements block adjacent corners even across an unbuilt edge, but two edges suffice', () => {
  for (const owner of [0, 1]) {
    for (const level of [1, 2, 3]) {
      const g = game(),
        p = g.players[0];
      const [occupied, near, far] = g.cells.find((c) => c.type === 'dragon').points;
      g.vertices[occupied].town = { owner, level, build: [] };
      // Both endpoints are connected to our road. The edge to the existing town is empty.
      g.roads[[near, far].sort().join('/')].owner = p.id;
      const before = structuredClone(g);
      assert.ok(!W.sites(g, p).includes(near));
      const blocked = { type: 'village', key: near };
      assert.throws(() => W.foodRisks(g, blocked), /zwei Straßen/);
      assert.throws(() => W.act(g, blocked), /zwei Straßen/);
      assert.deepEqual(g, before);
      assert.ok(W.sites(g, p).includes(far));
      play(g, { type: 'village', key: far });
      assert.equal(g.vertices[far].town.owner, p.id);
    }
  }
});

test('the third arm of a junction stays clear, even between different realms and across empty edges', () => {
  for (const owner of [0, 1]) {
    const g = game(owner + 1),
      p = g.players[0];
    const road = g.vertices[p.home].roads[0];
    const junction = g.roads[road].ends.find((k) => k !== p.home);
    const [other, third] = g.vertices[junction].roads
      .filter((e) => e !== road)
      .map((e) => g.roads[e].ends.find((k) => k !== junction));
    // Approach the third site from outside, without building any of the three spokes.
    const approach = g.vertices[third].roads.find((e) => !g.roads[e].ends.includes(junction));
    g.roads[approach].owner = p.id;
    assert.ok(W.sites(g, p).includes(third));
    g.vertices[other].town = { owner, level: 3, build: [] };
    const before = structuredClone(g);
    assert.ok(!W.sites(g, p).includes(third));
    assert.throws(() => W.act(g, { type: 'village', key: third }), /Kreuzung/);
    assert.deepEqual(g, before);
  }
});

test('new villages cost additional gold and ore as the realm grows', () => {
  const g = game(1),
    [p] = g.players;
  for (let n = 1; n <= 7; n++) {
    const cost = W.villageCost(g, p);
    assert.equal(cost.gold || 0, Number(n >= 3));
    assert.equal(cost.ore || 0, Number(n >= 6));
    settlement(g, p);
  }
  const first = W.roads(g, p);
  g.roads[first[0]].owner = p.id;
  const next = W.roads(g, p).find((e) => !first.includes(e));
  g.roads[next].owner = p.id;
  const key = W.sites(g, p)[0];
  const buy = { type: 'village', key };
  p.bag.ore = 0;
  const before = structuredClone(g);
  assert.throws(() => play(g, buy), /Vorräte/);
  assert.deepEqual(g, before);
  p.bag.ore = 1;
  play(g, buy);
  assert.deepEqual([p.bag.gold, p.bag.ore], [2, 0]);
});

test('the capital owner can always attempt liberation and keeps the benefit of local defenses', () => {
  const g = game(),
    [p, enemy] = g.players;
  const t = g.vertices[p.home].town;
  t.level = 2;
  t.build = ['wall'];
  const original = W.matchup(g, enemy, p, p.home);
  assert.equal(original.defense.total, W.matchup(g, enemy, p).defense.total + 120);
  t.control = enemy.id;
  g.vertices[enemy.home].town.build.push('wall');
  assert.deepEqual(W.sieges(g, p), [p.home]);
  const liberation = W.matchup(g, p, enemy, p.home);
  assert.equal(liberation.attack.total, W.matchup(g, p, enemy).attack.total + 20);
  assert.equal(liberation.defense.total, W.matchup(g, p, enemy).defense.total);
  play(g, { type: 'siege', key: p.home }, high);
  assert.equal(t.control, p.id);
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

test('a barely capped ruin battle matches the preview over all 36 dice pairs', () => {
  const g = game(1),
    [p] = g.players;
  const index = g.cells[p.pos].near[0];
  const c = g.cells[index];
  Object.assign(c, { type: 'ruin', rank: 1, roll: null, theme: undefined });
  p.army = [4, 0, 0, 0];
  const site = W.encounter(c),
    preview = W.forecast(g, p, site);
  assert.equal(preview.chance, 0.95);
  const results = [];
  for (let a = 1; a <= 6; a++)
    for (let d = 1; d <= 6; d++) {
      const played = structuredClone(g);
      const draws = [(a - 0.5) / 6, (d - 0.5) / 6, 0.99, 0, 0];
      play(played, { type: 'move', index }, () => draws.shift());
      results.push(played.cells[index].type in W.goods);
    }
  assert.equal(results.filter(Boolean).length, 35);
  // Of 35 winning pairs, 0.8 wins have to turn into a loss to leave 34.2 of 36.
  const draws = [0.99, 0.01, 0.8 / 35 - 0.00001];
  play(g, { type: 'move', index }, () => draws.shift());
  assert.equal(c.type, 'ruin');
  assert.equal(W.size(W.encounter(c)), 1);
  assert.match(g.history[0].text, /Schicksalswende/);
});

test('round receipts reconcile with production and keep gross gains after spending and reloading', () => {
  const g = game(1),
    [p] = g.players;
  p.view = { comparison: true, columns: ['wood'] };
  g.vertices[p.home].town.build.push('mill');
  p.tech.economy = 1;
  const values = [0, 0.5, 0, 0.5, 0, 0.999, 0];
  play(g, { type: 'pass' }, () => values.shift());
  const bySource = Object.fromEntries(p.gains.map(({ source, items }) => [source, items]));
  assert.deepEqual(bySource.Goldrausch, { gold: 1 });
  assert.deepEqual(bySource.Handelsgilden, { gold: 1 });
  assert.deepEqual(bySource.Sägewerk, { wood: 1 });
  const field = g.cells[g.vertices[p.home].cells[0]].type;
  assert.deepEqual(bySource[W.terrain[field] + ' · Wurf 5'], { [field]: 2 });
  for (const [k, n] of Object.entries(p.income)) {
    assert.equal(
      p.gains.reduce((sum, row) => sum + (row.items[k] || 0), 0),
      n,
    );
  }
  const before = structuredClone(p.gains);
  play(g, { type: 'road', edges: [W.roads(g, p)[0]] });
  assert.deepEqual(W.restore(JSON.parse(JSON.stringify(g))).players[0].gains, before);
  pass(g);
  assert.ok(!p.gains.some((row) => row.source === 'Wald · Wurf 5'));
  assert.deepEqual(p.view, { comparison: true, columns: ['wood'] });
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
  assert.deepEqual(p.hits, []);
  play(g, { type: 'spell', key: 'white', index: 0 });
  assert.deepEqual(p.activeSpells, []);
  assert.equal(p.effects.curse, 0);
});

test('military building requirements count only the owning empire and never charge on rejection', () => {
  const g = game(),
    [p, other] = g.players;
  g.vertices[other.home].town.build.push('barracks', 'forge');
  const build = (item) => play(g, { type: 'building', key: p.home, item });
  const original = structuredClone(g);
  assert.throws(() => build('range'), /Kaserne/);
  assert.throws(() => build('stable'), /Kaserne und Schmiede/);
  assert.deepEqual(g, original);
  const remote = settlement(g, p, 1, ['barracks']);
  assert.throws(() => build('stable'), /Schmiede/);
  assert.equal(W.buildingProblem(g, p.home, 'range'), '');
  remote.build.push('forge');
  build('stable');
  assert.deepEqual(g.vertices[p.home].town.build, ['stable']);
});
test('third marketplace permits three mixed pairs, never a fourth, and no recycled outputs', () => {
  const g = game(),
    [p] = g.players;
  const t = g.vertices[p.home].town;
  t.level = 3;
  t.build = ['market', 'market'];
  Object.assign(p.bag, { wood: 3, stone: 2, food: 4, gold: 0, ore: 0 });
  const exchanges = ['stone', 'food', 'stone'].map((second, i) => ({
    give: 'wood',
    second,
    take: i === 1 ? 'ore' : 'gold',
  }));
  const swap = (exchanges) => play(g, { type: 'trade', partner: 'market', exchanges });
  assert.throws(() => swap(exchanges), /drei Marktplätzen/);
  t.build.push('market');
  const before = structuredClone(g);
  assert.throws(() => play(g, { type: 'building', key: p.home, item: 'market' }), /drei Marktplätze/);
  assert.throws(() => swap([...exchanges, exchanges[0]]));
  assert.throws(() => swap([exchanges[0], { ...exchanges[1], second: 'gold' }]), /fehlen/);
  assert.deepEqual(g, before);
  swap(exchanges);
  assert.deepEqual([p.bag.wood, p.bag.stone, p.bag.food, p.bag.ore, p.bag.gold], [0, 0, 3, 1, 2]);
});
