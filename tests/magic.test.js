// Spell plans, costs, durations, automatic selection and combat (src/game/magic.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { game, play, pass, settlement, low, high } = require('./helpers.js');

function realm(key, count = 1) {
  const g = game(count, 100);
  const [p] = g.players;
  p.race = W.races.findIndex((r) => r.mana === key);
  Object.assign(g.vertices[p.home].town, { level: 3, tower: 3, build: ['tower'] });
  Object.assign(p.bag, { [key]: 11, gold: 8, food: 8 });
  return { g, p };
}
function spell(key, index, variant, enemy) {
  return { type: 'spell', key, index, variant, enemy };
}
function invalid(g, cmd, reason) {
  const before = structuredClone(g);
  assert.throws(() => W.act(g, cmd, () => assert.fail('Unexpected random draw')), reason);
  assert.deepEqual(g, before);
}
function target(g, type = 'ruin', rank = 1) {
  const index = g.cells[g.players[0].pos].near[0];
  Object.assign(g.cells[index], { type, rank, roll: null });
  return { type: 'move', index };
}
function reload(g) {
  return W.restore(JSON.parse(JSON.stringify(g)));
}

test('25 spells, seven pairs of variants and 13 unlocks use actual costs and one shared spell slot', () => {
  const catalogue = Object.values(W.spells).flat();
  assert.equal(catalogue.length, 25);
  assert.equal(catalogue.filter((s) => s[4]).length, 7);
  const costs = {
    white: [2, 4, 5, 7, 9],
    blue: [2, 4, 5, 5, 9],
    dark: [2, 4, 5, 8, 9],
    red: [2, 4, 4, 7, 9],
    green: [2, 4, 5, 7, 9],
  };
  for (const key of W.manaCircle) {
    assert.deepEqual(
      W.spells[key].map((s) => s[1]),
      costs[key],
    );
    assert.deepEqual(W.requiredTower[key], [0, 1, 1, 2, 3]);
    const { p: hero } = realm(key);
    const ranks = W.manaCircle.flatMap((k) => W.spells[k].map((_, i) => W.spellTower(hero, k, i)));
    assert.deepEqual(
      [0, 1, 2, 3].map((n) => ranks.filter((r) => r <= n).length),
      [1, 5, 10, 13],
    );
    for (const [index, [, , , id, variants]] of W.spells[key].entries()) {
      for (const variant of variants || [undefined]) {
        const { g, p } = realm(key, 2);
        const t = g.vertices[p.home].town;
        const level = W.requiredTower[key][index];
        p.lastBattle = { ours: [1, 1, 1, 1], theirs: 2, until: 2 };
        if (id === 'rune') p.used.push('research');
        const cmd = spell(key, index, variant, ['steal', 'thicket'].includes(variant) ? 1 : undefined);
        if (level) {
          t.build = level === 1 ? [] : ['tower'];
          t.tower = level - 1;
          invalid(g, cmd, /Magierturm/);
        }
        t.build = level ? ['tower'] : [];
        t.tower = level;
        const amount = W.spellCost(p, key, index)[key];
        p.bag[key] = amount - 1;
        invalid(g, cmd, /Mana/);
        p.bag[key]++;
        const before = structuredClone(g);
        const plan = W.spellPlan(g, p, cmd);
        assert.equal(plan.problem, '', id);
        W.spellOptions(g, p, key, index);
        W.foodRisks(g, cmd);
        assert.deepEqual(g, before);
        play(g, cmd);
        assert.equal(p.bag[key], 0);
        assert.equal(p.ap, id === 'rune' ? 2 : 1);
        assert.equal(g.dispatches.at(-1).key, key);
        invalid(g, cmd, /bereits/);
      }
    }
  }
});

test('reject invalid choices and targets before any cost or random draw', () => {
  const { g } = realm('green', 2);
  for (const cmd of [
    spell('green', 0),
    spell('green', 0, 'gold'),
    spell('green', 1, 'food'),
    spell('green', 2, 'thicket'),
    spell('green', 2, 'thicket', 0),
    spell('green', 2, 'march', 1),
    spell('green', 2, 'thicket', 8),
    spell('green', 2, 'thicket', '1'),
    spell('green', 3, undefined, 1),
  ])
    invalid(g, cmd, /Ziel|variante/);
  invalid(g, spell('green', -1), /./);
  invalid(g, spell('__proto__', 0), /./);
  invalid(g, { type: 'dismiss', slot: 'thicket' }, /Vorbereitung/);
});

