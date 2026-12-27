// Run with Node 24, from the checkout. All moves go through the public engine.
'use strict';
const W = require('../game.js');
function rng(seed) {
  let x = seed | 0;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let y = Math.imul(x ^ (x >>> 15), 1 | x);
    y ^= y + Math.imul(y ^ (y >>> 7), 61 | y);
    return ((y ^ (y >>> 14)) >>> 0) / 4294967296;
  };
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
const maxBy = (list, f) => {
  let top,
    best = -Infinity;
  for (const x of list) {
    const v = f(x);
    if (v > best) {
      top = x;
      best = v;
    }
  }
  return top;
};
const dist = (a, b) => Math.max(Math.abs(a.y - b.y) / 3, (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) / 3) / 2);
const keys = Object.keys(W.goods);
const strategies = ['build', 'study', 'magic', 'ruins', 'mix', 'rush', 'siege', 'guard'];
const needs = (cost, bag) => Object.keys(cost).filter((k) => cost[k] > bag[k]);
const towards = (g, k, e) => g.roads[e].ends.find((x) => x !== k);
// Extend from any built settlement, favoring a legal site two edges away.
function extension(g, p, opt) {
  const v = g.vertices,
    own = W.towns(g, p);
  const known = new Set(own.flatMap((k) => v[k].cells));
  const score = (k) =>
    sum(
      v[k].cells.map((i) => {
        const c = g.cells[i],
          weight = opt.weights[c.type] || 0;
        return weight * (known.has(i) ? 0.38 : 1) * (c.roll ? 1 + (6 - Math.abs(7 - c.roll)) / 10 : 0);
      }),
    );
  const sites = W.sites(g, p);
  const ready = maxBy(sites, score);
  if (ready) return { type: 'village', key: ready };
  const roads = W.roads(g, p);
  const choices = [];
  for (const e of roads) {
    for (const mid of g.roads[e].ends) {
      if (v[mid].town || v[mid].roads.some((t) => g.roads[t].owner === p.id)) continue;
      for (const f of v[mid].roads) {
        if (f === e || g.roads[f].owner !== undefined) continue;
        const k = towards(g, mid, f);
        if (v[k].town || v[k].roads.some((t) => v[towards(g, k, t)].town)) continue;
        choices.push([e, v[mid].roads.some((t) => v[towards(g, mid, t)].town) ? score(k) : 30 + score(mid)]);
      }
    }
  }
  const pick = maxBy(choices, (x) => x[1]);
  const e = pick?.[0] || roads[0];
  return e ? { type: 'road', edges: [e] } : null;
}
function vRoad(g, i) {
  return g.vertices['-5,-7'].roads.find((e) => g.roads[e].ends.includes(i ? '-4,-8' : '-5,-5'));
}
function decide(g, p, opt) {
  const kind = opt.kind,
    bag = p.bag,
    used = (t) => p.used.includes(t),
    me = p.id;
  const siegePlan = kind === 'siege',
    rush = kind === 'rush' || siegePlan,
    magic = kind === 'magic',
    study = kind === 'study',
    ruins = kind === 'ruins',
    mix = kind === 'mix',
    guard = kind === 'guard',
    combat = ruins || mix || rush || guard;
  const ts = W.towns(g, p),
    home = g.vertices[p.home].town;
  const others = g.players.filter((o) => o !== p);
  const bc = W.buildingCounts(g, p);
  const option = [],
    cell = (i) => g.cells[i],
    pos = cell(p.pos);
  function add(priority, cmd, cost = {}) {
    if (cmd && !used(W.actionType(g, cmd))) option.push({ priority, cmd, cost });
  }
  const tower = W.maxTower(g, p);
  const spell = (n, key, index, enemy) => {
    if (opt.spells === false || tower < W.requiredTower[key][index]) return;
    const cost = W.spellCost(p, key, index);
    if (W.enough(p, cost) && !enemy?.effects.barrier)
      add(n, { type: 'spell', key, index, enemy: enemy?.id }, cost);
  };
  const studyBranch = (n, key) => {
    if (opt.tech !== false && p.tech[key] < 3) add(n, { type: 'research', key }, W.price(p, key));
  };
  const build = (n, item, count = 1) => {
    if (bc[item] >= count) return;
    const k = ts.find((k) => {
      const t = g.vertices[k].town;
      return t.build.length < t.level * 2 && !W.buildingProblem(g, k, item);
    });
    if (k) add(n, { type: 'building', item, key: k }, W.buildings[item].cost);
  };
  const capture = home.control !== me;
  const atHome = (o) => g.vertices[p.home].cells.includes(o.pos);
  const threat = !opt.passive && others.find((o) => atHome(o) || o.id === home.control);
  const reach = W.reach(g, p);
  const free = reach.filter((i) => !W.encounter(cell(i)) && !others.some((o) => o.pos === i));
  const move = (n, i) => {
    if (i != null) add(n, { type: 'move', index: i });
  };
  const march = (n, targets) => {
    const d = (i) => Math.min(...targets.map((j) => dist(cell(i), cell(j))));
    const i = maxBy(free, (j) => -d(j) + (bag[cell(j).type] < 3 ? 0.12 : 0));
    if (i != null && d(i) < d(p.pos)) move(n, i);
  };
  // Common response to an invading army, including attempts to retake the capital.
  if ((threat || guard) && others.length) {
    if (capture && !atHome(p)) march(220, g.vertices[p.home].cells);
    if (W.sieges(g, p).includes(p.home)) add(215, { type: 'siege', key: p.home });
    if (threat) {
      spell(232, 'white', 3);
      spell(231, 'red', 2);
      spell(230, 'dark', 2);
      spell(229, 'green', 2);
      spell(224, 'red', 1, threat);
      if (!p.tech.war) studyBranch(222, 'war');
      if (!capture) {
        build(217, 'wall', 2);
        spell(216, 'white', 2);
      }
      if (capture) {
        spell(221, 'dark', 0, threat);
        if (W.size(p) < 3 && p.ap > 1) {
          if (bag.food > W.supply(p) + 1)
            add(220, { type: 'recruit', index: 0, count: 1 }, W.recruitCost(p, 0));
          spell(219, 'white', 0);
        }
      }
    }
  }
  if (siegePlan) {
    spell(199, 'white', 3);
    spell(197, 'dark', 2);
    spell(196, 'green', 2);
    if (!p.tech.war) studyBranch(192, 'war');
    if (g.round === 1) build(187, 'barracks');
  }
  if (rush) {
    const enemy = maxBy(
      others.filter((o) => g.vertices[o.home].town.control !== me),
      (o) => -dist(pos, g.vertices[o.home]) - W.strength(o) / 100,
    );
    if (ts.length < 2 && opt.roads !== false) {
      const c = extension(g, p, opt);
      if (c) add(192, c, c.type === 'road' ? { wood: 1 } : W.villageCost(g, p));
    }
    if (!W.siegeReady(g, p)) {
      build(191, 'barracks');
      build(190, 'range');
      if (bc.range && bc.barracks && !p.army[2]) {
        if (!bag.ore) spell(189, 'blue', 0);
        add(188, { type: 'recruit', index: 2, count: 1 }, W.recruitCost(p, 2));
      }
    }
    const siege = W.sieges(g, p)[0];
    if (siege) {
      const o = g.players[g.vertices[siege].town.control];
      if (p.ap > 1) {
        spell(209, 'white', 3);
        spell(208, 'red', 2);
        spell(207, 'dark', 2);
        spell(206, 'green', 2);
        spell(205, 'dark', 0, o);
        spell(204, 'red', 1, o);
        if (!p.tech.war) studyBranch(203, 'war');
      }
      const m = W.matchup(g, p, o, siege);
      if (!siegePlan || m.attack.total + 20 >= m.defense.total) add(202, { type: 'siege', key: siege });
      else {
        studyBranch(169, 'war');
        build(168, 'market');
        if (bag.ore < 2) spell(163, 'blue', 0);
      }
    } else if (enemy) {
      const goals = g.vertices[enemy.home].cells;
      if (!siegePlan && p.ap > 1 && !used('move') && !free.some((i) => goals.includes(i)))
        spell(182, 'blue', 1);
      if (!siegePlan || p.ap === 2 || !free.some((i) => goals.includes(i))) march(180, goals);
      if (!free.length && reach.includes(enemy.pos)) move(175, enemy.pos);
    }
    if (!enemy && capture === false) build(168, 'wall');
  }
  if (combat || threat) {
    const haste = rush || ruins;
    if (bc.barracks && (!guard || threat || W.size(p) < 5)) {
      build(141, 'range');
      if (ts.length >= 2) build(132, 'forge');
      if (bc.forge && home.level >= 2) build(130, 'stable');
      if (bc.range && (W.size(p) < 12 || threat)) {
        const recruitment = W.recruitment(g, p);
        for (const index of [3, 4, 2]) {
          if (recruitment[index].limit && (index !== 2 || p.army[2] < 4))
            add(index === 2 ? 136 : 149, { type: 'recruit', index, count: 1 }, W.recruitCost(p, index));
        }
      }
      if (!bag.ore && (p.army[2] < 2 || bc.stable)) spell(135, 'blue', 0);
    }
    spell(174, 'white', 3);
    spell(173, 'dark', 2);
    spell(172, 'green', 2);
    if (!p.tech.war) studyBranch(haste ? 167 : 119, 'war');
    if (guard) build(158, 'wall');
    if (!p.tech.war && !bag.gold && bag.food > 2) build(109, 'market');
    build(haste ? 140 : 112, 'barracks');
    if (p.tech.war === 1 && W.size(p) >= 5) studyBranch(131, 'war');
    if (p.tech.war === 2 && rush) studyBranch(138, 'war');
    if (!used('recruit') && W.size(p) < (haste || threat ? 10 : 5)) {
      if (bc.barracks && bag.ore && W.size(p) < 5)
        add(haste ? 134 : 91, { type: 'recruit', index: 1, count: 1 }, W.recruitCost(p, 1));
      if (bag.food > W.supply(p) + 1)
        add(haste ? 128 : 85, { type: 'recruit', index: 0, count: 1 }, W.recruitCost(p, 0));
    }
    if (!used('attack') && (ruins || mix)) {
      const possible = g.cells.filter(
        (c) =>
          W.encounter(c) &&
          !W.expeditionNeeds(p.army, W.encounter(c).rank, g.round).length &&
          !others.some((o) => o.pos === c.id),
      );
      const strength = (c) => {
        const site = W.encounter(c),
          m = W.matchup(g, p, site);
        return m.attack.total - m.defense.total;
      };
      const target = maxBy(possible, (c) => {
        const d = strength(c);
        return (
          2 * W.encounter(c).fame -
          2 * dist(pos, c) -
          Math.max(0, 20 - d) / 4 +
          (reach.includes(c.id) ? 10 : 0)
        );
      });
      if (target) {
        const d = strength(target);
        if (reach.includes(target.id)) {
          if (d < 15 && p.ap > 1) spell(177, 'red', 2);
          if (d >= -15 || (ruins && d >= -35)) move(d >= 0 ? 166 : 126, target.id);
        } else if (d >= -50 && !used('move')) march(ruins ? 147 : 111, [target.id]);
      }
    }
  }
  spell(magic ? 178 : 156, 'white', 4);
  spell(magic ? 177 : 155, 'green', 4);
  if (bag.food <= W.supply(p)) spell(144, 'green', 0);
  if (bag.wood < 2 && !magic) spell(127, 'green', 1);
  if (study) {
    studyBranch(160, 'economy');
    studyBranch(150, 'magic');
    studyBranch(145, 'war');
    if (bag.ore < 2) spell(153, 'blue', 0);
    build(147, 'forge');
  }
  if (magic) {
    build(162, 'tower');
    if (tower === 3) build(127, 'tower', 3);
    if (bc.tower >= 1 && p.tech.magic < 3 && bag.gold >= 4) studyBranch(114, 'magic');
  }
  if (bc.tower && !used('building')) {
    const k = maxBy(ts, (k) => W.towerLevel(g.vertices[k].town));
    const plan = W.towerPlan(g, p, k);
    if (plan && !plan.missing.length) add(magic ? 174 : 110, { type: 'tower', key: k }, plan.cost);
  }
  if (!combat && !study && !p.tech.economy && kind !== 'build') studyBranch(99, 'economy');
  if (!rush) build(study ? 170 : magic ? 168 : 121, 'market');
  if (guard && p.tech.war < 3) studyBranch(110, 'war');
  if (!rush && !ruins && !bc.tavern && others.length && !p.xp) build(97, 'tavern');
  if (!combat && others.length && W.size(p) <= 3 && bag.food >= 3)
    add(102, { type: 'recruit', index: 0, count: 1 }, W.recruitCost(p, 0));
  if (!rush && !ruins && !study && !magic && !bc.quarry && home.level >= 2) build(93, 'quarry');
  if (!rush && !ruins && !study && !magic && !bc.mill && home.level >= 2) build(92, 'mill');
  if (opt.upgrades !== false) {
    for (const k of ts) {
      const t = g.vertices[k].town;
      if (t.level < 3)
        add(
          t.level === 1 ? (k === p.home ? 143 : 117) : magic && k === p.home && ts.length >= 3 ? 159 : 104,
          { type: 'upgrade', key: k },
          W.costs[t.level + 1],
        );
    }
  }
  if (opt.roads !== false && !used('road') && !used('village')) {
    const c =
      opt.fixed && W.roadCount(g, p) < 2
        ? { type: 'road', edges: [vRoad(g, W.roadCount(g, p))] }
        : extension(g, p, opt);
    if (c)
      add(
        ts.length < 3 && !rush ? (c.type === 'village' ? 171 : 150) : c.type === 'village' ? 120 : 108,
        c,
        c.type === 'village' ? W.villageCost(g, p) : { wood: 1 },
      );
  } else if (opt.roads !== false && used('road') && !used('village')) {
    const key = W.sites(g, p)[0];
    if (key) add(171, { type: 'village', key }, W.villageCost(g, p));
  }
  if (ts.length >= 3 || study || magic) {
    for (const key of ['economy', 'war', 'magic']) studyBranch(61, key);
    if (bag.ore < 2) spell(67, 'blue', 0);
    if (!rush) build(68, 'tower', 2);
  }
  option.sort((a, b) => b.priority - a.priority);
  // Free harvest and market trades first cover the next action, then replenish stock.
  const goal = option.find((x) => x.priority >= 90 && x.cmd.type !== 'spell')?.cost || {};
  if (!used('harvest')) {
    const h = W.harvests(g, p);
    const cap = W.capacity(g, p);
    const key = maxBy(
      Object.keys(h),
      (k) =>
        (bag[k] < (goal[k] || 0) ? 30 : 0) +
        (k === 'food' && bag.food < W.supply(p) ? 25 : 0) +
        (bag[k] >= (k in W.goods ? cap.goods : cap.mana) ? -20 : 0) +
        (tower === 3 && (k === 'white' || k === 'green') ? (magic ? 10 : 2) : 0) +
        (h[k].total *
          ({ food: bag.food < 3 ? 2 : 0.6, wood: 1.55, stone: 1.4, gold: 1.5, ore: study ? 1.6 : 0.7 }[k] ||
            0.55)) /
          (1 + bag[k] / 4),
    );
    return { type: 'harvest', key };
  }
  if (!used('trade')) {
    const reserve = { wood: 2, stone: 2, food: W.supply(p) + 1, ore: study ? 2 : 0, gold: 1, ...goal };
    reserve.food = Math.max(reserve.food, W.supply(p));
    const rate = W.marketTerms(bc.market).rate;
    const amount = (k) => bag[k] - (reserve[k] || 0);
    const want = bag.food < W.supply(p) ? 'food' : needs(goal, bag).find((k) => k in W.goods);
    const give = maxBy(
      keys.filter((k) => k !== want),
      amount,
    );
    if (want && amount(give) >= rate) return { type: 'trade', partner: 'market', give, take: want };
  }
  return option.find((x) => W.enough(p, x.cost))?.cmd || { type: 'pass' };
}
const preferred = {
  wood: 3,
  stone: 3,
  food: 1.6,
  gold: 4,
  ore: 3.5,
  white: 1.7,
  green: 1.3,
  red: 0.5,
  dark: 0.5,
  blue: 0.5,
};
function run(seed, styles, races, opts = {}) {
  const n = styles.length;
  const board = W.map(n, rng(seed * 3019));
  if (opts.edit) opts.edit(board);
  const g = W.create(
    styles.map((name, i) => ({ name, race: races[i] })),
    board,
    W.target,
    !!opts.bonus,
  );
  const bots = styles.map((kind, i) => ({ kind, weights: preferred, ...opts, ...opts.seats?.[i] }));
  const trace = [],
    stats = styles.map(() => ({}));
  const first = [],
    expeditions = {};
  let actions = 0;
  while (!g.win && g.round <= (opts.limit || 45)) {
    const i = g.active,
      p = g.players[i],
      r = g.round;
    const cmd = decide(g, p, bots[i]);
    const attack = W.actionType(g, cmd) === 'attack';
    const combat = rng((opts.diceSeed || seed) * 9013 + r * 977 + i * 43);
    const dice = rng((opts.diceSeed || seed) * 44381 + r * 157);
    // Combat consumes two dice and one upset draw. The production draws
    // use a separate stream so quiet turns see the same weather.
    let diceLeft = attack ? 3 : 0;
    const site = cmd.type === 'move' && W.encounter(g.cells[cmd.index]);
    const msg = W.act(g, cmd, () => (diceLeft-- > 0 ? combat() : dice()));
    if (site && g.cells[cmd.index].cleared) expeditions[site.rank] ??= r;
    g.handoff = null;
    const key = cmd.type === 'spell' ? W.spells[cmd.key][cmd.index][0] : cmd.item || cmd.type;
    const t = stats[i];
    t[key] = (t[key] || 0) + 1;
    if (cmd.type === 'village' && !first[i]) first[i] = cmd.key;
    if (opts.trace) trace.push([r, i, msg]);
    if (++actions > n * (opts.limit || 45) * 5) throw Error('too many actions');
  }
  if (g.win && g.round < W.firstVictory) throw Error('Sieg vor der Mindestdauer');
  const scores = W.scores(g);
  return {
    seed,
    styles,
    races,
    round: g.win ? g.round : null,
    win: g.win?.id ?? -1,
    reason: g.win?.reason || '-',
    score: scores.map((s) => s.total),
    parts: scores.map((s) => s.parts),
    stats,
    first,
    expeditions,
    trace,
  };
}
module.exports = { run, strategies, rng, preferred };

