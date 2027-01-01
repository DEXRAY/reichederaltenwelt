// Glory, dominion, rankings and victory (src/game/scoring.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { high, game, play, pass, settlement } = require('./helpers.js');

test('a lone hero can besiege in round one, and a majority earns points until the chosen target', () => {
  const g = game(2, 5),
    [p, other] = g.players;
  p.pos = g.vertices[other.home].cells[0];
  p.army.fill(0);
  p.effects.ready = { id: 'drain', key: 'dark', index: 3, caster: p.id };
  assert.deepEqual(W.sieges(g, p), [other.home]);
  play(g, { type: 'siege', key: other.home }, high);
  assert.deepEqual(W.reach(g, p), []);
  assert.throws(() => play(g, { type: 'move', index: g.cells[p.pos].near[0] }), /bereits genutzt/);
  assert.equal(W.control(g, p).length, 2);
  assert.equal(W.scores(g)[0].total, 1);
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  assert.equal(p.dominion, 1);
  for (let i = 0; i < 6; i++) pass(g);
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
  assert.equal(p.dominion, 1);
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
    p.xp = 10;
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
  g.players[0].honors.Königsfrieden = 14;
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  for (const p of g.players) p.honors.Königsfrieden = 19;
  pass(g);
  pass(g);
  assert.equal(g.win, null);
  g.players[1].honors.Königsfrieden++;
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
  for (const p of g.players) p.honors.Königsfrieden = 22;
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

test('each people earns extra points for its own path', () => {
  const g = game(5);
  const [human, elf, dwarf, orc, shadow] = g.players;
  // Only the capital of the shadow elves begins with a mage tower.
  assert.deepEqual(
    g.players.map((p) => g.vertices[p.home].town.build.length),
    [0, 0, 0, 0, 1],
  );
  assert.deepEqual(
    g.players.map((p) => W.racialGlory(g, p)),
    [0, 0, 0, 0, 0],
  );
  g.vertices[human.home].town.level = 2;
  assert.equal(W.racialGlory(g, human), 1);
  for (const level of [3, 2, 2, 3]) settlement(g, human, level);
  const elfCells = new Set();
  for (const v of Object.values(g.vertices)) {
    if (
      v.town ||
      v.cells.length < 3 ||
      v.cells.some((i) => elfCells.has(i) || g.cells[i].points.some((k) => g.vertices[k].town))
    )
      continue;
    v.town = { owner: elf.id, level: 1, build: [] };
    for (const i of v.cells) elfCells.add(i);
    if (elfCells.size === 9) break;
  }
  assert.equal(elfCells.size, 9);
  for (const i of W.productiveFields(g, elf).keys()) g.cells[i].type = 'stone';
  // Forests and mana springs count together, the fourth, sixth and eighth earn a point.
  const glory = [...elfCells].map((i, j) => {
    Object.assign(g.cells[i], { roll: 6, type: j % 3 ? 'wood' : 'mana' });
    return W.racialGlory(g, elf);
  });
  assert.deepEqual(glory, [0, 0, 0, 1, 1, 2, 2, 3, 3]);
  // Two villages are not enough, however many forests they touch.
  const towns = W.towns(g, elf).map((key) => g.vertices[key]);
  for (const v of towns.slice(2)) v.town.owner = dwarf.id;
  for (const i of W.productiveFields(g, elf).keys()) g.cells[i].type = 'wood';
  assert.ok(W.productiveFields(g, elf).size >= 4);
  assert.equal(W.racialGlory(g, elf), 0);
  for (const v of towns) v.town.owner = elf.id;
  dwarf.tech = { war: 3, economy: 3, magic: 3 };
  // Every ruin counts, whatever its rank. The dragon is no ruin.
  orc.honors = { 'Ruine I': 1, 'Ruine III': 2, Drachenhort: 5 };
  assert.equal(W.racialGlory(g, orc), 2);
  orc.honors['Ruine I'] = 2;
  Object.assign(g.vertices[shadow.home].town, { level: 3, build: ['tower'], tower: 2 });
  assert.equal(W.racialGlory(g, shadow), 1);
  g.vertices[shadow.home].town.tower = 3;
  const scores = W.scores(g);
  for (const p of g.players)
    assert.equal(scores[p.id].parts['Volksbonus ' + W.races[p.race].name], p === shadow ? 2 : 3);
  assert.equal(scores[2].total, 10);
  assert.equal(scores[4].total, 9);
  orc.honors['Ruine IV'] = 3;
  assert.equal(W.scores(g)[3].parts['Volksbonus Orks'], 3);
});

test('every glory source lists how often it occurred and its combined points', () => {
  const g = game(2);
  const [p] = g.players;
  settlement(g, p, 2);
  settlement(g, p, 2);
  p.tech = { war: 3, economy: 3, magic: 2 };
  p.honors = { 'Ruine I': 3, 'Ruine III': 4, Drachenhort: 5, Drachenbanner: 2 };
  const { counts, parts, total } = W.scores(g)[0];
  const listed = Object.keys(parts)
    .filter((source) => parts[source])
    .map((source) => [source, counts[source], parts[source]]);
  assert.deepEqual(listed, [
    ['Dorf', 1, 1],
    ['Stadt', 2, 4],
    ['Forschung', 2, 4],
    ['Ruine I', 3, 3],
    ['Ruine III', 2, 4],
    ['Drachenhort', 1, 5],
    ['Drachenbanner', 2, 2],
    ['Volksbonus Menschen', 2, 2],
  ]);
  assert.equal(total, 25);
});

test('one conquest is a majority for up to three realms and earns half the dominion of larger games', () => {
  assert.deepEqual([2, 3, 4, 5, 6].map(W.dominionGain), [1, 1, 2, 2, 2]);
  const g = game(3);
  g.vertices[g.players[1].home].town.control = 0;
  for (let i = 0; i < 3; i++) pass(g);
  assert.equal(g.players[0].dominion, 1);
});

test('the remembered trail follows new roads and foreign settlements, and totals match the detailed score', () => {
  const g = game();
  const [p, other] = g.players;
  const agree = () =>
    assert.deepEqual(
      W.totals(g),
      W.scores(g).map((s) => s.total),
    );
  agree();
  for (let i = 0; i < 3; i++) {
    const before = W.longestRoad(g, p);
    g.roads[W.roads(g, p).find((e) => grows(e, before))].owner = p.id;
    assert.equal(W.longestRoad(g, p), before + 1);
  }
  agree();
  const length = W.longestRoad(g, p);
  // A settlement in the middle of the trail splits it without any change of the roads.
  const own = Object.values(g.roads).filter((r) => r.owner === p.id);
  const cut = Object.keys(g.vertices).filter(
    (k) => !g.vertices[k].town && own.filter((r) => r.ends.includes(k)).length === 2,
  );
  const shorter = cut.map((k) => {
    g.vertices[k].town = { owner: other.id, level: 1, build: [] };
    const result = W.longestRoad(g, p);
    delete g.vertices[k].town;
    return result;
  });
  assert.ok(shorter.length && shorter.every((n) => n < length));
  assert.equal(W.longestRoad(g, p), length);

  function grows(edge, before) {
    g.roads[edge].owner = p.id;
    const longer = W.longestRoad(g, p) > before;
    delete g.roads[edge].owner;
    return longer;
  }
});
