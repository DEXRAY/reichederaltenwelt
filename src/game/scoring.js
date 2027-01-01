// Victory conditions, longest roads, faction rewards and ranks.
const GameScoring = (() => {
  'use strict';
  const { network, towns, productiveFields, ruinRanks, expeditions, byLayout } =
    typeof module === 'undefined' ? GameMap : require('./map.js');
  const { maxTower, tierCounts } = typeof module === 'undefined' ? GameBuildings : require('./buildings.js');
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
  // Most actions leave the roads alone, so remember the last trail of each realm per map.
  const longestRoad = byLayout('trail', (g, p) => {
    const { edges, trails } = network(g);
    const own = edges.filter(({ road }) => road.owner === p.id);
    const stops = ({ v }) => !!v.town && v.town.owner !== p.id;
    const state = own.map(({ index, ends: [a, b] }) => `${index}${stops(a)}${stops(b)}`).join();
    if (trails[p.id]?.state !== state) trails[p.id] = { state, length: longestTrail(own, stops) };
    return trails[p.id].length;
  });
  function longestTrail(own, stops) {
    const paths = new Map();
    for (const edge of own) {
      for (const from of edge.ends) {
        if (!paths.has(from)) paths.set(from, []);
        paths.get(from).push(edge);
      }
    }
    const used = new Set();
    let best = 0;
    function walk(corner) {
      if (used.size > best) best = used.size;
      if (best === own.length || (used.size && stops(corner))) return;
      for (const edge of paths.get(corner)) {
        if (used.has(edge)) continue;
        used.add(edge);
        walk(edge.ends[Number(edge.ends[0] === corner)]);
        used.delete(edge);
      }
    }
    for (const corner of paths.keys()) {
      walk(corner);
      if (best === own.length) break;
    }
    return best;
  }
  const rankMinimum = { roads: 4, power: 100, xp: 10 };
  const groves = ['wood', 'mana'];
  const victories = (p) =>
    p.raids + sum(ruinRanks.map((rank) => (p.honors[expeditions[rank].name] || 0) / expeditions[rank].fame));
  function racialGlory(g, p) {
    switch (p.race) {
      case 0:
        return Math.min(3, towns(g, p).filter((k) => g.vertices[k].town.level >= 2).length);
      case 1: {
        // One point each for 5, 7 and 9 forests and mana springs.
        const fields = [...productiveFields(g, p).keys()].filter((id) => groves.includes(g.cells[id].type));
        return Math.min(3, Math.max(0, Math.floor((fields.length - 3) / 2)));
      }
      case 2:
        return Object.values(p.tech).filter((n) => n === 3).length;
      case 3:
        // One point each for the first, second and fourth victory over a ruin or a realm.
        return [1, 2, 4].filter((n) => victories(p) >= n).length;
      case 4:
        // The other five points come from their spells.
        return Number(maxTower(g, p) === 3);
    }
  }
  // The first victory with each of these spells earns glory for the orcs.
  const warSpells = ['Brandpfeile', 'Flammensprung', 'Drachenbanner'];
  const firstVictory = (p, name) => p.race === 3 && warSpells.includes(name) && !p.honors[name];
  const racialSource = races.map(({ name }) => 'Volksbonus ' + name);
  // Visit every source of every realm once, so the detailed score and the bare totals share the rules.
  function glory(g, visit) {
    const networks = g.players.map((p) => longestRoad(g, p));
    const armies = g.players.map(troopPower);
    const experience = g.players.map((p) => p.xp);
    function uniqueBest(list, id, minimum) {
      if (list[id] < minimum) return 0;
      if (list.length === 1) return g.soloBonuses ? 1 : 0;
      return list.every((n, i) => i === id || n < list[id]) ? 1 : 0;
    }
    for (const p of g.players) {
      const { id } = p;
      const tiers = tierCounts(g, p);
      for (let level = 1; level <= 3; level++) visit(id, tier[level], tiers[level]);
      visit(id, 'Forschung', Object.values(p.tech).filter((n) => n === 3).length);
      for (const source in p.honors) visit(id, source, p.honors[source] / worth(source));
      visit(id, racialSource[p.race], racialGlory(g, p));
      visit(id, 'Magierturm III', maxTower(g, p) === 3 ? 1 : 0);
      visit(id, 'Längste Straße', uniqueBest(networks, id, rankMinimum.roads));
      visit(id, 'Stärkste Armee', uniqueBest(armies, id, rankMinimum.power));
      visit(id, 'Erfahrenster Held', uniqueBest(experience, id, rankMinimum.xp));
    }
  }
  function scores(g) {
    const list = g.players.map(() => ({ counts: {}, parts: {}, total: 0 }));
    glory(g, (id, source, n) => {
      list[id].counts[source] = n;
      list[id].parts[source] = n * worth(source);
      list[id].total += n * worth(source);
    });
    return list;
  }
  function totals(g) {
    const list = g.players.map(() => 0);
    glory(g, (id, source, n) => {
      if (n) list[id] += n * worth(source);
    });
    return list;
  }

  return {
    firstVictory,
    award,
    worth,
    scores,
    totals,
    winner,
    roadCount,
    rankMinimum,
    racialGlory,
    longestRoad,
  };
})();
if (typeof module !== 'undefined') module.exports = GameScoring;
