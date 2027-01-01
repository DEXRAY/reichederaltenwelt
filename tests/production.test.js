// Starting stock, field yields, blockades, storage and round receipts (src/game/economy.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { low, game, play, pass, settlement } = require('./helpers.js');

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
  assert.equal(W.spellCost(shadow, 'dark', 1).dark, 3);
  assert.equal(W.spellCost(shadow, 'red', 1).red, 4);
  shadow.tech.magic = 3;
  assert.equal(W.spellCost(shadow, 'dark', 0).dark, 1);
  g.active = shadow.id;
  play(g, { type: 'spell', key: 'dark', index: 0 });
  assert.equal(shadow.bag.dark, 1);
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
  for (const p of g.players) g.vertices[p.home].town.build = [];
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
  for (const p of g.players) g.vertices[p.home].town.build = ['tower'];
  for (const _ of g.players) pass(g);
  for (const p of g.players) {
    for (const key of Object.keys(W.schools)) {
      const expected = Number(key === W.races[p.race].mana);
      assert.equal(p.income[key], expected);
    }
  }
});

test('dwarves and orcs receive a good of their field in even rounds', () => {
  const g = game(5);
  for (const c of g.cells) if (c.roll) c.roll = 12;
  const bonus = () =>
    g.players.map((p) =>
      p.gains.filter(({ source }) => /^(Zwerge|Orks) · /.test(source)).map(({ items }) => items),
    );
  const fields = (race, type) => {
    const [id] = W.productiveFields(g, g.players[race]).keys();
    g.cells[id].type = type;
  };
  fields(2, 'ore');
  fields(3, 'food');
  for (const _ of g.players) pass(g);
  assert.equal(g.round, 2);
  assert.deepEqual(bonus(), [[], [], [{ ore: 1 }], [{ food: 1 }], []]);
  for (const _ of g.players) pass(g);
  assert.deepEqual(bonus(), [[], [], [], [], []]);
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
    assert.match(g.history.at(-1).text, /erreicht. \+2 /);
  }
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