// A duel series visits both seats. The 14 four-player groups put every pair
// together equally often. Rotate each lineup so every style visits each seat.
function matches(mode, n) {
  const games = [];
  for (let t = 0; t < n; t++) {
    const race = t % 5,
      offset = 1 + (Math.floor(t / 5) % 4);
    if (mode === 'duel') {
      for (const [i, a] of strategies.entries())
        for (const b of strategies.slice(i + 1)) {
          for (const lineup of [
            [a, b],
            [b, a],
          ])
            games.push(run(501 + t, lineup, [race, (race + offset) % 5]));
        }
    } else {
      for (let mask = 1; mask < 8; mask++)
        for (let bit = 0; bit < 2; bit++) {
          const group = strategies.filter(
            (_, i) => ((i & mask).toString(2).split('1').length - 1) % 2 === bit,
          );
          for (let i = 0; i < 4; i++)
            games.push(
              run(
                701 + t,
                group.map((_, j) => group[(i + j) % 4]),
                [0, 1, 2, 3].map((j) => (race + j * offset) % 5),
              ),
            );
        }
    }
  }
  console.log(mode, games.length, 'ohne Sieger', games.filter((x) => !x.round).length);
  console.table(
    strategies.map((style) => ({
      style,
      ...roundStats(games.filter((x) => x.styles[x.win] === style).map((x) => x.round)),
    })),
  );
  console.table(
    ['Ruhmessieg', 'Militärsieg'].map((reason) => ({
      reason,
      ...roundStats(games.filter((g) => g.reason === reason).map((g) => g.round)),
    })),
  );
  console.table(
    Object.keys(W.trials).map((rank) => ({ rank, ...roundStats(games.map((x) => x.expeditions[rank])) })),
  );
}
function roundStats(values) {
  const rounds = values.filter(Boolean).sort((a, b) => a - b);
  if (!rounds.length) return { count: 0, first: null, median: null };
  const mid = Math.floor(rounds.length / 2);
  return {
    count: rounds.length,
    first: rounds[0],
    median: rounds.length % 2 ? rounds[mid] : (rounds[mid - 1] + rounds[mid]) / 2,
  };
}
function solo(n) {
  const rows = [];
  for (const style of strategies.slice(0, 5)) {
    for (const [variant, options] of Object.entries({
      normal: {},
      bonus: { bonus: true },
      noRoads: { roads: false },
      noCities: { upgrades: false },
    })) {
      const games = Array.from({ length: n }, (_, t) => run(41 + t, [style], [t % 5], options));
      rows.push({
        style,
        variant,
        ...roundStats(games.map((g) => g.round)),
        meanScore: sum(games.map((g) => g.score[0])) / n,
      });
    }
  }
  console.table(rows);
}
// Change just one new hex at the first village, with identical roads and roll 8.
// Keep the capital, dice streams and all other tiles unchanged for each seed.
function biome(n) {
  const rows = [];
  for (const style of ['build', 'magic', 'ruins']) {
    for (const type of Object.keys(W.resources)) {
      const games = Array.from({ length: n }, (_, t) =>
        run(1001 + t, [style], [t % 5], {
          fixed: true,
          edit(board) {
            const home = board.vertices[board.homes[0]].cells;
            const id = board.vertices['-4,-8'].cells.find((i) => !home.includes(i));
            Object.assign(board.cells[id], { type, roll: 8, rank: undefined });
          },
        }),
      );
      if (games.some((g) => g.first[0] !== '-4,-8')) throw Error('Abweichender Ausbau');
      rows.push({
        style,
        type,
        ...roundStats(games.map((g) => g.round)),
        meanScore: sum(games.map((g) => g.score[0])) / n,
      });
    }
  }
  console.table(rows);
}
if (require.main === module) {
  const mode = process.argv[2] || 'duel',
    n = Number(process.argv[3] || 5);
  if (!Number.isSafeInteger(n) || n < 1) throw Error('Expected a positive number of seeds');
  if (mode === 'duel' || mode === 'four') matches(mode, n);
  else if (mode === 'biome') biome(n);
  else if (mode === 'solo') solo(n);
  else throw Error('Usage: node scripts/balance.js [duel|four|solo|biome] [seeds]');
}
