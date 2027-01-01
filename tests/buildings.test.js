// Construction, building sites, requirements and settlement distance (src/game/buildings.js, map.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const Atlas = require('../src/game/atlas.js');
const { game, play, pass, settlement } = require('./helpers.js');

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
  assert.equal(W.scores(g)[0].parts.Stadt, 2);
  assert.equal(W.scores(g)[0].parts['Volksbonus Menschen'], 1);
  assert.equal(W.scores(g)[0].total, 4);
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

test('production buildings need a local biome, pay on even rounds or as city workshops and cannot be stacked', () => {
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
  assert.deepEqual(W.buildingIncome(g, p, 3), { wood: 1 });
  assert.deepEqual(W.buildingIncome(g, p, 4), { wood: 1 });
  pass(g);
  const v = g.vertices[p.home];
  g.cells[v.cells.find((i) => g.cells[i].type === 'food')].type = 'ore';
  build('forge');
  assert.deepEqual(W.buildingIncome(g, p, 4), { wood: 1, ore: 1 });
  for (const level of [1, 2, 3]) {
    v.town.level = level;
    assert.deepEqual(W.buildingIncome(g, p, 5), level === 1 ? {} : { wood: 1 });
    assert.deepEqual(W.buildingIncome(g, p, 6), { wood: 1, ore: 1 });
  }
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

test('shadow elves raise each tower one settlement tier earlier, but need the same number of settlements', () => {
  const g = game(1),
    [p] = g.players;
  const town = g.vertices[p.home].town;
  town.build.push('tower');
  settlement(g, p);
  const missing = () => W.towerPlan(g, p, p.home).missing;
  assert.deepEqual(missing(), ['Stadt']);
  p.race = 4;
  assert.deepEqual(missing(), []);
  town.tower = 2;
  assert.deepEqual(missing(), ['Stadt', '3 eigene Siedlungen']);
  town.level = 2;
  settlement(g, p);
  assert.deepEqual(missing(), []);
  p.race = 0;
  assert.deepEqual(missing(), ['Metropole']);
});

test('a barracks trains one militia in even rounds for a small army', () => {
  const g = game(1),
    [p] = g.players;
  g.vertices[p.home].town.build.push('barracks');
  Object.assign(p.bag, { food: 7, gold: 7 });
  const sizes = Array.from({ length: 4 }, () => {
    pass(g);
    return p.army[0];
  });
  assert.deepEqual(sizes, [3, 3, 4, 4]);
});

test('the shortfall names what the closest option lacks and agrees with the real command', () => {
  const g = game(),
    [p] = g.players;
  const stock = (bag) => Object.assign(p.bag, { wood: 0, stone: 0, food: 0, ore: 0, gold: 0 }, bag);
  stock({ stone: 1 });
  assert.deepEqual(W.shortfall(g, p, 'road'), { wood: 1 });
  assert.throws(() => W.act(g, { type: 'road', edges: [W.roads(g, p)[0]] }));
  stock({ stone: 1, wood: 1 });
  assert.equal(W.shortfall(g, p, 'road'), null);

  // With every slot taken only upgrades and new villages are left.
  settlement(g, p);
  for (const k of W.towns(g, p)) g.vertices[k].town.build = ['tavern'];
  const villages = W.sites(g, p).length ? [W.villageCost(g, p)] : [];
  const prices = [W.costs[2], ...villages];
  const least = Math.min(...prices.map((cost) => Object.values(cost).reduce((a, b) => a + b, 0)));
  stock({});
  assert.equal(
    Object.values(W.shortfall(g, p, 'build')).reduce((a, b) => a + b, 0),
    least,
  );
  stock(W.costs[2]);
  assert.equal(W.shortfall(g, p, 'build'), null);

  for (const k of Object.keys(p.tech)) p.tech[k] = 3;
  assert.deepEqual(W.shortfall(g, p, 'research'), {});
});

test('every crossing of the largest map has its own name', () => {
  // The second map is so ragged that it has far more crossings than a compact one.
  for (const code of [Atlas.label({ ...Atlas.examples[0].options, size: 169 }, 1), 'T2TMYD-112']) {
    const { board } = Atlas.create(code, 6);
    const names = Object.keys(board.vertices).map((key) => W.townName(board, key));
    assert.equal(new Set(names).size, names.length);
  }
  // No connected map can have more than 678 crossings.
  const vertices = Object.fromEntries(Array.from({ length: 678 }, (_, i) => [i, {}]));
  assert.equal(new Set(Object.keys(vertices).map((key) => W.townName({ vertices }, key))).size, 678);
});
