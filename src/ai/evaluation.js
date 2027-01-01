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
  // Every level from hard upwards builds on the same decisions, with other priorities on top.
  const skilled = (p) => ['hard', 'expert', 'extreme'].includes(p.computer);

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
    if (p.computer === 'easy' || !free.length) return values;
    const targets = new Set([p.pos, ...free]);
    for (const rival of g.players) {
      if (rival.id === p.id) continue;
      const fields = new Map();
      for (const [id, amount] of yields(g, rival)) {
        const blocker = W.fieldBlocker(g, rival, id);
        if (blocker && blocker.id !== p.id) continue;
        fields.set(id, amount);
      }
      const hard = skilled(p);
      const weight = hard && shortageWeight(g, rival, fields);
      const threat = hard ? 1 + Math.min(1, (totals[rival.id] + rival.dominion) / g.target) * 0.5 : 1;
      for (const [id, loss] of fields) {
        if (!targets.has(id)) continue;
        const value = hard ? loss * weight(id, loss) * threat : loss;
        values.set(id, (values.get(id) || 0) + value);
      }
    }
    return values;
  }

  // Extend from any built settlement, favoring a legal site two edges away.
  function extension(g, p, weights) {
    const build = !W.actionUsed(p, 'build');
    if (weights !== preferred) return extend(g, p, weights, build);
    return (build ? nextSite : nextRoad)(g, p, p.computer);
  }
  const nextSite = W.byLayout('extension', (g, p) => extend(g, p, preferred, true));
  const nextRoad = W.byLayout('road', (g, p) => extend(g, p, preferred, false));
  function extend(g, p, weights, build) {
    const v = g.vertices,
      own = W.towns(g, p);
    const known = new Set(own.flatMap((k) => v[k].cells));
    // Elves earn glory for new forests and mana springs.
    const groves = p.race === 1 && p.computer === 'expert' ? { wood: 2, mana: 2 } : {};
    const score = (k) => {
      let fields = 0;
      for (const i of v[k].cells) {
        const c = g.cells[i];
        if (!c.roll) continue;
        const weight = known.has(i)
          ? 0.8 * (weights[c.type] || 0)
          : (weights[c.type] || 0) + (groves[c.type] || 0);
        fields += weight * (1 + (6 - Math.abs(7 - c.roll)) / 10);
      }
      return W.pioneer(g, p, k, known).fresh.length * 2 + fields;
    };
    // Several roads can lead to the same site, so rate each one once. Blocked sites have no rating.
    const ratings = new Map();
    const rating = (k) => {
      if (!ratings.has(k)) ratings.set(k, W.villageProblem(g, k, p, false) ? null : score(k));
      return ratings.get(k);
    };
    const ready = build && maxBy(W.sites(g, p), score);
    if (ready) return { type: 'village', key: ready };
    const roads = W.roads(g, p);
    const choices = [];
    for (const e of roads) {
      for (const mid of g.roads[e].ends) {
        if (v[mid].town || v[mid].roads.some((t) => g.roads[t].owner === p.id)) continue;
        // Evaluate both the immediate site and the continuation with the same spacing rule as a build.
        const immediate = rating(mid);
        if (immediate !== null) {
          choices.push([e, 30 + immediate]);
          continue;
        }
        for (const f of v[mid].roads) {
          if (f === e) continue;
          const [a, b] = g.roads[f].ends;
          const later = rating(a === mid ? b : a);
          if (later !== null && W.roadClear(g, f, p)) choices.push([e, later]);
        }
      }
    }
    const pick = maxBy(choices, (x) => x[1]);
    const e = pick?.[0] || roads[0];
    return e ? { type: 'road', edges: [e] } : null;
  }
  const preferred = {
    wood: 3,
    stone: 3,
    food: 1.6,
    gold: 4,
    ore: 3.5,
    mana: 1.7,
  };

  function placement(g, random = Math.random) {
    const p = g.players[g.active],
      sites = W.startSites(g);
    const types = W.fieldTypes(g, p);
    const easy = p.computer === 'easy',
      hard = skilled(p);
    // Mana pays off later than goods, so the two strongest levels settle alike with every people.
    const eager = p.race === 4 && !['expert', 'extreme'].includes(p.computer);
    const value = (k) =>
      sum(
        g.vertices[k].cells.map((id) => {
          const c = g.cells[id];
          if (!c.roll) return 0;
          const weight = {
            wood: 3,
            food: 3,
            stone: 2.5,
            gold: 2.6,
            ore: 2.3,
            mana: eager ? 2.5 : 1.6,
          }[c.type];
          return weight * (1 + (6 - Math.abs(7 - c.roll)) / 5) * (types.has(c.type) ? 0.55 : 1);
        }),
      );
    const key = maxBy(sites, (k) => {
      const diversity = new Set(W.startTypes(g, k)).size;
      const space = p.home ? Math.min(5, dist(g.vertices[p.home], g.vertices[k])) : 0;
      return value(k) + diversity * (p.home ? 2 : 1) + space + random() * (easy ? 12 : hard ? 0.25 : 4);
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

  return { placement, extension, dist, maxBy, preferred, blockadeValues, expectedYield, skilled };
})();
if (typeof module !== 'undefined') module.exports = MapEvaluation;
