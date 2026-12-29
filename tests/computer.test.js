const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../game.js');
const Computer = require('../computer.js');
const { rng } = require('../scripts/balance.js');

const player = { name: 'Anna', race: 0 };
const bot = (computer, race) => ({ name: W.races[race].hero, race, computer });
const local = (...seats) => {
  const random = rng(121);
  const g = W.create([player, ...seats], W.map(seats.length + 1, random), W.target, false, () => 0);
  while (g.setup) W.act(g, Computer.placement(g, random), random);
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
    assert.equal(p.used.filter((k) => k === 'harvest').length, 1);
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

test('decisions are read-only and the harder level identifies a favorable siege', () => {
  const g = local(bot('hard', 3));
  const p = g.players[1],
    enemy = g.players[0];
  g.active = 1;
  p.pos = g.vertices[enemy.home].cells.find((i) => i !== enemy.pos);
  p.army = [2, 2, 4, 1, 1];
  p.used = ['harvest'];
  Object.values(g.vertices).find((v) => !v.town).town = { owner: 1, level: 1, build: [] };
  const before = structuredClone(g);
  assert.deepEqual(Computer.choose(g), { type: 'siege', key: enemy.home });
  assert.deepEqual(g, before);
  p.effects.roots = true;
  const cmd = Computer.choose(g);
  assert.notEqual(W.actionType(g, cmd), 'attack');
  W.act(g, cmd);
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
    const expansion = Computer.extension(g, p, Computer.preferred);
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
  while (!g.win && g.round <= 45) {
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
  assert.ok(g.round >= W.firstVictory);
  assert.ok(g.players[g.win.id].computer);
  assert.ok(g.players.every((p) => p.done));
});

test('cleared ruins are safe as the only reachable tiles and a trapped computer can pass', () => {
  const g = local(bot('hard', 1));
  W.act(g, { type: 'pass' });
  g.handoff = null;
  const p = g.players[1];
  p.used = ['harvest'];
  for (const key in p.bag) p.bag[key] = 0;
  const origin = g.cells[p.pos];
  const dest = origin.near.find((i) => !g.vertices[p.home].cells.includes(i));
  origin.near = [dest];
  Object.assign(g.cells[dest], { type: 'ruin', rank: 1, cleared: true, near: [p.pos], roll: null });
  const cmd = Computer.choose(g);
  assert.equal(cmd.type, 'move');
  W.act(g, cmd);
  p.effects.roots = true;
  const pass = Computer.choose(g);
  assert.equal(pass.type, 'pass');
  W.act(g, pass);
  assert.equal(g.round, 2);
});

test('hard computer combines surplus goods at market level three and protects upkeep', () => {
  const g = local(bot('hard', 2));
  g.active = 1;
  const cpu = g.players[1];
  cpu.used = ['harvest', 'road', 'village', 'upgrade', 'building', 'recruit', 'attack', 'move', 'spell'];
  Object.assign(g.vertices[cpu.home].town, { level: 2, build: ['market', 'market', 'market'] });
  Object.assign(cpu.bag, { wood: 1, stone: 1, ore: 1, gold: 0, food: W.supply(cpu) + 1 });
  const cmd = Computer.choose(g, rng(81));
  assert.equal(cmd.partner, 'market');
  assert.equal(cmd.exchanges.length, 2);
  W.act(g, cmd);
  assert.equal(cpu.bag.food, W.supply(cpu));
  assert.equal(cpu.bag.gold, 2);
});

test('all computer levels respect shared actions even with resources and a favorable siege', () => {
  for (const level of Object.keys(W.difficulties)) {
    const g = local(bot(level, 3));
    const [enemy, cpu] = g.players;
    g.active = cpu.id;
    cpu.ap = 1;
    cpu.army = [2, 2, 4, 1, 1];
    cpu.pos = g.vertices[enemy.home].cells.find((i) => i !== enemy.pos);
    for (const key of Object.keys(W.goods)) cpu.bag[key] = 10;
    assert.ok(W.sieges(g, cpu).includes(enemy.home));
    for (const first of ['move', 'attack', 'village', 'upgrade', 'building']) {
      cpu.used = ['harvest', 'trade', first];
      const random = rng(100);
      for (let i = 0; i < 10; i++) {
        const cmd = Computer.choose(g, random);
        assert.equal(W.actionUsed(cpu, W.actionType(g, cmd)), false);
        W.act(structuredClone(g), cmd, random);
      }
    }
  }
});
