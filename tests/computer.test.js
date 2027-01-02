const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const Sites = require('../src/ai/evaluation.js');
const Computer = require('../src/ai/computer.js');
const ComputerTeam = require('../src/ai/team.js');
const { candidates, priorities } = require('../src/ai/strategy.js');
const Atlas = require('../src/game/atlas.js');
const { rng } = require('../scripts/random.js');

const player = { name: 'Anna', race: 0 };
const bot = (computer, race) => ({ name: W.races[race].hero, race, computer });
const local = (...seats) => {
  const random = rng(121);
  const g = W.create([player, ...seats], W.map(seats.length + 1, random), W.target, false, () => 0);
  while (g.setup) W.act(g, Sites.placement(g, random), random);
  return g;
};

test('a human starts, and computer seats have the same army, resources, costs and AP as humans', () => {
  assert.throws(() => W.create([bot('easy', 0), player]), /menschlichen/);
  assert.throws(() => local(bot('god', 0)), /Spielstärke/);
  for (const level of Object.keys(W.difficulties)) {
    const g = local(bot(level, 0));
    const [human, cpu] = g.players;
    for (const key of ['ap', 'army', 'tech', 'honors', 'effects']) assert.deepEqual(cpu[key], human[key]);
    for (const p of [human, cpu]) {
      const second = W.towns(g, p).find((k) => k !== p.home);
      for (const key in W.goods)
        assert.equal(p.bag[key], 1 + W.startTypes(g, second).filter((t) => t === key).length);
    }
    assert.deepEqual(W.recruitment(g, cpu), W.recruitment(g, human));
    const before = structuredClone(g);
    Computer.localTurns(g);
    assert.deepEqual(g, before);
  }
});

test('hotseat skips multiple computers, retains the human result and stops before the next human', () => {
  const g = local(bot('easy', 1), bot('medium', 2), { name: 'Ina', race: 4 }, bot('hard', 3));
  const random = rng(5);
  const message = W.act(g, { type: 'pass' }, random);
  Computer.localTurns(g, random);
  assert.equal(g.active, 3);
  assert.equal(g.handoff.prev, 0);
  assert.equal(g.handoff.message, message);
  assert.equal(g.handoff.newRound, false);
  assert.deepEqual(
    g.players.map((p) => p.done),
    [true, true, true, false, false],
  );
  for (const id of [1, 2]) {
    const p = g.players[id];
    assert.equal(p.ap, 0);
    assert.ok(!p.used.includes('harvest'));
    assert.equal(g.handoff.computers.filter((row) => row.id === id).length, p.used.length);
    assert.ok(g.history.some((h) => h.text.startsWith(p.name + ' – ')));
  }
  const restored = W.restore(JSON.parse(JSON.stringify(g)));
  Computer.localTurns(restored, random);
  assert.equal(restored.active, 3);
  restored.handoff = null;
  W.act(restored, { type: 'pass' }, random);
  Computer.localTurns(restored, random);
  assert.equal(restored.round, 2);
  assert.equal(restored.active, 0);
  assert.equal(restored.handoff.prev, 3);
  assert.equal(restored.handoff.newRound, true);
  assert.ok(restored.handoff.computers.every((row) => row.id === 4));
  assert.ok(restored.players.every((p) => !p.done && p.ap === 2));
});

test('the next human learns about a new round even if computers move first in it', () => {
  const g = local(bot('easy', 1), bot('medium', 2));
  // The first computer opens every round, the human ends it.
  for (const id of [1, 2]) Object.assign(g.players[id], { ap: 0, done: true });
  Object.assign(g.players[0], { army: [9, 0, 0, 0], ap: 1 });
  Object.assign(g.players[0].bag, { food: 0, gold: 0 });
  const random = rng(5);
  const message = W.act(g, { type: 'pass' }, random);
  const { upkeepReports } = g.handoff;
  assert.match(upkeepReports.join(), /Hunger/);
  Computer.localTurns(g, random);
  const { computers, ...handoff } = g.handoff;
  assert.equal(g.round, 2);
  assert.equal(g.active, 0);
  assert.ok(computers.length);
  assert.deepEqual(handoff, { prev: 0, message, newRound: true, upkeepReports });
});

