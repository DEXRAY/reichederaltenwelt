const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../game.js');
const Computer = require('../computer.js');
const { rng } = require('../scripts/balance.js');
const create = (n = 1, first = 0, random = rng(5)) =>
  W.create(
    Array.from({ length: n }, (_, i) => ({ name: 'Player ' + i, race: i % 5 })),
    W.map(n, random),
    24,
    true,
    () => first,
  );
const opening = (g, key) => ({ type: 'place', key, edge: W.startRoads(g, key)[0] });
function started() {
  const g = create();
  for (const key of ['-5,-5', '5,5']) W.act(g, opening(g, key));
  return g;
}

test('fixed 91-hex terrain and balanced number decks are shuffled independently of player count', () => {
  const dragons = new Set(),
    layouts = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const g = W.map(1 + (seed % 6), rng(seed));
    assert.deepEqual(g.cells, W.map(1, rng(seed)).cells);
    assert.equal(g.cells.length, 91);
    for (const [type, count] of Object.entries(W.terrainCounts))
      assert.equal(g.cells.filter((c) => c.type === type).length, count);
    for (const c of g.cells) {
      assert.ok(W.terrain[c.type]);
      assert.ok(c.near.length >= 3 && c.near.length <= 6);
      for (const n of c.near) assert.ok(g.cells[n].near.includes(c.id));
      if (c.type in W.goods || c.type === 'mana') assert.ok(c.roll >= 2 && c.roll <= 12 && c.roll !== 7);
      else assert.equal(c.roll, undefined);
      if (c.type === 'dragon') dragons.add(c.id);
    }
    for (const roll of [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]) {
      const count = g.cells.filter((c) => c.roll === roll).length;
      if ([2, 12].includes(roll)) assert.equal(count, 4);
      else assert.ok(count === 8 || count === 9);
    }
    layouts.add(g.cells.map((c) => c.type).join(','));
    assert.ok(Object.values(g.vertices).every((v) => !v.town));
  }
  assert.ok(dragons.size > 1);
  assert.equal(layouts.size, 20);
});

test('one to six seats place free pairs in a snake, reload, and start with the randomly chosen seat', () => {
  for (let n = 1; n <= 6; n++) {
    let g = create(n, 0.65);
    const first = Math.floor(0.65 * n);
    const order = Array.from({ length: n }, (_, i) => (i + first) % n);
    const bags = g.players.map((p) => ({ ...p.bag }));
    const random = rng(n);
    for (const id of [...order, ...order.reverse()]) {
      assert.equal(g.active, id);
      const p = g.players[id],
        isCapital = !p.home;
      const pair = Computer.placement(g, random);
      W.act(g, pair, random);
      assert.equal(g.vertices[pair.key].town.owner, id);
      assert.equal(g.roads[pair.edge].owner, id);
      assert.equal(g.roads[pair.edge].ends.includes(pair.key), true);
      if (isCapital) assert.equal(g.homes[id], pair.key);
      else {
        const types = g.vertices[pair.key].cells
          .map((i) => g.cells[i])
          .filter((c) => c.roll)
          .map((c) => c.type);
        for (const k of types) if (k in W.goods) bags[id][k]++;
        const mana = Object.keys(W.schools);
        assert.equal(
          mana.reduce((n, k) => n + p.bag[k] - bags[id][k], 0),
          types.filter((k) => k === 'mana').length,
        );
        for (const k of mana) {
          if (p.bag[k] !== bags[id][k]) assert.ok(W.affinities(p).includes(k));
          bags[id][k] = p.bag[k];
        }
      }
      g = W.restore(JSON.parse(JSON.stringify(g)));
    }
    assert.equal(g.setup, null);
    assert.equal(g.active, first);
    assert.equal(g.round, 1);
    assert.deepEqual(
      g.players.map((p) => p.bag),
      bags,
    );
    assert.equal(new Set(g.players.map((p) => p.pos)).size, n);
    for (const p of g.players) {
      assert.equal(W.towns(g, p).length, 2);
      assert.equal(W.roadCount(g, p), 2);
      assert.equal(g.vertices[p.home].town.control, p.id);
      assert.ok(!W.encounter(g.cells[p.pos]));
      assert.equal(p.ap, 2);
      assert.deepEqual(p.used, []);
    }
    assert.throws(() => W.act(g, opening(g, W.startSites(g)[0])));
  }
});

