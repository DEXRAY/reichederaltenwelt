// Market rates, baskets and peer exchanges (src/game/trade.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { game, play, pass } = require('./helpers.js');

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
