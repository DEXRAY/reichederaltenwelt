// Victory conditions, longest roads, faction rewards and ranks.
const GameScoring = (() => {
  'use strict';
  const { network, towns, fieldTypes, ruinRanks, expeditions } =
    typeof module === 'undefined' ? GameMap : require('./map.js');
  const { maxTower } = typeof module === 'undefined' ? GameBuildings : require('./buildings.js');
  const { troopPower } = typeof module === 'undefined' ? GameArmy : require('./army.js');
  const { races, tier, sum } = typeof module === 'undefined' ? GameRules : require('./rules.js');

  function winner(players, totals, goal) {
    const military =
      players.length > 1 && players.find((p) => p.dominion > 0 && totals[p.id] + p.dominion >= goal);
    if (military) return { id: military.id, reason: 'Militärsieg' };
    const best = Math.max(...totals);
    if (best < goal || totals.indexOf(best) !== totals.lastIndexOf(best)) return null;
    return { id: totals.indexOf(best), reason: 'Ruhmessieg' };
  }

  // Glory per occurrence. Every source missing here is worth 1.
  const gloryValue = {
    [tier[2]]: 2,
    [tier[3]]: 4,
    Forschung: 2,
    'Magierturm III': 3,
    'Längste Straße': 2,
    'Stärkste Armee': 2,
    'Erfahrenster Held': 2,
    ...Object.fromEntries(Object.values(expeditions).map(({ name, fame }) => [name, fame])),
  };
  const worth = (source) => gloryValue[source] || 1;
  function award(p, reason, n) {
    p.honors[reason] = (p.honors[reason] || 0) + n;
  }
  const roadCount = (g, p) => Object.values(g.roads).filter((r) => r.owner === p.id).length;
  // A trail may close a loop, but no edge can score twice. A foreign settlement ends it.
  function longestRoad(g, p) {
    const paths = new Map();
    let total = 0;
    for (const [, road] of network(g).edges) {
      if (road.owner !== p.id) continue;
      total++;
      const [a, b] = road.ends;
      for (const [from, next] of [
        [a, b],
        [b, a],
      ]) {
        if (!paths.has(from)) paths.set(from, []);
        paths.get(from).push({ road, next });
      }
    }
    const used = new Set();
    let best = 0;
    function walk(key) {
      if (used.size > best) best = used.size;
      const { town } = g.vertices[key];
      if (best === total || (used.size && town && town.owner !== p.id)) return;
      for (const { road, next } of paths.get(key)) {
        if (used.has(road)) continue;
        used.add(road);
        walk(next);
        used.delete(road);
      }
    }
    for (const key of paths.keys()) {
      walk(key);
      if (best === total) break;
    }
    return best;
  }
  const rankMinimum = { roads: 4, power: 100, xp: 10 };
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
      if (list.length === 1) return g.soloBonuses ? 1 : 0;
      return list[id] > Math.max(...list.filter((_, i) => i !== id)) ? 1 : 0;
    }
    return g.players.map((p) => {
      const levels = towns(g, p).map((k) => g.vertices[k].town.level);
      const counts = {
        ...Object.fromEntries([1, 2, 3].map((n) => [tier[n], levels.filter((level) => level === n).length])),
        Forschung: Object.values(p.tech).filter((n) => n === 3).length,
        ...Object.fromEntries(Object.entries(p.honors).map(([source, n]) => [source, n / worth(source)])),
        ['Volksbonus ' + races[p.race].name]: racialGlory(g, p),
        'Magierturm III': maxTower(g, p) === 3 ? 1 : 0,
        'Längste Straße': uniqueBest(networks, p.id, rankMinimum.roads),
        'Stärkste Armee': uniqueBest(armies, p.id, rankMinimum.power),
        'Erfahrenster Held': uniqueBest(experience, p.id, rankMinimum.xp),
      };
      const parts = Object.fromEntries(
        Object.entries(counts).map(([source, n]) => [source, n * worth(source)]),
      );
      return { counts, parts, total: sum(Object.values(parts)) };
    });
  }

  return { award, worth, scores, winner, roadCount, rankMinimum, racialGlory, longestRoad };
})();
if (typeof module !== 'undefined') module.exports = GameScoring;