test('a hero marches home overland around the water', () => {
  const g = W.create([player, player], Atlas.create('HWR82Y-7', 2).board, 24, false, () => 0);
  while (g.setup)
    W.act(
      g,
      Sites.placement(g, () => 0),
      () => 0,
    );
  const p = g.players[g.active],
    enemy = g.players[1 - g.active],
    home = g.vertices[p.home];
  p.computer = 'hard';
  home.town.control = enemy.id;
  const steps = new Map(home.cells.map((i) => [i, 0]));
  for (const [i, n] of steps) for (const j of g.cells[i].near) if (!steps.has(j)) steps.set(j, n + 1);
  let marches = 0;
  for (const c of g.cells) {
    if (W.guarded(c) || home.cells.includes(c.id) || c.id === enemy.pos) continue;
    p.pos = c.id;
    const nearest = Math.min(
      ...W.reach(g, p)
        .filter((i) => !W.guarded(g.cells[i]) && i !== enemy.pos)
        .map((i) => steps.get(i)),
    );
    const march = candidates(g, p).plans.find(
      ({ priority, cmd }) => cmd.type === 'move' && priority === priorities['home.march'],
    );
    assert.equal(!!march, nearest < steps.get(c.id), 'from ' + c.id);
    if (!march) continue;
    assert.equal(steps.get(march.cmd.index), nearest, 'from ' + c.id);
    marches++;
  }
  assert.ok(marches > 40, marches);
});

test('the better a level, the less its founding site varies', () => {
  const g = W.create([player, bot('easy', 1)], W.map(2, rng(121)), W.target, false, () => 0.99);
  assert.equal(g.active, 1);
  const spread = Object.keys(W.difficulties).map((computer) => {
    g.players[1].computer = computer;
    const random = rng(7);
    return new Set(Array.from({ length: 40 }, () => Sites.placement(g, random).key)).size;
  });
  const [easy, medium, hard, expert, extreme] = spread;
  assert.ok(easy > medium && medium > hard && hard > expert, spread.join());
  assert.equal(expert, extreme);
});

test('every level prefers the same action, and a lower one overlooks it more often', () => {
  const g = local(bot('expert', 0));
  const p = g.players[1];
  g.active = 1;
  for (const key of Object.keys(W.goods)) p.bag[key] = 9;
  const best = Computer.choose(g);
  const hits = ['easy', 'medium', 'hard', 'expert'].map((level) => {
    p.computer = level;
    // Nothing is overlooked with a high draw.
    assert.deepEqual(
      Computer.choose(g, () => 0.99),
      best,
      level,
    );
    const random = rng(11);
    return Array.from({ length: 200 }, () => Computer.choose(g, random)).filter(
      (cmd) => JSON.stringify(cmd) === JSON.stringify(best),
    ).length;
  });
  assert.ok(hits[0] < hits[1] && hits[1] < hits[2] && hits[2] < hits[3], hits.join());
  assert.equal(hits[3], 200);
});

test('decisions are read-only and identify a favorable siege', () => {
  const g = local(bot('expert', 3));
  const p = g.players[1],
    enemy = g.players[0];
  g.active = 1;
  p.pos = g.vertices[enemy.home].cells.find((i) => i !== enemy.pos);
  p.army = [4, 4, 1, 1];
  Object.values(g.vertices).find((v) => !v.town).town = { owner: 1, level: 1, build: [] };
  const before = structuredClone(g);
  assert.deepEqual(Computer.choose(g), { type: 'siege', key: enemy.home });
  assert.deepEqual(g, before);
  p.used.push('move');
  const cmd = Computer.choose(g);
  assert.notEqual(W.actionType(g, cmd), 'attack');
  W.act(g, cmd);
});