test('tower levels require local upgrades and expansion, reuse one slot and unlock a peaceful win', () => {
  const g = game(1, 12);
  const p = g.players[0],
    t = g.vertices[p.home].town;
  const tower = { type: 'tower', key: p.home };
  const mana = p.bag.white;
  play(g, { type: 'building', item: 'tower', key: p.home });
  assert.equal(p.bag.white, mana + 1);
  assert.throws(() => play(g, tower), /bereits/);
  pass(g);
  assert.throws(() => play(g, tower), /Stadt/);
  t.level = 2;
  assert.throws(() => play(g, tower), /Siedlungen/);
  settlement(g, p);
  Object.assign(p.bag, { stone: 8, ore: 6, gold: 8 });
  play(g, tower);
  assert.equal(t.tower, 2);
  assert.deepEqual([p.bag.ore, p.bag.gold], [5, 6]);
  pass(g);
  assert.throws(() => play(g, tower), /Metropole/);
  t.level = 3;
  assert.throws(() => play(g, tower), /Siedlungen/);
  settlement(g, p);
  t.build.push('wall', 'barracks', 'forge');
  play(g, tower);
  assert.equal(t.build.length, 4);
  assert.equal(W.maxTower(g, p), 3);
  assert.equal(W.scores(g)[0].parts['Magierturm III'], 3);
  assert.equal(p.bag.gold, 2);
  pass(g);
  assert.throws(() => play(g, tower), /voll/);
  for (let r = g.round; !g.win && r <= 10; r++) {
    if (!p.honors['Königsfrieden'] && p.bag.white >= 9) play(g, { type: 'spell', key: 'white', index: 4 });
    pass(g);
  }
  assert.deepEqual(p.honors, { Königsfrieden: 1, 'Frieden gewahrt': 1 });
  assert.equal(g.win.reason, 'Ruhmessieg');
});

test('the rune preserves history, pays no AP and survives a reload or rejected command', () => {
  const { g, p } = realm('blue');
  const rune = spell('blue', 2);
  invalid(g, rune, /Wiederholung/);
  const build = (item) => ({ type: 'building', key: p.home, item });
  Object.assign(p.bag, { wood: 12, stone: 12, ore: 12, gold: 12 });
  play(g, build('tavern'));
  assert.ok(W.actionUsed(p, 'build'));
  play(g, rune);
  assert.equal(p.ap, 1);
  assert.equal(p.bag.blue, 6);
  assert.deepEqual(p.used, ['building', 'spell']);
  assert.ok(!W.actionUsed(p, 'upgrade'));
  const saved = reload(g);
  invalid(saved, build('nope'), /./);
  invalid(saved, rune, /bereits/);
  play(saved, build('barracks'));
  assert.equal(saved.round, 2);
  assert.deepEqual(saved.vertices[p.home].town.build, ['tower', 'tavern', 'barracks']);
  assert.ok(!saved.players[0].effects.rune);
});

test('one rune unlocks several affordable groups but never an extra hero action, trade or spell', () => {
  const { g, p } = realm('blue', 2);
  const rune = spell('blue', 2);
  p.used = ['attack', 'trade'];
  invalid(g, rune, /Wiederholung/);
  p.used.push('road', 'research');
  p.bag.gold = p.bag.wood = 0;
  invalid(g, rune, /Wiederholung/);
  p.bag.gold = p.bag.wood = 6;
  play(g, rune);
  assert.deepEqual(p.effects.rune.groups, ['road', 'research']);
  for (const type of ['attack', 'move', 'siege', 'trade', 'spell']) assert.ok(W.actionUsed(p, type));
  play(g, { type: 'research', key: 'magic' });
  assert.equal(p.ap, 1);
  assert.equal(p.tech.magic, 1);
  assert.ok(W.actionUsed(p, 'road'));
  assert.equal(p.used.filter((type) => type === 'research').length, 2);
  invalid(g, { type: 'road', edges: [W.roads(g, p)[0]] }, /bereits/);
});

