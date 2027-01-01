// Troop bonuses, forecasts, losses and sieges (src/game/combat.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { rng } = require('../scripts/random.js');
const { high, game, play, settlement } = require('./helpers.js');

test('knights weaken archers before militia, archers only militia, and each unit is countered once', () => {
  const g = game(),
    [a, b] = g.players;
  for (const [ours, theirs, weakened] of [
    [
      [3, 3, 0, 0],
      [0, 0, 0, 9],
      [0, 0, 0, 0],
    ],
    [
      [3, 3, 0, 0],
      [9, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 3, 3, 3],
      [0, 9, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 3, 3],
      [0, 0, 9, 0],
      [0, 0, 0, 0],
    ],
    [
      [3, 0, 0, 0],
      [0, 2, 0, 0],
      [2, 0, 0, 0],
    ],
    [
      [3, 0, 0, 0],
      [0, 2, 9, 0],
      [3, 0, 0, 0],
    ],
    [
      [3, 2, 0, 0],
      [0, 0, 1, 0],
      [0, 1, 0, 0],
    ],
    [
      [3, 2, 0, 0],
      [0, 0, 3, 0],
      [1, 2, 0, 0],
    ],
    [
      [3, 2, 0, 0],
      [0, 1, 3, 0],
      [2, 2, 0, 0],
    ],
  ]) {
    a.army = ours;
    b.army = theirs;
    const site = W.encounter({ type: 'ruin', rank: 3, theme: 'undead', guards: theirs });
    for (const side of [
      W.matchup(g, a, b).attack,
      W.matchup(g, b, a).defense,
      W.matchup(g, a, site).attack,
    ]) {
      assert.deepEqual(side.weakened, weakened);
      assert.equal(side.countered, 10 * weakened[0] + 20 * weakened[1]);
      assert.equal(side.countered + (new Map(side.parts).get('Gekontert') || 0), 0);
    }
  }
});

test('archers defend better and mages help on both sides of a siege', () => {
  const g = game(),
    [a, b] = g.players;
  a.army = [0, 2, 0, 1];
  b.army = [0, 3, 0, 2];
  const field = W.matchup(g, a, b),
    siege = W.matchup(g, a, b, b.home);
  for (const { attack, defense } of [field, siege])
    assert.deepEqual([attack.archers, defense.archers], [0, 15]);
  assert.deepEqual([field.attack.mages, field.defense.mages], [0, 0]);
  assert.deepEqual([siege.attack.mages, siege.defense.mages], [20, 40]);
});

test('ten places at the front go to the strongest units and everyone else adds five', () => {
  const g = game(),
    [p, b] = g.players;
  p.xp = 0;
  p.race = 0;
  for (const [army, front, power] of [
    [[10, 0, 0, 0], [10, 0, 0, 0], 140],
    [[20, 0, 0, 0], [10, 0, 0, 0], 190],
    [[5, 4, 6, 0], [0, 4, 6, 0], 469],
    [[5, 4, 7, 0], [0, 3, 7, 0], 508],
    [[2, 2, 6, 6], [0, 0, 6, 4], 546],
  ]) {
    p.army = army;
    assert.deepEqual(W.front(p), front);
    assert.equal(W.strength(p) - W.heroPower(p), power);
    // Only the front learns from professional soldiers.
    p.tech.war = 1;
    assert.equal(W.strength(p) - W.heroPower(p), power + 50);
    p.tech.war = 0;
  }
  // The reserve is neither a target nor a threat, and it has no bonus of its own.
  p.army = [5, 4, 6, 0];
  b.army = [0, 0, 12, 0];
  assert.deepEqual(W.matchup(g, p, b).attack.weakened, [0, 4, 0, 0]);
  p.army = [0, 4, 10, 0];
  assert.equal(W.matchup(g, b, p).defense.archers, 0);
  // All guards of a ruin find a place in their lair.
  const guards = [6, 6, 6, 0];
  const site = W.encounter({ type: 'ruin', rank: 4, theme: 'undead', guards });
  assert.deepEqual(W.front(site), guards);
});