test('a computer delays a conquest that brings no majority and grows the settlement with its tower first', () => {
  const g = local(bot('hard', 3), bot('hard', 0), bot('hard', 1));
  const p = g.players[1],
    enemy = g.players[0];
  g.active = 1;
  p.pos = g.vertices[enemy.home].cells.find((i) => i !== enemy.pos);
  p.army = [4, 4, 1, 1];
  const siege = () => candidates(g, p).plans.find((x) => x.cmd.type === 'siege' && x.cmd.key === enemy.home);
  assert.equal(siege().priority, priorities['siege.step']);
  g.vertices[g.players[2].home].town.control = p.id;
  assert.equal(siege().priority, priorities.siege);
  const upgrades = () => {
    const { plans } = candidates(g, p);
    return Object.fromEntries(
      plans.filter((x) => x.cmd.type === 'upgrade').map((x) => [x.cmd.key, x.priority]),
    );
  };
  const second = W.towns(g, p).find((k) => k !== p.home);
  assert.ok(upgrades()[p.home] > upgrades()[second]);
  const plain = upgrades()[second];
  g.vertices[second].town.build.push('tower');
  assert.equal(upgrades()[second], plain + 35);
});

test('computer trades require consent and cannot spend reserved food', () => {
  const g = local(bot('medium', 2));
  g.players[0].bag.gold = 3;
  g.players[0].army.fill(0);
  Object.assign(g.players[1].bag, { wood: 3, stone: 3, food: 5, ore: 3, gold: 2 });
  const give = { type: 'trade', partner: '1', give: 'gold', amount: 3, take: 'food', receive: 1 };
  const before = structuredClone(g);
  assert.throws(() => W.act(g, { ...give, amount: 6, receive: 5 }), /fehlen/);
  assert.deepEqual(g, before);
  g.players[1].bag.food = 1;
  assert.throws(() => W.act(g, give), /lehnt ab/);
  g.players[1].bag.food = 5;
  W.act(g, give);
  assert.equal(g.players[1].bag.food, 4);
  assert.equal(g.players[1].bag.gold, 5);
});

test('each difficulty expands beyond its first junction instead of clustering three towns there', () => {
  for (const level of Object.keys(W.difficulties)) {
    const g = local(bot(level, 1)),
      p = g.players[1];
    const first = g.vertices[p.home].roads[0];
    const mid = g.roads[first].ends.find((k) => k !== p.home);
    const forks = g.vertices[mid].roads.filter((e) => e !== first);
    for (const edge of [first, ...forks]) g.roads[edge].owner = p.id;
    const second = g.roads[forks[0]].ends.find((k) => k !== mid);
    g.vertices[second].town = { owner: p.id, level: 1, build: [] };
    assert.equal(W.sites(g, p).length, 0);
    const expansion = Sites.extension(g, p, Sites.preferred);
    assert.equal(expansion.type, 'road');
    const random = rng(43);
    for (let i = 0; i < 20 && !g.win; i++) {
      W.act(g, { type: 'pass' }, random);
      Computer.localTurns(g, random);
      g.handoff = null;
      for (const [key, v] of Object.entries(g.vertices)) {
        const adjacent = v.roads.map((e) => g.roads[e].ends.find((k) => k !== key));
        const count = adjacent.filter((k) => g.vertices[k].town).length;
        assert.ok(v.town ? count === 0 : count <= 2);
      }
    }
    assert.ok(W.towns(g, p).length >= 3);
  }
});