test('a repeated recruitment takes an action point while the first one of the turn stays free', () => {
  const { g, p } = realm('blue', 2);
  const order = { type: 'recruit', counts: [1, 0, 0, 0] };
  assert.equal(W.actionAP(p, 'recruit'), 0);
  play(g, order);
  assert.equal(p.ap, 2);
  play(g, spell('blue', 2));
  assert.equal(p.ap, 2);
  assert.equal(W.actionAP(p, 'recruit'), 1);
  assert.equal(W.actionAP(p, 'trade'), 0);
  play(g, order);
  assert.equal(p.ap, 1);
  invalid(g, order, /bereits/);
});

test('time grants exactly three later turns and leaves normal per-action limits in place', () => {
  const { g, p } = realm('blue');
  play(g, spell('blue', 4));
  assert.equal(p.ap, 1);
  for (let turn = 1; turn <= 3; turn++) {
    pass(g);
    assert.deepEqual([p.maxAp, p.ap], [3, 3]);
    p.bag.gold = 8;
    p.bag.ore = 4;
    play(g, { type: 'research', key: 'war' });
    invalid(g, { type: 'research', key: 'magic' }, /bereits/);
    assert.equal(p.ap, 2);
  }
  pass(g);
  assert.deepEqual([p.maxAp, p.ap], [2, 2]);
  assert.ok(!p.effects.time);
});

test('supply spells deliver once after production, including across saved rounds', () => {
  for (const key of ['wood', 'food']) {
    const { g, p } = realm('green');
    p.bag[key] = 3;
    play(g, spell('green', 0, key));
    assert.equal(p.bag[key], 4);
    const saved = reload(g);
    pass(saved);
    const player = saved.players[0];
    assert.equal(player.bag[key], 5);
    assert.equal(player.income[key], 1);
    assert.ok(!player.effects.seed);
    assert.equal(saved.dispatches.filter((d) => d.follow).length, 1);
    pass(saved);
    assert.equal(player.bag[key], 5);
  }
  for (const index of [1, 4]) {
    const { g, p } = realm('green');
    play(g, spell('green', index));
    assert.deepEqual(p.army, index === 1 ? [2, 1, 0, 0] : [4, 1, 0, 0]);
    for (let i = 0; i < 2; i++) {
      pass(g);
      assert.deepEqual(p.army, index === 1 ? [2, 2, 0, 0] : [4, 1, 1, 0]);
    }
    assert.deepEqual(p.effects, {});
  }
});

test('harvest freezes unblocked goods, recomputes shortages and uses stock order for ties', () => {
  const { g, p } = realm('green', 2);
  const [a, b, c] = g.vertices[p.home].cells;
  const ids = g.cells
    .filter((x) => ![a, b, c].includes(x.id))
    .slice(0, 2)
    .map((x) => x.id);
  g.vertices[p.home].cells.push(...ids);
  g.players[1].pos = ids[1];
  for (const [i, id] of [a, b, c, ...ids].entries())
    Object.assign(g.cells[id], { type: Object.keys(W.goods)[i], roll: 9 });
  for (const k of Object.keys(W.goods)) p.bag[k] = 4;
  const cmd = spell('green', 3);
  assert.deepEqual(W.spellPlan(g, p, cmd).items, { wood: 1, stone: 1, food: 1 });
  play(g, cmd);
  assert.deepEqual(p.effects.harvest.pool, ['wood', 'stone', 'food', 'ore']);
  g.players[1].pos = c;
  p.bag.stone = 7;
  p.bag.gold = 0;
  pass(g);
  pass(g);
  assert.deepEqual(p.gains.find((x) => x.source === 'Erntemond').items, { ore: 1, wood: 1, food: 1 });
  assert.equal(p.effects.harvest.remaining, 1);
  p.bag.green = 10;
  invalid(g, cmd, /aktiv/);
  pass(g);
  pass(g);
  assert.ok(!p.effects.harvest);
  assert.equal(g.dispatches.filter((d) => d.follow).length, 2);
  for (const id of g.vertices[p.home].cells) g.cells[id].type = 'mana';
  invalid(g, cmd, /Grundware/);
});

