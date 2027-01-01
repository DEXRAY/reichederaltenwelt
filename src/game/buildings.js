// Settlement levels, construction requirements and building income.
const GameBuildings = (() => {
  'use strict';
  const { races, costs, tier, terrain } = typeof module === 'undefined' ? GameRules : require('./rules.js');
  const { towns, byRealm } = typeof module === 'undefined' ? GameMap : require('./map.js');

  const towerCosts = [
    { stone: 2, wood: 2, gold: 1 },
    { stone: 4, ore: 1, gold: 2 },
    { stone: 4, ore: 4, gold: 4 },
  ];

  const tavernLimit = 3;
  const buildings = {
    barracks: {
      name: 'Kaserne',
      cost: { wood: 2, ore: 1, food: 1 },
      detail:
        'Mit Kaserne erhältst du in geraden Runden 1 Miliz, solange das Heer weniger als 5 Einheiten hat. Erhöht das Limit für Milizen um 1.',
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
        'Mit zwei Siedlungen, darunter einer Stadt, Kaserne und Schmiede kannst du 2 Ritter je Stall anwerben.',
    },
    tower: {
      name: 'Magierturm',
      cost: towerCosts[0],
      resource: 'mana',
      detail:
        'Beim Bau sofort 1 Volksmana. Schaltet Zauber frei. Ab Turmstufe II mit Kaserne auch Kampfmagier.',
    },
    market: { name: 'Marktplatz', cost: { wood: 1, stone: 1, gold: 1 } },
    mill: { name: 'Sägewerk', cost: { wood: 3, stone: 1 }, resource: 'wood', urban: true },
    quarry: { name: 'Steinbruch', cost: { wood: 2, food: 2 }, resource: 'stone', urban: true },
    farm: { name: 'Bauernhof', cost: { wood: 2, stone: 1 }, resource: 'food' },
    forge: {
      name: 'Schmiede',
      cost: { wood: 2, stone: 3 },
      resource: 'ore',
      detail: 'Voraussetzung für Ritter.',
    },
    mint: { name: 'Münzprägerei', cost: { stone: 3, ore: 2 }, resource: 'gold', urban: true },
    wall: {
      name: 'Stadtmauer',
      cost: { stone: 4 },
      detail: '+40 bei der Verteidigung der eigenen Hauptstadt.',
    },
    tavern: {
      name: 'Taverne',
      cost: { wood: 2, food: 3 },
      detail: `+1 EP je Runde und je gewonnenem Kampf. Im Reich zählen höchstens ${tavernLimit} Tavernen.`,
    },
  };
  const product = (building, p) => (building.resource === 'mana' ? races[p.race].mana : building.resource);

  function villageCost(g, p) {
    const owned = towns(g, p).length;
    return { ...costs[1], ...(owned >= 3 ? { gold: 1 } : {}), ...(owned >= 6 ? { ore: 1 } : {}) };
  }
  const noBuildings = Object.fromEntries(Object.keys(buildings).map((k) => [k, 0]));
  const buildingCounts = byRealm('buildings', (g, p) => {
    const counts = { ...noBuildings };
    for (const key of towns(g, p)) {
      for (const id of g.vertices[key].town.build) counts[id]++;
    }
    return counts;
  });
  const towerLevel = (town) => (town.build.includes('tower') ? town.tower || 1 : 0);
  const maxTower = byRealm('tower', (g, p) =>
    Math.max(0, ...towns(g, p).map((k) => towerLevel(g.vertices[k].town))),
  );
  function towerPlan(g, p, key) {
    const town = g.vertices[key].town;
    const level = towerLevel(town) + 1;
    if (level === 1 || level > towerCosts.length) return null;
    const missing = [];
    // Shadow elves raise every tower one settlement tier earlier.
    const required = level - Number(p.race === 4);
    if (town.level < required) missing.push(tier[required]);
    if (towns(g, p).length < level) missing.push(level + ' eigene Siedlungen');
    return { level, cost: towerCosts[level - 1], missing };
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
  // Most buildings deliver in even rounds. Higher towers and some city workshops never pause.
  const steady = (town, id) =>
    id === 'tower' ? towerLevel(town) >= 2 : !!buildings[id].urban && town.level >= 2;
  const buildingIncome = (g, p, round, onYield) =>
    onYield ? collect(g, p, round, onYield) : usualIncome(g, p, round % 2);
  const usualIncome = byRealm('income', (g, p, round) => collect(g, p, round));
  function collect(g, p, round, onYield) {
    const income = {};
    for (const key of towns(g, p)) {
      const t = g.vertices[key].town;
      for (const id of new Set(t.build)) {
        const resource = product(buildings[id], p);
        if (!resource) continue;
        if (!buildingSite(g, key, id) || (round % 2 && !steady(t, id))) continue;
        onYield?.(buildings[id].name, resource);
        income[resource] = (income[resource] || 0) + 1;
      }
    }
    return income;
  }

  const tierPlural = ['', 'Dörfer', 'Städte', 'Metropolen'];
  const tierCounts = byRealm('tiers', (g, p) => {
    const counts = [0, 0, 0, 0];
    for (const key of towns(g, p)) counts[g.vertices[key].town.level]++;
    return counts;
  });
  const tavernBonus = (g, p) => Math.min(tavernLimit, buildingCounts(g, p).tavern);

  // After an upgrade, a realm needs at least as many settlements of every smaller tier.
  // The upgraded settlement itself no longer counts towards its previous tier.
  const upgradeProblem = byRealm('upgrade', (g, p, level) => {
    const counts = [...tierCounts(g, p)];
    counts[level - 1]--;
    const goal = counts[level] + 1;
    const smaller = [2, 1].filter((n) => n < level);
    if (smaller.every((n) => counts[n] >= goal)) return '';
    const list = (count) =>
      smaller.map((n) => count(n) + ' ' + (count(n) === 1 ? tier : tierPlural)[n]).join(' und ');
    return `Die ${goal}. ${tier[level]} braucht außer diesem Ort mindestens ${list(() => goal)}. Derzeit ${list((n) => counts[n])}.`;
  });

  // Every crossing has its own fixed name, so a place keeps it through upgrades and conquests.
  const nameStarts =
    'Falken Raben Eichen Silber Sturm Winter Sonnen Mond Wolfs Bären Hirsch Adler Drachen Königs Eisen Gold Nebel Linden Ulmen Kupfer Grün Rosen Schwanen Fuchs'.split(
      ' ',
    );
  const nameEnds =
    'au berg feld hain stein furt tal bruck heim wacht burg hof bach moor see grund horst brunn mark fels wald rode ried hausen born eck stieg kamm winkel lohe'.split(
      ' ',
    );
  function townName(g, key) {
    // 211 shares no factor with the 720 names, so neighbours differ and no name repeats. Even 169 tiles in
    // a row have only 678 crossings.
    const n = (Object.keys(g.vertices).indexOf(key) * 211) % (nameStarts.length * nameEnds.length);
    return nameStarts[n % nameStarts.length] + nameEnds[Math.floor(n / nameStarts.length)];
  }

  return {
    buildingCounts,
    townName,
    tavernBonus,
    tavernLimit,
    buildings,
    towerLevel,
    maxTower,
    buildingIncome,
    villageCost,
    upgradeProblem,
    buildingProblem,
    towerPlan,
    requiredTerrain,
    buildingSite,
    product,
    tierCounts,
  };
})();
if (typeof module !== 'undefined') module.exports = GameBuildings;