test('a computer can win a complete game using ordinary actions through the round barrier', () => {
  const g = local(bot('hard', 0), bot('medium', 2), bot('easy', 4));
  const random = rng(620);
  while (!g.win && g.round <= 60) {
    const round = g.round;
    assert.equal(g.active, 0);
    g.handoff = null;
    W.act(g, { type: 'pass' }, random);
    Computer.localTurns(g, random);
    if (!g.win) assert.equal(g.round, round + 1);
    for (const p of g.players)
      assert.ok(Object.values(p.bag).every((n) => Number.isSafeInteger(n) && n >= 0));
  }
  assert.ok(g.win);
  assert.ok(g.players[g.win.id].computer);
  assert.ok(g.players.every((p) => p.done));
});

test('an empty dragon lair is safe as the only reachable tile and a trapped computer can pass', () => {
  const g = local(bot('hard', 1));
  W.act(g, { type: 'pass' });
  g.handoff = null;
  const p = g.players[1];
  for (const key in p.bag) p.bag[key] = 0;
  const origin = g.cells[p.pos];
  const dest = origin.near.find((i) => !g.vertices[p.home].cells.includes(i));
  origin.near = [dest];
  Object.assign(g.cells[dest], { type: 'dragon', cleared: true, near: [p.pos], roll: null });
  const cmd = Computer.choose(g);
  assert.equal(cmd.type, 'move');
  W.act(g, cmd);
  const pass = Computer.choose(g);
  assert.equal(pass.type, 'pass');
  W.act(g, pass);
  assert.equal(g.round, 2);
});

test('a computer combines surplus goods at market level three and protects upkeep', () => {
  const g = local(bot('expert', 2));
  g.active = 1;
  const cpu = g.players[1];
  cpu.used = ['road', 'village', 'upgrade', 'building', 'recruit', 'attack', 'move', 'spell'];
  Object.assign(g.vertices[cpu.home].town, { level: 3, build: ['market', 'market', 'market'] });
  Object.assign(cpu.bag, { wood: 1, stone: 1, ore: 1, gold: 1 });
  cpu.army = [4, 0, 0, 0]; // One more than the realm feeds for free.
  cpu.bag.food = W.upkeep(cpu).food + 1;
  const cmd = Computer.choose(g, rng(81));
  assert.equal(cmd.partner, 'market');
  assert.equal(cmd.exchanges.length, 2);
  W.act(g, cmd);
  assert.equal(cpu.bag.food, W.upkeep(cpu).food);
  // The next research and the wages.
  assert.equal(cpu.bag.gold, W.price(cpu, 'economy').gold + W.upkeep(cpu).gold);
});

test('all computer levels respect shared actions even with resources and a favorable siege', () => {
  for (const level of Object.keys(W.difficulties)) {
    const g = local(bot(level, 3));
    const [enemy, cpu] = g.players;
    g.active = cpu.id;
    cpu.ap = 1;
    cpu.army = [4, 4, 1, 1];
    cpu.pos = g.vertices[enemy.home].cells.find((i) => i !== enemy.pos);
    for (const key of Object.keys(W.goods)) cpu.bag[key] = 10;
    assert.ok(W.sieges(g, cpu).includes(enemy.home));
    for (const first of ['move', 'attack', 'village', 'upgrade', 'building']) {
      cpu.used = ['trade', first];
      const random = rng(100);
      for (let i = 0; i < 10; i++) {
        const cmd = Computer.choose(g, random);
        assert.equal(W.actionUsed(cpu, W.actionType(g, cmd)), false);
        W.act(structuredClone(g), cmd, random);
      }
    }
  }
});

