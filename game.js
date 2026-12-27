// The same rules run in the browser and in Node's test runner.
const World = (() => {
  'use strict';
  const goods = { wood: 'Holz', stone: 'Stein', food: 'Nahrung', ore: 'Erz', gold: 'Gold' };
  const schools = { red: 'Feuer', green: 'Natur', blue: 'Arkan', white: 'Licht', dark: 'Schatten' };
  const resources = { ...goods, ...schools };
  const terrain = {
    wood: 'Wald',
    stone: 'Hügelland',
    food: 'Kornfeld',
    ore: 'Gebirge',
    gold: 'Goldmine',
    red: 'Vulkan',
    green: 'Heiliger Hain',
    blue: 'Kristallfeld',
    white: 'Heiligtum',
    dark: 'Sumpf',
    ruin: 'Ruinen',
    dragon: 'Drachenhort',
  };
  const races = [
    {
      name: 'Menschen',
      hero: 'Alrik',
      role: 'Krieger',
      mana: 'white',
      resource: 'gold',
      power: 20,
      bonus: '+20 Kampfkraft.',
    },
    {
      name: 'Elfen',
      hero: 'Liora',
      role: 'Druidin',
      mana: 'green',
      resource: 'wood',
      power: 0,
      bonus: '+1 Bewegung und +1 Naturmana je Runde.',
    },
    {
      name: 'Zwerge',
      hero: 'Borin',
      role: 'Runenmeister',
      mana: 'blue',
      resource: 'ore',
      power: 10,
      bonus: '+10 Kampfkraft, +1 Erz je Runde. Gebirge kosten 1 Schritt.',
    },
    {
      name: 'Orks',
      hero: 'Urga',
      role: 'Schamanin',
      mana: 'red',
      resource: 'food',
      power: 10,
      bonus: '+10 Kampfkraft und +1 Miliz je Rekrutierung.',
    },
    {
      name: 'Schattenelfen',
      hero: 'Nerys',
      role: 'Schattenweberin',
      mana: 'dark',
      resource: 'stone',
      power: 0,
      bonus: 'Schattenzauber kosten 1 Mana weniger, mindestens 1.',
    },
  ];
  const startingStock = {
    wood: 4,
    stone: 3,
    food: 5,
    ore: 2,
    gold: 2,
    red: 2,
    blue: 2,
    white: 2,
    green: 2,
    dark: 2,
  };
  const startBonus = (race) => ({ [race.mana]: 2, [race.resource]: 1 });
  function initialStock(race) {
    const bag = { ...startingStock };
    for (const [k, n] of Object.entries(startBonus(race))) bag[k] += n;
    return bag;
  }
  // The equipment budget determines base power. Each type counters one other type.
  const value = { food: 10, wood: 10, ore: 16, gold: 14, red: 14, blue: 14 };
  const units = [
    { name: 'Miliz', cost: { food: 1 }, beats: 4, training: 'barracks', base: 1 },
    { name: 'Speerträger', cost: { ore: 1 }, beats: 3, training: 'barracks' },
    { name: 'Bogenschütze', cost: { wood: 1, ore: 1 }, beats: 0, training: 'range', requires: ['barracks'] },
    {
      name: 'Ritter',
      cost: { gold: 2, ore: 2 },
      beats: 2,
      training: 'stable',
      requires: ['barracks', 'forge'],
      city: true,
    },
    {
      name: 'Kampfmagier',
      cost: { gold: 1, red: 1, blue: 1 },
      beats: 1,
      training: 'tower',
      requires: ['barracks'],
      city: true,
    },
  ].map((u) => ({ ...u, strength: Object.entries(u.cost).reduce((n, [k, q]) => n + value[k] * q, 0) }));
  const advantage = 50,
    penalty = 30;
  const expeditions = {
    1: { name: 'Ruine I', army: [2, 1, 0, 0, 0], xp: 2, fame: 1, gold: 2 },
    2: { name: 'Ruine II', army: [1, 2, 2, 0, 0], xp: 4, fame: 2, gold: 4 },
    3: { name: 'Ruine III', army: [0, 2, 2, 1, 1], xp: 7, fame: 3, gold: 7 },
    dragon: { name: 'Drachenhort', army: [0, 0, 2, 2, 2], xp: 10, fame: 4, gold: 10 },
  };
  function encounter(c) {
    if (!c || c.cleared || !['ruin', 'dragon'].includes(c.type)) return null;
    const site = expeditions[c.type === 'dragon' ? 'dragon' : c.rank || 1];
    return { ...site, army: c.guards || site.army };
  }
  function rankRuins(cells, random) {
    const deck = shuffle([1, 1, 1, 1, 2, 2, 2, 2, 3, 3], random);
    for (const c of cells) if (c.type === 'ruin') c.rank = deck.pop();
  }
  const buildings = {
    barracks: {
      name: 'Kaserne',
      cost: { wood: 2, ore: 1 },
      detail: '+1 Miliz je Runde. Erhöht das Limit für Miliz und Speerträger um 1.',
    },
    range: {
      name: 'Schießplatz',
      cost: { wood: 2, stone: 1 },
      detail: 'Mit Kaserne kannst du 1 Bogenschützen je Schießplatz anwerben.',
    },
    stable: {
      name: 'Stall',
      cost: { wood: 2, food: 2, gold: 1 },
      detail: 'Mit Stadt, Kaserne und Schmiede kannst du 1 Ritter je Stall anwerben.',
    },
    tower: {
      name: 'Magierturm',
      cost: { stone: 2, gold: 2 },
      resource: 'mana',
      detail: 'Mit Stadt und Kaserne kannst du 1 Kampfmagier je Turm anwerben.',
    },
    market: { name: 'Marktplatz', cost: { wood: 1, gold: 1 }, resource: 'gold' },
    mill: { name: 'Sägewerk', cost: { wood: 2, stone: 1 }, resource: 'wood' },
    quarry: { name: 'Steinbruch', cost: { wood: 2, food: 1 }, resource: 'stone' },
    farm: { name: 'Bauernhof', cost: { wood: 1, stone: 1 }, resource: 'food' },
    forge: {
      name: 'Schmiede',
      cost: { wood: 2, stone: 2 },
      resource: 'ore',
      detail: 'Voraussetzung für Ritter.',
    },
    mint: { name: 'Münzprägerei', cost: { stone: 2, ore: 2 }, resource: 'gold' },
    wall: { name: 'Stadtmauer', cost: { stone: 3 }, detail: '+40 bei der Verteidigung der Hauptstadt.' },
    tavern: { name: 'Taverne', cost: { wood: 2, food: 2 }, detail: '+1 Erfahrung je Runde.' },
  };
  const product = (building, p) => (building.resource === 'mana' ? races[p.race].mana : building.resource);
  const branches = { economy: 'Wirtschaft', war: 'Militär', magic: 'Magie' };
  const tech = {
    economy: [
      ['Handelsgilden', '+1 Gold je Wurf mit eigenem Feldertrag'],
      ['Forstwirtschaft', '+1 je Wald oder Hügelland bei der Ernte dieser Sorte'],
      ['Bankwesen', '+1 Gold je eigener Stadt oder Metropole pro Runde'],
    ],
    war: [
      ['Berufssoldaten', '+30 Kampfkraft'],
      ['Logistik', 'Halber Unterhalt, abgerundet'],
      ['Belagerung', '+60 im Angriff auf Hauptstädte'],
    ],
    magic: [
      ['Manaspeicher', '+1 je passendem Manafeld bei der Ernte'],
      ['Portale', '+2 Bewegung'],
      ['Meisterzauber', 'Zauber kosten 1 Mana weniger'],
    ],
  };
  const spells = {
    red: [
      ['Blitzschlag', 2, 'Entferne 1 Einheit.', 'enemy'],
      ['Feuerball', 4, 'Entferne 3 Einheiten.', 'enemy'],
      ['Flammenschwert', 5, '+80 Kampfkraft bis Rundenende.'],
      ['Feuersturm', 7, 'Entferne 6 Einheiten.', 'enemy'],
      ['Meteor', 10, 'Halbiere die Armee und vernichte bis zu 5 Stein.', 'enemy'],
    ],
    green: [
      ['Fruchtbarkeit', 2, '+4 Nahrung.'],
      ['Waldwachstum', 3, '+5 Holz.'],
      ['Wolfsrudel', 4, '+2 Speerträger.'],
      ['Wurzeln', 5, 'Verhindere Bewegung und Angriffe bis Rundenende.', 'enemy'],
      ['Lebensbaum', 8, '+1 Ruhm, +3 Erfahrung.'],
    ],
    blue: [
      ['Verwandlung', 2, '+2 Erz.'],
      ['Windlauf', 3, '+4 Bewegung bis Rundenende.'],
      ['Magische Barriere', 4, 'Schütze dich bis Rundenende vor fremden Zaubern.'],
      ['Gedankenkontrolle', 6, 'Übernimm die stärkste Einheit.', 'enemy'],
      ['Zeitfalte', 9, 'Sofort eine volle Ernte aller erschlossenen Rohstoffe.'],
    ],
    white: [
      ['Heilung', 2, 'Löse Wurzeln und Flüche. Erhalte 1 Miliz.'],
      ['Segnung', 3, '+3 Erfahrung.'],
      ['Heiliges Schild', 4, '+100 Verteidigung bis Rundenende.'],
      ['Paladine', 6, '+2 Ritter.'],
      ['Göttliches Licht', 10, '+2 Ruhm.'],
    ],
    dark: [
      ['Fluch', 2, '−40 Kampfkraft bis Rundenende.', 'enemy'],
      ['Seelendieb', 3, 'Stiehl bis zu 3 Gold.', 'enemy'],
      ['Tote erwecken', 4, '+5 Milizen.'],
      ['Hungersnot', 6, 'Vernichte bis zu 10 Nahrung.', 'enemy'],
      ['Armee der Toten', 9, '+5 Bogenschützen.'],
    ],
  };
  const tier = ['', 'Dorf', 'Stadt', 'Metropole'];
  const costs = [
    null,
    { wood: 2, stone: 1, food: 1 },
    { stone: 2, wood: 2, food: 2 },
    { stone: 4, wood: 3, gold: 3 },
  ];
  const target = 15;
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
    for (let r = -4; r <= 4; r++)
      for (let q = -4; q <= 4; q++) {
        if (Math.abs(r + q) > 4) continue;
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
    const starts = ['-5,-5', '0,-10', '5,-5', '5,5', '0,10', '-5,5'];
    const positions = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 2, 3, 5], 5: [0, 1, 2, 3, 5], 6: [0, 1, 2, 3, 4, 5] };
    const homes = positions[count].map((i) => starts[i]);
    const pool = Object.entries({
      wood: 10,
      stone: 8,
      food: 10,
      ore: 7,
      gold: 4,
      red: 2,
      green: 2,
      blue: 3,
      white: 2,
      dark: 2,
      ruin: 10,
    }).flatMap(([k, n]) => Array(n).fill(k));
    cells[30].type = 'dragon';
    homes.forEach((key, owner) => {
      const v = vertices[key];
      v.town = { owner, level: 1, build: [], capital: true, control: owner };
      // Equal opening production odds, shuffled terrain around each home.
      const types = shuffle(['wood', 'food', 'stone'], random);
      v.cells.forEach((i, j) => {
        cells[i].type = types[j];
        pool.splice(pool.indexOf(types[j]), 1);
      });
    });
    shuffle(pool, random);
    const numbers = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 4, 5, 6, 8, 9, 10];
    let bag = [];
    for (const c of cells) {
      c.type ??= pool.pop();
      if (c.type in resources) {
        if (!bag.length) bag = shuffle([...numbers], random);
        c.roll = bag.pop();
      }
    }
    homes.forEach((k) =>
      vertices[k].cells.forEach((i, j) => {
        cells[i].roll = [5, 8, 9][j];
      }),
    );
    rankRuins(cells, random);
    return { cells, vertices, roads, homes };
  }
  const turnDefaults = () => ({ ap: 2, used: [], effects: { boost: 0, curse: 0, shield: 0, speed: 0 } });
  const startingArmy = [2, 1, 0, 0, 0];
  function create(config, board = map(config.length), gloryTarget = target, soloBonuses = false) {
    check(Number.isSafeInteger(gloryTarget) && gloryTarget > 0, 'Ungültiges Ruhmziel.');
    check(config.length >= 1 && config.length <= 6 && config.length === board.homes.length);
    const g = {
      ...structuredClone(board),
      target: gloryTarget,
      soloBonuses: config.length === 1 && soloBonuses,
      round: 1,
      rolls: [],
      events: [],
      version: 2,
      active: 0,
      history: [],
      handoff: null,
      win: null,
      players: config.map(({ name, race }, id) => ({
        ...turnDefaults(),
        id,
        name,
        race,
        home: board.homes[id],
        pos: board.vertices[board.homes[id]].cells[1],
        bag: initialStock(races[race]),
        income: startBonus(races[race]),
        xp: 0,
        army: [...startingArmy],
        tech: { economy: 0, war: 0, magic: 0 },
        honors: {},
        freeFrom: 0,
        reign: 0,
      })),
    };
    log(g, 'Startvorräte und Volksboni verteilt. Die erste Produktion folgt in Runde 2.');
    return g;
  }
  // Old saves had four interleaved actions. Keep the current round and its production.
  function restore(g) {
    g.soloBonuses ??= false;
    if (!Number.isSafeInteger(g.target) || g.target < 1) g.target = target;
    if (g.version === 2) return g;
    rankRuins(g.cells, Math.random);
    for (const p of g.players) {
      p.ap = p.ap > 0 ? 2 : 0;
      p.used = p.harvested ? ['harvest'] : [];
      p.freeFrom = 0;
      p.honors = p.fame ? { 'Frühere Abenteuer und Zauber': p.fame } : {};
      for (const key of ['boost', 'curse', 'shield']) p.effects[key] *= 10;
      delete p.fame;
      delete p.harvested;
    }
    g.version = 2;
    return g;
  }
  const towns = (g, p) => Object.keys(g.vertices).filter((k) => g.vertices[k].town?.owner === p.id);
  function buildingCounts(g, p) {
    const counts = Object.fromEntries(Object.keys(buildings).map((k) => [k, 0]));
    for (const key of towns(g, p)) {
      for (const id of g.vertices[key].town.build) counts[id]++;
    }
    return counts;
  }
  function buildingIncome(p, counts) {
    const income = {};
    for (const [id, n] of Object.entries(counts)) {
      const key = product(buildings[id], p);
      if (key && n) income[key] = (income[key] || 0) + n;
    }
    return income;
  }
  // One training site sets the batch size. Other requirements unlock the unit once per realm.
  function recruitment(g, p) {
    const counts = buildingCounts(g, p);
    const city = towns(g, p).some((key) => g.vertices[key].town.level >= 2);
    return units.map((unit) => {
      const requirements = [...(unit.requires || [])];
      if (!unit.base) requirements.push(unit.training);
      const missing = requirements.filter((id) => !counts[id]).map((id) => buildings[id].name);
      if (unit.city && !city) missing.push('Stadt');
      const limit = missing.length ? 0 : (unit.base || 0) + counts[unit.training];
      return { limit, missing };
    });
  }
  const recruitCost = (unit, count) =>
    Object.fromEntries(Object.entries(unit.cost).map(([k, n]) => [k, n * count]));
  const level = (p) => Math.min(10, 1 + Math.floor(p.xp / 3));
  const size = (p) => sum(p.army);
  const troopPower = (p) => sum(p.army.map((n, i) => n * units[i].strength));
  const strength = (p) =>
    Math.max(
      0,
      level(p) * 10 +
        races[p.race].power +
        troopPower(p) +
        (p.tech.war >= 1 ? 30 : 0) +
        p.effects.boost -
        p.effects.curse,
    );
  const control = (g, p) => g.homes.filter((k) => g.vertices[k].town.control === p.id);
  function supply(p) {
    const food = Math.ceil(sum(p.army) / 3);
    return p.tech.war >= 2 ? Math.floor(food / 2) : food;
  }
  const shortage = (p) => Math.max(0, supply(p) - p.bag.food);
  const price = (p, branch) => ({ gold: 2 + p.tech[branch], ore: p.tech[branch] });
  const spellCost = (p, key, i) => ({
    [key]: Math.max(
      1,
      spells[key][i][1] - Number(p.tech.magic === 3) - Number(p.race === 4 && key === 'dark'),
    ),
  });
  function marketTerms(markets) {
    const rate = markets ? 2 : 3;
    const limit = markets + 1;
    return { rate, limit, maxGive: rate * limit };
  }
  const enough = (p, cost) => Object.entries(cost).every(([k, n]) => p.bag[k] >= n);
  function add(p, items, times = 1) {
    for (const [k, n] of Object.entries(items)) p.bag[k] += n * times;
  }
  function pay(p, cost) {
    check(enough(p, cost), 'Zu wenig Vorräte.');
    add(p, cost, -1);
  }
  function log(g, text) {
    g.history.unshift({ round: g.round, text });
    g.history.length = Math.min(100, g.history.length);
  }
  function produce(g, random) {
    const before = g.players.map((p) => ({ ...p.bag }));
    g.rolls = [];
    g.events = [];
    for (const p of g.players) {
      Object.assign(p, turnDefaults());
      p.bag[races[p.race].mana] += p.race === 1 ? 2 : 1;
      if (p.race === 2) p.bag.ore++;
      const counts = buildingCounts(g, p);
      add(p, buildingIncome(p, counts));
      p.army[0] += counts.barracks;
      p.xp += counts.tavern;
      if (p.tech.economy >= 3) p.bag.gold += towns(g, p).filter((k) => g.vertices[k].town.level >= 2).length;
    }
    const events = [
      ['Goldrausch', { gold: 2 }],
      ['Reiche Ernte', { food: 3 }],
      ['Wanderhändler', { stone: 1, wood: 2 }],
      ['Magischer Sturm', { red: 1, green: 1, blue: 1, dark: 1, white: 1 }],
    ];
    for (let i = 0; i < 3; i++) {
      const n = die(random) + die(random);
      g.rolls.push(n);
      if (n === 7) {
        const [name, gain] = events[Math.floor(random() * events.length)];
        for (const p of g.players) add(p, gain);
        g.events.push(
          name +
            ' (alle ' +
            Object.entries(gain)
              .map(([k, v]) => '+' + v + ' ' + resources[k])
              .join(', ') +
            ')',
        );
      } else {
        const producers = new Set();
        for (const v of Object.values(g.vertices)) {
          if (!v.town) continue;
          for (const id of v.cells) {
            const c = g.cells[id];
            if (c.roll === n) {
              const owner = g.players[v.town.owner];
              owner.bag[c.type] += v.town.level;
              producers.add(owner);
            }
          }
        }
        for (const p of producers) if (p.tech.economy >= 1) p.bag.gold++;
      }
    }
    for (const p of g.players) {
      p.income = Object.fromEntries(Object.keys(resources).map((k) => [k, p.bag[k] - before[p.id][k]]));
    }
    log(g, 'Produktion ' + g.rolls.join(' · ') + (g.events.length ? ' – ' + g.events.join(', ') : ''));
  }
  function harvests(g, p) {
    // A tile shared by two settlements is harvested only at the higher level.
    const fields = new Map(),
      yields = {};
    for (const key of towns(g, p)) {
      const v = g.vertices[key];
      for (const id of v.cells) fields.set(id, Math.max(fields.get(id) || 0, v.town.level));
    }
    for (const key of Object.keys(resources)) {
      const source = {
        fields: 0,
        levels: 0,
        hits: 0,
        research: 0,
      };
      for (const [id, n] of fields) {
        const c = g.cells[id];
        if (c.type !== key) continue;
        source.fields++;
        source.levels += n;
        if (g.rolls.includes(c.roll)) source.hits++;
      }
      if (
        (p.tech.economy >= 2 && (key === 'wood' || key === 'stone')) ||
        (p.tech.magic >= 1 && Object.hasOwn(schools, key))
      )
        source.research = source.fields;
      source.total = source.levels + source.hits + source.research;
      if (source.total) yields[key] = source;
    }
    return yields;
  }
  function roads(g, p) {
    const connected = (k) => {
      const v = g.vertices[k];
      return v.town ? v.town.owner === p.id : v.roads.some((e) => g.roads[e].owner === p.id);
    };
    return Object.keys(g.roads).filter(
      (e) => g.roads[e].owner === undefined && g.roads[e].ends.some(connected),
    );
  }
  function sites(g, p) {
    return Object.keys(g.vertices).filter((k) => {
      const v = g.vertices[k];
      return (
        !v.town &&
        v.roads.some((e) => g.roads[e].owner === p.id) &&
        !v.roads.some((e) => g.roads[e].ends.some((end) => g.vertices[end].town))
      );
    });
  }
  const speed = (p) => 2 + Number(p.race === 1) + p.effects.speed + (p.tech.magic >= 2 ? 2 : 0);
  const bound = (g, p) => p.freeFrom > g.round;
  function actionType(g, cmd) {
    if (cmd.type === 'siege') return 'attack';
    if (
      cmd.type === 'move' &&
      (encounter(g.cells[cmd.index]) || g.players.some((o) => o.pos === cmd.index && o.id !== g.active))
    )
      return 'attack';
    return cmd.type;
  }
  function reach(g, p) {
    if (p.effects.roots || bound(g, p)) return [];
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
      .filter((i) => {
        const occupant = g.players.find((o) => o.pos === i && o !== p);
        if (occupant && bound(g, occupant)) return false;
        const site = encounter(g.cells[i]);
        if (i === p.pos && !site) return false;
        return !p.used.includes(occupant || site ? 'attack' : 'move');
      });
  }
  function sieges(g, p) {
    if (bound(g, p) || p.used.includes('attack')) return [];
    return g.homes.filter(
      (k) => !p.effects.roots && g.vertices[k].town.control !== p.id && g.vertices[k].cells.includes(p.pos),
    );
  }
  function award(p, reason, n) {
    p.honors[reason] = (p.honors[reason] || 0) + n;
  }
  const roadCount = (g, p) => Object.values(g.roads).filter((r) => r.owner === p.id).length;
  function scores(g) {
    const networks = g.players.map((p) => roadCount(g, p));
    const armies = g.players.map(troopPower);
    const experience = g.players.map((p) => p.xp);
    function uniqueBest(list, id, baseline = 0) {
      if (list.length === 1) return g.soloBonuses && list[id] > baseline ? 2 : 0;
      return list[id] > Math.max(...list.filter((_, i) => i !== id)) ? 2 : 0;
    }
    return g.players.map((p) => {
      const parts = {
        Dörfer: 0,
        Städte: 0,
        Metropolen: 0,
        ...p.honors,
        ...Object.fromEntries(
          Object.keys(branches)
            .filter((k) => p.tech[k] === 3)
            .map((k) => ['Forschung ' + branches[k], 2]),
        ),
        'Fremde Hauptstädte': 3 * control(g, p).filter((k) => k !== p.home).length,
        'Größtes Straßennetz': uniqueBest(networks, p.id),
        'Stärkste Armee': uniqueBest(armies, p.id, troopPower({ army: startingArmy })),
        'Erfahrenster Held': uniqueBest(experience, p.id),
      };
      for (const k of towns(g, p)) {
        const n = g.vertices[k].town.level;
        parts[['', 'Dörfer', 'Städte', 'Metropolen'][n]] += n;
      }
      return { parts, total: sum(Object.values(parts)) };
    });
  }
  function casualties(p, n) {
    const before = sum(p.army);
    for (const i of [0, 1, 2, 4, 3]) {
      const lost = Math.min(n, p.army[i]);
      p.army[i] -= lost;
      n -= lost;
    }
    return before - sum(p.army);
  }
  function finishTurn(g, message, random) {
    const prev = g.active;
    log(g, g.players[prev].name + ' – ' + message);
    if (g.players[prev].ap > 0) return;
    if (!g.players.some((p) => p.ap > 0)) {
      const hunger = [];
      for (const p of g.players) {
        const missing = shortage(p);
        p.bag.food = Math.max(0, p.bag.food - supply(p));
        if (missing) {
          const report = p.name + ' verliert ' + casualties(p, missing) + ' Einh. durch Hunger.';
          hunger.push(report);
          log(g, report);
        }
        const majority = g.players.length > 1 && control(g, p).length > g.players.length / 2;
        p.reign = majority ? p.reign + 1 : 0;
      }
      const totals = scores(g).map((s) => s.total);
      const high = Math.max(...totals);
      const victor = g.players.find((p) => p.reign >= 2);
      if (victor || (high >= g.target && totals.filter((n) => n === high).length === 1)) {
        g.win = {
          hunger,
          message,
          prev,
          id: victor ? victor.id : totals.indexOf(high),
          reason: victor ? 'Militärsieg' : 'Ruhmessieg',
        };
        return;
      }
      g.round++;
      g.active = (prev + 1) % g.players.length;
      produce(g, random);
      g.handoff = { prev, message, hunger, newRound: true };
    } else {
      do {
        g.active = (g.active + 1) % g.players.length;
      } while (!g.players[g.active].ap);
      if (prev !== g.active) g.handoff = { prev, message, newRound: false };
    }
  }

  function cast(g, p, { key, index, enemy }) {
    const spell = spells[key]?.[index];
    check(spell);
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
    const effects = {
      red: [
        () => hit(1),
        () => hit(3),
        () => (p.effects.boost += 80),
        () => hit(6),
        () => {
          hit(Math.ceil(sum(other.army) / 2));
          other.bag.stone = Math.max(0, other.bag.stone - 5);
          result += ' Bis zu 5 Stein zerstört.';
        },
      ],
      green: [
        () => (p.bag.food += 4),
        () => (p.bag.wood += 5),
        () => (p.army[1] += 2),
        () => (other.effects.roots = true),
        () => {
          award(p, 'Lebensbaum', 1);
          p.xp += 3;
        },
      ],
      blue: [
        () => (p.bag.ore += 2),
        () => (p.effects.speed += 4),
        () => (p.effects.barrier = true),
        () => {
          const i = [3, 4, 2, 1, 0].find((j) => other.army[j]);
          other.army[i]--;
          p.army[i]++;
          result = units[i].name + ' übernommen.';
        },
        () => {
          for (const [resource, harvest] of Object.entries(harvests(g, p))) p.bag[resource] += harvest.total;
        },
      ],
      white: [
        () => {
          p.effects.curse = 0;
          p.effects.roots = false;
          p.army[0]++;
        },
        () => (p.xp += 3),
        () => (p.effects.shield += 100),
        () => (p.army[3] += 2),
        () => award(p, 'Göttliches Licht', 2),
      ],
      dark: [
        () => (other.effects.curse += 40),
        () => {
          const n = Math.min(3, other.bag.gold);
          other.bag.gold -= n;
          p.bag.gold += n;
          result = n + ' Gold gestohlen.';
        },
        () => (p.army[0] += 5),
        () => {
          const n = Math.min(other.bag.food, 10);
          other.bag.food -= n;
          result = n + ' Nahrung zerstört.';
        },
        () => (p.army[2] += 5),
      ],
    };
    effects[key][index]();
    return spell[0] + (spell[3] ? ' gegen ' + other.name : '') + ' · ' + result;
  }
  // Weight counter bonuses by opposing equipment value, not just head count.
  // A single cheap counter in a large army cannot negate an entire formation.
  function formation(side, enemy, extra = 0) {
    const opposing = troopPower(enemy);
    const factors = units.map((unit, i) => {
      if (!opposing) return 1;
      const bonus = sum(
        units.map((foe, j) => {
          const percent = unit.beats === j ? advantage : foe.beats === i ? -penalty : 0;
          return percent * foe.strength * enemy.army[j];
        }),
      );
      return 1 + bonus / (100 * opposing);
    });
    const base = troopPower(side);
    const adjusted = Math.round(sum(side.army.map((n, i) => n * units[i].strength * factors[i])));
    const leaders = side.effects ? strength(side) - base : 0;
    return { factors, base, adjusted, total: Math.max(0, adjusted + leaders + extra) };
  }
  function matchup(g, p, other, key) {
    const attack = key && p.tech.war === 3 ? 60 : 0;
    let defense = 0;
    if (other.effects) {
      defense = other.effects.shield;
      if (key) defense += g.vertices[key].town.level * 20 + buildingCounts(g, other).wall * 40;
      else {
        const type = g.cells[other.pos].type;
        defense += type === 'ore' ? 20 : type === 'wood' ? other.army[2] * 10 : 0;
      }
    }
    return { attack: formation(p, other, attack), defense: formation(other, p, defense) };
  }
  // Estimate losses simultaneously. Vulnerable units take more of the damage.
  // Allocate integer losses by largest remainder so rounding five small stacks
  // separately cannot turn a pitched battle into a bloodless victory.
  function losses(army, side, opponent) {
    const pressure = (0.4 * opponent.total) / side.total;
    const quotas = army.map((n, i) => n * Math.min(1, pressure / side.factors[i]));
    const counts = quotas.map(Math.floor);
    const target = Math.min(sum(army), Math.max(1, Math.round(sum(quotas))));
    const order = units
      .map((_, i) => i)
      .sort(
        (a, b) => quotas[b] - counts[b] - (quotas[a] - counts[a]) || units[a].strength - units[b].strength,
      );
    for (const i of order) {
      if (sum(counts) >= target) break;
      if (counts[i] < army[i]) counts[i]++;
    }
    return counts;
  }
  const armyText = (army) =>
    army
      .map((n, i) => (n ? n + ' × ' + units[i].name : ''))
      .filter(Boolean)
      .join(', ') || 'keine';
  // Use the same tie rule and integer casualties for the preview and the actual battle.
  function battleOutcome(p, other, sides, attackRoll, defenseRoll) {
    const attack = { ...sides.attack, total: sides.attack.total + 10 * attackRoll };
    const defense = { ...sides.defense, total: sides.defense.total + 10 * defenseRoll };
    return {
      attack,
      defense,
      won: attack.total > defense.total,
      ours: losses(p.army, attack, defense),
      theirs: losses(other.army, defense, attack),
    };
  }
  function forecast(g, p, other, key) {
    const sides = matchup(g, p, other, key);
    const wins = { count: 0, ours: 0, theirs: 0 },
      defeats = { count: 0, ours: 0, theirs: 0 };
    for (let a = 1; a <= 6; a++) {
      for (let d = 1; d <= 6; d++) {
        const result = battleOutcome(p, other, sides, a, d);
        const group = result.won ? wins : defeats;
        group.count++;
        group.ours += sum(result.ours);
        group.theirs += sum(result.theirs);
      }
    }
    const average = (group) =>
      group.count ? { ours: group.ours / group.count, theirs: group.theirs / group.count } : null;
    return {
      ...sides,
      chance: wins.count / (wins.count + defeats.count),
      victory: average(wins),
      defeat: average(defeats),
    };
  }
  function resolveBattle(g, p, other, key, random) {
    const { attack, defense, won, ours, theirs } = battleOutcome(
      p,
      other,
      matchup(g, p, other, key),
      die(random),
      die(random),
    );
    p.army = p.army.map((n, i) => n - ours[i]);
    other.army = other.army.map((n, i) => n - theirs[i]);
    return {
      won,
      report:
        attack.total +
        ' gegen ' +
        defense.total +
        '. Verluste bei dir: ' +
        armyText(ours) +
        '. Gegenseite: ' +
        armyText(theirs) +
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
    if (key) g.vertices[key].town.control = p.id;
    else {
      const dest = other.pos;
      retreat(g, other);
      p.pos = dest;
      p.bag.gold += 2;
    }
    return (key ? 'Hauptstadt erobert' : 'Sieg über ' + other.name + ', +2 Gold') + ', +2 EP. ' + report;
  }
  function move(g, p, id, random) {
    check(reach(g, p).includes(id), 'Ziel außer Reichweite.');
    const c = g.cells[id];
    const other = g.players.find((o) => o !== p && o.pos === id);
    if (other) return fight(g, p, other, null, random);
    const site = encounter(c);
    if (site) {
      const { won, report } = resolveBattle(g, p, site, null, random);
      const ruin = c.type === 'ruin';
      if (ruin) {
        p.pos = id;
        p.freeFrom = g.round + 2;
      }
      const stay = ruin ? ' Bewegung ab Runde ' + p.freeFrom + '.' : '';
      if (!won) {
        c.guards = site.army;
        return site.name + ' · Niederlage. ' + report + stay;
      }
      p.pos = id;
      c.cleared = true;
      p.xp += site.xp;
      award(p, site.name, site.fame);
      p.bag.gold += site.gold;
      return (
        site.name +
        ' besiegt! +' +
        site.fame +
        ' Ruhm, +' +
        site.xp +
        ' EP, +' +
        site.gold +
        ' Gold. ' +
        report +
        stay
      );
    }
    p.pos = id;
    if (c.type in resources) {
      p.bag[c.type]++;
      return terrain[c.type] + ' erreicht. +1 ' + resources[c.type] + '.';
    }
    return terrain[c.type] + ' erreicht.';
  }
  // Check the entire offer against the original stocks before moving any goods.
  function quoteTrade(g, p, cmd) {
    const market = cmd.partner === 'market';
    const other = market ? null : g.players.find((o) => String(o.id) === String(cmd.partner));
    check(market || (other && other !== p), 'Ungültiger Handelspartner.');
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
        pair(give, take, amount, receive);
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
    return { other, offered, requested };
  }
  function trade(g, p, cmd) {
    const { other, offered, requested } = quoteTrade(g, p, cmd);
    add(p, offered, -1);
    add(p, requested);
    if (other) {
      add(other, requested, -1);
      add(other, offered);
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
    check(!g.win && !g.handoff, 'Der Zug ist beendet.');
    const p = g.players[g.active];
    const { type, key, index } = cmd;
    const town = g.vertices[key]?.town;
    let message;
    check(p.ap > 0);
    const action = actionType(g, cmd);
    check(!p.used.includes(action), 'Diese Aktion hast du in diesem Zug bereits genutzt.');
    switch (type) {
      case 'harvest': {
        const available = harvests(g, p);
        check(Object.hasOwn(available, key), 'Dieser Rohstoff ist noch nicht erschlossen.');
        const before = p.bag[key];
        const n = available[key].total;
        p.bag[key] += n;
        message = `Ernte · ${resources[key]} ${before} → ${p.bag[key]} (+${n})`;
        break;
      }
      case 'trade':
        message = trade(g, p, cmd);
        break;
      case 'road': {
        check(
          cmd.edges?.length === 1 && roads(g, p).includes(cmd.edges[0]),
          'Wähle genau eine angeschlossene Straße.',
        );
        pay(p, { wood: 1 });
        g.roads[cmd.edges[0]].owner = p.id;
        message = 'Eine Straße gebaut.';
        break;
      }
      case 'village':
        check(sites(g, p).includes(key));
        pay(p, costs[1]);
        g.vertices[key].town = { owner: p.id, level: 1, build: [] };
        message = 'Dorf gegründet.';
        break;
      case 'upgrade':
        check(town?.owner === p.id && town.level < 3);
        pay(p, costs[town.level + 1]);
        message = 'Ausbau zur ' + tier[++town.level] + '.';
        break;
      case 'building':
        check(town?.owner === p.id && town.build.length < town.level * 2);
        check(Object.hasOwn(buildings, cmd.item));
        pay(p, buildings[cmd.item].cost);
        town.build.push(cmd.item);
        message = buildings[cmd.item].name + ' errichtet.';
        break;
      case 'recruit': {
        const n = cmd.count;
        check(Number.isInteger(index) && units[index] && Number.isInteger(n) && n >= 1);
        const { limit, missing } = recruitment(g, p)[index];
        check(!missing.length, 'Es fehlt noch ' + missing.join(', ') + '.');
        check(n <= limit, 'Maximal ' + limit + ' pro Rekrutierung.');
        pay(p, recruitCost(units[index], n));
        p.army[index] += n;
        if (p.race === 3) p.army[0]++;
        message = n + ' × ' + units[index].name + ' rekrutiert.' + (p.race === 3 ? ' +1 Miliz.' : '');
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
    if (type !== 'harvest' && type !== 'trade') p.ap--;
    return message;
  }
  function act(g, cmd, random = Math.random) {
    const message = execute(g, cmd, random);
    finishTurn(g, message, random);
    return message;
  }
  // Reuse the real costs, unit grants and market rules before showing a warning.
  // Don't roll a future battle or simulate end-of-round income.
  function foodRisks(g, cmd) {
    const active = g.players[g.active];
    if (actionType(g, cmd) === 'attack') return active.ap === 1 && shortage(active) ? [active] : [];
    const preview = structuredClone(g);
    execute(preview, cmd);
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
    buildings,
    branches,
    tech,
    spells,
    tier,
    costs,
    target,
    map,
    create,
    act,
    towns,
    startBonus,
    buildingCounts,
    buildingIncome,
    owns: (g, p, id) => buildingCounts(g, p)[id] > 0,
    product,
    recruitment,
    recruitCost,
    level,
    strength,
    control,
    supply,
    price,
    spellCost,
    marketTerms,
    rate: (g, p) => marketTerms(buildingCounts(g, p).market).rate,
    quoteTrade,
    enough,
    harvests,
    roads,
    roadCount,
    sites,
    speed,
    reach,
    sieges,
    scores,
    restore,
    actionType,
    advantage,
    penalty,
    size,
    shortage,
    foodRisks,
    encounter,
    bound,
    matchup,
    forecast,
    armyText,
  };
})();
if (typeof module !== 'undefined') module.exports = World;