test('a founding order is atomic, cannot spend a turn or ignore distance or attach a remote road', () => {
  const g = create(2, 0.6);
  const pair = opening(g, '0,-2');
  const before = structuredClone(g);
  for (const cmd of [
    { type: 'pass' },
    { type: 'harvest', key: 'mana' },
    { ...pair, edge: Object.keys(g.roads)[0] },
  ]) {
    assert.throws(() => W.act(g, cmd));
    assert.deepEqual(g, before);
  }
  W.act(g, pair);
  const mid = g.roads[pair.edge].ends.find((x) => x !== pair.key);
  assert.throws(() => W.act(g, opening(g, mid)), /fremde Straße|zwei Straßen/);
  assert.equal(g.setup.step, 1);
  assert.equal(g.active, 0);
  assert.ok(!W.startSites(g).includes(mid));
});

test('road award counts one trail, including rings, never isolated roads, all branches, or an opponent crossing', () => {
  const g = create(2),
    [p, q] = g.players;
  const ring = g.cells[45].points;
  const edge = (a, b) => [a, b].sort().join('/');
  const edges = ring.map((k, i) => edge(k, ring[(i + 1) % 6]));
  const branch = g.vertices[ring[1]].roads.find((e) => !edges.includes(e));
  for (const k of [...edges.slice(0, 3), branch, Object.keys(g.roads)[0]]) g.roads[k].owner = 0;
  assert.equal(W.roadCount(g, p), 5);
  assert.equal(W.longestRoad(g, p), 3);
  assert.equal(W.scores(g)[0].parts['Längste Straße'], 0);
  g.roads[edges[3]].owner = 0;
  assert.equal(W.longestRoad(g, p), 4);
  assert.equal(W.scores(g)[0].parts['Längste Straße'], 2);
  g.vertices[ring[1]].town = { owner: 1, build: [], level: 1 };
  assert.equal(W.longestRoad(g, p), 3);
  g.vertices[ring[1]].town.owner = 0;
  for (const k of edges) g.roads[k].owner = 0;
  assert.equal(W.longestRoad(g, p), 7);
  const other = g.cells[19].points;
  for (const [i, k] of other.entries()) g.roads[edge(k, other[(i + 1) % 6])].owner = q.id;
  delete g.roads[branch].owner;
  assert.equal(W.longestRoad(g, q), 6);
  assert.deepEqual(
    W.scores(g).map((s) => s.parts['Längste Straße']),
    [0, 0],
  );
});

test('upgrading either settlement obeys 3/4/5 distances through empty edges, including rival cities', () => {
  for (const level of [2, 3])
    for (const existing of [2, 3])
      for (const gap of [2, 3, 4, 5]) {
        const g = started(),
          p = g.players[0],
          key = '0,-2';
        const d = new Map([[key, 0]]);
        for (const [at, n] of d)
          for (const e of g.vertices[at].roads)
            for (const k of g.roads[e].ends) if (!d.has(k)) d.set(k, n + 1);
        const other = [...d.keys()].find((k) => d.get(k) === gap);
        g.vertices[other].town = { level: existing, owner: 0, build: [] };
        g.vertices[key].town = { level: level - 1, owner: 0, build: [] };
        Object.assign(p.bag, { wood: 8, stone: 8, gold: 8 });
        const cmd = { type: 'upgrade', key };
        if (gap < level + existing - 1) {
          const before = structuredClone(g);
          assert.throws(() => W.act(g, cmd), /Straßen/);
          assert.deepEqual(g, before);
          g.vertices[other].town.owner = 1;
          assert.throws(() => W.act(g, cmd), /fremden/);
          assert.ok(W.maxTier(g, p, key) < level);
          continue;
        }
        g.vertices[other].town.owner = 1;
        W.act(g, cmd);
        assert.equal(g.vertices[key].town.level, level);
      }
});