// Isolate two reachable fields from encounters and other production. Both have
// one opposing village. Keep the hero's own needs identical across comparisons.
function blockadeScenario() {
  const g = local(bot('expert', 0));
  const [enemy, cpu] = g.players;
  g.active = cpu.id;
  for (const cell of g.cells) Object.assign(cell, { type: 'stone', roll: null });
  // Three fields in a row without any settlement around them.
  const row = (c) => [-2, 0, 2].map((dx) => g.cells.find((o) => o.x === c.x + dx && o.y === c.y));
  const empty = (c) => c?.points.every((k) => !g.vertices[k].town);
  const [left, center, right] = row(g.cells.find((c) => row(c).every(empty)));
  cpu.pos = center.id;
  enemy.pos = g.cells.length - 1;
  cpu.army.fill(0);
  for (const key in cpu.bag) cpu.bag[key] = 0;
  center.near = [left.id, right.id];
  for (const c of [left, right]) {
    c.near = [center.id];
    g.vertices[c.points[0]].town = { owner: enemy.id, level: 1, build: [] };
  }
  Object.assign(left, { type: 'wood', roll: 5 });
  Object.assign(right, { type: 'stone', roll: 6 });
  // The field that costs the rival more.
  const target = () => {
    const values = Sites.blockadeValues(g, cpu, [left.id, right.id], W.totals(g));
    return (values.get(left.id) || 0) > (values.get(right.id) || 0) ? left.id : right.id;
  };
  return { g, enemy, cpu, left, right, target };
}

test('a hero collects where a blockade costs the rival more if both goods are needed alike', () => {
  const { g, cpu, enemy, left, right } = blockadeScenario();
  for (const c of [left, right]) c.type = 'stone';
  const choice = () => Computer.choose(g);
  assert.equal(choice().index, right.id);
  // An own city does not lose production. A second enemy village does.
  const town = { level: 2, owner: cpu.id, build: [] };
  g.vertices[left.points[4]].town = town;
  assert.equal(choice().index, right.id);
  town.owner = enemy.id;
  town.level = 1;
  assert.equal(choice().index, left.id);
  right.roll = 8;
  g.vertices[right.points[0]].town.level = 3;
  const before = structuredClone(g);
  const move = choice();
  assert.equal(move.index, right.id);
  assert.deepEqual(g, before);
  W.act(g, move);
  assert.equal(W.fieldBlocker(g, enemy, right.id), cpu);
  assert.equal(cpu.bag.stone, W.moveYield);
  assert.equal(W.actionUsed(cpu, 'attack'), true);
});

test('blockades target shortages but discount alternative fields and next-round building income', () => {
  const { g, enemy, left, right, target } = blockadeScenario();
  Object.assign(enemy.bag, { wood: 0, stone: 9 });
  assert.equal(target(), left.id);
  Object.assign(enemy.bag, { wood: 9, stone: 0 });
  assert.equal(target(), right.id);
  Object.assign(enemy.bag, { wood: 0, stone: 0 });
  left.roll = 6;
  right.roll = 5;
  assert.equal(target(), left.id);
  const mill = g.vertices[left.points[0]].town.build;
  mill.push('mill');
  assert.equal(target(), right.id);
  g.round = 2; // The mill won't produce in round 3.
  assert.equal(target(), left.id);
  left.roll = 5;
  const alternative = g.cells[g.vertices[enemy.home].cells[0]];
  Object.assign(alternative, { type: 'wood', roll: 6 });
  g.vertices[enemy.home].town.level = 2;
  assert.equal(target(), right.id);
});

function trainedComputer(level) {
  const g = local(bot(level, 3));
  const p = g.players[1];
  g.active = p.id;
  const second = W.towns(g, p).find((key) => key !== p.home);
  Object.assign(g.vertices[p.home].town, { level: 3, build: ['barracks', 'range', 'forge', 'stable'] });
  Object.assign(g.vertices[second].town, { level: 2, build: ['range', 'tower'], tower: 2 });
  for (const key in p.bag) p.bag[key] = 0;
  Object.assign(p.bag, { gold: 13, wood: 2, food: 3, ore: 1, red: 1 });
  p.army = [10, 0, 0, 0];
  p.used.push('move', 'trade', 'research', 'building', 'spell', 'road');
  return { g, p };
}

