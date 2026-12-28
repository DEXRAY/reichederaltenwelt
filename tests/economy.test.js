const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../game.js');
const Computer = require('../computer.js');
const { rng } = require('../scripts/balance.js');

function create(seats = 1) {
  const players = Array.from({ length: seats }, (_, i) => ({
    name: 'Reich ' + i,
    race: i,
    computer: i ? 'hard' : null,
  }));
  return W.create(players, W.map(seats, rng(55)), 24, false, () => 0);
}
function start(seats = 1) {
  const g = create(seats),
    random = rng(881);
  while (g.setup) W.act(g, Computer.placement(g, random), random);
  return g;
}
function setFields(g, p, types) {
  const fields = [...new Set(W.towns(g, p).flatMap((k) => g.vertices[k].cells))];
  assert.ok(fields.length >= types.length);
  fields.forEach((i, j) =>
    Object.assign(g.cells[i], { type: types[j] || 'ruin', roll: types[j] ? 6 : undefined }),
  );
}
const low = () => 0;
const pass = { type: 'pass' };

test('the second village pays once per adjacent field and draws exactly one mana color', () => {
  const g = create(),
    p = g.players[0];
  const first = W.startSites(g)[0];
  W.act(g, { type: 'place', key: first, edge: W.startRoads(g, first)[0] }, low);
  const key = W.startSites(g).find((k) => g.vertices[k].cells.length === 3);
  g.vertices[key].cells.forEach((id, i) =>
    Object.assign(g.cells[id], { type: i === 1 ? 'mana' : 'wood', roll: 6 }),
  );
  const before = { ...p.bag };
  let draws = 0;
  W.act(g, { type: 'place', key, edge: W.startRoads(g, key)[0] }, () => {
    draws++;
    return 0.9;
  });
  assert.equal(draws, 1);
  const bonus = { wood: 2, [W.affinities(p)[2]]: 1 };
  assert.deepEqual(p.bag, { ...before, wood: 3, [W.affinities(p)[2]]: 2 });
  assert.deepEqual(p.gains.at(-1), { source: 'Zweites Startdorf', items: bonus });
});

test('both start villages together must provide at least one valid harvest', () => {
  const g = create();
  const first = W.startSites(g)[0];
  W.act(g, { type: 'place', key: first, edge: W.startRoads(g, first)[0] });
  const key = W.startSites(g).find((k) => g.vertices[k].cells.length === 3);
  for (const k of [first, key]) for (const i of g.vertices[k].cells) delete g.cells[i].roll;
  assert.ok(!W.startSites(g).includes(key));
  const pair = { type: 'place', key, edge: W.startRoads(g, key)[0] };
  assert.throws(() => W.act(g, pair), /Ernte/);
  assert.equal(g.setup.step, 1);
  Object.assign(g.cells[g.vertices[key].cells[0]], { type: 'food', roll: 5 });
  W.act(g, pair);
  assert.deepEqual(Object.keys(W.harvests(g, g.players[0])), ['food']);
});

test('a foreign road blocks both junctions during founding, including roads leading into it', () => {
  const g = create(2);
  const [a, b, c, d] = g.cells[30].points;
  const edge = (x, y) => [x, y].sort().join('/');
  W.act(g, { type: 'place', key: a, edge: edge(a, b) });
  assert.equal(g.active, 1);
  assert.ok(!W.startSites(g).includes(b));
  assert.ok(W.startSites(g).includes(c));
  assert.ok(!W.startRoads(g, c).includes(edge(b, c)));
  for (const end of [a, b])
    for (const e of g.vertices[end].roads) assert.ok(!W.roadClear(g, e, g.players[1]));
  const before = structuredClone(g);
  assert.throws(() => W.act(g, { type: 'place', key: c, edge: edge(b, c) }), /Straße/);
  assert.deepEqual(g, before);
  W.act(g, { type: 'place', key: c, edge: edge(c, d) });
  assert.equal(g.roads[edge(c, d)].owner, 1);
});

test('last AP harvests the lowest available stock, including hits and research, exactly once', () => {
  const g = start(),
    p = g.players[0];
  setFields(g, p, ['wood', 'wood', 'food', 'mana']);
  g.rolls = [6, 6];
  p.tech.economy = 2;
  Object.assign(p.bag, { food: 6, wood: 2, stone: 0, gold: 3 });
  W.act(g, { type: 'road', edges: [W.roads(g, p)[0]] }, low);
  assert.equal(p.bag.wood, 1);
  W.act(g, { type: 'research', key: 'war' }, low);
  assert.equal(g.round, 2);
  assert.deepEqual(p.autoReceipt, { round: 1, items: { wood: 5 } });
  assert.equal(p.bag.wood, 6);
  assert.ok(!p.gains.some((row) => row.items.wood));
  const loaded = W.restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(loaded.players[0].autoReceipt, p.autoReceipt);
  loaded.handoff = null;
  W.act(loaded, { type: 'harvest', key: 'food' }, low);
  W.act(loaded, pass, low);
  assert.equal(loaded.players[0].autoReceipt, null);
  assert.equal(loaded.players[0].bag.wood, 6);
  assert.equal(loaded.history.filter((r) => r.text.includes('Automatische Ernte')).length, 1);
});