test('copies and sacrifices use opposite fixed unit rankings, and promotion requires a militia', () => {
  for (const [army, copy, loss] of [
    [[1, 1, 1, 1], [0, 0, 1, 0], 0],
    [[0, 1, 0, 1], [0, 0, 0, 1], 1],
    [[1, 1, 0, 0], [0, 2, 0, 0], 0],
    [[1, 0, 0, 0], [4, 0, 0, 0], 0],
    [[0, 0, 1, 0], [0, 0, 1, 0], 2],
  ]) {
    const { g, p } = realm('blue');
    p.army = army;
    p.bag.dark = 4;
    assert.deepEqual(W.spellPlan(g, p, spell('blue', 3)).delta, copy);
    const cmd = spell('dark', 0);
    assert.ok(W.spellPlan(g, p, cmd).label.includes(W.unitName(p, loss)));
    play(g, cmd);
    assert.deepEqual(
      p.army,
      army.map((n, i) => n - Number(i === loss)),
    );
    assert.equal(p.xp, 3);
    assert.equal(p.lastBattle, null);
  }
  const { g, p } = realm('blue');
  p.army.fill(0);
  p.bag.dark = 4;
  p.bag.white = 8;
  invalid(g, spell('blue', 3), /Vorlage/);
  invalid(g, spell('dark', 0), /Opfern/);
  invalid(g, spell('white', 3, 'promote'), /Miliz/);
  p.army[0] = 1;
  play(g, spell('white', 3, 'promote'));
  assert.deepEqual(p.army, [0, 0, 1, 0]);
  assert.equal(p.xp, 3);
});

test('ore conversion leaves trade available and a rival keeps the entire current wage bill', () => {
  const { g, p } = realm('blue', 2);
  const other = g.players[1];
  p.bag.ore = 0;
  invalid(g, spell('blue', 0), /Erz/);
  p.bag.ore = 1;
  play(g, spell('blue', 0));
  assert.equal(p.bag.gold, 11);
  assert.equal(p.bag.ore, 0);
  assert.ok(!W.actionUsed(p, 'trade'));
  pass(g);
  pass(g);
  p.bag.dark = 6;
  const steal = spell('dark', 2, 'steal', 1);
  const wages = W.upkeep(other).gold;
  other.bag.gold = wages;
  invalid(g, steal, /Sold/);
  other.bag.gold += 1;
  const before = p.bag.gold;
  play(g, steal);
  assert.equal(p.bag.gold, before + 1);
  assert.equal(other.bag.gold, wages);
});

test('spent losses cannot fund healing, additional militia or loot twice', () => {
  const { g, p } = realm('blue');
  p.bag.white = 9;
  p.bag.dark = 10;
  p.lastBattle = { ours: [1, 1, 1, 1], theirs: 3, until: g.round + 1 };
  play(g, spell('white', 1, 'heal'));
  assert.deepEqual(p.army, [2, 0, 1, 0]);
  assert.deepEqual(p.lastBattle.ours, [1, 1, 0, 1]);
  pass(g);
  assert.deepEqual(W.spellPlan(g, p, spell('white', 1, 'heal')).delta, [0, 0, 0, 1]);
  play(g, spell('dark', 2, 'loot'));
  assert.deepEqual(p.lastBattle, { ours: [0, 1, 0, 1], theirs: 0, until: 2 });
  pass(g);
  assert.equal(p.lastBattle, null);
  invalid(g, spell('white', 1, 'heal'), /Verwundeten/);
  invalid(g, spell('dark', 2, 'loot'), /Beute/);
  p.lastBattle = { ours: [1, 2, 0, 0], theirs: 0, until: 4 };
  play(g, spell('dark', 1));
  assert.equal(p.army[0], 6);
  assert.deepEqual(p.lastBattle.ours, [0, 1, 0, 0]);
  pass(g);
  assert.deepEqual(W.spellPlan(g, p, spell('white', 1, 'heal')).delta, [0, 1, 0, 0]);
});

test('only casting consumes randomness and the result is known before choosing a target', () => {
  for (const [variant, roll, bonus] of [
    ['safe', low, 20],
    ['risk', low, 10],
    ['risk', high, 40],
  ]) {
    const { g, p } = realm('red');
    const cmd = spell('red', 0, variant);
    let draws = 0;
    play(g, cmd, () => {
      draws++;
      return roll();
    });
    assert.equal(draws, Number(variant === 'risk'));
    assert.equal(p.effects.ready.bonus, bonus);
    assert.ok(W.spellEffects(p)[0].detail.includes('+' + bonus));
    pass(g);
    invalid(g, spell('red', 2), /vorbereitet/);
    const site = W.encounter({ type: 'ruin', rank: 1 });
    assert.equal(new Map(W.forecast(g, p, site).attack.parts).get('Zündfunke'), bonus);
    const prior = [...p.used];
    play(g, { type: 'dismiss', slot: 'ready' });
    assert.deepEqual(p.used, prior);
    assert.equal(p.ap, 2);
    play(g, spell('red', 2));
  }
  const { g, p } = realm('red');
  play(g, spell('red', 1), () => assert.fail('Unexpected random draw'));
  assert.deepEqual([p.bag.stone, p.bag.ore], [5, 4]);
});