test('every level can recruit all four types in one legal order even with ten troops', () => {
  for (const level of ['easy', 'medium', 'hard', 'expert']) {
    const { g, p } = trainedComputer(level);
    const before = structuredClone(g);
    const cmd = Computer.choose(g, () => 0.99);
    assert.deepEqual(g, before);
    assert.deepEqual(cmd, { type: 'recruit', counts: [2, 2, 1, 1] }, level);
    W.act(g, cmd);
    assert.equal(p.ap, 2);
    assert.deepEqual(p.army, [13, 2, 1, 1]); // Just one additional orc militia per order.
    assert.equal(p.bag.red, 0);
    assert.equal(p.bag.wood + p.bag.ore, 0);
    assert.deepEqual([p.bag.gold, p.bag.food], [4, 3]);
    assert.deepEqual(W.upkeep(p), { gold: 3, food: 3 });
    assert.throws(() => W.act(g, cmd), /bereits/);
  }
});

test('a computer chooses a smaller mixed order when the rest of the gold is due as wages', () => {
  const { g, p } = trainedComputer('expert');
  p.army = [2, 0, 0, 0];
  Object.assign(p.bag, { gold: 5, wood: 1, food: 0, red: 0 });
  const order = Computer.choose(g);
  assert.deepEqual(order, { type: 'recruit', counts: [0, 1, 1, 0] });
  W.act(g, order);
  assert.equal(p.bag.gold, W.upkeep(p).gold);
  assert.equal(p.bag.food, W.upkeep(p).food);
});

test('a computer recruits first and only from what its next plans leave over', () => {
  const g = local(bot('expert', 0));
  const cpu = g.players[1];
  g.active = cpu.id;
  for (const key in cpu.bag) cpu.bag[key] = 0;
  cpu.used = ['trade', 'move', 'spell', 'building', 'road'];
  const price = W.price(cpu, 'economy').gold;
  cpu.bag.gold = price;
  assert.notEqual(Computer.choose(g).type, 'recruit');
  cpu.bag.gold = price + 1;
  assert.deepEqual(Computer.choose(g), { type: 'recruit', counts: [1, 0, 0, 0] });
  W.act(g, Computer.choose(g));
  assert.equal(cpu.ap, 2);
  assert.equal(Computer.choose(g).type, 'research');
});

test('a computer weighs a repeated recruitment against its other plans as it takes an action', () => {
  const g = local(bot('expert', 2));
  const cpu = g.players[1];
  g.active = cpu.id;
  for (const key in cpu.bag) cpu.bag[key] = 9;
  cpu.used = ['trade', 'move', 'spell', 'road', 'building', 'recruit'];
  cpu.effects.rune = { groups: ['build', 'recruit'], caster: cpu.id };
  const recruiting = candidates(g, cpu).plans.find(({ cmd }) => cmd.type === 'recruit');
  assert.ok(recruiting.priority < 1000);
  const next = Computer.choose(g);
  assert.ok(['building', 'upgrade', 'village', 'tower'].includes(next.type));
  W.act(g, next);
  assert.equal(cpu.ap, 1);
  assert.ok(!cpu.effects.rune);
});

test('every level accounts for food for the free orc militia before recruiting', () => {
  for (const level of ['easy', 'medium', 'hard', 'expert']) {
    const { g, p } = trainedComputer(level);
    p.army = [5, 0, 0, 0];
    p.bag.food = 0;
    assert.ok(!candidates(g, p).plans.some(({ cmd }) => cmd.type === 'recruit'));
  }
});