// Unpaid troops count in fractions, so rounding may swallow the gain, but it never turns into a loss.
test('one more unit always improves the lead, and one fewer never helps', () => {
  const g = game(),
    [p, b] = g.players;
  const random = rng(1);
  const pick = (n) => Math.floor(random() * n);
  const army = () => [pick(12), pick(7), pick(7), pick(6)];
  for (let n = 0; n < 4000; n++) {
    Object.assign(p, { army: army(), xp: pick(60), race: pick(5), moralePenalty: pick(3) / 4 });
    Object.assign(b, { army: army(), xp: pick(60), race: pick(5), moralePenalty: pick(3) / 4 });
    p.tech.war = pick(4);
    b.tech.war = pick(4);
    const ruin = W.encounter({ type: 'ruin', rank: 4, theme: 'undead', guards: b.army });
    const [other, key] = [[b], [b, b.home], [ruin]][pick(3)];
    const lead = () => {
      const { attack, defense } = W.matchup(g, p, other, key);
      return attack.total - defense.total;
    };
    const before = lead();
    const least = p.moralePenalty || b.moralePenalty ? 0 : 1;
    const i = pick(4);
    p.army[i]++;
    assert.ok(lead() - before >= least, `attack with ${p.army} against ${other.army}`);
    p.army[i]--;
    other.army[i]++;
    assert.ok(before - lead() >= least, `attack with ${p.army} against ${other.army}`);
  }
});

test('militia die for the knights beside them without lowering the chance', () => {
  const g = game(),
    [p, b] = g.players;
  b.race = p.race;
  b.army = [0, 1, 3, 0];
  p.army = [0, 0, 3, 0];
  const alone = W.forecast(g, p, b);
  p.army = [3, 0, 3, 0];
  const escorted = W.forecast(g, p, b);
  assert.ok(escorted.chance > alone.chance);
  assert.ok(alone.defeat.ours > 0);
  b.pos = g.cells[p.pos].near[0];
  g.cells[b.pos].type = 'food';
  play(g, { type: 'move', index: b.pos }, high);
  assert.equal(p.army[2], 3);
  assert.ok(p.army[0] < 3);
});

test('hero power is itemized and all listed parts add up to the battle strength of both sides', () => {
  const g = game(),
    [p, enemy] = g.players;
  p.race = 0;
  p.xp = 4;
  p.tech.war = 3;
  p.effects.ready = { id: 'unity', key: 'white', index: 2, caster: p.id };
  p.army = [2, 2, 1, 1];
  enemy.army = [3, 1, 1, 1];
  enemy.effects.shield = { id: 'grace', key: 'white', index: 1, caster: enemy.id, points: 2 };
  g.vertices[enemy.home].town.build.push('wall');
  assert.deepEqual(W.heroParts(p), [
    ['Stufe 3', 30],
    ['Menschen', 10],
  ]);
  assert.equal(W.heroPower(p), 40);
  assert.equal(W.strength(p), 40 + 176 + 30);
  assert.equal(new Map(W.matchup(g, p, enemy).attack.parts).get('Berufssoldaten'), 30);
  const monster = W.encounter({ type: 'ruin', rank: 3, theme: 'undead' });
  for (const [other, key] of [[enemy], [enemy, enemy.home], [monster]]) {
    for (const side of Object.values(W.matchup(g, p, other, key)))
      assert.equal(
        side.parts.reduce((n, [, value]) => n + value, 0),
        side.total,
      );
  }
  assert.equal(W.matchup(g, p, monster).attack.hero, 50);
  assert.equal(W.matchup(g, p, monster).defense.hero, 0);
  assert.equal(new Map(W.matchup(g, p, enemy).attack.parts).get('Banner der Eintracht'), 60);
  Object.assign(p, { xp: 0, army: [0, 0, 0, 0] });
  p.tech.war = 0;
  assert.equal(W.strength(p), 20);
  assert.equal(W.heroPower(p), 20);
  assert.equal(W.matchup(g, p, enemy).attack.total, 20);
});

