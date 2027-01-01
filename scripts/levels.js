// Compare the difficulties and, within them, the races. Run with Node 24, from the checkout.
'use strict';
const { availableParallelism } = require('node:os');
const W = require('../src/game/game.js');
const Computer = require('../src/ai/computer.js');
const { settings } = require('../src/ai/search.js');
const { rng } = require('./random.js');
const { runAll, serve, isMainThread } = require('./parallel.js');

// The first seat plays the level, everyone else plays the rivals' level. Each map is played once per
// race of the first seat, and the other races take turns beside it.
function lineup(first, turn, players) {
  return Array.from({ length: players }, (_, i) =>
    i && i < 5 ? (first + 1 + ((i - 1 + turn) % 4)) % 5 : first,
  );
}
function play({ level, rivals, index, players, target, from, search }) {
  Object.assign(settings, search);
  const map = from + Math.floor(index / 5),
    seed = 7000 + map;
  const races = lineup(index % 5, map, players);
  const opening = rng(seed * 3017),
    dice = rng(seed * 44381 + 7);
  const seats = races.map((race, i) => ({ name: 'Reich ' + (i + 1), race, computer: i ? rivals : null }));
  const g = W.create(seats, W.map(players, rng(seed * 3019)), target, false, opening);
  g.players[0].computer = level;
  while (!g.win && g.round <= target * 4) {
    W.act(g, Computer.choose(g, dice), dice);
    g.handoff = null;
  }
  const glory = W.totals(g);
  const tested = races.map((race, i) => ({ race, won: g.win?.id === i, glory: glory[i] }));
  return {
    round: g.round,
    reason: g.win?.reason,
    seats: level === rivals ? tested : tested.slice(0, 1),
  };
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
function report({ level, rivals, players, target }, results) {
  const games = results.filter(Boolean);
  if (!games.length) return;
  const title = (key) => W.difficulties[key];
  console.log(
    `\n${title(level)} gegen ${level === rivals ? 'sich selbst' : title(rivals)} · ${players} Spieler · Ziel ${target} · ${games.length} Partien` +
      ` · Ø Runde ${mean(games.map((x) => x.round)).toFixed(0)}` +
      ` · Militärsiege ${(100 * mean(games.map((x) => Number(x.reason === 'Militärsieg')))).toFixed(0)} %` +
      ` · ohne Sieger ${games.filter((x) => !x.reason).length}`,
  );
  const seats = games.flatMap((x) => x.seats);
  const row = (name, list) => {
    const rate = mean(list.map((x) => Number(x.won)));
    return {
      Volk: name,
      Plätze: list.length,
      'Siege %': +(100 * rate).toFixed(1),
      '± %': +(196 * Math.sqrt((rate * (1 - rate)) / list.length)).toFixed(1),
      'Fairer Anteil ×': +(rate * players).toFixed(2),
      'Ø Ruhm': +mean(list.map((x) => x.glory)).toFixed(1),
    };
  };
  const races = W.races.map((race, id) => [race.name, seats.filter((x) => x.race === id)]);
  console.table([
    ...races.filter(([, list]) => list.length).map(([name, list]) => row(name, list)),
    row('Alle', seats),
  ]);
}

// Searching takes about a thousand times as long as any other decision, so weigh the games by it.
const weight = ({ level, rivals, players }) =>
  1 + 300 * (Number(level === 'extreme') + (players - 1) * Number(rivals === 'extreme'));
const clock = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`
    : `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')} min`;
};

async function main(args) {
  const option = (name, fallback) => {
    const i = args.indexOf('--' + name);
    return i < 0 ? fallback : args.splice(i, 2)[1];
  };
  const threads = Number(option('threads', availableParallelism()));
  const players = Number(option('players', 4)),
    target = Number(option('target', W.target));
  // Parts of a long series start at different maps: 100 games use 20 of them.
  const from = Number(option('from', 0));
  // Settings of the look-ahead: the strategy it plays forward with and the number and length of its samples.
  const search = {
    policy: option('policy', settings.policy),
    playouts: Number(option('playouts', settings.playouts)),
    depth: Number(option('depth', settings.depth)),
    caution: Number(option('caution', settings.caution)),
  };
  const series = args.map((text) => {
    const [level, rivals, games] = text.split(':');
    if (!W.difficulties[level] || !W.difficulties[rivals] || !(games > 0))
      throw Error(
        'Usage: node scripts/levels.js level:rivals:games … [--players 4] [--target 24] [--threads 8] [--from 0] [--policy hard] [--playouts 48]',
      );
    return { level, rivals, games: Math.ceil(games / 5) * 5, players, target, results: [] };
  });
  const jobs = series.flatMap((s) =>
    Array.from({ length: s.games }, (_, index) => ({ series: series.indexOf(s), index, search, ...pick(s) })),
  );
  function pick({ level, rivals }) {
    return { level, rivals, players, target, from };
  }
  const total = jobs.reduce((n, job) => n + weight(job), 0);
  const start = Date.now();
  let done = 0,
    finished = 0;
  console.log(
    `Version ${W.version} · ${jobs.length} Partien auf ${threads} Threads · Extrem rechnet mit ${W.difficulties[search.policy]} voraus · Abbruch mit Strg+C zeigt den Zwischenstand`,
  );

  function progress() {
    const share = done / total,
      elapsed = (Date.now() - start) / 1000;
    const bar = '█'.repeat(Math.round(share * 16)).padEnd(16, '░');
    const left = share ? (elapsed / share) * (1 - share) : 0;
    const end = new Date(Date.now() + left * 1000).toLocaleTimeString('de-DE', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const estimate = share ? `noch ${clock(left)}, fertig ${end}` : 'Restzeit folgt';
    return `${bar} ${(share * 100).toFixed(0)} % · ${estimate} · ${finished}/${jobs.length} · läuft ${clock(elapsed)}`;
  }
  const live = process.stdout.isTTY;
  const clear = () => live && process.stdout.write('\r\x1b[2K');
  const show = () =>
    live
      ? process.stdout.write('\r\x1b[2K' + progress().slice(0, process.stdout.columns - 1))
      : console.log(progress());
  const timer = setInterval(show, live ? 1000 : 30000);
  show();
  process.on('SIGINT', () => {
    clear();
    console.log('\nAbgebrochen. Zwischenstand:');
    for (const s of series) if (s.results.filter(Boolean).length < s.games) report(s, s.results);
    process.exit(130);
  });
  await runAll(__filename, jobs, {
    threads,
    onResult(result, i) {
      const s = series[jobs[i].series];
      s.results[jobs[i].index] = result;
      done += weight(jobs[i]);
      finished++;
      if (s.results.filter(Boolean).length < s.games) return;
      clear();
      report(s, s.results);
    },
  });
  clearInterval(timer);
  clear();
  console.log(`\nFertig nach ${clock((Date.now() - start) / 1000)}.`);
}

if (!isMainThread) serve(play);
else if (require.main === module) main(process.argv.slice(2));
module.exports = { play };
