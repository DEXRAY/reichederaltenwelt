// Ruins, monsters and the dragon (src/game/combat.js, map.js, army.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { low, high, game, play, pass } = require('./helpers.js');

test('all ruins have a faction, distinct troop names and the same composition per tier after reload', () => {
  const g = W.create([{ name: 'Spieler', race: 0 }], W.map(1, low));
  const ruins = g.cells.filter((c) => c.type === 'ruin');
  assert.equal(ruins.length, 14);
  for (const tile of ruins) {
    const site = W.encounter(tile);
    assert.ok(Object.hasOwn(W.monsterThemes, tile.theme));
    assert.equal(site.kind, 'Monster');
    assert.deepEqual(site.army, W.expeditions[tile.rank].army);
    assert.equal(site.name, W.expeditions[tile.rank].name);
    const names = W.units.map((unit, i) => W.unitName(site, i));
    assert.equal(new Set(names).size, W.units.length);
    assert.ok(names.every((n, i) => n && n !== W.units[i].name));
  }
  assert.deepEqual(W.restore(structuredClone(g)), g);
});

test('only monsters grant hero and mage bonuses, independently of troop counters', () => {
  const g = game(),
    [p, opponent] = g.players;
  const ordinary = { army: W.expeditions[3].army };
  g.round = 15;
  for (const mages of [0, 1, 3]) {
    p.army = [3, 3, 2, mages];
    const base = W.forecast(g, p, ordinary);
    assert.equal(base.attack.vsMonsters, 0);
    for (const theme of Object.keys(W.monsterThemes)) {
      const site = W.encounter({ type: 'ruin', rank: 3, theme });
      const preview = W.forecast(g, p, site);
      assert.deepEqual(preview.defense, base.defense);
      assert.deepEqual(preview.attack.weakened, base.attack.weakened);
      assert.equal(preview.attack.total - base.attack.total, 10 + 10 * mages);
      assert.equal(preview.attack.vsMonsters, 10 + 10 * mages);
    }
    for (const other of [opponent, W.encounter({ type: 'dragon' })]) {
      assert.equal(W.matchup(g, p, other).attack.vsMonsters, 0);
    }
  }
});

test('monster previews agree with combat, survivors retain names and Orc glory counts the ruin', () => {
  const g = game(1),
    [p] = g.players;
  p.race = 3;
  p.army = [4, 2, 1, 1];
  const index = g.cells[p.pos].near[0];
  const c = g.cells[index];
  Object.assign(c, { type: 'ruin', rank: 3, theme: 'bandits', roll: null });
  const f = W.forecast(g, p, W.encounter(c));
  play(g, { type: 'move', index }, high);
  assert.ok(
    g.history.at(-1).text.includes(f.attack.total + 6 * f.pip + ' gegen ' + (f.defense.total + 6 * f.pip)),
  );
  assert.ok(c.guards);
  pass(g);
  const loaded = W.restore(structuredClone(g));
  const site = W.encounter(loaded.cells[index]);
  assert.equal(site.title, 'Ruine III · Räuber');
  assert.deepEqual(site.army, c.guards);
  loaded.players[0].army = [0, 4, 8, 4];
  play(loaded, { type: 'move', index }, high);
  assert.equal(loaded.players[0].honors['Ruine III'], 2);
  assert.equal(W.racialGlory(loaded, loaded.players[0]), 1);
  assert.equal(W.encounter(loaded.cells[index]), null);
});

test('ruin experience, gold and difficulty rise by rank, victory spends the hero action until next round', () => {
  const g = game(),
    [p] = g.players;
  const pos = p.pos;
  const levels = [1, 2, 3, 4].map((rank) => W.encounter({ type: 'ruin', rank }));
  for (const [i, level] of levels.entries()) {
    if (!i) continue;
    const prev = levels[i - 1];
    assert.ok(level.xp > prev.xp && level.gold > prev.gold);
    assert.ok(W.matchup(g, p, level).defense.total > W.matchup(g, p, prev).defense.total);
  }
  const index = g.cells[pos].near[0];
  Object.assign(g.cells[index], { type: 'ruin', rank: 1, roll: null });
  assert.throws(() => play(g, { type: 'move', index: 60 }));
  play(g, { type: 'move', index }, high);
  assert.equal(W.scores(g)[0].parts['Ruine I'], 1);
  assert.equal(p.xp, 2);
  assert.equal(p.pos, index);
  assert.equal(p.used[0], 'attack');
  assert.deepEqual(W.reach(g, p), []);
  assert.throws(() => play(g, { type: 'move', index: pos }), /bereits genutzt/);
  assert.equal(p.ap, 1);
  pass(g);
  pass(g);
  assert.ok(W.reach(g, p).includes(pos));
  play(g, { type: 'move', index: pos });
  pass(g);
  pass(g);
  play(g, { type: 'move', index });
  assert.equal(p.honors['Ruine I'], 1);
});