test('strength from professional soldiers follows surviving troops and never boosts a lone hero', () => {
  const g = game(),
    [p, b] = g.players;
  for (const army of [
    [0, 0, 0, 0],
    [1, 0, 0, 0],
    [2, 1, 3, 2],
  ]) {
    p.army = army;
    p.tech.war = 0;
    const before = W.strength(p),
      hero = W.heroPower(p);
    for (const level of [1, 2, 3]) {
      p.tech.war = level;
      const bonus = W.size(p) * 5;
      assert.equal(W.strength(p), before + bonus);
      assert.equal(W.heroPower(p), hero);
      for (const side of [W.matchup(g, p, b).attack, W.matchup(g, b, p).defense]) {
        assert.equal(new Map(side.parts).get('Berufssoldaten') || 0, bonus);
      }
    }
  }
});

test('both armies round total losses to the nearest unit and lose their weakest units first', () => {
  for (const [army, survivors, defending = survivors] of [
    [
      [3, 0, 0, 0],
      [2, 0, 0, 0],
    ],
    [
      [2, 2, 1, 1],
      [0, 1, 1, 1],
      [0, 2, 1, 1],
    ],
    [
      [1, 0, 4, 1],
      [0, 0, 4, 0],
    ],
    // A single attacker survives an even fight, but every attack costs the defender a unit.
    [
      [1, 0, 0, 0],
      [1, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  ]) {
    const g = game(),
      [p, b] = g.players;
    b.pos = g.cells[p.pos].near[0];
    g.cells[b.pos].type = 'food';
    b.race = p.race;
    p.army = [...army];
    b.army = [...army];
    play(g, { type: 'move', index: b.pos }, high);
    assert.deepEqual(p.army, survivors);
    assert.deepEqual(b.army, defending);
  }
});

test('attrition grows with battle size and applies to winners and losers', () => {
  const g = game(),
    [p, b] = g.players;
  b.pos = g.cells[p.pos].near[0];
  g.cells[b.pos].type = 'food';
  p.army = [0, 18, 0, 0];
  b.army = [18, 0, 0, 0];
  play(g, { type: 'move', index: b.pos });
  assert.ok(W.size(b) < W.size(p));
  assert.ok(W.size(p) < 18);
  assert.ok(W.size(b) < 16);
  assert.match(g.history.at(-1).text, /Bogenschütze.*Gegenseite.*Miliz/);
  assert.throws(() => play(g, { type: 'siege', key: b.home }), /bereits/);
});

test('combat moves the victor onto the target and retreats the opponent', () => {
  const g = game(),
    [p, other] = g.players;
  const index = g.cells[p.pos].near[0];
  other.pos = index;
  p.army[2] = 3;
  play(g, { type: 'move', index }, high);
  assert.equal(p.pos, index);
  assert.notEqual(other.pos, index);
  assert.equal(p.xp, 2);
  assert.equal(other.army[0], 0);
  assert.ok(W.size(p) < 6);
});

test('movement rules out subsequent attacks and sieges, but not a construction', () => {
  const g = game();
  const [p, other] = g.players;
  settlement(g, p);
  p.army[2] = 3;
  const [index, origin, enemy] = g.vertices[other.home].cells;
  p.pos = origin;
  other.pos = enemy;
  Object.assign(g.cells[index], { type: 'wood', roll: 5, rank: undefined });
  play(g, { type: 'move', index });
  assert.equal(p.pos, index);
  assert.deepEqual(W.sieges(g, p), []);
  assert.deepEqual(W.reach(g, p), []);
  const before = structuredClone(g);
  assert.throws(() => play(g, { type: 'siege', key: other.home }), /bereits genutzt/);
  assert.throws(() => play(g, { type: 'move', index: enemy }), /bereits genutzt/);
  assert.deepEqual(g, before);
  play(g, { type: 'building', key: p.home, item: 'market' });
  assert.ok(g.vertices[p.home].town.build.includes('market'));
});

test('forecast matches all 36 played battles including defender ties, without changing game state', () => {
  const g = game(),
    [p, other] = g.players;
  other.pos = g.cells[p.pos].near[0];
  g.cells[other.pos].type = 'food';
  other.race = p.race;
  p.army = [9, 0, 1, 1];
  other.army = [...p.army];
  const before = structuredClone(g);
  const forecast = W.forecast(g, p, other);
  assert.deepEqual(g, before);
  assert.equal(forecast.chance, 15 / 36);
  const totals = { victory: [], defeat: [] };
  for (let a = 1; a <= 6; a++) {
    for (let d = 1; d <= 6; d++) {
      const played = structuredClone(g);
      const rolls = [a, d, 3];
      W.act(played, { type: 'move', index: other.pos }, () => (rolls.shift() - 0.5) / 6);
      const [us, them] = played.players;
      const outcome = us.pos === other.pos ? 'victory' : 'defeat';
      totals[outcome].push([W.size(p) - W.size(us), W.size(other) - W.size(them)]);
    }
  }
  assert.equal(totals.victory.length, 15);
  for (const [result, entries] of Object.entries(totals)) {
    const mean = (i) => entries.reduce((n, row) => n + row[i], 0) / entries.length;
    assert.deepEqual(forecast[result], { ours: Math.round(mean(0)), theirs: Math.round(mean(1)) });
  }
  assert.ok(forecast.victory.ours < forecast.defeat.ours);
});

test('extreme forces have a real 5 percent upset chance in either direction', () => {
  const g = game(),
    [p, other] = g.players;
  const index = g.cells[p.pos].near[0];
  other.pos = index;
  p.army[2] = 30;
  const dominant = W.forecast(g, p, other);
  assert.equal(dominant.chance, 0.95);
  assert.equal(W.forecast(g, other, p).chance, 0.05);
  assert.ok(dominant.defeat && dominant.victory);
  for (const [draw, shouldWin] of [
    [0.049, false],
    [0.051, true],
  ]) {
    const played = structuredClone(g);
    play(played, { type: 'move', index }, () => draw);
    assert.equal(played.players[0].pos === index, shouldWin);
    assert.equal(played.history.at(-1).text.includes('Schicksalswende'), !shouldWin);
  }
  p.army = [...other.army];
  p.race = other.race;
  g.cells[other.pos].type = 'food';
  assert.ok(W.forecast(g, p, other, other.home).chance < W.forecast(g, p, other).chance);
});

test('the capital owner can always attempt liberation and keeps the benefit of local defenses', () => {
  const g = game(),
    [p, enemy] = g.players;
  const t = g.vertices[p.home].town;
  t.level = 2;
  t.build = ['wall'];
  const original = W.matchup(g, enemy, p, p.home);
  assert.equal(original.defense.total, W.matchup(g, enemy, p).defense.total + 120);
  t.control = enemy.id;
  g.vertices[enemy.home].town.build.push('wall');
  assert.deepEqual(W.sieges(g, p), [p.home]);
  const liberation = W.matchup(g, p, enemy, p.home);
  assert.equal(liberation.attack.total, W.matchup(g, p, enemy).attack.total + 20);
  assert.equal(liberation.defense.total, W.matchup(g, p, enemy).defense.total);
  play(g, { type: 'siege', key: p.home }, high);
  assert.equal(t.control, p.id);
});

test('dice grow with large battles, and the preview matches the played result', () => {
  const { attack, defense, pip } = previewOf([4, 0, 0, 0], [4, 0, 0, 0]);
  assert.ok(attack.total + defense.total < 334);
  assert.equal(pip, 10);
  const large = previewOf([0, 10, 0, 0], [0, 10, 0, 0]);
  assert.equal(large.pip, Math.round(0.03 * (large.attack.total + large.defense.total)));
  assert.ok(large.pip > 10);

  function previewOf(ours, theirs) {
    const g = game(),
      [p, b] = g.players;
    b.pos = g.cells[p.pos].near[0];
    g.cells[b.pos].type = 'food';
    p.army = ours;
    b.army = theirs;
    const forecast = W.forecast(g, p, b);
    play(g, { type: 'move', index: b.pos }, high);
    assert.deepEqual(g.dispatches.at(-1).power, [
      forecast.attack.total + 6 * forecast.pip,
      forecast.defense.total + 6 * forecast.pip,
    ]);
    return forecast;
  }
});

test('a hero without troops wears down the occupier of the own capital and learns from each defeat', () => {
  const g = game(),
    [p, b] = g.players;
  g.vertices[p.home].town.control = b.id;
  p.pos = g.vertices[p.home].cells[0];
  p.army = [0, 0, 0, 0];
  b.army = [0, 0, 3, 0];
  play(g, { type: 'siege', key: p.home }, high);
  assert.equal(g.dispatches.at(-1).won, false);
  assert.deepEqual(b.army, [0, 0, 2, 0]);
  assert.equal(p.xp, 1);
  // Elsewhere a defeat without losses teaches nothing.
  const other = game(),
    [hero, foe] = other.players;
  hero.pos = other.vertices[foe.home].cells[0];
  hero.army = [0, 0, 0, 0];
  foe.army = [0, 0, 3, 0];
  play(other, { type: 'siege', key: foe.home }, high);
  assert.deepEqual([foe.army[2], hero.xp], [2, 0]);
});

test('a duel compares both directions and sees what the plain strength hides', () => {
  const g = game(),
    [p, o] = g.players;
  p.army = [4, 0, 0, 0];
  o.army = [0, 3, 0, 0];
  const duel = W.duel(g, p, o);
  assert.equal(duel.attack, W.forecast(g, p, o).chance);
  assert.equal(duel.defense, W.forecast(g, o, p).chance);
  assert.equal(W.duel(g, o, p).rating, { strong: 'weak', weak: 'strong', even: 'even' }[duel.rating]);
  o.army = [0, 0, 9, 0];
  assert.equal(W.duel(g, p, o).rating, 'weak');
  assert.equal(W.duel(g, o, p).rating, 'strong');
  Object.assign(o, { race: p.race, army: [...p.army], xp: p.xp });
  for (const { pos } of [p, o]) g.cells[pos].type = 'wood';
  assert.equal(W.duel(g, p, o).rating, 'even');
});

test('the next reach of a rival follows a thicket into the round of their next action', () => {
  const g = game(),
    [p, o] = g.players;
  for (const c of g.cells) Object.assign(c, { type: 'wood', roll: 5, rank: undefined });
  o.pos = g.cells.find((c) => c.near.length === 6 && !c.near.includes(p.pos) && c.id !== p.pos).id;
  const free = W.reach(g, o).length;
  const thicket = (phase) => (o.effects.thicket = { key: 'green', index: 2, id: 'forest', caster: 0, phase });
  const short = (thicket('active'), W.reach(g, o).length);
  assert.ok(short < free);
  const next = () => W.nextReach(g, o).length;
  // Before the action of this round the current phase counts.
  assert.equal(next(), short);
  thicket('pending');
  assert.equal(next(), free);
  for (const rest of [{ used: ['move'] }, { used: ['attack'] }, { ap: 0 }, { done: true }]) {
    const ready = { used: [], ap: 2, done: false };
    Object.assign(o, ready, rest);
    thicket('pending');
    assert.equal(next(), short);
    thicket('active');
    assert.equal(next(), free);
    assert.equal(o.effects.thicket.phase, 'active');
  }
  // The warning uses the same reach.
  o.army = [0, 0, 5, 0];
  p.pos = W.nextReach(g, o).find((i) => !g.cells[o.pos].near.includes(i));
  assert.ok(W.threats(g, p)[0].hero > 0);
  thicket('pending');
  assert.equal(W.threats(g, p)[0].hero, 0);
});

test('threats tell apart reach, siege and march, also after the rival has acted', () => {
  const g = game(),
    [p, o] = g.players;
  for (const c of g.cells) Object.assign(c, { type: 'wood', roll: 5, rank: undefined });
  const gate = g.vertices[p.home].cells;
  p.pos = gate[0];
  o.army = [0, 0, 5, 0];
  const before = structuredClone(g);
  const [far] = W.threats(g, p);
  assert.deepEqual(far, { from: 1, hero: 0, siege: 0, march: 0 });
  assert.deepEqual(g, before);

  o.pos = gate[1];
  o.used = ['move'];
  const [near] = W.threats(g, p);
  assert.equal(near.hero, W.forecast(g, o, p).chance);
  assert.equal(near.siege, W.forecast(g, o, p, p.home).chance);
  assert.equal(near.march, 0);

  // One step outside the three fields only the march to the capital is possible.
  o.pos = g.cells[gate[1]].near.find((i) => !gate.includes(i));
  const [close] = W.threats(g, p);
  assert.equal(close.siege, 0);
  assert.equal(close.march, near.siege);
  g.vertices[p.home].town.control = o.id;
  assert.equal(W.threats(g, p)[0].march, 0);
  const solo = game(1);
  assert.deepEqual(W.threats(solo, solo.players[0]), []);
});