test('blockades sum multiple rival realms and weigh their progress towards victory', () => {
  const g = local(bot('hard', 0), { name: 'Ina', race: 0 });
  const [a, cpu, b] = g.players;
  const tile = g.cells.find(
    (c) => c.roll && c.points.every((k) => !g.vertices[k].town) && g.players.every((p) => p.pos !== c.id),
  );
  Object.assign(tile, { type: 'mana', roll: 6 });
  for (const [i, owner] of [a.id, cpu.id, b.id].entries())
    g.vertices[tile.points[2 * i]].town = { owner, level: i === 0 ? 1 : 2, build: [] };
  const value = () => Sites.blockadeValues(g, cpu, [tile.id], W.totals(g)).get(tile.id);
  const both = value();
  g.vertices[tile.points[0]].town.owner = cpu.id;
  assert.ok(value() < both);
  g.vertices[tile.points[0]].town.owner = a.id;
  a.honors.test = 10;
  const initial = value();
  assert.ok(initial > both);
  b.dominion = 4;
  assert.ok(value() > initial);
  const ahead = value();
  b.bag.red = 10; // Humans cannot use red mana.
  assert.equal(value(), ahead);
  b.bag.white += 5;
  assert.ok(value() < ahead);
});

test('army demand can change the blockade target when enemy stocks are equal', () => {
  const { enemy, left, right, target } = blockadeScenario();
  left.type = 'food';
  Object.assign(enemy.bag, { food: 1, stone: 1 });
  enemy.army.fill(0);
  assert.equal(target(), right.id);
  enemy.army[0] = 7;
  assert.equal(target(), left.id);
});

test('the computer plans an affordable repeat and can recover when the follow-up becomes impossible', () => {
  const g = local(bot('expert', 2));
  g.active = 1;
  const p = g.players[1];
  p.used = ['move', 'trade', 'research'];
  p.ap = 1;
  g.vertices[p.home].town.build.push('tower');
  for (const key in p.bag) p.bag[key] = 0;
  Object.assign(p.bag, { blue: 5, gold: 4, food: 3 });
  const rune = Computer.choose(g);
  assert.deepEqual(rune, { type: 'spell', key: 'blue', index: 2 });
  W.act(g, rune);
  assert.equal(p.ap, 1);
  const next = Computer.choose(g);
  assert.equal(next.type, 'research');
  const copy = structuredClone(g);
  W.act(copy, next);
  assert.equal(copy.players[1].tech[next.key], 1);
  p.bag.gold = 0;
  const fallback = Computer.choose(g);
  assert.equal(fallback.type, 'pass');
  W.act(g, fallback);
  assert.ok(!p.effects.rune);
});

test('a computer builds up first and defends its capital against an invader', () => {
  const g = local(bot('expert', 0));
  const [enemy, cpu] = g.players;
  for (const key of Object.keys(W.goods)) cpu.bag[key] = 9;
  Object.assign(g.vertices[cpu.home].town, { level: 2, build: [] });
  const value = (item) =>
    candidates(g, cpu).plans.find(({ cmd }) => cmd.item === item || cmd.type === item)?.priority ?? 0;
  enemy.pos = g.cells.find((c) => !g.vertices[cpu.home].cells.includes(c.id)).id;
  assert.ok(value('tavern') > value('barracks'));
  const calm = { wall: value('wall'), barracks: value('barracks') };
  enemy.pos = g.vertices[cpu.home].cells[0];
  assert.ok(value('wall') > calm.wall);
  assert.ok(value('barracks') > calm.barracks);
});

test('an extreme computer leaves the game untouched, draws only its own dice and takes a certain win', () => {
  const g = local(bot('extreme', 2));
  const [enemy, cpu] = g.players;
  g.active = cpu.id;
  const before = structuredClone(g);
  let draws = 0;
  const seed = () => (draws++, 0.25);
  const cmd = Computer.choose(g, seed);
  assert.equal(draws, 1);
  assert.deepEqual(g, before);
  assert.deepEqual(
    Computer.choose(g, () => 0.25),
    cmd,
  );
  W.act(structuredClone(g), cmd);

  // One research step completes the target. Everything else leaves the win to chance.
  enemy.done = true;
  enemy.ap = 0;
  cpu.ap = 1;
  cpu.used = ['recruit'];
  cpu.tech = { economy: 2, war: 0, magic: 0 };
  Object.assign(cpu.bag, W.price(cpu, 'economy'));
  for (const key of Object.keys(W.goods)) cpu.bag[key] += 2;
  g.target = W.totals(g)[cpu.id] + 2;
  const next = Computer.choose(g, () => 0.5);
  W.act(g, next, () => 0);
  assert.equal(g.win?.id, cpu.id);
});

