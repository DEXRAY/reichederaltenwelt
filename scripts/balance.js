// Run with Node 24, from the checkout. All moves go through the public engine.
'use strict';
const { runAll, serve, isMainThread } = require('./parallel.js');
const W = require('../src/game/game.js');
const { rng } = require('./random.js');
const { boardFor, mapName, mapOption } = require('./maps.js');
const { preferred, placement } = require('../src/ai/evaluation.js');
const { strategies, decide } = require('./strategies.js');
const sum = (a) => a.reduce((x, y) => x + y, 0);
const raceCount = W.races.length;
const roundLimit = 45;

function run(seed, styles, races, opts = {}) {
  const n = styles.length;
  const board = boardFor(opts.map, n, seed);
  const opening = rng(seed * 3017);
  const g = W.create(
    styles.map((name, i) => ({ name, race: races[i] })),
    board,
    W.target,
    !!opts.bonus,
    opening,
  );
  while (g.setup) W.act(g, placement(g, opening), opening);
  if (opts.field) replaceField(g, seed, opts.field);
  const bots = styles.map((kind, i) => ({ kind, weights: preferred, ...opts, ...opts.seats?.[i] }));
  const trace = [],
    stats = styles.map(() => ({}));
  const first = [],
    expeditions = {};
  let actions = 0;
  while (!g.win && g.round <= (opts.limit ?? roundLimit)) {
    const i = g.active,
      p = g.players[i],
      r = g.round;
    const cmd = decide(g, p, bots[i]);
    const attack = W.actionType(g, cmd) === 'attack';
    const combat = rng((opts.diceSeed || seed) * 9013 + r * 977 + i * 43);
    const dice = rng((opts.diceSeed || seed) * 44381 + r * 157);
    // Combat and the new terrain draw share a stream. Production starts after the round advances.
    const site = cmd.type === 'move' && W.encounter(g.cells[cmd.index]);
    const msg = W.act(g, cmd, () => (attack && g.round === r ? combat() : dice()));
    if (site && !W.encounter(g.cells[cmd.index])) expeditions[site.rank] ??= r;
    g.handoff = null;
    const key = cmd.type === 'spell' ? W.spells[cmd.key][cmd.index][0] : cmd.item || cmd.type;
    const t = stats[i];
    t[key] = (t[key] || 0) + 1;
    if (cmd.type === 'village' && !first[i]) first[i] = cmd.key;
    if (opts.trace) trace.push([r, i, msg]);
    if (++actions > n * (opts.limit ?? roundLimit) * 5) throw Error('too many actions');
  }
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
module.exports = { run, strategies };

// A duel series visits both seats. The 14 four-player groups put every pair
// together equally often. Rotate each lineup so every style visits each seat.
async function matches(mode, n, map) {
  const jobs = [];
  for (let t = 0; t < n; t++) {
    const race = t % raceCount,
      offset = 1 + (Math.floor(t / raceCount) % (raceCount - 1));
    if (mode === 'duel') {
      for (const [i, a] of strategies.entries())
        for (const b of strategies.slice(i + 1)) {
          for (const lineup of [
            [a, b],
            [b, a],
          ])
            jobs.push([501 + t, lineup, [race, (race + offset) % raceCount], { map }]);
        }
    } else {
      for (let mask = 1; mask < 8; mask++)
        for (let bit = 0; bit < 2; bit++) {
          const group = strategies.filter(
            (_, i) => ((i & mask).toString(2).split('1').length - 1) % 2 === bit,
          );
          for (let i = 0; i < 4; i++)
            jobs.push([
              701 + t,
              group.map((_, j) => group[(i + j) % 4]),
              [0, 1, 2, 3].map((j) => (race + j * offset) % raceCount),
              { map },
            ]);
        }
    }
  }
  const games = await runAll(__filename, jobs);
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
    Object.keys(W.expeditions).map((rank) => ({
      rank,
      ...roundStats(games.map((x) => x.expeditions[rank])),
    })),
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
async function solo(n, map) {
  const jobs = [],
    groups = [];
  for (const style of strategies.slice(0, 5)) {
    for (const [variant, options] of Object.entries({
      normal: {},
      bonus: { bonus: true },
      noRoads: { roads: false },
      noCities: { upgrades: false },
    })) {
      groups.push({ style, variant });
      for (let t = 0; t < n; t++) jobs.push([41 + t, [style], [t % raceCount], { ...options, map }]);
    }
  }
  await compare(groups, jobs, n);
}
// Each group owns the next n games of the list.
async function compare(groups, jobs, n) {
  const results = await runAll(__filename, jobs);
  console.table(
    groups.map((group, i) => {
      const games = results.slice(i * n, (i + 1) * n);
      return {
        ...group,
        ...roundStats(games.map((g) => g.round)),
        meanScore: sum(games.map((g) => g.score[0])) / n,
      };
    }),
  );
}
// Change just one new hex at the second starting village, with identical roads and roll 8.
// Keep the capital, dice streams and all other tiles unchanged for each seed.
function replaceField(g, seed, type) {
  const p = g.players[0],
    home = g.vertices[p.home].cells;
  const key = W.towns(g, p).find((k) => k !== p.home);
  const id = g.vertices[key].cells.find((i) => !home.includes(i) && g.cells[i].roll);
  if (id == null) throw new Error(`Seed ${seed} hat kein eigenes Produktionsfeld am zweiten Dorf.`);
  Object.assign(g.cells[id], { type, roll: 8 });
}
async function biome(n, map) {
  const jobs = [],
    groups = [];
  for (const style of ['build', 'magic', 'ruins']) {
    for (const type of [...Object.keys(W.goods), 'mana']) {
      groups.push({ style, type });
      for (let t = 0; t < n; t++) jobs.push([1001 + t, [style], [t % raceCount], { field: type, map }]);
    }
  }
  await compare(groups, jobs, n);
}
if (!isMainThread) {
  serve((job) => run(...job));
} else if (require.main === module) {
  const args = process.argv.slice(2),
    map = mapOption(args);
  const mode = args[0] || 'duel',
    n = Number(args[1] || 5);
  if (!Number.isSafeInteger(n) || n < 1) throw Error('Expected a positive number of seeds');
  console.log(
    `Version ${W.version} · ${mode} · ${mapName(map)} · ${n} Seeds · Ziel ${W.target} Ruhm · Limit ${roundLimit} Runden`,
  );
  if (mode === 'duel' || mode === 'four') matches(mode, n, map);
  else if (mode === 'biome') biome(n, map);
  else if (mode === 'solo') solo(n, map);
  else throw Error('Usage: node scripts/balance.js [duel|four|solo|biome] [seeds] [--map CODE]');
}
