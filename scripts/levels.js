// Compare the difficulties and, within them, the races, in one mode or across lengths and numbers of players.
// Run with Node 24, from the checkout.
'use strict';
const { availableParallelism } = require('node:os');
const W = require('../src/game/game.js');
const Computer = require('../src/ai/computer.js');
const { settings } = require('../src/ai/search.js');
const { rng } = require('./random.js');
const { boardFor, mapName, mapOption } = require('./maps.js');
const { runAll, serve, isMainThread } = require('./parallel.js');

// The first seat plays the level, everyone else plays the rivals' level. Each map is played once per
// race of the first seat, and the other races take turns beside it.
function lineup(first, turn, players) {
  return Array.from({ length: players }, (_, i) =>
    i && i < 5 ? (first + 1 + ((i - 1 + turn) % 4)) % 5 : first,
  );
}
function play({ level, rivals, index, players, target, from, search, code }) {
  Object.assign(settings, search);
  const map = from + Math.floor(index / 5),
    seed = 7000 + map;
  const races = lineup(index % 5, map, players);
  const opening = rng(seed * 3017),
    dice = rng(seed * 44381 + 7);
  const seats = races.map((race, i) => ({ name: 'Reich ' + (i + 1), race, computer: i ? rivals : null }));
  const g = W.create(seats, boardFor(code, players, seed), target, false, opening);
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
function report({ level, rivals, players, target, code }, results) {
  const games = results.filter(Boolean);
  if (!games.length) return;
  const title = (key) => W.difficulties[key];
  console.log(
    `\n${title(level)} gegen ${level === rivals ? 'sich selbst' : title(rivals)} · ${players} Spieler · Ziel ${target} · ${mapName(code)} · ${games.length} Partien` +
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

// The three lengths the lobby suggests and every number of players with rivals.
const spread = { players: [2, 3, 4, 5, 6], target: [W.target, 36, 48] };
// How far a race may be off. A weakness in one mode is fine if others make up for it.
const tolerance = { overall: 0.15, group: 0.3 };
// Comparing fewer actions in fewer samples keeps almost all of the strength. A shorter look-ahead does not.
const quick = { playouts: 12, width: 8 };
const normal = { ...settings };
const describe = (search) =>
  Object.keys(normal).every((key) => search[key] === normal[key])
    ? ''
    : ` · Vorausschau mit ${search.width} Aktionen, ${search.playouts} Ausblicken, ${search.depth} Runden`;
const decimal = (n) => n.toFixed(2).replace('.', ',');

// Every mode counts the same, however many games it has. Groups average the modes they contain.
function summarize(series) {
  const modes = series
    .map(({ players, target, results }) => {
      const games = results.filter(Boolean),
        seats = games.flatMap((x) => x.seats);
      const won = (list) => mean(list.map((x) => Number(x.won)));
      const rate = seats.length ? won(seats) : 0;
      return {
        players,
        target,
        games: games.length,
        shares: W.races.map((_, id) => players * won(seats.filter((x) => x.race === id))),
        all: players * rate,
        // Variance of a share, from the seats an average race had.
        variance: (players ** 2 * rate * (1 - rate) * W.races.length) / seats.length,
        round: mean(games.map((x) => x.round)),
        military: mean(games.map((x) => Number(x.reason === 'Militärsieg'))),
      };
    })
    .filter((x) => x.games);
  const group = (list, players, target) => ({
    players,
    target,
    games: list.reduce((n, x) => n + x.games, 0),
    shares: W.races.map((_, id) => mean(list.map((x) => x.shares[id]))),
    all: mean(list.map((x) => x.all)),
    variance: mean(list.map((x) => x.variance)) / list.length,
    round: mean(list.map((x) => x.round)),
    military: mean(list.map((x) => x.military)),
  });
  const values = (key) => [...new Set(modes.map((x) => x[key]))];
  const groups = (key) =>
    values(key).length < 2 || values(key).length === modes.length
      ? []
      : values(key).map((value) => {
          const list = modes.filter((x) => x[key] === value);
          return key === 'target' ? group(list, 'alle', value) : group(list, value, 'alle');
        });
  const overall = modes.length ? group(modes, 'alle', 'alle') : null;
  return { modes, groups: [...groups('target'), ...groups('players')], overall };
}
function verdicts({ modes, groups, overall }) {
  // A single length or number of players has no groups, so its modes take their place.
  const parts = groups.length ? groups : modes;
  const name = ({ players, target }) =>
    [players !== 'alle' && players + ' Spieler', target !== 'alle' && target + ' Ruhm']
      .filter(Boolean)
      .join(' · ');
  return W.races.map((race, id) => {
    const off = [[overall, 'gesamt', tolerance.overall], ...parts.map((x) => [x, name(x), tolerance.group])]
      .map(([{ shares, variance }, label, limit]) => ({
        text: `${label} ${decimal(shares[id])}`,
        excess: Math.abs(shares[id] - 1) - limit,
        chance: 1.96 * Math.sqrt(variance),
      }))
      .filter(({ excess }) => excess > 1e-9);
    // Only a clear result is an imbalance. Chance alone could explain the others.
    const clear = off.filter(({ excess, chance }) => excess > chance).map((x) => x.text);
    const open = off.filter(({ excess, chance }) => excess <= chance).map((x) => x.text);
    const notes = [clear.join(', '), open.length && 'unsicher ' + open.join(', ')].filter(Boolean);
    return race.name + ': ' + (notes.join(' · ') || 'im Rahmen');
  });
}
// A Markdown table that lines up in the console as well.
function table(head, rows) {
  const width = head.map((_, i) => Math.max(3, ...[head, ...rows].map((row) => String(row[i]).length)));
  const line = (row) => '| ' + row.map((x, i) => String(x).padStart(width[i])).join(' | ') + ' |';
  return [line(head), line(width.map((n) => '-'.repeat(n - 1) + ':')), ...rows.map(line)].join('\n');
}
function overview({ level, rivals }, series, search, code) {
  const summary = summarize(series);
  const { modes, groups, overall } = summary;
  if (!overall) return;
  const mirror = level === rivals;
  const counts = modes.map((x) => x.games),
    least = Math.min(...counts),
    most = Math.max(...counts);
  const row = (x) => [
    x.players,
    x.target,
    ...x.shares.map((n) => (Number.isNaN(n) ? '–' : decimal(n))),
    ...(mirror ? [] : [decimal(x.all)]),
    decimal(1.96 * Math.sqrt(x.variance)),
    x.round.toFixed(0),
    (100 * x.military).toFixed(0) + ' %',
  ];
  const head = [
    'Spieler',
    'Ruhm',
    ...W.races.map((race) => race.name),
    ...(mirror ? [] : ['Alle']),
    '±',
    'Runden',
    'Militär',
  ];
  const range = `${decimal(1 - tolerance.overall)} bis ${decimal(1 + tolerance.overall)}`,
    wide = `${decimal(1 - tolerance.group)} bis ${decimal(1 + tolerance.group)}`;
  console.log(
    `\n${W.difficulties[level]} gegen ${mirror ? 'sich selbst' : W.difficulties[rivals]} · Version ${W.version}` +
      ` · ${mapName(code)}` +
      ` · ${modes.length} von ${series.length} Modi mit je ${least === most ? least : least + ' bis ' + most} Partien` +
      `${describe(search)} · Anteil an den Siegen, 1 ist fair\n\n` +
      table(head, [...modes, ...groups, overall].map(row)),
  );
  if (mirror)
    console.log(
      `\nAußerhalb des Rahmens (gesamt ${range}, je Ruhmziel und Spielerzahl ${wide}):\n- ` +
        verdicts(summary).join('\n- '),
    );
}

// Searching takes hundreds of times as long as any other decision, so weigh the games by it. More players
// make every look-ahead longer, and a higher target adds rounds.
const weight = ({ level, rivals, players, target }) =>
  (1 + 150 * (Number(level === 'extreme') + (players - 1) * Number(rivals === 'extreme'))) * players * target;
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
  const all = args.includes('--all');
  if (all) args.splice(args.indexOf('--all'), 1);
  const list = (name, fallback) =>
    [...new Set(String(option(name, all ? spread[name] : fallback)).split(','))].map(Number);
  const players = list('players', 4),
    target = list('target', W.target);
  if (!players.every((n) => Number.isInteger(n) && n >= 2 && n <= 6) || !target.every((n) => n > 0))
    throw Error('--players erwartet 2 bis 6 und --target positive Zahlen, mehrere mit Komma getrennt.');
  // Parts of a long series start at different maps: 100 games use 20 of them.
  const from = Number(option('from', 0));
  const code = mapOption(args);
  // Settings of the look-ahead: the strategy it plays forward with and the number and length of its samples.
  const base = args.includes('--quick') ? { ...settings, ...quick } : settings;
  if (base !== settings) args.splice(args.indexOf('--quick'), 1);
  const search = {
    policy: option('policy', base.policy),
    playouts: Number(option('playouts', base.playouts)),
    depth: Number(option('depth', base.depth)),
    width: Number(option('width', base.width)),
    caution: Number(option('caution', base.caution)),
  };
  const modes = players.flatMap((n) => target.map((goal) => ({ players: n, target: goal })));
  const pairs = args.map((text) => {
    const [level, rivals, games] = text.split(':');
    if (!W.difficulties[level] || !W.difficulties[rivals] || !(games > 0))
      throw Error(
        'Usage: node scripts/levels.js level:rivals:games … [--all] [--quick] [--players 2,4] [--target 24,48] [--threads 8] [--from 0] [--map HWR82Y] [--policy hard] [--playouts 48]',
      );
    return { level, rivals, games: Math.ceil(games / 5) * 5, code };
  });
  const series = pairs.flatMap((pair) => modes.map((mode) => ({ ...pair, ...mode, pair, results: [] })));
  const jobs = series.flatMap((s) =>
    Array.from({ length: s.games }, (_, index) => ({ series: series.indexOf(s), index, search, ...pick(s) })),
  );
  function pick({ level, rivals, players, target }) {
    return { level, rivals, players, target, from, code };
  }
  // Take turns between the modes, so an early end still covers all of them. Long games go first.
  const block = ({ index }) => Math.floor(index / 5);
  if (modes.length > 1) jobs.sort((a, b) => block(a) - block(b) || weight(b) - weight(a));
  const complete = (s) => s.results.filter(Boolean).length === s.games;
  const reportAll = () => {
    for (const pair of pairs)
      overview(
        pair,
        series.filter((s) => s.pair === pair),
        search,
        code,
      );
  };
  const total = jobs.reduce((n, job) => n + weight(job), 0);
  const start = Date.now();
  let done = 0,
    finished = 0;
  console.log(
    `Version ${W.version} · ${jobs.length} Partien auf ${threads} Threads · Extrem rechnet mit ${W.difficulties[search.policy]} voraus${describe(search)} · Abbruch mit Strg+C zeigt den Zwischenstand`,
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
    if (modes.length > 1) reportAll();
    else for (const s of series) if (!complete(s)) report(s, s.results);
    process.exit(130);
  });
  await runAll(__filename, jobs, {
    threads,
    onResult(result, i) {
      const s = series[jobs[i].series];
      s.results[jobs[i].index] = result;
      done += weight(jobs[i]);
      finished++;
      if (modes.length > 1 || !complete(s)) return;
      clear();
      report(s, s.results);
    },
  });
  clearInterval(timer);
  clear();
  if (modes.length > 1) reportAll();
  console.log(`\nFertig nach ${clock((Date.now() - start) / 1000)}.`);
}

if (!isMainThread) serve(play);
else if (require.main === module) main(process.argv.slice(2));
module.exports = { play, summarize, verdicts };