test('clearing every rank converts the tile in place and pays adjacent villages on the next roll', () => {
  for (const [rank, rolls] of [
    [1, [3, 11]],
    [2, [4, 10]],
    [3, [5, 9]],
    [4, [6, 8]],
  ]) {
    for (const [i, roll] of rolls.entries()) {
      const g = game(1),
        [p] = g.players;
      const index = g.vertices[p.home].cells.find((id) => id !== p.pos);
      const c = g.cells[index];
      Object.assign(c, { type: 'ruin', rank, theme: 'bandits', guards: [1, 0, 0, 0], roll: null });
      assert.ok(!W.productiveFields(g, p).has(index));
      const draws = [0.9, 0, 0.9, 0.65, i ? 0.9 : 0];
      play(g, { type: 'move', index }, () => draws.shift());
      assert.equal(p.honors[W.expeditions[rank].name], [1, 1, 2, 3][rank - 1]);
      assert.equal(c.type, 'ore');
      assert.equal(c.roll, roll);
      assert.equal(W.encounter(c), null);
      for (const key of ['rank', 'guards', 'theme', 'cleared']) assert.ok(!(key in c));
      assert.equal(W.productiveFields(g, p).get(index), 1);
      const restored = W.restore(structuredClone(g));
      const dice = [(Math.floor(roll / 2) - 0.5) / 6, (Math.ceil(roll / 2) - 0.5) / 6, 0, 0, 0, 0];
      play(restored, { type: 'pass' }, () => dice.shift());
      assert.equal(restored.players[0].bag.ore, p.bag.ore + 1);
    }
  }
});

test('orcs loot two goods of the field a ruin turns into, but nothing from the dragon', () => {
  for (const race of [0, 3]) {
    for (const type of ['ruin', 'dragon']) {
      // Loaded dice reverse a sure victory over the dragon, and two kinds of fields cover the ruin.
      for (const field of type === 'ruin' ? [0, 0.9] : [0.9]) {
        const g = game(1),
          [p] = g.players;
        p.race = race;
        p.army = [0, 0, 20, 0];
        for (const key in p.bag) p.bag[key] = 0;
        const index = g.cells[p.pos].near[0];
        const c = g.cells[index];
        Object.assign(c, { type, rank: type === 'ruin' ? 2 : undefined, theme: 'undead', roll: null });
        const site = W.encounter(c);
        const draws = [0.9, 0.9, 0.9, field];
        play(g, { type: 'move', index }, () => draws.shift() ?? 0.9);
        const expected = Object.fromEntries(Object.keys(p.bag).map((key) => [key, 0]));
        expected.gold += site.gold;
        const loot = race === 3 && type === 'ruin' ? 2 : 0;
        if (loot) expected[c.type] += loot;
        assert.deepEqual(p.bag, expected);
        assert.equal(W.plunder(p, site), loot);
        assert.equal(g.history.at(-1).text.includes('Beute der Orks'), loot > 0);
      }
    }
  }
});

test('the dragon survives every failed attack, even a reversed victory', () => {
  for (const knights of [0, 40]) {
    const g = game(1),
      [p] = g.players;
    const c = g.cells.find((c) => c.type === 'dragon');
    p.pos = c.near[0];
    p.army = [0, 0, knights, 0];
    const site = W.encounter(c),
      preview = W.forecast(g, p, site);
    assert.equal(W.size(site), 1);
    assert.equal(W.armyText(site.army, site), '1 × Drache');
    assert.equal(preview.defense.total, 554);
    assert.equal(preview.victory.theirs, 1);
    assert.equal(preview.defeat.theirs, 0);
    play(g, { type: 'move', index: c.id }, knights ? low : high);
    assert.deepEqual(W.encounter(c), site);
    assert.match(g.history.at(-1).text, /Gegenseite · keine/);
    if (knights) assert.match(g.history.at(-1).text, /Schicksalswende/);
  }
});

test('defeating the dragon leaves an empty, unproductive lair with no repeat encounter', () => {
  const g = game(1),
    [p] = g.players;
  const c = g.cells.find((c) => c.type === 'dragon');
  p.pos = c.near[0];
  p.army = [0, 0, 20, 0];
  const before = structuredClone(c);
  play(g, { type: 'move', index: c.id }, high);
  assert.deepEqual(c, { ...before, cleared: true });
  assert.equal(W.encounter(c), null);
  assert.equal(p.honors.Drachenhort, 5);
  assert.match(g.history.at(-1).text, /Gegenseite · 1 × Drache/);
});

