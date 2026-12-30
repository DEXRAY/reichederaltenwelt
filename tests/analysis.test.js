// Cost calculations only. Running the balance series is always a separate command.
const test = require('node:test');
const assert = require('node:assert/strict');
const { budget } = require('../scripts/strategies.js');

test('analysis reserves the current archer price plus the upkeep of the resulting army', () => {
  const p = { army: [2, 0, 0, 0], race: 0, tech: { war: 0 } };
  const order = { type: 'recruit', counts: [0, 1, 0, 0] };
  assert.deepEqual(budget(p, order), { wood: 1, gold: 2, food: 0 });
  assert.deepEqual(budget({ ...p, race: 3 }, order), { wood: 1, gold: 2, food: 1 });
  assert.deepEqual(p.army, [2, 0, 0, 0]);
});

test('analysis adds upkeep to a purchase even when the price includes food and gold', () => {
  const p = { army: [7, 0, 0, 0], tech: { war: 0 } };
  const price = { gold: 1, food: 2, wood: 1 };
  assert.deepEqual(budget(p, { type: 'building' }, price), { gold: 3, food: 3, wood: 1 });
  assert.deepEqual(price, { gold: 1, food: 2, wood: 1 });
});