test('a siege preserves leap and any actual move consumes it even on defeat', () => {
  const { g, p } = realm('red', 2);
  const foe = g.players[1];
  p.pos = g.vertices[foe.home].cells[0];
  const normal = W.speed(p);
  play(g, spell('red', 3));
  assert.equal(W.speed(p), normal + 4);
  const before = W.forecast(g, p, foe, foe.home);
  assert.ok(!new Map(before.attack.parts).has('Flammensprung'));
  play(g, { type: 'siege', key: foe.home }, high);
  pass(g);
  assert.equal(W.speed(p), 6);
  p.bag.green = 7;
  invalid(g, spell('green', 2, 'march'), /Marschbonus/);
  const cmd = target(g, 'dragon');
  const site = W.encounter(g.cells[cmd.index]);
  const forecast = W.forecast(g, p, site);
  assert.equal(new Map(forecast.attack.parts).get('Flammensprung'), 40);
  play(g, cmd, high);
  assert.equal(g.dispatches.at(-1).won, false);
  assert.equal(W.speed(p), 2);
  assert.ok(!p.effects.ready);
  const route = realm('green');
  play(route.g, spell('green', 2, 'march'));
  const wood = route.p.bag.wood;
  play(route.g, target(route.g, 'wood'));
  assert.equal(route.p.bag.wood, wood + 2);
  assert.equal(W.speed(route.p), 3);
});

test('thickets affect one whole turn, cap all bonuses, grant immunity and cannot stack', () => {
  for (const online of [true, false]) {
    const { g, p } = realm('green', 2);
    const rival = g.players[1];
    g.online = online;
    rival.effects.march = { key: 'green', index: 2, id: 'forest', caster: 1 };
    const cmd = spell('green', 2, 'thicket', 1);
    play(g, cmd);
    assert.equal(W.speed(rival), online ? 7 : 1);
    function round() {
      pass(g);
      g.active = 1;
      pass(g);
      g.active = 0;
      p.bag.green = 9;
    }
    if (online) {
      round();
      assert.equal(W.speed(rival), 1);
      invalid(g, cmd, /Gestrüpp/);
    }
    round();
    assert.equal(W.speed(rival), 7);
    invalid(g, cmd, /Immunität/);
    round();
    play(g, cmd);
    assert.ok(rival.effects.thicket);
  }
});

test('brand arrows cannot weaken a ruin for others, even with one guard left', () => {
  const { g, p } = realm('red', 2);
  play(g, spell('red', 2));
  const move = target(g);
  const c = g.cells[move.index];
  const site = W.encounter(c);
  const preview = W.forecast(g, p, site);
  assert.deepEqual(preview.defense.army, [1, 0, 0, 0]);
  assert.equal(preview.defeat.theirs, 0);
  assert.equal(preview.victory.theirs, 3);
  assert.ok(!c.guards);
  play(g, move, low);
  assert.equal(g.dispatches.at(-1).won, false);
  assert.deepEqual(c.guards, [3, 0, 0, 0]);
  assert.equal(p.lastBattle.theirs, 0);
  assert.ok(!p.effects.ready);
  pass(g);
  p.bag.red = 5;
  play(g, spell('red', 2));
  c.guards = [1, 0, 0, 0];
  play(g, move, high);
  assert.equal(p.effects.ready.id, 'arrows');
});