test('food wins ties and prevents starvation before upkeep, even with multiple other harvests', () => {
  const g = start(),
    p = g.players[0];
  setFields(g, p, ['stone', 'stone', 'food', 'mana']);
  Object.assign(p.bag, { food: 0, stone: 0 });
  assert.equal(W.autoChoice(g, p), 'food');
  const army = p.army.slice();
  assert.deepEqual(W.foodRisks(g, pass), []);
  W.act(g, pass, low);
  assert.deepEqual(p.autoReceipt.items, { food: 1 });
  assert.deepEqual(p.army, army);
  assert.equal(p.bag.food, 0);
});

test('automatic mana uses the usable color total and remembers the actual random draws', () => {
  const g = start(),
    p = g.players[0];
  setFields(g, p, ['wood', 'mana', 'mana']);
  Object.assign(p.bag, { wood: 3, white: 2, green: 1, blue: 1 });
  assert.equal(W.autoChoice(g, p), 'wood');
  p.bag.wood = 5;
  assert.equal(W.autoChoice(g, p), 'mana');
  const draws = [0.1, 0.7];
  W.act(g, pass, () => draws.shift() ?? 0);
  assert.deepEqual(p.autoReceipt.items, { white: 1, [W.affinities(p)[1]]: 1 });
});

function tradingPartners() {
  const g = start(3);
  const [human, cpu, bot] = g.players;
  human.bag.gold = 9;
  Object.assign(cpu.bag, { wood: 5, stone: 5, food: 6, ore: 6, gold: 3 }); // mean 5
  human.pos = g.cells.find((c) => {
    human.pos = c.id;
    return (
      !g.players.slice(1).some((p) => p.pos === c.id) &&
      !c.near.includes(cpu.pos) &&
      !W.towns(g, cpu).some((k) => g.vertices[k].cells.includes(c.id)) &&
      !W.reach(g, human).includes(cpu.pos)
    );
  }).id;
  const offer = { type: 'trade', partner: '1', give: 'gold', amount: 3, take: 'food', receive: 2 };
  return { g, human, cpu, bot, offer };
}
test('computer accepts only a storable net gain from a shortage against a surplus and enforces the reserve', () => {
  const { g, cpu, offer } = tradingPartners();
  g.players[0].bag.wood = 8;
  const before = structuredClone(g);
  assert.throws(() => W.act(g, { ...offer, amount: 2 }), /einlagern/);
  assert.throws(() => W.act(g, { ...offer, take: 'wood' }), /Überschuss/);
  assert.throws(() => W.act(g, { ...offer, give: 'wood' }), /Bedarf/);
  assert.throws(() => W.act(g, { ...offer, amount: 4, receive: 3 }), /zu klein/);
  assert.deepEqual(g, before);
  W.act(g, offer);
  assert.equal(cpu.bag.food, 4);
  assert.equal(cpu.bag.gold, 6);
  const rich = tradingPartners();
  Object.assign(rich.cpu.bag, { wood: 9, stone: 9, food: 9, ore: 9, gold: 8 });
  assert.throws(() => W.act(rich.g, { ...offer, receive: 1 }), /einlagern/);
});
test('food for army upkeep stays reserved even when a trade passes the average test', () => {
  const { g, cpu, offer } = tradingPartners();
  cpu.army = [13, 0, 0, 0, 0];
  assert.equal(W.supply(cpu), 5);
  assert.throws(() => W.act(g, offer), /Armee braucht/);
  W.act(g, { ...offer, receive: 1 });
  assert.equal(cpu.bag.food, 5);
});
test('computers reject an occupied capital, troops by a town or an immediate threat to the hero', () => {
  const { g, human, cpu, offer } = tradingPartners();
  const capital = g.vertices[cpu.home];
  capital.town.control = human.id;
  assert.throws(() => W.act(g, offer), /bedroht/);
  capital.town.control = cpu.id;
  human.pos = capital.cells.find((i) => i !== cpu.pos);
  assert.throws(() => W.act(g, offer), /bedroht/);
  cpu.pos = g.cells.find((c) =>
    c.near.every((i) => !W.towns(g, cpu).some((k) => g.vertices[k].cells.includes(i))),
  ).id;
  human.pos = g.cells[cpu.pos].near[0];
  assert.throws(() => W.act(g, offer), /bedroht/);
  human.army.fill(0);
  W.act(g, offer);
});
test('computers never initiate trades with humans or other computers but may use the market', () => {
  const { g, cpu, bot, offer } = tradingPartners();
  g.active = cpu.id;
  for (const partner of [0, bot.id])
    assert.throws(() => W.act(g, { ...offer, partner }), /Computer eröffnen/);
  W.act(g, { type: 'trade', partner: 'market', give: 'wood', take: 'gold' });
  assert.equal(cpu.bag.gold, 4);
});