test('a surprise victory reports every surviving defender of the ruin as lost', () => {
  const g = game(1),
    [p] = g.players;
  const c = g.cells.find((c) => c.rank === 4);
  p.pos = c.near[0];
  p.army.fill(0);
  c.guards = [1, 1, 3, 1];
  const site = W.encounter(c);
  assert.equal(W.forecast(g, p, site).victory.theirs, 6);
  play(g, { type: 'move', index: c.id }, low);
  assert.match(g.history.at(-1).text, /Schicksalswende/);
  assert.ok(g.history.at(-1).text.includes('Gegenseite · ' + W.armyText(site.army, site)));
  assert.equal(W.encounter(c), null);
});

test('a failed expedition spends the hero action and allows a retry next round', () => {
  const g = game(),
    [p] = g.players;
  const origin = p.pos,
    index = g.cells[origin].near[0];
  const c = g.cells[index];
  Object.assign(c, { type: 'ruin', rank: 3, roll: null });
  p.army = [4, 2, 2, 0];
  const initial = W.size(W.encounter(c));
  play(g, { type: 'move', index }, high);
  assert.equal(p.pos, origin);
  assert.deepEqual(W.reach(g, p), []);
  assert.throws(() => play(g, { type: 'move', index: g.cells[origin].near[1] }), /bereits genutzt/);
  assert.ok(W.size(W.encounter(c)) < initial);
  assert.equal(c.type, 'ruin');
  assert.equal(c.rank, 3);
  assert.equal(c.roll, null);
  assert.deepEqual(p.honors, {});
  pass(g);
  pass(g);
  p.army[2] = 12;
  play(g, { type: 'move', index }, high);
  assert.equal(p.honors['Ruine III'], 2);
  assert.equal(W.encounter(c), null);
  assert.equal(c.type, 'gold');
  assert.equal(c.roll, 9);
  assert.equal(c.guards, undefined);
});

test('a lone hero can attack every expedition in the first round and pays the action cost', () => {
  for (const rank of [1, 2, 3, 4, 'dragon']) {
    const g = game(1),
      [p] = g.players;
    const index = g.cells[p.pos].near[0];
    const c = g.cells[index];
    Object.assign(c, { type: rank === 'dragon' ? 'dragon' : 'ruin', rank, theme: undefined });
    p.army.fill(0);
    assert.ok(W.reach(g, p).includes(index));
    const { chance, defeat } = W.forecast(g, p, W.encounter(c));
    assert.ok(chance > 0);
    assert.equal(defeat.ours, 0);
    play(g, { type: 'move', index }, high);
    assert.equal(p.ap, 1);
    assert.deepEqual(p.used, ['attack']);
  }
});

test('starting armies average two wins in three against tier I across the five peoples', () => {
  const g = game(5);
  for (const p of g.players) {
    assert.deepEqual(p.army, [2, 0, 0, 0]);
    for (const theme of Object.keys(W.monsterThemes)) {
      const f = W.forecast(g, p, W.encounter({ type: 'ruin', rank: 1, theme }));
      assert.equal(f.chance, [26, 21, 26, 26, 21][p.race] / 36);
      assert.equal(f.victory.theirs, 3);
    }
  }
});

test('ruins progress from militia to archers to knights and a single mage', () => {
  const g = game(1),
    [p] = g.players;
  // Mages counter nobody, so the plain strength of the guards remains.
  p.army = [0, 0, 0, 1];
  for (const [rank, army, total] of [
    [1, [3, 0, 0, 0], 42],
    [2, [6, 2, 0, 0], 142],
    [3, [3, 6, 1, 0], 274],
    [4, [2, 2, 5, 1], 418],
  ]) {
    const site = W.encounter({ type: 'ruin', rank });
    assert.deepEqual(site.army, army);
    assert.equal(W.matchup(g, p, site).defense.total, total);
    assert.equal(W.forecast(g, p, site).victory.theirs, W.size(site));
  }
  const site = W.encounter({ type: 'ruin', rank: 2 });
  p.army = [8, 0, 0, 0];
  const militia = W.forecast(g, p, site);
  assert.equal(militia.attack.countered, 20);
  assert.equal(militia.chance, 6 / 36);
  p.army = [0, 0, 2, 0];
  assert.equal(W.forecast(g, p, site).chance, 0.95);
});

