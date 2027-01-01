// Learn the numbers of the computer players from games between them, on all kinds of maps.
// node scripts/learn.js priorities | evaluation [--games 4000] [--rounds 5] [--threads 8] [--from 0]
'use strict';
const { availableParallelism } = require('node:os');
const W = require('../src/game/game.js');
const Atlas = require('../src/game/atlas.js');
const Computer = require('../src/ai/computer.js');
const { priorities, margins } = require('../src/ai/strategy.js');
const { features, weights } = require('../src/ai/search.js');
const { rng } = require('./random.js');
const { runAll, serve, isMainThread } = require('./parallel.js');

// A mix of every map type, number of players and length. The same seed gives the same game.
function setup(seed) {
  const random = rng(seed * 7 + 13);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const players = pick([2, 3, 4, 4, 5, 6]);
  const races = [0, 1, 2, 3, 4]
    .map((race) => [random(), race])
    .sort((a, b) => a[0] - b[0])
    .map(([, race]) => race);
  const code = Atlas.label(pick(Atlas.examples).options, 1 + (seed % Atlas.lastNumber));
  const seats = Array.from({ length: players }, (_, i) => ({
    name: 'Reich ' + (i + 1),
    race: races[i % 5],
    computer: i ? 'expert' : null,
  }));
  const g = W.create(seats, Atlas.create(code, players).board, pick([24, 36, 48]), false, rng(seed * 3017));
  g.players[0].computer = 'expert';
  return { g, random, dice: rng(seed * 44381 + 7) };
}

// How far one experiment moves a number. Bigger numbers can take bigger steps.
const tables = { priorities, margins };
const knobs = Object.entries(tables).flatMap(([table, values]) =>
  Object.keys(values).map((key) => ({
    table,
    key,
    step: table === 'margins' ? 8 : Math.min(20, Math.max(3, Math.abs(values[key]) / 2)),
  })),
);
const read = () => knobs.map(({ table, key }) => tables[table][key]);
const write = (values) => knobs.forEach(({ table, key }, i) => (tables[table][key] = values[i]));

// Every seat plays with its own variation: each number is a step higher or lower.
function vary({ seed, base }) {
  const { g, random, dice } = setup(seed);
  const signs = g.players.map(() => knobs.map(() => (random() < 0.5 ? -1 : 1)));
  const seats = signs.map((list) => list.map((sign, i) => base[i] + sign * knobs[i].step));
  while (!g.win && g.round <= g.target * 4) {
    write(seats[g.active]);
    W.act(g, Computer.choose(g, dice), dice);
    g.handoff = null;
  }
  return { signs, win: g.win?.id };
}
async function learnPriorities({ games, rounds, threads, from }) {
  let values = read();
  const start = values;
  for (let round = 0; round < rounds; round++) {
    const base = values;
    const jobs = Array.from({ length: games }, (_, i) => ({
      task: 'vary',
      seed: from + round * games + i,
      base,
    }));
    const results = await runAll(__filename, jobs, { threads });
    const moved = [];
    values = values.map((value, i) => {
      let effect = 0,
        variance = 0;
      for (const { signs, win } of results)
        signs.forEach((list, seat) => {
          const gain = Number(win === seat) * signs.length - 1;
          effect += gain * list[i];
          variance += gain ** 2;
        });
      // Ignore what chance explains and move further the clearer the effect is.
      const z = effect / Math.sqrt(variance);
      if (Math.abs(z) < 1) return value;
      if (Math.abs(z) > 2.5) moved.push(`${knobs[i].key} ${z > 0 ? '+' : '−'}`);
      const size = Math.max(-1.5, Math.min(1.5, 0.35 * z * (1 - 1 / z ** 2)));
      return value + size * knobs[i].step;
    });
    console.log(`Runde ${round + 1} von ${rounds} · deutlich: ${moved.join(', ') || 'nichts'}`);
  }
  console.table(
    Object.fromEntries(
      knobs.map(({ key, table }, i) => [
        table === 'margins' ? 'margins.' + key : key,
        { bisher: start[i], gelernt: Math.round(values[i]) },
      ]),
    ),
  );
}