test('pausing between computer actions gives the same result as playing them at once', () => {
  const g = local(bot('hard', 1), bot('expert', 4));
  W.act(g, { type: 'pass' });
  const copy = structuredClone(g);
  Computer.localTurns(g, rng(3));
  let pauses = 0;
  for (const _ of Computer.turns(copy, rng(3))) pauses++;
  assert.deepEqual(copy, g);
  assert.equal(pauses, g.handoff.computers.length);
});

test('remembered searches never outlive a change of the map', () => {
  let conquered = 0;
  for (const seed of [1, 2, 3]) {
    const seats = Array.from({ length: 4 }, (_, i) => ({ ...bot('expert', (i + seed) % 5) }));
    const g = W.create(
      [{ name: 'A', race: seed }, ...seats.slice(1)],
      W.map(4, rng(seed)),
      24,
      false,
      rng(seed),
    );
    g.players[0].computer = 'expert';
    const copy = structuredClone(g);
    W.remember(copy, W.memory());
    const [dice, same] = [rng(seed), rng(seed)];
    const ruins = () => g.cells.filter((c) => c.type === 'ruin').length;
    const before = ruins();
    while (!g.win && g.round < 60) {
      W.act(g, Computer.choose(g, dice), dice);
      W.act(copy, Computer.choose(copy, same), same);
      g.handoff = copy.handoff = null;
      assert.deepEqual(copy.players, g.players);
      for (const p of g.players) {
        const q = copy.players[p.id];
        for (const key of ['towns', 'productiveFields', 'roads', 'sites', 'longestRoad', 'recruitment'])
          assert.deepEqual(W[key](copy, q), W[key](g, p), key);
      }
      assert.deepEqual(W.totals(copy), W.totals(g));
    }
    conquered += before - ruins();
  }
  // A conquered ruin turns into a productive field, the one change of terrain in the game.
  assert.ok(conquered > 0);
});

// Threads without a browser. Every answer takes a different time, so they arrive out of order.
function thread(answers = Infinity) {
  const port = { postMessage: (data) => setImmediate(() => worker.onmessage({ data })) };
  ComputerTeam.serve(port);
  const worker = {
    postMessage(data) {
      const copy = structuredClone(data);
      if (copy.g) return port.onmessage({ data: copy });
      if (--answers < 0) return setImmediate(() => worker.onerror({}));
      setTimeout(() => port.onmessage({ data: copy }), (copy.index * 7) % 5);
    },
    terminate() {
      worker.stopped = true;
    },
  };
  return worker;
}
test('threads reach the same decision as a single one, even if they fail or never start', async () => {
  const g = local(bot('extreme', 2), bot('hard', 1));
  g.active = 1;
  const before = structuredClone(g);
  const expected = Computer.choose(g, rng(11));
  for (const size of [1, 3]) {
    const team = ComputerTeam.create(() => thread(), size);
    assert.deepEqual(await team.choose(g, rng(11)), expected);
    assert.deepEqual(await team.choose(g, rng(11)), expected);
  }
  const failing = [];
  const broken = ComputerTeam.create(() => (failing.push(thread(2)), failing.at(-1)), 2);
  assert.deepEqual(await broken.choose(g, rng(11)), expected);
  assert.ok(failing.every(({ stopped }) => stopped));
  const missing = ComputerTeam.create(() => {
    throw Error('blocked');
  }, 2);
  assert.deepEqual(await missing.choose(g, rng(11)), expected);
  assert.deepEqual(g, before);

  // Other levels decide at once, without any thread.
  g.active = 2;
  assert.deepEqual(await missing.choose(g, rng(3)), Computer.choose(g, rng(3)));
});