test('arrows, shields, unit bonuses and losses match the forecast in a field battle', () => {
  const { g, p } = realm('red', 2);
  const other = g.players[1];
  const cmd = target(g, 'food');
  other.pos = cmd.index;
  other.army = [1, 3, 0, 0];
  other.effects.shield = { key: 'white', index: 1, id: 'grace', caster: 1, points: 1 };
  other.effects.ready = { key: 'white', index: 2, id: 'unity', caster: 1 };
  p.army = [3, 0, 3, 0];
  play(g, spell('red', 2));
  const before = structuredClone(g);
  const { attack, defense, pip } = W.forecast(g, p, other);
  assert.deepEqual(g, before);
  assert.deepEqual(defense.army, [1, 1, 0, 0]);
  assert.deepEqual(defense.arrows.lost, [0, 2, 0, 0]);
  assert.equal(new Map(defense.parts).get('Banner der Eintracht'), 40);
  play(g, cmd, high);
  const event = g.dispatches.at(-1);
  assert.deepEqual(event.power, [attack.total + 6 * pip, defense.total + 6 * pip]);
  assert.equal(p.lastBattle.theirs, event.losses[1]);
  assert.deepEqual(other.lastBattle.ours, [1 - other.army[0], 3 - other.army[1], 0, 0]);
  assert.ok(!other.effects.shield && !other.effects.ready);
  assert.ok(!p.effects.ready);
  assert.equal(other.lastBattle.until, g.round);
  pass(g);
  assert.equal(other.lastBattle, null);
  assert.ok(p.lastBattle);
});

test('protection pays only for real losses and a remaining point cannot save a knight', () => {
  const { g, p } = realm('white');
  play(g, spell('white', 1, 'protect'));
  pass(g);
  assert.equal(p.effects.shield.points, 2);
  p.army = [1, 0, 0, 0];
  const move = target(g, 'dragon');
  assert.equal(W.forecast(g, p, W.encounter(g.cells[move.index])).defeat.ours, 0);
  play(g, move, high);
  assert.equal(p.effects.shield.points, 1);
  assert.deepEqual(p.lastBattle.ours, [0, 0, 0, 0]);
  pass(g);
  p.army = [0, 0, 1, 0];
  play(g, move, high);
  assert.equal(p.effects.shield.points, 1);
  assert.deepEqual(p.lastBattle.ours, [0, 0, 1, 0]);
  assert.equal(p.army[2], 0);
});

test('mirror transfers counters, drain transfers at most current strength and neither changes base power', () => {
  const foe = W.encounter({ type: 'ruin', rank: 2 });
  const { g, p } = realm('blue');
  p.army = [8, 0, 0, 0];
  const base = W.matchup(g, p, foe);
  play(g, spell('blue', 1));
  const result = W.forecast(g, p, foe);
  assert.equal(result.attack.total, base.attack.total + 20);
  assert.equal(result.defense.total, base.defense.total - 20);
  assert.equal(W.strength(p), 132);
  const other = realm('dark', 2);
  const rival = other.g.players[1];
  rival.army.fill(0);
  other.g.cells[rival.pos].type = 'food';
  play(other.g, spell('dark', 3));
  const transfer = W.matchup(other.g, other.p, rival);
  assert.equal(transfer.defense.total, 0);
  assert.equal(transfer.attack.hero, W.heroPower(other.p) + W.heroPower(rival));
});

test('dragon banner scales within bounds and king’s peace rewards only voluntary restraint', () => {
  const { g, p } = realm('red');
  const move = target(g);
  play(g, spell('red', 4));
  for (const [size, expected] of [
    [0, 40],
    [5, 50],
    [12, 90],
  ]) {
    p.army[0] = size;
    const a = W.matchup(g, p, W.encounter(g.cells[move.index])).attack;
    assert.equal(new Map(a.parts).get('Drachenbanner'), expected);
  }
  play(g, move, high);
  assert.equal(p.honors.Drachenbanner, 1);
  for (const attack of [true, false]) {
    const { g, p } = realm('white');
    play(g, spell('white', 4));
    assert.equal(p.honors.Königsfrieden, 1);
    pass(g);
    if (attack) play(g, target(g, 'dragon'), high);
    pass(g);
    assert.equal(p.honors.Königsfrieden, 1);
    assert.equal(p.honors['Frieden gewahrt'], attack ? undefined : 1);
    assert.ok(!p.effects.peace);
  }
});

test('king’s peace earns two glory, then one and is used up', () => {
  const { g, p } = realm('white');
  const peace = spell('white', 4);
  const glory = () => W.totals(g)[p.id];
  const round = () => {
    pass(g);
    while (g.active !== p.id) pass(g);
    p.bag.white = 9;
    p.tech.magic = 0;
  };
  const before = glory();
  p.bag.white = 9;
  play(g, peace);
  assert.equal(glory(), before + 1);
  round();
  assert.equal(W.spellPlan(g, p, peace).problem, 'Bereits aktiv.');
  round();
  assert.equal(glory(), before + 2);

  assert.match(W.spellPlan(g, p, peace).label, /\+1 Ruhm/);
  play(g, peace);
  assert.ok(!p.effects.peace);
  round();
  round();
  assert.equal(glory(), before + 3);

  const saved = structuredClone(g);
  assert.match(W.spellPlan(g, p, peace).problem, /2-mal/);
  assert.throws(() => W.act(g, peace), /2-mal/);
  assert.deepEqual(g, saved);
});