// Positions of every third round. Some realms overlook options, so the positions differ more.
function observe({ seed }) {
  const { g, random, dice } = setup(seed);
  for (const p of g.players) p.computer = random() < 0.5 ? 'expert' : 'hard';
  const positions = [];
  let last = 0;
  while (!g.win && g.round <= g.target * 4) {
    if (!g.setup && g.round !== last && (last = g.round) % 3 === 1) {
      const totals = W.totals(g);
      positions.push({
        progress: Math.min(1, Math.max(...g.players.map((p) => totals[p.id] + p.dominion)) / g.target),
        realms: g.players.map((p) => features(g, p, totals[p.id])),
      });
    }
    W.act(g, Computer.choose(g, dice), dice);
    g.handoff = null;
  }
  return { positions, win: g.win?.id };
}
async function learnEvaluation({ games, threads, from }) {
  const jobs = Array.from({ length: games }, (_, i) => ({ task: 'observe', seed: from + i }));
  const results = (await runAll(__filename, jobs, { threads })).filter((x) => x.win !== undefined);
  const rows = (list) => list.flatMap(({ positions, win }) => positions.map((x) => ({ ...x, win })));
  // Every fifth game only checks the result.
  const train = rows(results.filter((_, i) => i % 5)),
    check = rows(results.filter((_, i) => i % 5 === 0));
  const size = weights.early.length;
  const all = train.flatMap((x) => x.realms);
  const spread = weights.early.map((_, k) => {
    const mean = all.reduce((n, f) => n + f[k], 0) / all.length;
    return Math.sqrt(all.reduce((n, f) => n + (f[k] - mean) ** 2, 0) / all.length) || 1;
  });
  const odds = (w, { progress, realms }) => {
    const scores = realms.map((f) =>
      f.reduce((n, x, k) => n + x * (w[k] * (1 - progress) + w[size + k] * progress), 0),
    );
    const top = Math.max(...scores);
    const raw = scores.map((n) => Math.exp(n - top));
    const total = raw.reduce((a, b) => a + b, 0);
    return raw.map((n) => n / total);
  };
  const error = (w) =>
    check.reduce((n, x) => n - Math.log(Math.max(1e-9, odds(w, x)[x.win])), 0) / check.length;
  // Logistic regression of the winner with the Adam method.
  const w = Array(2 * size).fill(0),
    mean = [...w],
    square = [...w];
  const random = rng(5),
    batch = 64,
    steps = Math.ceil((12 * train.length) / batch);
  for (let step = 1; step <= steps; step++) {
    const gradient = w.map(() => 0);
    for (let n = 0; n < batch; n++) {
      const x = train[Math.floor(random() * train.length)];
      const chance = odds(w, x);
      x.realms.forEach((f, seat) => {
        const miss = (chance[seat] - Number(seat === x.win)) / batch;
        f.forEach((value, k) => {
          gradient[k] += miss * value * (1 - x.progress);
          gradient[size + k] += miss * value * x.progress;
        });
      });
    }
    w.forEach((value, k) => {
      const scale = spread[k % size];
      const slope = gradient[k] / scale + 0.002 * value * scale;
      mean[k] = 0.9 * mean[k] + 0.1 * slope;
      square[k] = 0.99 * square[k] + 0.01 * slope ** 2;
      const pace = (0.02 * (1 - step / steps)) / scale;
      w[k] -= (pace * (mean[k] / (1 - 0.9 ** step))) / (Math.sqrt(square[k] / (1 - 0.99 ** step)) + 1e-8);
    });
  }
  const before = error([...weights.early, ...weights.late]),
    after = error(w);
  console.log(`${train.length} Stellungen · Fehler bisher ${before.toFixed(3)}, gelernt ${after.toFixed(3)}`);
  const line = (list) => '[' + list.map((n) => Number(n.toFixed(2)) + 0).join(', ') + ']';
  console.log(`early: ${line(w.slice(0, size))},\nlate: ${line(w.slice(size))},`);
}

const tasks = { vary, observe },
  lessons = { priorities: learnPriorities, evaluation: learnEvaluation };
async function main([lesson, ...args]) {
  const option = (name, fallback) => {
    const i = args.indexOf('--' + name);
    return i < 0 ? fallback : Number(args[i + 1]);
  };
  const options = {
    games: option('games', 4000),
    rounds: option('rounds', 5),
    threads: option('threads', availableParallelism()),
    from: option('from', 0),
  };
  if (!lessons[lesson] || !Object.values(options).every((n) => Number.isInteger(n) && n >= 0))
    throw Error(
      'Usage: node scripts/learn.js priorities|evaluation [--games 4000] [--rounds 5] [--threads 8] [--from 0]',
    );
  const start = Date.now();
  await lessons[lesson](options);
  console.log(`Fertig nach ${((Date.now() - start) / 60000).toFixed(1)} min.`);
}

if (!isMainThread) serve((job) => tasks[job.task](job));
else main(process.argv.slice(2));
