// The same rules run in the browser and in Node's test runner.
const World = (() => {
  'use strict';
  const version = '1.29';
  const difficulties = { easy: 'Leicht', medium: 'Mittel', hard: 'Schwer' };
  const target = 24;
  const dominionGain = 2;
  const mapRadius = 5;
  function winner(players, totals, goal) {
    const military =
      players.length > 1 && players.find((p) => p.dominion > 0 && totals[p.id] + p.dominion >= goal);
    if (military) return { id: military.id, reason: 'Militärsieg' };
    const best = Math.max(...totals);
    if (best < goal || totals.indexOf(best) !== totals.lastIndexOf(best)) return null;
    return { id: totals.indexOf(best), reason: 'Ruhmessieg' };
  }

  // With two d6 the signed roll difference has multiplicities 1,2,...,6,...,2,1.
  function battleOdds(attack, defense) {
    let count = 0;
    for (let d = -5; d <= 5; d++) {
      if (attack + 10 * d > defense) count += 6 - Math.abs(d);
    }
    const base = count / 36;
    const chance = Math.max(0.05, Math.min(0.95, base));
    const overturnWin = base > chance ? (base - chance) / base : 0;
    const overturnLoss = base < chance ? (chance - base) / (1 - base) : 0;
    return { chance, overturnWin, overturnLoss };
  }
  // Keep dice and casualties. At the extremes only, the third draw may reverse the result.
  function winWeight(odds, won) {
    return won ? 1 - odds.overturnWin : odds.overturnLoss;
  }
  function resolveRoll(odds, won, draw) {
    const flip = won ? odds.overturnWin : odds.overturnLoss;
    return draw < flip ? !won : won;
  }
  const towers = [
    { cost: { stone: 2, wood: 2, gold: 1 }, level: 1 },
    { cost: { stone: 4, ore: 2, gold: 3 }, level: 2 },
    { cost: { stone: 4, ore: 4, gold: 4 }, level: 3 },
  ];
  const requiredTower = {
    red: [0, 1, 2, 2, 3],
    green: [0, 1, 2, 2, 3],
    blue: [0, 1, 1, 2, 3],
    white: [0, 1, 2, 3, 3],
    dark: [0, 1, 2, 2, 3],
  };

  const goods = { wood: 'Holz', stone: 'Stein', food: 'Nahrung', ore: 'Erz', gold: 'Gold' };
  const schools = { red: 'Feuer', green: 'Natur', blue: 'Arkan', white: 'Licht', dark: 'Schatten' };
  const resources = { ...goods, ...schools };
  const terrain = {
    wood: 'Wald',
    stone: 'Hügelland',
    food: 'Kornfeld',
    ore: 'Gebirge',
    gold: 'Goldmine',
    mana: 'Manaquelle',
    ruin: 'Ruinen',
    dragon: 'Drachenhort',
  };
  const races = [
    {
      name: 'Menschen',
      mage: 'Sonnenmagier',
      hero: 'Alrik',
      role: 'Krieger',
      mana: 'white',
      power: 10,
      bonus: '+10 Kampfkraft. +1 Ruhm für die 2., 3. und 4. Stadt oder Metropole.',
    },
    {
      name: 'Elfen',
      mage: 'Dornensänger',
      hero: 'Liora',
      role: 'Druidin',
      mana: 'green',
      power: 0,
      bonus:
        '+1 Bewegung. Mit Wald +1 Naturmana in geraden Runden. +1 Ruhm bei 4, 5 und 6 erschlossenen Feldarten.',
    },
    {
      name: 'Zwerge',
      mage: 'Runenschmied',
      hero: 'Borin',
      role: 'Runenmeister',
      mana: 'blue',
      power: 10,
      bonus:
        '+10 Kampfkraft. Gebirge kosten 1 Schritt. Mit Gebirge +1 Erz in geraden Runden. +1 Ruhm je Forschungsabschluss.',
    },
    {
      name: 'Orks',
      mage: 'Glutschamane',
      hero: 'Urga',
      role: 'Schamanin',
      mana: 'red',
      power: 10,
      bonus:
        '+10 Kampfkraft und +1 Miliz je Rekrutierung. +1 Ruhm je erstmals besiegter Ruinenstufe (maximal 3).',
    },
    {
      name: 'Schattenelfen',
      mage: 'Nachtweber',
      hero: 'Nerys',
      role: 'Schattenweberin',
      mana: 'dark',
      power: 0,
      bonus: 'Schattenzauber kosten 1 Mana weniger, mindestens 1. +1 Ruhm je Stufe des höchsten Magierturms.',
    },
  ];
  const startingStock = {
    wood: 1,
    stone: 1,
    food: 1,
    ore: 1,
    gold: 1,
    red: 0,
    blue: 0,
    white: 0,
    green: 0,
    dark: 0,
  };
  const startBonus = (race) => Object.fromEntries(schoolsFor(race.mana).map((k, i) => [k, i ? 1 : 2]));
  const manaCircle = ['white', 'blue', 'dark', 'red', 'green'];
  const affinities = (p) => schoolsFor(races[p.race].mana);
  function schoolsFor(own) {
    const i = manaCircle.indexOf(own);
    return [own, manaCircle[(i + 4) % 5], manaCircle[(i + 1) % 5]];
  }
  // Foreign schools outside the circle and neighboring master spells cannot be unlocked.
  function spellTower(p, key, index) {
    const rank = requiredTower[key]?.[index];
    const affinity = affinities(p).indexOf(key);
    if (affinity < 0 || !Number.isInteger(rank) || (affinity > 0 && rank === 3)) return Infinity;
    return affinity === 0 ? rank : rank + 1;
  }
  const manaShares = [50, 25, 25];
  function fieldCredit(p, source, type, n, random) {
    if (type !== 'mana') return credit(p, source, type, n);
    const colors = affinities(p);
    for (let i = 0; i < n; i++) {
      const draw = random() * 100;
      credit(p, source, colors[draw < manaShares[0] ? 0 : draw < manaShares[0] + manaShares[1] ? 1 : 2]);
    }
  }
  function initialStock(race) {
    const bag = { ...startingStock };
    for (const [k, n] of Object.entries(startBonus(race))) bag[k] += n;
    return bag;
  }
  // The equipment budget determines base power, regardless of the mana color.
  const value = { wood: 10, ore: 16, gold: 14, mana: 14 };
  const units = [
    { name: 'Miliz', cost: { gold: 1 }, training: 'barracks', base: 1 },
    {
      name: 'Bogenschütze',
      cost: { wood: 1, gold: 1 },
      beats: [0],
      counter: 13,
      training: 'range',
      requires: ['barracks'],
    },
    {
      name: 'Ritter',
      cost: { gold: 3, ore: 1 },
      beats: [0, 1],
      counter: 30,
      training: 'stable',
      requires: ['barracks', 'forge'],
      city: true,
    },
    {
      name: 'Kampfmagier',
      cost: { gold: 2, mana: 1 },
      training: 'tower',
      requires: ['barracks'],
      city: true,
    },
  ].map((u) => ({ ...u, strength: Object.entries(u.cost).reduce((n, [k, q]) => n + value[k] * q, 0) }));
  const archerDefense = 10;
  const mageSiege = 20;
  const trainingBonus = 5;
  // Only the dragon uses the last slot. It cannot be recruited or countered as a regular unit.
  const combatUnits = [...units, { name: 'Drache', strength: 554 }];
  const strongestFirst = units.map((_, i) => i).sort((a, b) => units[b].strength - units[a].strength);
  const weakestFirst = [...strongestFirst].reverse();
  const monsterThemes = {
    undead: {
      name: 'Untote',
      units: ['Skelett', 'Knochenschütze', 'Todesritter', 'Nekromant'],
    },
    goblins: {
      name: 'Goblins',
      units: ['Goblinplünderer', 'Giftpfeilschütze', 'Wolfsreiter', 'Höhlenschamane'],
    },
    bandits: {
      name: 'Räuber',
      units: ['Wegelagerer', 'Wildschütz', 'Raubritter', 'Bannbrecher'],
    },
  };
  const monsterBonus = { hero: 10, mage: 10 };
  function unitName(side, index) {
    if (side?.theme) return monsterThemes[side.theme].units[index];
    if (index === 3 && side?.race != null) return races[side.race].mage;
    return combatUnits[index].name;
  }
  const expeditions = {
    1: { name: 'Ruine I', count: 5, rolls: [3, 11], army: [3, 0, 0, 0], xp: 2, fame: 1, gold: 2 },
    2: { name: 'Ruine II', count: 4, rolls: [4, 10], army: [6, 2, 0, 0], xp: 4, fame: 1, gold: 3 },
    3: { name: 'Ruine III', count: 3, rolls: [5, 9], army: [3, 6, 1, 0], xp: 7, fame: 2, gold: 4 },
    4: { name: 'Ruine IV', count: 2, rolls: [6, 8], army: [2, 2, 5, 1], xp: 9, fame: 2, gold: 5 },
    dragon: { name: 'Drachenhort', count: 1, army: [0, 0, 0, 0, 1], xp: 10, fame: 4, gold: 5 },
  };
  const ruinRanks = [1, 2, 3, 4];
  const terrainCounts = {
    wood: 15,
    stone: 13,
    food: 15,
    ore: 11,
    gold: 7,
    mana: 15,
    ruin: ruinRanks.reduce((n, rank) => n + expeditions[rank].count, 0),
    dragon: expeditions.dragon.count,
  };
  function encounter(c) {
    if (!c || c.cleared || !['ruin', 'dragon'].includes(c.type)) return null;
    const rank = c.type === 'dragon' ? 'dragon' : c.rank || 1;
    const site = expeditions[rank];
    const theme = c.type === 'dragon' ? null : Object.hasOwn(monsterThemes, c.theme) ? c.theme : 'undead';
    const title = theme ? site.name + ' · ' + monsterThemes[theme].name : site.name;
    return {
      ...site,
      title,
      rank,
      theme,
      kind: theme ? 'Monster' : 'Drache',
      army: theme && c.guards ? c.guards : site.army,
    };
  }
  // Hex coordinates use x = 2q + r and y = 3r.
  function distance(a, b) {
    const rows = Math.abs(a.y - b.y) / 3;
    return Math.max(rows, (Math.abs(a.x - b.x) + rows) / 2);
  }
  // Try each starting tile, then always pick the most distant tile from the group.
  // Keep the group with the widest minimum gap. Shuffle order breaks ties.
  function spread(tiles, count) {
    let best,
      gap = -1;
    for (const first of tiles) {
      const group = [first];
      let minimum = Infinity;
      while (group.length < count) {
        let next,
          farthest = -1;
        for (const tile of tiles) {
          const nearest = Math.min(...group.map((c) => distance(c, tile)));
          if (nearest > farthest) {
            next = tile;
            farthest = nearest;
          }
        }
        group.push(next);
        minimum = Math.min(minimum, farthest);
      }
      if (minimum > gap) {
        best = group;
        gap = minimum;
      }
    }
    return best;
  }
  function rankRuins(cells, random) {
    const ruins = shuffle(
      cells.filter((c) => c.type === 'ruin'),
      random,
    );
    for (const rank of ruinRanks) {
      const remaining = ruins.filter((c) => !c.rank);
      for (const tile of spread(remaining, expeditions[rank].count)) tile.rank = rank;
    }
    // Start at an outer ruin and group its nearest neighbors, independently of rank.
    const themes = shuffle(Object.keys(monsterThemes), random);
    for (const [i, theme] of themes.entries()) {
      const count = Math.ceil(ruins.length / (themes.length - i));
      const total = (a) => sum(ruins.map((b) => distance(a, b)));
      const center = ruins.reduce((a, b) => (total(a) >= total(b) ? a : b));
      ruins.sort((a, b) => distance(center, a) - distance(center, b));
      for (const c of ruins.splice(0, count)) c.theme = theme;
    }
  }
  const buildings = {
    barracks: {
      name: 'Kaserne',
      cost: { wood: 2, ore: 1, food: 1 },
      detail:
        'Mit Kaserne erhältst du jede dritte Runde 1 Miliz, solange das Heer weniger als 5 Einheiten hat. Erhöht das Limit für Milizen um 1.',
    },
    range: {
      name: 'Schießplatz',
      requires: ['barracks'],
      cost: { wood: 3, stone: 1 },
      detail: 'Mit Kaserne kannst du 1 Bogenschützen je Schießplatz anwerben.',
    },
    stable: {
      name: 'Stall',
      requires: ['barracks', 'forge'],
      cost: { wood: 2, food: 3, gold: 1 },
      detail:
        'Mit zwei Siedlungen, darunter einer Stadt, Kaserne und Schmiede kannst du 1 Ritter je Stall anwerben.',
    },
    tower: {
      name: 'Magierturm',
      cost: towers[0].cost,
      resource: 'mana',
      detail: 'Schaltet Zauber frei. Ab Turmstufe II mit Kaserne auch Kampfmagier.',
    },
    market: { name: 'Marktplatz', cost: { wood: 1, stone: 1, gold: 1 } },
    mill: { name: 'Sägewerk', cost: { wood: 3, stone: 1 }, resource: 'wood' },
    quarry: { name: 'Steinbruch', cost: { wood: 2, food: 2 }, resource: 'stone' },
    farm: { name: 'Bauernhof', cost: { wood: 2, stone: 1 }, resource: 'food' },
    forge: {
      name: 'Schmiede',
      cost: { wood: 2, stone: 3 },
      resource: 'ore',
      detail: 'Voraussetzung für Ritter.',
    },
    mint: { name: 'Münzprägerei', cost: { stone: 3, ore: 2 }, resource: 'gold' },
    wall: {
      name: 'Stadtmauer',
      cost: { stone: 4 },
      detail: '+40 bei der Verteidigung der eigenen Hauptstadt.',
    },
    tavern: { name: 'Taverne', cost: { wood: 2, food: 3 }, detail: '+1 Erfahrung je Runde.' },
  };
  const product = (building, p) => (building.resource === 'mana' ? races[p.race].mana : building.resource);
  const branches = { economy: 'Wirtschaft', war: 'Militär', magic: 'Magie' };
  const tech = {
    economy: [
      ['Handelsgilden', '+1 Gold in geraden Runden mit mindestens einem Feldtreffer'],
      ['Forstwirtschaft', '+1 Holz bzw. Stein je Runde mit passendem Feldtreffer'],
      ['Bankwesen', '+1 Gold jede dritte Runde'],
    ],
    war: [
      ['Berufssoldaten', `+${trainingBonus} Kampfkraft je Einheit`],
      ['Logistik', 'Unterhalt um ein Drittel gesenkt, aufgerundet'],
      ['Belagerung', '+60 im Angriff auf Hauptstädte'],
    ],
    magic: [
      ['Manaspeicher', '+1 Mana je Runde mit Treffer auf einer Manaquelle'],
      ['Portale', '+2 Bewegung'],
      ['Meisterzauber', 'Zauber kosten 1 Mana weniger'],
    ],
  };
  const spells = {
    red: [
      ['Blitzschlag', 2, 'Entferne 1 Einheit.', 'enemy'],
      ['Feuerball', 4, 'Entferne 2 Einheiten.', 'enemy'],
      ['Flammenschwert', 5, '+80 Kampfkraft bis Rundenende.'],
      ['Feuersturm', 7, 'Entferne 4 Einheiten.', 'enemy'],
      ['Meteor', 10, 'Halbiere die Armee und vernichte bis zu 5 Stein.', 'enemy'],
    ],
    green: [
      ['Fruchtbarkeit', 2, '+1 Nahrung.'],
      ['Waldwachstum', 3, '+1 Holz.'],
      ['Wolfsrudel', 4, '+3 Milizen.'],
      ['Wurzeln', 5, 'Verhindere Bewegung und Angriffe bis Rundenende.', 'enemy'],
      ['Lebensbaum', 8, '+1 Ruhm, +3 Erfahrung.'],
    ],
    blue: [
      ['Verwandlung', 2, '+1 Erz.'],
      ['Windlauf', 3, '+4 Bewegung bis Rundenende.'],
      ['Magische Barriere', 4, 'Schütze dich bis Rundenende vor fremden Zaubern.'],
      ['Gedankenkontrolle', 6, 'Übernimm die stärkste Einheit.', 'enemy'],
      ['Zeitfalte', 9, '+1 je erschlossener Grundware mit weniger als 3 im Vorrat.'],
    ],
    white: [
      ['Heilung', 2, 'Löse Wurzeln und Flüche. Erhalte 1 Miliz.'],
      ['Segnung', 3, '+3 Erfahrung.'],
      ['Heiliges Schild', 4, '+100 Verteidigung bis Rundenende.'],
      ['Paladine', 8, '+1 Ritter.'],
      ['Göttliches Licht', 10, '+2 Ruhm.'],
    ],
    dark: [
      ['Fluch', 2, '−40 Kampfkraft bis Rundenende.', 'enemy'],
      ['Seelendieb', 3, 'Stiehl bis zu 1 Gold.', 'enemy'],
      ['Tote erwecken', 5, '+2 Milizen.'],
      ['Hungersnot', 6, 'Vernichte bis zu 10 Nahrung.', 'enemy'],
      ['Armee der Toten', 9, '+3 Bogenschützen.'],
    ],
  };
  const buildingSlots = [0, 1, 2, 4];
  const fieldYield = [0, 1, 2, 2];
  const tier = ['', 'Dorf', 'Stadt', 'Metropole'];
  const roadCost = { wood: 1, stone: 1 };
  const costs = [
    null,
    { wood: 2, stone: 1, food: 2 },
    { stone: 3, wood: 2, food: 2 },
    { stone: 4, wood: 4, gold: 3 },
  ];

  const signed = (n) => (n < 0 ? '−' + -n : '+' + n);
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const die = (random) => 1 + Math.floor(random() * 6);
  function shuffle(list, random) {
    for (let i = list.length - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      [list[k], list[i]] = [list[i], list[k]];
    }
    return list;
  }
  function check(valid, error = 'Aktion nicht möglich.') {
    if (!valid) throw new Error(error);
  }
  // Coordinates use half a hex width horizontally and a quarter height vertically.
  // Three adjoining tiles thus share exactly the same vertex with integer keys.
  function map(count, random = Math.random) {
    const cells = [],
      vertices = {},
      roads = {};
    const corners = [
      [0, -2],
      [1, -1],
      [1, 1],
      [0, 2],
      [-1, 1],
      [-1, -1],
    ];
    for (let r = -mapRadius; r <= mapRadius; r++)
      for (let q = -mapRadius; q <= mapRadius; q++) {
        if (Math.abs(r + q) > mapRadius) continue;
        const x = 2 * q + r,
          y = 3 * r,
          id = cells.length;
        const points = corners.map(([dx, dy]) => {
          const key = [x + dx, y + dy].join(',');
          vertices[key] ??= { x: x + dx, y: y + dy, cells: [], roads: [] };
          vertices[key].cells.push(id);
          return key;
        });
        points.forEach((a, i) => {
          const b = points[(i + 1) % 6],
            edge = [a, b].sort().join('/');
          if (!roads[edge]) {
            roads[edge] = { ends: [a, b] };
            vertices[a].roads.push(edge);
            vertices[b].roads.push(edge);
          }
        });
        cells.push({ id, x, y, points, near: [] });
      }
    for (const c of cells) {
      c.near = [...new Set(c.points.flatMap((k) => vertices[k].cells))].filter((i) => i !== c.id);
    }
    check(Number.isInteger(count) && count >= 1 && count <= 6);
    // Fixed terrain deck. All sites, including the dragon, move when the map is shuffled.
    const pool = shuffle(
      Object.entries(terrainCounts).flatMap(([k, n]) => Array(n).fill(k)),
      random,
    );
    const producing = [];
    for (const cell of cells) {
      cell.type = pool.pop();
      if (cell.type in goods || cell.type === 'mana') producing.push(cell);
    }
    // Four copies of each extreme. Distribute the other rolls as evenly as possible.
    const common = [3, 4, 5, 6, 8, 9, 10, 11];
    const numbers = [2, 2, 2, 2, 12, 12, 12, 12];
    while (numbers.length < producing.length)
      numbers.push(...shuffle([...common], random).slice(0, producing.length - numbers.length));
    shuffle(numbers, random);
    for (const cell of producing) cell.roll = numbers.pop();
    rankRuins(cells, random);
    return { cells, vertices, roads, homes: Array(count).fill(null) };
  }
  const turnDefaults = () => ({
    ap: 2,
    done: false,
    used: [],
    gains: [],
    blockedHits: [],
    activeSpells: [],
    hits: [],
    effects: { boost: 0, curse: 0, shield: 0, speed: 0 },
  });
  const startingArmy = [2, 0, 0, 0];
  function create(
    config,
    board = map(config.length),
    gloryTarget = target,
    soloBonuses = false,
    random = Math.random,
  ) {
    check(Number.isSafeInteger(gloryTarget) && gloryTarget > 0, 'Ungültiges Ruhmziel.');
    check(config.length >= 1 && config.length <= 6 && config.length === board.homes.length);
    check(!config[0].computer, 'Der erste Platz gehört einem menschlichen Spieler.');
    for (const seat of config)
      check(!seat.computer || Object.hasOwn(difficulties, seat.computer), 'Ungültige Spielstärke.');
    const first = Math.floor(random() * config.length);
    const order = config.map((_, i) => (i + first) % config.length);
    const g = {
      ...structuredClone(board),
      setup: { order: order.concat([...order].reverse()), step: 0 },
      target: gloryTarget,
      soloBonuses: config.length === 1 && soloBonuses,
      round: 1,
      rolls: [],
      events: [],
      version,
      active: first,
      history: [],
      handoff: null,
      win: null,
      players: config.map(({ name, race, computer, color, emblem }, id) => ({
        color: color ?? id,
        emblem: emblem ?? id,
        ...turnDefaults(),
        moralePenalty: 0,
        id,
        name,
        race,
        computer: computer || null,
        home: null,
        pos: null,
        bag: initialStock(races[race]),
        income: startBonus(races[race]),
        gains: [
          { source: 'Startvorrat', items: { ...startingStock } },
          { source: 'Startbonus · ' + races[race].name, items: startBonus(races[race]) },
        ],
        xp: 0,
        army: [...startingArmy],
        tech: { economy: 0, war: 0, magic: 0 },
        honors: {},
        dominion: 0,
      })),
    };
    log(
      g,
      g.players[first].name + ' beginnt die Gründung. Im zweiten Durchgang kehrt sich die Reihenfolge um.',
    );
    return g;
  }
  function restore(g) {
    check(g?.version === version, 'Dieser Spielstand gehört zu einer anderen Spielversion.');
    return g;
  }
  const towns = (g, p) => Object.keys(g.vertices).filter((k) => g.vertices[k].town?.owner === p.id);
  function villageCost(g, p) {
    const owned = towns(g, p).length;
    return { ...costs[1], ...(owned >= 3 ? { gold: 1 } : {}), ...(owned >= 6 ? { ore: 1 } : {}) };
  }
  function buildingCounts(g, p) {
    const counts = Object.fromEntries(Object.keys(buildings).map((k) => [k, 0]));
    for (const key of towns(g, p)) {
      for (const id of g.vertices[key].town.build) counts[id]++;
    }
    return counts;
  }
  const towerLevel = (town) => (town.build.includes('tower') ? town.tower || 1 : 0);
  const maxTower = (g, p) => Math.max(0, ...towns(g, p).map((k) => towerLevel(g.vertices[k].town)));
  function towerPlan(g, p, key) {
    const town = g.vertices[key].town;
    const level = towerLevel(town) + 1;
    if (level === 1 || level > towers.length) return null;
    const missing = [];
    if (town.level < level) missing.push(tier[level]);
    if (towns(g, p).length < level) missing.push(level + ' eigene Siedlungen');
    return { level, cost: towers[level - 1].cost, missing };
  }
  function hasTile(g, key, type) {
    return g.vertices[key].cells.some((i) => g.cells[i].type === type);
  }
  const requiredTerrain = (id) => (id === 'tower' ? undefined : buildings[id].resource);
  function buildingSite(g, key, id) {
    const type = requiredTerrain(id);
    return !type || hasTile(g, key, type);
  }
  function buildingProblem(g, key, id) {
    const town = g.vertices[key].town;
    const { resource, requires } = buildings[id];
    if (!buildingSite(g, key, id)) return 'Benötigt angrenzendes Feld · ' + terrain[resource];
    if (resource && town.build.includes(id)) return 'Bereits in dieser Siedlung vorhanden.';
    if (requires || id === 'market') {
      const counts = buildingCounts(g, g.players[town.owner]);
      if (id === 'market' && counts.market >= 3) return 'Alle drei Marktplätze vorhanden.';
      const missing = (requires || []).filter((k) => !counts[k]).map((k) => buildings[k].name);
      if (missing.length) return 'Im Reich fehlt · ' + missing.join(' und ');
    }
    return '';
  }
  function buildingIncome(g, p, round, onYield) {
    const income = {};
    for (const key of towns(g, p)) {
      const t = g.vertices[key].town;
      for (const id of new Set(t.build)) {
        const resource = product(buildings[id], p);
        if (!resource) continue;
        if (id === 'tower') {
          if (round % 2 && towerLevel(t) < 2) continue;
        } else if (round % 2 || !buildingSite(g, key, id)) continue;
        onYield?.(buildings[id].name, resource);
        income[resource] = (income[resource] || 0) + 1;
      }
    }
    return income;
  }
  function capacity(g, p) {
    return { goods: Math.min(16, 7 + towns(g, p).length), mana: 5 + 2 * maxTower(g, p) };
  }
  // Preview and round end reserve gold and food for the army before calculating spoilage.
  function surplus(g, p) {
    const cap = capacity(g, p);
    const due = upkeep(p);
    const excess = {};
    for (const key of Object.keys(resources)) {
      const limit = key in goods ? cap.goods : cap.mana;
      const after = p.bag[key] - (due[key] || 0);
      if (after > limit) excess[key] = after - limit;
    }
    return excess;
  }
  function discardSurplus(g, p) {
    const lost = [];
    for (const [key, amount] of Object.entries(surplus(g, p))) {
      p.bag[key] -= amount;
      lost.push(amount + ' ' + resources[key]);
    }
    if (lost.length) log(g, p.name + ' · Lager voll, verfallen sind ' + lost.join(', ') + '.');
  }
  // One training site sets the batch size. Other requirements unlock the unit once per realm.
  function recruitment(g, p) {
    const counts = buildingCounts(g, p);
    const owned = towns(g, p);
    const city = owned.some((key) => g.vertices[key].town.level >= 2);
    return units.map((unit) => {
      const requirements = [...(unit.requires || [])];
      if (!unit.base && unit.training !== 'tower') requirements.push(unit.training);
      const missing = requirements.filter((id) => !counts[id]).map((id) => buildings[id].name);
      if (unit.city && !city) missing.push('Stadt');
      if (unit.city && owned.length < 2) missing.push('2 eigene Siedlungen');
      const trained =
        unit.training === 'tower'
          ? owned.filter((k) => towerLevel(g.vertices[k].town) >= 2).length
          : counts[unit.training];
      if (unit.training === 'tower' && !trained) missing.push('Magierturm II');
      const limit = missing.length ? 0 : (unit.base || 0) + trained;
      return { limit, missing };
    });
  }
  const recruitCost = (p, index, count = 1) =>
    Object.fromEntries(
      Object.entries(units[index].cost).map(([k, n]) => [k === 'mana' ? races[p.race].mana : k, n * count]),
    );
  // Preview and execution use the same total price and one Orc bonus per action.
  function recruitPlan(p, counts) {
    const cost = {};
    const army = [...p.army];
    let total = 0;
    for (const i of units.keys()) {
      const n = counts[i];
      if (!n) continue;
      total += n;
      army[i] += n;
      for (const [key, price] of Object.entries(recruitCost(p, i, n))) {
        cost[key] = (cost[key] || 0) + price;
      }
    }
    if (total && p.race === 3) army[0]++;
    return { cost, army, total };
  }
  const level = (p) => Math.min(10, 1 + Math.floor(p.xp / 3));
  const size = (p) => sum(p.army);
  const troopPower = (p) => sum(p.army.map((n, i) => n * combatUnits[i].strength));
  const trainingPower = (p) => (p.tech?.war >= 1 ? trainingBonus * size(p) : 0);
  // Everything the hero contributes without any troops.
  const heroParts = (p) =>
    [
      ['Stufe ' + level(p), level(p) * 10],
      [races[p.race].name, races[p.race].power],
      ['Flammenschwert', p.effects.boost],
      ['Fluch', -p.effects.curse],
    ].filter(([, n]) => n);
  const moraleLoss = (p, power) => Math.round(power * (p.moralePenalty || 0));
  const armyPower = (p) => {
    const power = troopPower(p) + trainingPower(p);
    return power - moraleLoss(p, power);
  };
  const strength = (p) => Math.max(0, sum(heroParts(p).map(([, n]) => n)) + armyPower(p));
  const heroPower = (p) => strength(p) - armyPower(p);
  const control = (g, p) => g.homes.filter((k) => k && g.vertices[k].town.control === p.id);
  function supply(p) {
    const total = Math.ceil((size(p) + p.army[2] + p.army[3]) / 3);
    return p.tech.war >= 2 ? Math.ceil((total * 2) / 3) : total;
  }
  function upkeep(p) {
    const total = supply(p);
    return { gold: Math.ceil(total / 2), food: Math.floor(total / 2) };
  }
  function upkeepStatus(p) {
    const { gold, food } = upkeep(p);
    const missingGold = Math.max(0, gold - p.bag.gold);
    const missingFood = Math.max(0, food - p.bag.food);
    return { gold, food, missingGold, missingFood, penalty: gold ? missingGold / (2 * gold) : 0 };
  }
  const shortage = (p) => upkeepStatus(p).missingFood;
  const moraleText = (penalty) =>
    'Moral −' + String(Math.round(penalty * 1000) / 10).replace('.', ',') + ' %';
  const price = (p, branch) => ({ gold: 2 + p.tech[branch], ore: p.tech[branch] });
  const spellCost = (p, key, i) => ({
    [key]: Math.max(
      1,
      spells[key][i][1] - Number(p.tech.magic === 3) - Number(p.race === 4 && key === 'dark'),
    ),
  });
  function marketTerms(markets) {
    const rate = markets >= 3 ? 2 : markets ? 3 : 4;
    const limit = Math.min(3, markets + 1);
    return { rate, limit, maxGive: rate * limit };
  }
  const enough = (p, cost) => Object.entries(cost).every(([k, n]) => p.bag[k] >= n);
  function debit(p, items) {
    for (const [k, n] of Object.entries(items)) p.bag[k] -= n;
  }
  function pay(p, cost) {
    check(enough(p, cost), 'Zu wenig Vorräte.');
    debit(p, cost);
  }
  function log(g, text) {
    g.history.unshift({ round: g.round, text });
    g.history.length = Math.min(100, g.history.length);
  }
  // Record gross arrivals at the point of credit. Spending and upkeep never offset them.
  function credit(p, source, key, n = 1) {
    if (!n) return;
    p.bag[key] += n;
    let entry = p.gains.find((row) => row.source === source);
    if (!entry) {
      entry = { source, items: {} };
      p.gains.push(entry);
    }
    entry.items[key] = (entry.items[key] || 0) + n;
  }
  function receive(p, source, items) {
    for (const [key, n] of Object.entries(items)) credit(p, source, key, n);
  }
  function produce(g, random) {
    const before = g.players.map((p) => ({ ...p.bag }));
    g.rolls = [];
    g.events = [];
    for (const p of g.players) {
      Object.assign(p, turnDefaults());
      if (g.round % 2 === 0) {
        const types = fieldTypes(g, p);
        if (p.race === 1 && types.has('wood')) credit(p, 'Elfen · Wald', 'green');
        if (p.race === 2 && types.has('ore')) credit(p, 'Zwerge · Gebirge', 'ore');
      }
      const counts = buildingCounts(g, p);
      buildingIncome(g, p, g.round, (label, key) => credit(p, label, key));
      if (g.round % 3 === 0) {
        if (counts.barracks && size(p) < 5) p.army[0]++;
        if (p.tech.economy >= 3) credit(p, 'Bankwesen', 'gold');
      }
      p.xp += counts.tavern;
    }
    const events = [
      ['Goldrausch', { gold: 1 }],
      ['Volle Kornspeicher', { food: 1 }],
      ['Wanderhändler', { wood: 1 }],
      ['Magischer Sturm', null],
    ];
    for (let i = 0; i < 3; i++) {
      const n = die(random) + die(random);
      g.rolls.push(n);
      if (n === 7) {
        const [name, gain] = events[Math.floor(random() * events.length)];
        if (!gain) {
          for (const p of g.players) credit(p, name, races[p.race].mana);
          g.events.push(name + ' (alle +1 Volksmana)');
          continue;
        }
        for (const p of g.players) receive(p, name, gain);
        g.events.push(
          name +
            ' (alle ' +
            Object.entries(gain)
              .map(([k, v]) => '+' + v + ' ' + resources[k])
              .join(', ') +
            ')',
        );
      }
    }
    for (const p of g.players) {
      const produced = new Set();
      for (const [id, quantity] of productiveFields(g, p)) {
        const c = g.cells[id];
        const hits = g.rolls.filter((r) => r === c.roll).length;
        if (!hits) continue;
        const blocker = fieldBlocker(g, p, id);
        if (blocker) {
          p.blockedHits.push({ id, blocker: blocker.id, lost: hits * quantity });
          continue;
        }
        fieldCredit(p, terrain[c.type] + ' · Wurf ' + c.roll, c.type, hits * quantity, random);
        produced.add(c.type);
      }
      if (p.tech.economy >= 2) {
        for (const type of ['wood', 'stone']) {
          if (produced.has(type)) credit(p, 'Forstwirtschaft', type);
        }
      }
      if (p.tech.magic && produced.has('mana')) fieldCredit(p, 'Manaspeicher', 'mana', 1, random);
      if (produced.size && p.tech.economy && g.round % 2 === 0) credit(p, 'Handelsgilden', 'gold');
      p.income = Object.fromEntries(Object.keys(resources).map((k) => [k, p.bag[k] - before[p.id][k]]));
    }
    log(g, 'Produktion ' + g.rolls.join(' · ') + (g.events.length ? ' – ' + g.events.join(', ') : ''));
  }
  // Occupation affects production rolls only. The field stays connected for buildings and expansion.
  function fieldBlocker(g, p, id) {
    return g.players.find((other) => other.id !== p.id && other.pos === id);
  }
  // The keys identify distinct fields for exploration. Values sum the yield of all adjacent settlements.
  function productiveFields(g, p) {
    const fields = new Map();
    for (const key of towns(g, p)) {
      const v = g.vertices[key];
      for (const id of v.cells) {
        if (g.cells[id].roll) fields.set(id, (fields.get(id) || 0) + fieldYield[v.town.level]);
      }
    }
    return fields;
  }
  function fieldTypes(g, p) {
    return new Set([...productiveFields(g, p).keys()].map((id) => g.cells[id].type));
  }
  function foreignRoad(g, key, p) {
    return g.vertices[key].roads.some((e) => g.roads[e].owner !== undefined && g.roads[e].owner !== p.id);
  }
  // Check both ends, including the end we are building towards. Also used for free start roads.
  function roadClear(g, edge, p) {
    const road = g.roads[edge];
    return (
      Object.hasOwn(g.roads, edge) &&
      road.owner === undefined &&
      road.ends.every((k) => {
        const town = g.vertices[k].town;
        return (!town || town.owner === p.id) && !foreignRoad(g, k, p);
      })
    );
  }
  function roads(g, p) {
    const connected = (k) => {
      const v = g.vertices[k];
      return v.town ? v.town.owner === p.id : v.roads.some((e) => g.roads[e].owner === p.id);
    };
    return Object.keys(g.roads).filter((e) => g.roads[e].ends.some(connected) && roadClear(g, e, p));
  }
  // The distance counts every map edge, including unbuilt edges and other realms' roads.
  function neighbors(g, key) {
    return g.vertices[key].roads.map((edge) => {
      const [a, b] = g.roads[edge].ends;
      return a === key ? b : a;
    });
  }
  // Planning a road may look ahead to unconnected sites. A real foundation always needs a road.
  function villageProblem(g, key, p, needsRoad = true) {
    if (typeof key !== 'string' || !Object.hasOwn(g.vertices, key)) return 'Ungültiger Bauplatz.';
    const vertex = g.vertices[key];
    if (vertex.town) return 'Dieser Bauplatz ist bereits besetzt.';
    if (p && foreignRoad(g, key, p)) return 'Eine fremde Straße blockiert diesen Bauplatz.';
    if (p && needsRoad && !vertex.roads.some((edge) => g.roads[edge].owner === p.id))
      return 'Hier fehlt der Anschluss an dein Straßennetz.';
    const adjacent = neighbors(g, key);
    if (adjacent.some((k) => g.vertices[k].town))
      return 'Zu nah an einer Siedlung. Halte mindestens zwei Straßen Abstand.';
    // Three towns on the spokes of a Y are pairwise two edges apart but share the same junction.
    if (adjacent.some((mid) => neighbors(g, mid).filter((k) => g.vertices[k].town).length >= 2))
      return 'An dieser Kreuzung stehen bereits zwei Siedlungen. Wähle einen anderen Bauplatz.';
    return '';
  }
  function sites(g, p) {
    return Object.keys(g.vertices).filter((key) => !villageProblem(g, key, p));
  }
  function startRoads(g, key) {
    return g.vertices[key].roads.filter((e) => roadClear(g, e, g.players[g.active]));
  }
  function startTypes(g, key) {
    return g.vertices[key].cells.filter((i) => g.cells[i].roll).map((i) => g.cells[i].type);
  }
  function startProblem(g, key) {
    const p = g.players[g.active];
    const problem = villageProblem(g, key, p, false);
    if (problem) return problem;
    if (p.home && !startTypes(g, p.home).length && !startTypes(g, key).length)
      return 'Mindestens eines deiner Startdörfer braucht ein angrenzendes Produktionsfeld.';
    return '';
  }
  function startSites(g) {
    return Object.keys(g.vertices).filter((k) => !startProblem(g, k) && startRoads(g, k).length);
  }
  // Confirm the pair atomically so a reload can never leave a free village without its road.
  function place(g, { type, key, edge }, random) {
    const { order, step } = g.setup;
    check(type === 'place' && g.active === order[step], 'Zuerst werden die Startdörfer gesetzt.');
    const problem = startProblem(g, key);
    check(!problem, problem);
    check(startRoads(g, key).includes(edge), 'Wähle eine freie Straße direkt am Startdorf.');
    const p = g.players[g.active],
      capital = step < g.players.length;
    const town = { owner: p.id, level: 1, build: [] };
    if (capital) {
      town.capital = true;
      town.control = p.id;
      p.home = g.homes[p.id] = key;
      retreat(g, p);
    } else {
      for (const type of startTypes(g, key)) fieldCredit(p, 'Zweites Startdorf', type, 1, random);
      p.income = { ...p.bag };
    }
    g.vertices[key].town = town;
    g.roads[edge].owner = p.id;
    const message = (capital ? 'Hauptstadt' : 'Zweites Dorf') + ' und Straße gesetzt.';
    log(g, p.name + ' – ' + message);
    if (++g.setup.step === order.length) {
      g.setup = null;
      g.active = order[0];
      log(g, 'Gründung abgeschlossen. Die erste Produktion folgt in Runde 2.');
    } else g.active = order[g.setup.step];
    return message;
  }

  const tierPlural = ['', 'Dörfer', 'Städte', 'Metropolen'];
  function tierCounts(g, p) {
    const counts = [0, 0, 0, 0];
    for (const key of towns(g, p)) counts[g.vertices[key].town.level]++;
    return counts;
  }
  // After an upgrade, a realm needs at least as many settlements of every smaller tier.
  // The upgraded settlement itself no longer counts towards its previous tier.
  function upgradeProblem(g, p, level) {
    const counts = tierCounts(g, p);
    counts[level - 1]--;
    const goal = counts[level] + 1;
    const smaller = [2, 1].filter((n) => n < level);
    if (smaller.every((n) => counts[n] >= goal)) return '';
    const list = (count) =>
      smaller.map((n) => count(n) + ' ' + (count(n) === 1 ? tier : tierPlural)[n]).join(' und ');
    return `Die ${goal}. ${tier[level]} braucht außer diesem Ort mindestens ${list(() => goal)}. Derzeit ${list((n) => counts[n])}.`;
  }
  function pioneer(g, p, key, fields = productiveFields(g, p)) {
    const fresh = g.vertices[key].cells.filter((i) => g.cells[i].roll && !fields.has(i));
    return { fresh, wood: Number(fresh.length >= 2), extra: fresh.length === 3 };
  }
  const speed = (p) => 2 + Number(p.race === 1) + p.effects.speed + (p.tech.magic >= 2 ? 2 : 0);
  function actionType(g, cmd) {
    if (cmd.type === 'tower') return 'building';
    if (cmd.type === 'siege') return 'attack';
    if (
      cmd.type === 'move' &&
      (encounter(g.cells[cmd.index]) || g.players.some((o) => o.pos === cmd.index && o.id !== g.active))
    )
      return 'attack';
    return cmd.type;
  }
  // Keep the specific action in the turn log, but spend the shared action for the round.
  function actionGroup(type) {
    if (['move', 'attack', 'siege'].includes(type)) return 'move';
    if (['village', 'upgrade', 'building', 'tower'].includes(type)) return 'build';
    return type;
  }
  function actionUsed(p, type) {
    const group = actionGroup(type);
    return p.used.some((previous) => actionGroup(previous) === group);
  }
  function reach(g, p) {
    if (p.pos == null || p.effects.roots || actionUsed(p, 'move')) return [];
    const queue = [p.pos],
      costs = { [p.pos]: 0 };
    while (queue.length) {
      const id = queue.shift();
      for (const i of g.cells[id].near) {
        const dest = g.cells[i],
          next = costs[id] + (dest.type === 'ore' && p.race !== 2 ? 2 : 1);
        if (next > speed(p) || next >= (costs[i] ?? Infinity)) continue;
        costs[i] = next;
        if (!g.players.some((other) => other.pos === i) && !encounter(dest)) queue.push(i);
      }
    }
    return Object.keys(costs)
      .map(Number)
      .filter((i) => i !== p.pos || !!encounter(g.cells[i]));
  }
  function sieges(g, p) {
    if (p.effects.roots || actionUsed(p, 'move')) return [];
    return g.homes.filter((k) => g.vertices[k].town.control !== p.id && g.vertices[k].cells.includes(p.pos));
  }
  function award(p, reason, n) {
    p.honors[reason] = (p.honors[reason] || 0) + n;
  }
  const roadCount = (g, p) => Object.values(g.roads).filter((r) => r.owner === p.id).length;
  // A trail may close a loop, but no edge can score twice. A foreign settlement ends it.
  function longestRoad(g, p) {
    const edges = Object.keys(g.roads).filter((e) => g.roads[e].owner === p.id);
    const used = new Set();
    let best = 0;
    function walk(k) {
      if (used.size > best) best = used.size;
      const v = g.vertices[k];
      if (best === edges.length || (used.size && v.town && v.town.owner !== p.id)) return;
      for (const e of v.roads) {
        const r = g.roads[e];
        if (r.owner !== p.id || used.has(e)) continue;
        used.add(e);
        walk(r.ends[0] === k ? r.ends[1] : r.ends[0]);
        used.delete(e);
      }
    }
    const starts = new Set(edges.flatMap((e) => g.roads[e].ends));
    for (const k of starts) {
      walk(k);
      if (best === edges.length) break;
    }
    return best;
  }
  const rankMinimum = { roads: 4, power: 100, xp: 6 };
  function racialGlory(g, p) {
    switch (p.race) {
      case 0:
        return Math.min(3, Math.max(0, towns(g, p).filter((k) => g.vertices[k].town.level >= 2).length - 1));
      case 1:
        return Math.max(0, fieldTypes(g, p).size - 3);
      case 2:
        return Object.values(p.tech).filter((n) => n === 3).length;
      case 3:
        return Math.min(3, ruinRanks.filter((rank) => p.honors[expeditions[rank].name]).length);
      case 4:
        return maxTower(g, p);
    }
  }
  function scores(g) {
    const networks = g.players.map((p) => longestRoad(g, p));
    const armies = g.players.map(troopPower);
    const experience = g.players.map((p) => p.xp);
    function uniqueBest(list, id, minimum) {
      if (list[id] < minimum) return 0;
      if (list.length === 1) return g.soloBonuses ? 2 : 0;
      return list[id] > Math.max(...list.filter((_, i) => i !== id)) ? 2 : 0;
    }
    return g.players.map((p) => {
      const parts = {
        Dörfer: 0,
        Städte: 0,
        Metropolen: 0,
        ...p.honors,
        ['Volksbonus ' + races[p.race].name]: racialGlory(g, p),
        'Magierturm III': maxTower(g, p) === 3 ? 2 : 0,
        ...Object.fromEntries(
          Object.keys(branches)
            .filter((k) => p.tech[k] === 3)
            .map((k) => ['Forschung ' + branches[k], 3]),
        ),
        'Längste Straße': uniqueBest(networks, p.id, rankMinimum.roads),
        'Stärkste Armee': uniqueBest(armies, p.id, rankMinimum.power),
        'Erfahrenster Held': uniqueBest(experience, p.id, rankMinimum.xp),
      };
      for (const k of towns(g, p)) {
        const n = g.vertices[k].town.level;
        parts[tierPlural[n]] += n;
      }
      return { parts, total: sum(Object.values(parts)) };
    });
  }
  function lossesByType(army, n) {
    const lost = army.map(() => 0);
    for (const i of weakestFirst) {
      lost[i] = Math.min(n, army[i]);
      n -= lost[i];
    }
    return lost;
  }
  function casualties(p, n) {
    const lost = lossesByType(p.army, n);
    p.army = p.army.map((count, i) => count - lost[i]);
    return sum(lost);
  }
  function finishTurn(g, message, random) {
    const prev = g.active;
    log(g, g.players[prev].name + ' – ' + message);
    const actor = g.players[prev];
    if (actor.ap > 0) return;
    actor.done = true;
    if (g.players.every((p) => p.done)) {
      const upkeepReports = [];
      for (const p of g.players) {
        // Both costs are fixed before desertion. Only the next round uses this payment's morale.
        const { gold, food, missingGold, missingFood, penalty } = upkeepStatus(p);
        discardSurplus(g, p);
        p.bag.gold -= gold - missingGold;
        p.bag.food -= food - missingFood;
        p.moralePenalty = penalty;
        const reports = [];
        if (missingFood)
          reports.push(p.name + ' verliert ' + casualties(p, missingFood) + ' Einh. durch Hunger.');
        if (missingGold)
          reports.push(
            `${p.name} · Fehlender Sold ${missingGold} von ${gold} Gold. ${moraleText(penalty)} für alle Truppen in der nächsten Runde.`,
          );
        for (const report of reports) {
          upkeepReports.push(report);
          log(g, report);
        }
        const majority = g.players.length > 1 && control(g, p).length > g.players.length / 2;
        p.dominion = majority ? p.dominion + dominionGain : 0;
      }
      const totals = scores(g).map((s) => s.total);
      const victory = winner(g.players, totals, g.target);
      if (victory) {
        g.win = { upkeepReports, message, prev, ...victory };
        return;
      }
      g.round++;
      g.active = (prev + 1) % g.players.length;
      produce(g, random);
      if (!g.online) g.handoff = { prev, message, upkeepReports, newRound: true };
    } else if (!g.online) {
      do {
        g.active = (g.active + 1) % g.players.length;
      } while (!g.players[g.active].ap);
      if (prev !== g.active) g.handoff = { prev, message, newRound: false };
    }
  }

  function cast(g, p, { key, index, enemy }) {
    const spell = spells[key]?.[index];
    check(spell);
    const needed = spellTower(p, key, index);
    check(Number.isFinite(needed), 'Diese Zauberschule oder Zauberstufe ist deinem Volk verschlossen.');
    check(maxTower(g, p) >= needed, 'Benötigt Magierturm Stufe ' + needed + '.');
    const other = g.players[enemy];
    if (spell[3]) {
      check(other && other !== p && !other.effects.barrier, 'Ziel nicht verfügbar.');
      if (key === 'blue') check(sum(other.army) > 0, 'Keine Einheit vorhanden.');
    }
    pay(p, spellCost(p, key, index));
    let result = spell[2];
    const hit = (n) => {
      result = casualties(other, n) + ' Einh. verloren.';
    };
    const target = spell[3] ? other : p;
    const castInfo = { caster: p.id, key, index };
    const applyEffect = (effect, amount = true) => {
      target.effects[effect] = amount === true ? true : target.effects[effect] + amount;
      target.activeSpells.push({ ...castInfo, effect });
    };
    const effects = {
      red: [
        () => hit(1),
        () => hit(2),
        () => applyEffect('boost', 80),
        () => hit(4),
        () => {
          hit(Math.ceil(sum(other.army) / 2));
          other.bag.stone = Math.max(0, other.bag.stone - 5);
          result += ' Bis zu 5 Stein zerstört.';
        },
      ],
      green: [
        () => credit(p, spell[0], 'food'),
        () => credit(p, spell[0], 'wood'),
        () => (p.army[0] += 3),
        () => applyEffect('roots'),
        () => {
          award(p, 'Lebensbaum', 1);
          p.xp += 3;
        },
      ],
      blue: [
        () => credit(p, spell[0], 'ore'),
        () => applyEffect('speed', 4),
        () => applyEffect('barrier'),
        () => {
          const i = strongestFirst.find((j) => other.army[j]);
          other.army[i]--;
          p.army[i]++;
          result = unitName(p, i) + ' übernommen.';
        },
        () => {
          for (const resource of fieldTypes(g, p)) {
            if (resource in goods && p.bag[resource] < 3) credit(p, spell[0], resource);
          }
        },
      ],
      white: [
        () => {
          p.effects.curse = 0;
          p.effects.roots = false;
          p.activeSpells = p.activeSpells.filter((s) => !['roots', 'curse'].includes(s.effect));
          p.army[0]++;
        },
        () => (p.xp += 3),
        () => applyEffect('shield', 100),
        () => (p.army[2] += 1),
        () => award(p, 'Göttliches Licht', 2),
      ],
      dark: [
        () => applyEffect('curse', 40),
        () => {
          const n = Math.min(1, other.bag.gold);
          other.bag.gold -= n;
          credit(p, spell[0] + ' · ' + other.name, 'gold', n);
          result = n + ' Gold gestohlen.';
        },
        () => (p.army[0] += 2),
        () => {
          const n = Math.min(other.bag.food, 10);
          other.bag.food -= n;
          result = n + ' Nahrung zerstört.';
        },
        () => (p.army[1] += 3),
      ],
    };
    const prior = target.activeSpells.length;
    effects[key][index]();
    if (spell[3] && target.activeSpells.length === prior) target.hits.push({ ...castInfo, result });
    return spell[0] + (spell[3] ? ' gegen ' + other.name : '') + ' · ' + result;
  }
  // Each unit counters one matching enemy, so every bonus is a fixed number per pair.
  // The parts always add up to the total, unless curses would push it below zero.
  function formation(side, enemy, extras, defending, siege) {
    const counters = units.map((unit, i) =>
      unit.beats ? unit.counter * Math.min(side.army[i], sum(unit.beats.map((j) => enemy.army[j]))) : 0,
    );
    const factors = units.map((unit, i) =>
      side.army[i] ? 1 + counters[i] / (side.army[i] * unit.strength) : 1,
    );
    const monsters = side.effects && enemy.kind === 'Monster';
    const base = troopPower(side);
    const hero = side.effects ? heroPower(side) + (monsters ? monsterBonus.hero : 0) : 0;
    const archers = defending ? side.army[1] * archerDefense : 0;
    const mages = siege ? side.army[3] * mageSiege : 0;
    const monsterMages = monsters ? side.army[3] * monsterBonus.mage : 0;
    const troopParts = [
      ['Truppen', base],
      ['Berufssoldaten', trainingPower(side)],
      ['Konter', sum(counters)],
      ['Bogenschützen in Verteidigung', archers],
      ['Kampfmagier bei Belagerung', mages],
      ['Kampfmagier gegen Monster', monsterMages],
    ];
    const loss = moraleLoss(side, sum(troopParts.map(([, n]) => n)));
    const parts = [
      ['Held', hero],
      ...troopParts,
      [moraleText(side.moralePenalty || 0), -loss],
      ...extras,
    ].filter(([, n]) => n);
    return {
      factors,
      counters,
      base,
      hero,
      vsMonsters: monsters ? monsterBonus.hero + monsterMages : 0,
      archers,
      mages,
      parts,
      total: Math.max(0, sum(parts.map(([, n]) => n))),
    };
  }
  function matchup(g, p, other, key) {
    const attack = [],
      defense = [];
    if (key && p.tech.war === 3) attack.push(['Forschung Belagerung', 60]);
    if (key && key === p.home) attack.push(['Rückeroberung', 20]);
    if (other.effects) {
      defense.push(['Heiliges Schild', other.effects.shield]);
      if (key) {
        const town = g.vertices[key].town;
        if (town.owner === other.id)
          defense.push(
            [tier[town.level] + ' als Hauptstadt', town.level * 40],
            ['Stadtmauern', buildingCounts(g, other).wall * 40],
          );
      } else if (g.cells[other.pos].type === 'ore') defense.push(['Gebirge', 20]);
    }
    return {
      attack: formation(p, other, attack, false, !!key),
      defense: formation(other, p, defense, true, !!key),
    };
  }
  // Round the combined quota once before assigning casualties to the weakest troops.
  // Ignore floating point noise right above an integer, including in weighted forecasts.
  const roundLoss = (n) => Math.ceil(Math.max(0, n - 1e-9));
  function losses(army, side, opponent, reserve = 0) {
    const pressure = (0.4 * opponent.total) / side.total;
    const quota = sum(army.map((n, i) => n * Math.min(1, pressure / side.factors[i])));
    return lossesByType(army, Math.min(roundLoss(quota), Math.max(0, sum(army) - reserve)));
  }
  // Apply the final outcome, including a possible reversal, before removing defenders.
  function defenderLosses(other, result, won) {
    if (other.rank && won) return other.army;
    if (other.rank === 'dragon') return other.army.map(() => 0);
    // A repelled expedition must leave a garrison for the next attack.
    return losses(other.army, result.defense, result.attack, other.kind === 'Monster' ? 1 : 0);
  }
  const armyText = (army, side) =>
    army
      .map((n, i) => (n ? n + ' × ' + unitName(side, i) : ''))
      .filter(Boolean)
      .join(', ') || 'keine';
  // Use the same tie rule and integer casualties for the preview and the actual battle.
  function battleOutcome(p, sides, attackRoll, defenseRoll) {
    const attack = { ...sides.attack, total: sides.attack.total + 10 * attackRoll };
    const defense = { ...sides.defense, total: sides.defense.total + 10 * defenseRoll };
    return {
      attack,
      defense,
      won: attack.total > defense.total,
      ours: losses(p.army, attack, defense),
    };
  }
  function forecast(g, p, other, key) {
    const sides = matchup(g, p, other, key);
    const odds = battleOdds(sides.attack.total, sides.defense.total);
    const wins = { count: 0, ours: 0, theirs: 0 },
      defeats = { count: 0, ours: 0, theirs: 0 };
    for (let a = 1; a <= 6; a++) {
      for (let d = 1; d <= 6; d++) {
        const result = battleOutcome(p, sides, a, d);
        const weight = winWeight(odds, result.won);
        for (const [group, chance] of [
          [wins, weight],
          [defeats, 1 - weight],
        ]) {
          if (!chance) continue;
          group.count += chance;
          group.ours += chance * sum(result.ours);
          group.theirs += chance * sum(defenderLosses(other, result, group === wins));
        }
      }
    }
    const average = (group) =>
      group.count
        ? { ours: roundLoss(group.ours / group.count), theirs: roundLoss(group.theirs / group.count) }
        : null;
    return {
      ...sides,
      chance: odds.chance,
      victory: average(wins),
      defeat: average(defeats),
    };
  }
  function resolveBattle(g, p, other, key, random) {
    const sides = matchup(g, p, other, key);
    const odds = battleOdds(sides.attack.total, sides.defense.total);
    const result = battleOutcome(p, sides, die(random), die(random));
    const { attack, defense, ours } = result;
    const won = resolveRoll(odds, result.won, random());
    const theirs = defenderLosses(other, result, won);
    p.army = p.army.map((n, i) => n - ours[i]);
    other.army = other.army.map((n, i) => n - theirs[i]);
    return {
      won,
      report:
        attack.total +
        ' gegen ' +
        defense.total +
        ' · Held ' +
        signed(attack.hero) +
        (other.effects ? ' gegen ' + signed(defense.hero) : '') +
        (attack.vsMonsters ? ' · insgesamt +' + attack.vsMonsters + ' gegen Monster' : '') +
        (won !== result.won ? ' · Schicksalswende' : '') +
        '. Eigene Verluste · ' +
        armyText(ours, p) +
        '. Gegenseite · ' +
        armyText(theirs, other) +
        '.',
    };
  }
  function retreat(g, other) {
    // Retreat to the nearest free tile to the hero's own capital.
    const v = g.vertices[other.home];
    const dist = (c) => (c.x - v.x) ** 2 * 3 + (c.y - v.y) ** 2;
    other.pos = g.cells
      .filter((c) => !encounter(c) && !g.players.some((o) => o.pos === c.id))
      .sort((a, b) => dist(a) - dist(b))[0].id;
  }
  function fight(g, p, other, key, random) {
    const { won, report } = resolveBattle(g, p, other, key, random);
    if (!won) {
      other.xp++;
      retreat(g, p);
      return 'Niederlage gegen ' + other.name + ' · Rückzug. ' + report;
    }
    p.xp += 2;
    if (key) {
      g.vertices[key].town.control = p.id;
      if (control(g, other).length <= g.players.length / 2) other.dominion = 0;
    } else {
      const dest = other.pos;
      retreat(g, other);
      p.pos = dest;
      credit(p, 'Feldsieg · ' + other.name, 'gold', 2);
    }
    return (key ? 'Hauptstadt erobert' : 'Sieg über ' + other.name + ', +2 Gold') + ', +2 EP. ' + report;
  }
  const moveYield = 2;
  function move(g, p, id, random) {
    const c = g.cells[id];
    const other = g.players.find((o) => o !== p && o.pos === id);
    const site = encounter(c);
    check(reach(g, p).includes(id), 'Ziel außer Reichweite.');
    if (other) return fight(g, p, other, null, random);
    if (site) {
      const { won, report } = resolveBattle(g, p, site, null, random);
      if (!won) {
        if (c.type === 'ruin') c.guards = site.army;
        return site.title + ' · Niederlage. ' + report;
      }
      p.pos = id;
      delete c.guards;
      if (c.type === 'dragon') {
        c.cleared = true;
      } else {
        const types = Object.keys(goods);
        c.type = types[Math.floor(random() * types.length)];
        c.roll = site.rolls[Math.floor(random() * site.rolls.length)];
        delete c.rank;
        delete c.theme;
      }
      p.xp += site.xp;
      award(p, site.name, site.fame);
      credit(p, site.title, 'gold', site.gold);
      return (
        site.title +
        ' besiegt! +' +
        site.fame +
        ' Ruhm, +' +
        site.xp +
        ' EP, +' +
        site.gold +
        ' Gold. ' +
        (site.rolls ? `${terrain[c.type]} entsteht (Trefferzahl ${c.roll}). ` : '') +
        report
      );
    }
    p.pos = id;
    if (c.type in goods || c.type === 'mana') {
      fieldCredit(p, 'Bewegung · ' + terrain[c.type], c.type, moveYield, random);
      if (c.type === 'mana') return 'Manaquelle erreicht. +' + moveYield + ' Mana.';
      return terrain[c.type] + ' erreicht. +' + moveYield + ' ' + resources[c.type] + '.';
    }
    return terrain[c.type] + ' erreicht.';
  }
  function computerTrade(g, buyer, other, { give, take, amount, receive }) {
    const refuse = (reason) => other.name + ' lehnt ab. ' + reason;
    const occupied = g.vertices[other.home]?.town?.control === buyer.id;
    const nearbyArmy =
      size(buyer) > 0 &&
      (towns(g, other).some((k) => g.vertices[k].cells.includes(buyer.pos)) ||
        g.cells[buyer.pos]?.near.includes(other.pos) ||
        reach(g, buyer).includes(other.pos));
    check(!occupied && !nearbyArmy, refuse('Deine Armee bedroht das Reich unmittelbar.'));
    // Compare both sides with the same five pre-trade stocks, excluding mana.
    const bag = other.bag;
    const stock = Object.keys(goods).map((k) => bag[k]);
    const average = sum(stock) / stock.length;
    const useful = Math.min(amount, capacity(g, other).goods - bag[give]);
    check(useful > receive, refuse('Das Reich muss mehr einlagern können, als es abgibt.'));
    check(bag[take] > average, refuse('Kein Überschuss an ' + goods[take] + '.'));
    check(bag[give] < average, refuse('Kein Bedarf an ' + goods[give] + '.'));
    const remaining = bag[take] - receive;
    check(
      remaining >= (upkeep(other)[take] || 0),
      refuse('Die Armee braucht ' + goods[take] + ' für den Unterhalt.'),
    );
    check(
      remaining >= average * 0.8,
      refuse('Der verbleibende Vorrat an ' + goods[take] + ' wäre zu klein.'),
    );
  }
  // Check the entire offer against the original stocks before moving any goods.
  function quoteTrade(g, p, cmd) {
    const market = cmd.partner === 'market';
    const other = market ? null : g.players.find((o) => String(o.id) === String(cmd.partner));
    check(market || (other && other !== p), 'Ungültiger Handelspartner.');
    check(market || !p.computer, 'Computer eröffnen keinen Handel mit anderen Reichen.');
    const offered = {},
      requested = {};
    function pair(give, take, amount, receive) {
      check(
        Object.hasOwn(goods, give) && Object.hasOwn(goods, take) && give !== take,
        'Wähle zwei verschiedene Waren.',
      );
      offered[give] = (offered[give] || 0) + amount;
      requested[take] = (requested[take] || 0) + receive;
    }
    if (market) {
      const { rate, limit, maxGive } = marketTerms(buildingCounts(g, p).market);
      const exchanges = cmd.exchanges ?? [cmd];
      check(
        Array.isArray(exchanges) && exchanges.length > 0 && exchanges.length <= limit,
        'Ungültige Anzahl an Tauschvorgängen.',
      );
      let total = 0;
      for (const exchange of exchanges) {
        const { give, take, receive = 1, amount = rate * receive } = exchange;
        check(
          Number.isInteger(receive) && receive > 0 && amount === rate * receive,
          'Der Kurs beträgt 1 für ' + rate + '.',
        );
        total += amount;
        check(total <= maxGive, 'Du kannst höchstens ' + maxGive + ' Rohstoffe abgeben.');
        if (exchange.second !== undefined) {
          check(
            rate === 2 && receive === 1 && typeof exchange.second === 'string',
            'Gemischte Abgabe erst mit drei Marktplätzen.',
          );
          pair(give, take, 1, 1);
          pair(exchange.second, take, 1, 0);
        } else pair(give, take, amount, receive);
      }
    } else {
      const { give, take, amount, receive } = cmd;
      check(
        [amount, receive].every((n) => Number.isInteger(n) && n >= 1 && n <= 99),
        'Gib ganze Mengen von 1 bis 99 ein.',
      );
      pair(give, take, amount, receive);
      check(other.bag[take] >= receive, other.name + ' hat zu wenig ' + goods[take] + '.');
    }
    for (const [k, n] of Object.entries(offered)) {
      check(p.bag[k] >= n, 'Dir fehlen ' + (n - p.bag[k]) + ' ' + goods[k] + '.');
    }
    if (other?.computer) computerTrade(g, p, other, cmd);
    return { other, offered, requested };
  }
  function trade(g, p, cmd) {
    const { other, offered, requested } = quoteTrade(g, p, cmd);
    debit(p, offered);
    receive(p, other ? 'Handel · ' + other.name : 'Markt', requested);
    if (other) {
      debit(other, requested);
      receive(other, 'Handel · ' + p.name, offered);
    }
    const list = (items) =>
      Object.entries(items)
        .map(([k, n]) => n + ' ' + goods[k])
        .join(', ');
    return (
      'Tausch mit ' +
      (other ? other.name : 'Markt') +
      ' · ' +
      list(offered) +
      ' gegen ' +
      list(requested) +
      '.'
    );
  }
  // Commands are validated against the current seat, never against UI selection.
  function execute(g, cmd, random) {
    check(g.version === version, 'Andere Spielversion.');
    check(!g.win && !g.handoff, 'Der Zug ist beendet.');
    const p = g.players[g.active];
    const { type, key, index } = cmd;
    const town = g.vertices[key]?.town;
    let message;
    check(!p.done, 'Du hast diese Runde bereits beendet.');
    check(p.ap > 0, 'Keine Aktionspunkte mehr.');
    const action = actionType(g, cmd);
    check(!actionUsed(p, action), 'Diese Aktion hast du in diesem Zug bereits genutzt.');
    switch (type) {
      case 'trade':
        message = trade(g, p, cmd);
        break;
      case 'road': {
        check(Array.isArray(cmd.edges) && cmd.edges.length === 1 && typeof cmd.edges[0] === 'string');
        check(
          g.roads[cmd.edges[0]]?.owner === undefined,
          'Hier wurde schon eine Straße gebaut. Wähle eine andere Kante.',
        );
        check(
          roadClear(g, cmd.edges[0], p),
          'Fremde Straße oder Siedlung am Eckpunkt. Hier ist kein Anschluss mehr möglich.',
        );
        check(roads(g, p).includes(cmd.edges[0]), 'Wähle genau eine angeschlossene Straße.');
        pay(p, roadCost);
        g.roads[cmd.edges[0]].owner = p.id;
        message = 'Eine Straße gebaut.';
        break;
      }
      case 'village': {
        const problem = villageProblem(g, key, p);
        check(!problem, problem);
        pay(p, villageCost(g, p));
        const bonus = pioneer(g, p, key);
        g.vertices[key].town = { owner: p.id, level: 1, build: [] };
        message = 'Dorf gegründet.';
        if (bonus.wood) {
          credit(p, 'Pionierbonus', 'wood', bonus.wood);
          message += ' Pionierbonus +1 Holz';
          if (bonus.extra) {
            const type = g.cells[bonus.fresh[Math.floor(random() * bonus.fresh.length)]].type;
            fieldCredit(p, 'Pionierbonus', type, 1, random);
            message += ' und +1 ' + (goods[type] || 'Mana');
          }
          message += '.';
        }
        break;
      }
      case 'upgrade': {
        check(town?.owner === p.id && town.level < 3);
        const problem = upgradeProblem(g, p, town.level + 1);
        check(!problem, problem);
        pay(p, costs[town.level + 1]);
        message = 'Ausbau zur ' + tier[++town.level] + '.';
        break;
      }
      case 'building': {
        check(town?.owner === p.id && town.build.length < buildingSlots[town.level]);
        check(Object.hasOwn(buildings, cmd.item));
        const problem = buildingProblem(g, key, cmd.item);
        check(!problem, problem);
        pay(p, buildings[cmd.item].cost);
        town.build.push(cmd.item);
        message = buildings[cmd.item].name + ' errichtet.';
        break;
      }
      case 'tower': {
        check(town?.owner === p.id && towerLevel(town) > 0);
        const plan = towerPlan(g, p, key);
        check(plan, 'Der Magierturm ist bereits voll ausgebaut.');
        check(!plan.missing.length, 'Benötigt · ' + plan.missing.join(', '));
        pay(p, plan.cost);
        town.tower = plan.level;
        message = 'Magierturm auf Stufe ' + plan.level + ' ausgebaut.';
        break;
      }
      case 'recruit': {
        let counts = cmd.counts;
        // The simulation still submits single-unit orders.
        if (counts === undefined) {
          check(Number.isInteger(index) && units[index]);
          counts = units.map((_, i) => (i === index ? cmd.count : 0));
        }
        check(Array.isArray(counts) && counts.length === units.length);
        const limits = recruitment(g, p);
        for (const [i, n] of counts.entries()) {
          check(Number.isSafeInteger(n) && n >= 0);
          if (!n) continue;
          const { limit, missing } = limits[i];
          check(!missing.length, 'Es fehlt noch ' + missing.join(', ') + '.');
          check(n <= limit, 'Maximal ' + limit + ' × ' + unitName(p, i) + ' pro Rekrutierung.');
        }
        const plan = recruitPlan(p, counts);
        check(plan.total > 0, 'Wähle mindestens eine Einheit.');
        pay(p, plan.cost);
        p.army = plan.army;
        message = armyText(counts, p) + ' rekrutiert.' + (p.race === 3 ? ' +1 Miliz.' : '');
        break;
      }
      case 'research':
        check(Object.hasOwn(tech, key) && p.tech[key] < 3);
        pay(p, price(p, key));
        message = tech[key][p.tech[key]++][0] + ' erforscht.';
        break;
      case 'spell':
        message = cast(g, p, cmd);
        break;
      case 'move':
        message = move(g, p, index, random);
        break;
      case 'siege':
        check(sieges(g, p).includes(key));
        message = fight(g, p, g.players[town.control], key, random);
        break;
      case 'pass':
        p.ap = 1;
        message = 'Für diese Runde gepasst.';
        break;
      default:
        throw new Error('Unbekannte Aktion.');
    }
    p.used.push(action);
    if (type !== 'trade') p.ap--;
    return message;
  }
  function act(g, cmd, random = Math.random) {
    if (g.setup) {
      check(g.version === version && !g.win, 'Andere Spielversion oder Partie beendet.');
      return place(g, cmd, random);
    }
    const message = execute(g, cmd, random);
    finishTurn(g, message, random);
    return message;
  }
  // Reuse the real costs, unit grants and market rules before showing a warning.
  // Don't roll a future battle or simulate end-of-round income.
  function foodRisks(g, cmd) {
    if (g.setup) return [];
    const active = g.players[g.active];
    if (actionType(g, cmd) === 'attack') return active.ap === 1 && shortage(active) ? [active] : [];
    const preview = structuredClone(g);
    execute(preview, cmd, () => 0);
    return preview.players.filter(
      (p) =>
        shortage(p) > 0 &&
        (shortage(p) > shortage(g.players[p.id]) || (p.id === g.active && !p.ap)) &&
        (p.id === g.active || cmd.type === 'trade'),
    );
  }
  return {
    goods,
    schools,
    resources,
    terrain,
    races,
    units,
    strongestFirst,
    unitName,
    monsterThemes,
    monsterBonus,
    trainingBonus,
    trainingPower,
    buildings,
    branches,
    tech,
    spells,
    tier,
    signed,
    buildingSlots,
    fieldYield,
    costs,
    roadCost,
    villageCost,
    version,
    difficulties,
    target,
    dominionGain,
    expeditions,
    requiredTower,
    spellTower,
    affinities,
    schoolsFor,
    manaCircle,
    manaShares,
    terrainCounts,
    distance,
    towers,
    map,
    create,
    act,
    towns,
    startBonus,
    buildingCounts,
    buildingIncome,
    requiredTerrain,
    buildingSite,
    buildingProblem,
    towerLevel,
    maxTower,
    towerPlan,
    capacity,
    surplus,
    owns: (g, p, id) => buildingCounts(g, p)[id] > 0,
    product,
    recruitment,
    recruitCost,
    recruitPlan,
    moveYield,
    level,
    strength,
    heroPower,
    heroParts,
    control,
    supply,
    upkeep,
    upkeepStatus,
    moraleText,
    price,
    spellCost,
    marketTerms,
    rate: (g, p) => marketTerms(buildingCounts(g, p).market).rate,
    quoteTrade,
    enough,
    productiveFields,
    fieldBlocker,
    fieldTypes,
    roads,
    roadClear,
    startTypes,
    roadCount,
    rankMinimum,
    racialGlory,
    sites,
    villageProblem,
    startSites,
    startRoads,
    upgradeProblem,
    tierCounts,
    pioneer,
    longestRoad,
    speed,
    reach,
    sieges,
    scores,
    restore,
    actionType,
    actionUsed,
    archerDefense,
    mageSiege,
    size,
    shortage,
    foodRisks,
    encounter,
    matchup,
    forecast,
    armyText,
  };
})();
if (typeof module !== 'undefined') module.exports = World;