// Bring a weak ruin next to the hero.
function near(g, p) {
  const index = g.cells[p.pos].near.find((i) => !g.players.some((o) => o.pos === i));
  Object.assign(g.cells[index], { type: 'ruin', rank: 1, roll: null });
  delete g.cells[index].guards;
  return index;
}
test('each people can earn exactly six glory from its path and its spells', () => {
  const ways = { white: 3, green: 3, blue: 3, red: 3, dark: 5 };
  for (const [key, expected] of Object.entries(ways)) {
    const { g, p } = realm(key, 2);
    // Casting everything again and again never earns more than the limit.
    for (let i = 0; i < 4; i++) {
      for (const [index, [, , , , variants]] of W.spells[key].entries()) {
        g.active = 0;
        Object.assign(p, { ap: 3, used: [], done: false, effects: {}, army: [5, 5, 5, 5] });
        Object.assign(p.bag, { [key]: 11, gold: 2, ore: 2 });
        p.lastBattle = { ours: [1, 1, 1, 1], theirs: 2, until: g.round };
        const cmd = spell(key, index, variants?.[0]);
        const plan = W.spellPlan(g, p, cmd);
        if (plan.problem) continue;
        const before = p.honors[plan.name] || 0;
        play(g, cmd);
        assert.equal((p.honors[plan.name] || 0) - before, plan.gloryLeft ? 1 : 0, plan.name);
        // The second point of the peace and the banner follow later.
        if (plan.id === 'peace' && !p.honors['Frieden gewahrt']) p.honors['Frieden gewahrt'] = 1;
        if (plan.victoryGlory) {
          play(g, { type: 'move', index: near(g, p) }, high);
        }
      }
    }
    const spellGlory = W.spells[key].reduce((n, [name]) => n + (p.honors[name] || 0), 0);
    assert.equal(spellGlory + (p.honors['Frieden gewahrt'] || 0), expected, key);
  }
});

test('only the own people earns glory with its spells', () => {
  const { g, p } = realm('white');
  p.bag.green = 9;
  const harvest = spell('green', 3);
  assert.equal(W.spellPlan(g, p, harvest).gloryLeft, 0);
  play(g, harvest);
  assert.deepEqual(p.honors, {});

  const elf = realm('green');
  assert.match(W.spellPlan(elf.g, elf.p, harvest).result, /\+1 Ruhm\.$/);
  play(elf.g, harvest);
  assert.deepEqual(elf.p.honors, { Erntemond: 1 });
});

test('war spells earn glory only for orcs, only with a victory and only once', () => {
  for (const [race, random, expected] of [
    ['red', high, 1],
    ['red', () => 0.5, 0],
    ['green', high, 0],
  ]) {
    const { g, p } = realm(race);
    p.bag.red = 9;
    p.army = random === high ? [12, 0, 0, 0] : [0, 0, 0, 0];
    play(g, spell('red', 2));
    assert.deepEqual(p.honors, {});
    const index = near(g, p);
    if (random !== high) g.cells[index].rank = 4;
    play(g, { type: 'move', index }, random);
    assert.equal(p.honors.Brandpfeile || 0, expected);
    assert.equal(W.spellPlan(g, p, spell('red', 2)).victoryGlory, race === 'red' && !expected);
  }
});

test('orcs count a won attack on another realm as a victory', () => {
  const { g, p } = realm('red', 2);
  const [, rival] = g.players;
  p.army = [12, 0, 0, 0];
  rival.army = [1, 0, 0, 0];
  rival.pos = near(g, p);
  Object.assign(g.cells[rival.pos], { type: 'wood', roll: 5, rank: undefined });
  play(g, { type: 'move', index: rival.pos }, high);
  assert.equal(p.raids, 1);
  assert.equal(W.racialGlory(g, p), 1);
  assert.equal(rival.raids, 0);
});