test('pioneer awards count new productive tiles only, pay after purchase, and use the gain log', () => {
  for (const count of [0, 1, 2, 3]) {
    const g = started(),
      p = g.players[0],
      key = '0,-2',
      v = g.vertices[key];
    g.roads[v.roads[0]].owner = p.id;
    v.cells.forEach((id, i) =>
      Object.assign(g.cells[id], { type: i < count ? 'ore' : 'ruin', roll: i < count ? 8 : undefined }),
    );
    assert.equal(W.pioneer(g, p, key).fresh.length, count);
    const cmd = { type: 'village', key };
    p.bag.wood = 1;
    assert.throws(() => W.act(g, cmd), /Vorräte/);
    p.bag.wood = 2;
    const ore = p.bag.ore;
    W.act(g, cmd, () => 0);
    assert.equal(p.bag.wood, Number(count >= 2));
    assert.equal(p.bag.ore, ore + Number(count === 3));
    assert.equal(!!p.gains.find((r) => r.source === 'Pionierbonus'), count >= 2);
    assert.equal(W.pioneer(g, p, key).fresh.length, 0);
  }
});

test('all five peoples only use their own school and the two neighbors at the correct tower level', () => {
  for (const [race, colors] of [
    'white green blue',
    'green red white',
    'blue white dark',
    'red dark green',
    'dark blue red',
  ].entries()) {
    const g = started(),
      p = g.players[0];
    p.race = race;
    assert.equal(W.affinities(p).join(' '), colors);
    Object.assign(g.vertices[p.home].town, { level: 3, tower: 3, build: ['tower'] });
    for (const key of W.manaCircle)
      for (const [i, level] of W.requiredTower[key].entries()) {
        const allowed = colors.split(' ').indexOf(key);
        const expected = allowed === 0 ? level : allowed < 0 || level === 3 ? Infinity : level + 1;
        assert.equal(W.spellTower(p, key, i), expected);
        if (expected === Infinity) {
          p.bag[key] = 20;
          assert.throws(() => W.act(g, { type: 'spell', key, index: i }), /verschlossen/);
          assert.equal(p.bag[key], 20);
        }
      }
  }
  const g = started(),
    p = g.players[0],
    t = g.vertices[p.home].town;
  Object.assign(t, { level: 3, tower: 2, build: ['tower'] });
  p.bag.green = 4;
  const cmd = { type: 'spell', key: 'green', index: 2 };
  assert.throws(() => W.act(g, cmd), /Stufe 3/);
  t.tower = 3;
  W.act(g, cmd);
  assert.equal(p.bag.green, 0);
});

test('mana is rolled per unit on movement, harvest and production without a generic stockpile', () => {
  const g = started(),
    p = g.players[0];
  for (const c of g.cells) if (c.roll) c.roll = 10;
  const id = g.vertices[p.home].cells[0];
  Object.assign(g.cells[id], { type: 'mana', roll: 2, rank: null });
  g.vertices[p.home].town.level = 3;
  g.rolls = [2];
  p.tech.magic = 1;
  const cmd = { type: 'harvest', key: 'mana' };
  const before = structuredClone(g);
  W.foodRisks(g, cmd);
  assert.deepEqual(g, before);
  const draws = [0.499, 0.5, 0.75];
  W.act(g, cmd, () => draws.shift());
  assert.deepEqual(
    W.affinities(p).map((k) => p.bag[k]),
    [3, 2, 2],
  );
  const dest = g.cells[g.cells[p.pos].near[0]];
  Object.assign(dest, { type: 'mana', roll: 8, rank: null });
  W.act(g, { type: 'move', index: dest.id }, () => 0.95);
  assert.equal(p.bag.blue, 4);
  const rolls = [0, 0, 0, 0, 0, 0, ...Array(3).fill(0.7)];
  W.act(g, { type: 'pass' }, () => rolls.shift());
  assert.equal(p.income.green, 3);
  assert.equal(p.income.white, 1);
  assert.ok(!('mana' in p.bag));
  assert.equal(p.bag.red + p.bag.dark, 0);
});
