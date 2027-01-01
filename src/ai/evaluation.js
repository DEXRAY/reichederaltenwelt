// Site evaluation for the computer players and the separate balance tool.
const MapEvaluation = (() => {
  'use strict';
  const W = typeof module === 'undefined' ? World : require('../game/game.js');
  // The balance simulations share the map evaluation and expansion planner.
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
  const dist = W.distance;
  // All levels share the same rules and priorities. A lower one overlooks each option with this chance.
  const blindness = { easy: 0.72, medium: 0.6, hard: 0.35, expert: 0, extreme: 0 };
  const overlooks = (p, random) => blindness[p.computer] > 0 && random() < blindness[p.computer];

  // Production rolls three independent pairs of dice. A field can pay on every hit.
  const expectedYield = (roll, quantity) => (3 * (6 - Math.abs(7 - roll)) * quantity) / 36;

  // Estimate the opponent's alternatives after our hero leaves the current field.
  // A third hero still blocks production. Building income is independent of occupation.
  function shortageWeight(g, rival, fields) {
    const income = W.buildingIncome(g, rival, g.round + 1);
    const due = W.upkeep(rival);
    const alternatives = {};
    for (const [id, yieldPerRound] of fields) {
      const { type } = g.cells[id];
      alternatives[type] = (alternatives[type] || 0) + yieldPerRound;
    }
    return (id, loss) => {
      const { type } = g.cells[id];
      const stock = (key) => Math.max(0, rival.bag[key] - (due[key] || 0)) + (income[key] || 0);
      const available =
        type === 'mana'
          ? W.affinities(rival).reduce((sum, key, i) => sum + (stock(key) * W.manaShares[i]) / 100, 0)
          : stock(type);
      const otherIncome = alternatives[type] - loss;
      const supplyRisk = due[type] && available < due[type] ? 0.6 : 0;
      return 0.55 + 1.2 / (1 + available) + 0.7 / (1 + 3 * otherIncome) + supplyRisk;
    };
  }

  // Expected goods of every producing field, ignoring heroes on it.
  const yields = W.byRealm('yields', (g, p) =>
    [...W.productiveFields(g, p)].map(([id, quantity]) => [id, expectedYield(g.cells[id].roll, quantity)]),
  );
  // Include the current field so walking away has an opportunity cost.
  function blockadeValues(g, p, free, totals) {
    const values = new Map();
    if (!free.length) return values;
    const targets = new Set([p.pos, ...free]);
    for (const rival of g.players) {
      if (rival.id === p.id) continue;
      const fields = new Map();
      for (const [id, amount] of yields(g, rival)) {
        const blocker = W.fieldBlocker(g, rival, id);
        if (blocker && blocker.id !== p.id) continue;
        fields.set(id, amount);
      }
      const weight = shortageWeight(g, rival, fields);
      const threat = 1 + Math.min(1, (totals[rival.id] + rival.dominion) / g.target) * 0.5;
      for (const [id, loss] of fields) {
        if (!targets.has(id)) continue;
        values.set(id, (values.get(id) || 0) + loss * weight(id, loss) * threat);
      }
    }
    return values;
  }

  // Found a village where that is possible now. Otherwise build towards the best site, however far away.
  function extension(g, p, weights) {
    const build = !W.actionUsed(p, 'build');
    if (weights !== preferred) return extend(g, p, weights, build);
    return (build ? nextSite : nextRoad)(g, p);
  }
  const nextSite = W.byLayout('extension', (g, p) => extend(g, p, preferred, true));
  const nextRoad = W.byLayout('road', (g, p) => extend(g, p, preferred, false));
  // What another road costs compared with the quality of the sites.
  const roadEffort = 30;
  function extend(g, p, weights, build) {
    const v = g.vertices,
      own = W.towns(g, p);
    const known = new Set(own.flatMap((k) => v[k].cells));
    // Elves earn glory for new forests and mana springs.
    const groves = p.race === 1 ? { wood: 2, mana: 2 } : {};
    const score = (k) => {
      let fields = 0;
      for (const i of v[k].cells) {
        const c = g.cells[i];
        if (!c.roll) continue;
        const weight = known.has(i)
          ? 0.85 * (weights[c.type] || 0)
          : 3.5 + (weights[c.type] || 0) + (groves[c.type] || 0);
        fields += weight * (1 + (6 - Math.abs(7 - c.roll)) / 7);
      }
      return fields;
    };
    const ready = build && maxBy(W.sites(g, p), score);
    if (ready) return { type: 'village', key: ready };
    // Walk along free edges from the own network. Every corner remembers the first road towards it.
    const roads = W.roads(g, p);
    const connected = (k) => v[k].town || v[k].roads.some((e) => g.roads[e].owner === p.id);
    const paths = new Map();
    for (const edge of roads)
      for (const end of g.roads[edge].ends)
        if (!connected(end) && !paths.has(end)) paths.set(end, { edge, length: 1 });
    let pick,
      best = -Infinity;
    for (const [k, { edge, length }] of paths) {
      if (!W.villageProblem(g, k, p, false)) {
        const value = score(k) - length * roadEffort;
        if (value > best) {
          best = value;
          pick = edge;
        }
      }
      if (length === 6) continue;
      for (const next of v[k].roads) {
        const end = g.roads[next].ends.find((x) => x !== k);
        if (!paths.has(end) && !connected(end) && W.roadClear(g, next, p))
          paths.set(end, { edge, length: length + 1 });
      }
    }
    const e = pick || roads[0];
    return e ? { type: 'road', edges: [e] } : null;
  }
  const preferred = {
    wood: 3.5,
    stone: 2.6,
    food: 1.9,
    gold: 3.8,
    ore: 3.2,
    mana: 1.2,
  };

  // Two founding villages want many different goods. Mana pays off too late to matter here.
  const founding = { wood: 3.5, stone: 3.5, food: 2.7, gold: 3.4, ore: 2, mana: 0 };
  function placement(g, random = Math.random) {
    const p = g.players[g.active],
      sites = W.startSites(g);
    const types = W.fieldTypes(g, p);
    const value = (k) =>
      sum(
        g.vertices[k].cells.map((id) => {
          const c = g.cells[id];
          if (!c.roll) return 0;
          return founding[c.type] * (1 + (6 - Math.abs(7 - c.roll)) / 8) * (types.has(c.type) ? 0.3 : 1);
        }),
      );
    const seen = sites.filter(() => !overlooks(p, random));
    const key = maxBy(seen.length ? seen : sites, (k) => {
      const diversity = new Set(W.startTypes(g, k)).size;
      const space = p.home ? Math.min(5, dist(g.vertices[p.home], g.vertices[k])) : 0;
      return value(k) + diversity * 5 + space + 0.25 * random();
    });
    const edge = maxBy(W.startRoads(g, key), (e) => {
      const mid = g.roads[e].ends.find((x) => x !== key);
      if (g.vertices[mid].roads.some((r) => g.roads[r].owner === p.id)) return 25;
      return Math.max(
        0,
        ...g.vertices[mid].roads.map((r) => {
          const next = g.roads[r].ends.find((x) => x !== mid);
          return next !== key && W.roadClear(g, r, p) && !W.villageProblem(g, next, p, false)
            ? value(next)
            : 0;
        }),
      );
    });
    return { type: 'place', key, edge };
  }

  return {
    placement,
    extension,
    dist,
    maxBy,
    preferred,
    blockadeValues,
    expectedYield,
    blindness,
    overlooks,
  };
})();
if (typeof module !== 'undefined') module.exports = MapEvaluation;