test('a barely capped ruin battle matches the preview over all 36 dice pairs', () => {
  const g = game(1),
    [p] = g.players;
  const index = g.cells[p.pos].near[0];
  const c = g.cells[index];
  Object.assign(c, { type: 'ruin', rank: 1, roll: null, theme: undefined });
  p.army = [4, 0, 0, 0];
  const site = W.encounter(c),
    preview = W.forecast(g, p, site);
  assert.equal(preview.chance, 0.95);
  const results = [];
  for (let a = 1; a <= 6; a++)
    for (let d = 1; d <= 6; d++) {
      const played = structuredClone(g);
      const draws = [(a - 0.5) / 6, (d - 0.5) / 6, 0.99, 0, 0];
      play(played, { type: 'move', index }, () => draws.shift());
      results.push(played.cells[index].type in W.goods);
    }
  assert.equal(results.filter(Boolean).length, 35);
  // Of 35 winning pairs, 0.8 wins have to turn into a loss to leave 34.2 of 36.
  const draws = [0.99, 0.01, 0.8 / 35 - 0.00001];
  play(g, { type: 'move', index }, () => draws.shift());
  assert.equal(c.type, 'ruin');
  assert.equal(W.size(W.encounter(c)), 1);
  assert.match(g.history.at(-1).text, /Schicksalswende/);
});

test('an experienced hero wears down the guards of a ruin faster, even without troops', () => {
  for (const [level, guards, rest] of [
    [1, [6, 2, 0, 0], [5, 2, 0, 0]],
    [4, [6, 2, 0, 0], [4, 2, 0, 0]],
    [8, [6, 2, 0, 0], [3, 2, 0, 0]],
    // Knights and battle mages take two points, but every attack costs at least one guard.
    [1, [0, 0, 5, 0], [0, 0, 4, 0]],
    [8, [0, 0, 5, 0], [0, 0, 4, 0]],
    [8, [1, 0, 5, 0], [0, 0, 4, 0]],
    [12, [0, 0, 5, 1], [0, 0, 4, 0]],
  ]) {
    const g = game(1),
      [p] = g.players;
    const index = g.cells[p.pos].near[0];
    const c = g.cells[index];
    Object.assign(c, { type: 'ruin', rank: 4, roll: null, theme: 'undead', guards });
    Object.assign(p, { army: [0, 0, 0, 0], xp: W.levelXp[level - 1] });
    assert.equal(W.attrition(p), 1 + Math.floor(level / 4));
    const fallen = W.size({ army: guards }) - W.size({ army: rest });
    assert.ok(W.forecast(g, p, W.encounter(c)).defeat.theirs >= fallen);
    play(g, { type: 'move', index }, high);
    assert.deepEqual(c.guards, rest);
  }
  // Another realm never loses more than one unit this way.
  const g = game(),
    [p, rival] = g.players;
  p.xp = rival.xp = W.levelXp.at(-1);
  p.army = [0, 0, 0, 0];
  rival.army = [0, 0, 6, 0];
  rival.pos = g.cells[p.pos].near[0];
  play(g, { type: 'move', index: rival.pos }, high);
  assert.deepEqual(rival.army, [0, 0, 5, 0]);
});

test('a garrison recovers one guard per round without an attack and stays weakened while under attack', () => {
  const g = game(1),
    [p] = g.players;
  const index = g.cells[p.pos].near[0];
  const c = g.cells[index];
  Object.assign(c, { type: 'ruin', rank: 2, roll: null, theme: 'undead' });
  p.army = [0, 0, 0, 0];
  const attack = () => {
    play(g, { type: 'move', index }, high);
    pass(g);
  };
  attack();
  assert.deepEqual(c.guards, [5, 2, 0, 0]);
  attack();
  assert.deepEqual(c.guards, [4, 2, 0, 0]);
  pass(g);
  assert.deepEqual(c.guards, [5, 2, 0, 0]);
  pass(g);
  for (const key of ['guards', 'assault']) assert.ok(!(key in c));
  assert.deepEqual(W.encounter(c).army, [6, 2, 0, 0]);
});

test('a garrison calls back its battle mage before its knights, in the order of their strength', () => {
  const g = game(1);
  const c = g.cells[g.cells[g.players[0].pos].near[0]];
  Object.assign(c, { type: 'ruin', rank: 4, roll: null, theme: 'undead', guards: [2, 1, 3, 0], assault: 0 });
  const seen = [];
  while (c.guards) {
    pass(g);
    seen.push(c.guards);
  }
  assert.deepEqual(seen, [[2, 2, 3, 0], [2, 2, 3, 1], [2, 2, 4, 1], undefined]);
});
