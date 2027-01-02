// Map generation, connected fields, roads, legal sites and hero movement.
const GameMap = (() => {
  'use strict';
  const { shuffle, sum, check, goods, fieldYield, actionUsed } =
    typeof module === 'undefined' ? GameRules : require('./rules.js');

  const mapRadius = 5;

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

  const expeditions = {
    1: { name: 'Ruine I', count: 5, rolls: [3, 11], army: [3, 0, 0, 0], xp: 2, fame: 1, gold: 2 },
    2: { name: 'Ruine II', count: 4, rolls: [4, 10], army: [6, 2, 0, 0], xp: 4, fame: 1, gold: 3 },
    3: { name: 'Ruine III', count: 3, rolls: [5, 9], army: [3, 6, 1, 0], xp: 7, fame: 2, gold: 4 },
    4: { name: 'Ruine IV', count: 2, rolls: [6, 8], army: [2, 2, 5, 1], xp: 9, fame: 3, gold: 5 },
    dragon: { name: 'Drachenhort', count: 1, army: [0, 0, 0, 0, 1], xp: 10, fame: 5, gold: 5 },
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
  const guarded = (c) => !!c && !c.cleared && (c.type === 'ruin' || c.type === 'dragon');
  function encounter(c) {
    if (!guarded(c)) return null;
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
    spreadThemes(ruins, random);
  }
  // Start at an outer ruin and group its nearest neighbors, independently of rank.
  function spreadThemes(tiles, random) {
    const ruins = [...tiles];
    const themes = shuffle(Object.keys(monsterThemes), random);
    for (const [i, theme] of themes.entries()) {
      if (!ruins.length) break;
      const count = Math.ceil(ruins.length / (themes.length - i));
      const total = (a) => sum(ruins.map((b) => distance(a, b)));
      const center = ruins.reduce((a, b) => (total(a) >= total(b) ? a : b));
      ruins.sort((a, b) => distance(center, a) - distance(center, b));
      for (const c of ruins.splice(0, count)) c.theme = theme;
    }
  }

  const hexes = (radius) => {
    const tiles = [];
    for (let r = -radius; r <= radius; r++)
      for (let q = -radius; q <= radius; q++) {
        if (Math.abs(r + q) <= radius) tiles.push({ x: 2 * q + r, y: 3 * r });
      }
    return tiles;
  };
  // Coordinates use half a hex width horizontally and a quarter height vertically.
  // Three adjoining tiles thus share exactly the same vertex with integer keys. Missing tiles are water.
  function grid(tiles, count) {
    check(Number.isInteger(count) && count >= 1 && count <= 6);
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
    for (const { x, y } of tiles) {
      const id = cells.length;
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
    return { cells, vertices, roads, homes: Array(count).fill(null) };
  }

  // The standard map, a full hexagon with everything shuffled. Balance is measured here.
  function map(count, random = Math.random) {
    const board = grid(hexes(mapRadius), count),
      { cells } = board;
    // Fixed terrain deck. All sites, including the dragon, move when the map is shuffled.
    const pool = shuffle(
      Object.entries(terrainCounts).flatMap(([k, n]) => Array(n).fill(k)),
      random,
    );
    for (const cell of cells) cell.type = pool.pop();
    const producing = cells.filter((c) => !guarded(c)),
      numbers = rolls(producing.length, random);
    for (const cell of producing) cell.roll = numbers.pop();
    rankRuins(cells, random);
    return board;
  }
  // On 76 tiles four copies of each extreme. Distribute the other rolls as evenly as possible.
  function rolls(count, random) {
    const common = [3, 4, 5, 6, 8, 9, 10, 11],
      extreme = Math.round(count / 19);
    const numbers = [...Array(extreme).fill(2), ...Array(extreme).fill(12)];
    while (numbers.length < count)
      numbers.push(...shuffle([...common], random).slice(0, count - numbers.length));
    return shuffle(numbers, random);
  }

  // The network never changes after the map is built, only towns and road owners do. Resolve all
  // keys once per map, so the frequent searches below don't repeat the string lookups.
  const networks = new WeakMap();
  function network(g) {
    let net = networks.get(g.vertices);
    if (!net) {
      net = { corners: [], edges: [], links: new Map(), trails: [] };
      for (const [key, v] of Object.entries(g.vertices)) {
        const link = { key, v, near: [], edges: [] };
        net.corners.push(link);
        net.links.set(key, link);
      }
      const edges = new Map();
      for (const [key, road] of Object.entries(g.roads)) {
        const edge = { key, road, index: net.edges.length, ends: road.ends.map((k) => net.links.get(k)) };
        net.edges.push(edge);
        edges.set(key, edge);
      }
      for (const link of net.corners) {
        link.edges = link.v.roads.map((key) => edges.get(key));
        link.near = link.edges.map(({ ends: [a, b] }) => (a === link ? b : a));
      }
      networks.set(g.vertices, net);
    }
    return net;
  }
  const link = (g, key) => network(g).links.get(key);

  // The look-ahead repeats the same searches many times between two changes of the map. Its copies may
  // remember them: "layout" holds results that depend on terrain, roads and where settlements stand,
  // "realms" what else follows from the settlements of one realm. Without a memory nothing is kept, so
  // everyone else can change a game directly. Remembered lists are shared, never modify them.
  const memory = () => ({ layout: {}, realms: [] });
  const remember = (g, memo) => (network(g).memo = memo);
  // Report every change. The old memory stays valid for the state it was made for.
  function rebuilt(g, p) {
    const net = network(g);
    if (!net.memo) return;
    const realms = [...net.memo.realms];
    realms[p.id] = undefined;
    net.memo = { layout: net.memo.layout, realms };
  }
  function remapped(g) {
    const net = network(g);
    if (net.memo) net.memo = memory();
  }
  // The results may depend on the realm and one further argument, but on nothing else that can change.
  function byLayout(name, search) {
    return (g, p, detail = '') => {
      const { memo } = network(g);
      if (!memo) return search(g, p, detail);
      const known = (memo.layout[name + detail] ??= []);
      if (known[p.id] === undefined) known[p.id] = search(g, p, detail);
      return known[p.id];
    };
  }
  function byRealm(name, search) {
    return (g, p, detail = '') => {
      const { memo } = network(g);
      if (!memo) return search(g, p, detail);
      const known = (memo.realms[p.id] ??= {});
      return (known[name + detail] ??= search(g, p, detail));
    };
  }

  const towns = byRealm('towns', (g, p) => {
    const owned = [];
    for (const { key, v } of network(g).corners) if (v.town && v.town.owner === p.id) owned.push(key);
    return owned;
  });

  const control = (g, p) => g.homes.filter((k) => k && g.vertices[k].town.control === p.id);

  // Occupation affects production rolls only. The field stays connected for buildings and expansion.
  function fieldBlocker(g, p, id) {
    return g.players.find((other) => other.id !== p.id && other.pos === id);
  }
  // The keys identify distinct fields for exploration. Values sum the yield of all adjacent settlements.
  const productiveFields = byRealm('fields', (g, p) => {
    const fields = new Map();
    for (const key of towns(g, p)) {
      const v = g.vertices[key];
      for (const id of v.cells) {
        if (g.cells[id].roll) fields.set(id, (fields.get(id) || 0) + fieldYield[v.town.level]);
      }
    }
    return fields;
  });
  function fieldTypes(g, p) {
    return new Set([...productiveFields(g, p).keys()].map((id) => g.cells[id].type));
  }
  const foreignRoad = ({ edges }, p) =>
    edges.some(({ road }) => road.owner !== undefined && road.owner !== p.id);
  const ownRoad = ({ edges }, p) => edges.some(({ road }) => road.owner === p.id);
  // Check both ends, including the end we are building towards. Also used for free start roads.
  function roadClear(g, edge, p) {
    if (!Object.hasOwn(g.roads, edge)) return false;
    const road = g.roads[edge];
    return road.owner === undefined && road.ends.every((k) => passable(link(g, k), p));
  }
  const passable = (corner, p) => {
    const { town } = corner.v;
    return (!town || town.owner === p.id) && !foreignRoad(corner, p);
  };
  const roads = byLayout('roads', (g, p) => {
    // Only the free edges of corners that carry our own town or road can qualify.
    const open = new Set();
    for (const corner of network(g).corners) {
      const { town } = corner.v;
      if (town ? town.owner !== p.id : !ownRoad(corner, p)) continue;
      for (const edge of corner.edges) if (edge.road.owner === undefined) open.add(edge);
    }
    return [...open]
      .filter(({ ends }) => passable(ends[0], p) && passable(ends[1], p))
      .sort((a, b) => a.index - b.index)
      .map(({ key }) => key);
  });
  // Planning a road may look ahead to unconnected sites. A real foundation always needs a road.
  function villageProblem(g, key, p, needsRoad = true) {
    if (typeof key !== 'string' || !Object.hasOwn(g.vertices, key)) return 'Ungültiger Bauplatz.';
    const vertex = g.vertices[key];
    if (vertex.town) return 'Dieser Bauplatz ist bereits besetzt.';
    const corner = link(g, key);
    if (p && foreignRoad(corner, p)) return 'Eine fremde Straße blockiert diesen Bauplatz.';
    if (p && needsRoad && !ownRoad(corner, p)) return 'Hier fehlt der Anschluss an dein Straßennetz.';
    // The distance counts every map edge, including unbuilt edges and other realms' roads.
    if (corner.near.some(({ v }) => v.town))
      return 'Zu nah an einer Siedlung. Halte mindestens zwei Straßen Abstand.';
    // Three towns on the spokes of a Y are pairwise two edges apart but share the same junction.
    if (corner.near.some(({ near }) => near.filter(({ v }) => v.town).length >= 2))
      return 'An dieser Kreuzung stehen bereits zwei Siedlungen. Wähle einen anderen Bauplatz.';
    return '';
  }
  const sites = byLayout('sites', (g, p) =>
    network(g)
      .corners.filter((corner) => !corner.v.town && ownRoad(corner, p))
      .map(({ key }) => key)
      .filter((key) => !villageProblem(g, key, p)),
  );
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

  function pioneer(g, p, key, fields = productiveFields(g, p)) {
    const fresh = g.vertices[key].cells.filter((i) => g.cells[i].roll && !fields.has(i));
    return { fresh, wood: Number(fresh.length >= 2), extra: fresh.length === 3 };
  }
  function speed(p) {
    if (p.effects.thicket?.phase === 'active') return 1;
    const bonus = p.effects.march || p.effects.ready?.id === 'leap' ? 4 : 0;
    return 2 + Number(p.race === 1) + bonus + (p.tech.magic >= 2 ? 2 : 0);
  }

  function actionType(g, cmd) {
    if (cmd.type === 'tower') return 'building';
    if (cmd.type === 'siege') return 'attack';
    if (
      cmd.type === 'move' &&
      (guarded(g.cells[cmd.index]) || g.players.some((o) => o.pos === cmd.index && o.id !== g.active))
    )
      return 'attack';
    return cmd.type;
  }

  function reach(g, p) {
    if (p.pos == null || actionUsed(p, 'move')) return [];
    const queue = [p.pos],
      costs = { [p.pos]: 0 },
      range = speed(p);
    while (queue.length) {
      const id = queue.shift();
      for (const i of g.cells[id].near) {
        const dest = g.cells[i],
          next = costs[id] + (dest.type === 'ore' && p.race !== 2 ? 2 : 1);
        if (next > range || next >= (costs[i] ?? Infinity)) continue;
        costs[i] = next;
        if (!g.players.some((other) => other.pos === i) && !guarded(dest)) queue.push(i);
      }
    }
    return Object.keys(costs)
      .map(Number)
      .filter((i) => i !== p.pos || guarded(g.cells[i]));
  }
  // Reach of a hero's next action. After this round's action it follows in the next round, when a thicket
  // has just begun or ended.
  function nextReach(g, p) {
    const acted = p.done || !p.ap || actionUsed(p, 'move');
    const { thicket } = p.effects;
    if (!acted || !thicket) return reach(g, { ...p, used: [] });
    const phase = thicket.phase === 'pending' ? 'active' : 'immune';
    return reach(g, { ...p, used: [], effects: { ...p.effects, thicket: { ...thicket, phase } } });
  }
  function sieges(g, p) {
    if (actionUsed(p, 'move')) return [];
    return g.homes.filter((k) => g.vertices[k].town.control !== p.id && g.vertices[k].cells.includes(p.pos));
  }

  function retreat(g, other) {
    // Retreat to the nearest free tile to the hero's own capital, overland and never across the water.
    const v = g.vertices[other.home];
    const dist = (c) => (c.x - v.x) ** 2 * 3 + (c.y - v.y) ** 2;
    const free = (c) => !guarded(c) && !g.players.some((o) => o.pos === c.id);
    const seen = new Set(v.cells);
    let ring = [...seen];
    while (!ring.some((i) => free(g.cells[i]))) {
      ring = [...new Set(ring.flatMap((i) => g.cells[i].near))].filter((i) => !seen.has(i));
      for (const i of ring) seen.add(i);
    }
    other.pos = ring
      .map((i) => g.cells[i])
      .filter(free)
      .sort((a, b) => dist(a) - dist(b) || a.id - b.id)[0].id;
  }

  return {
    network,
    memory,
    remember,
    rebuilt,
    remapped,
    byLayout,
    byRealm,
    towns,
    monsterThemes,
    fieldTypes,
    productiveFields,
    fieldBlocker,
    ruinRanks,
    expeditions,
    monsterBonus,
    retreat,
    control,
    encounter,
    guarded,
    reach,
    nextReach,
    map,
    grid,
    hexes,
    rolls,
    spreadThemes,
    startProblem,
    startRoads,
    startTypes,
    actionType,
    roadClear,
    roads,
    villageProblem,
    pioneer,
    sieges,
    terrainCounts,
    distance,
    sites,
    startSites,
    speed,
  };
})();
if (typeof module !== 'undefined') module.exports = GameMap;
