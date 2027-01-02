// Recruitment, unit power, upkeep and losses. Army arrays follow the order of units.
const GameArmy = (() => {
  'use strict';
  const { monsterThemes, expeditions, towns, byRealm } =
    typeof module === 'undefined' ? GameMap : require('./map.js');
  const { races, sum, trainingBonus } = typeof module === 'undefined' ? GameRules : require('./rules.js');
  const { buildingCounts, buildings, towerLevel } =
    typeof module === 'undefined' ? GameBuildings : require('./buildings.js');

  // The equipment budget determines base power, regardless of the mana color.
  // A countered unit loses its weakness, always less than its power, so every further unit helps.
  const value = { wood: 10, ore: 16, gold: 14, mana: 14 };
  const units = [
    { name: 'Miliz', cost: { gold: 1 }, weakness: 10, training: 'barracks', base: 1 },
    {
      name: 'Bogenschütze',
      cost: { wood: 1, gold: 1 },
      beats: [0],
      weakness: 20,
      training: 'range',
      requires: ['barracks'],
    },
    {
      name: 'Ritter',
      cost: { gold: 3, ore: 1 },
      beats: [1, 0],
      training: 'stable',
      batch: 2,
      requires: ['barracks', 'forge'],
      city: true,
    },
    {
      name: 'Kampfmagier',
      cost: { gold: 2, mana: 1 },
      training: 'tower',
      batch: 2,
      requires: ['barracks'],
      city: true,
    },
  ].map((u) => ({ ...u, strength: Object.entries(u.cost).reduce((n, [k, q]) => n + value[k] * q, 0) }));
  const archerDefense = 5;
  const mageSiege = 20;

  // Only the strongest units of a hero find a place at the front. Everyone behind them adds a little.
  const frontSize = 10;
  const reservePower = 5;

  // Only the dragon uses the last slot. It cannot be recruited or countered as a regular unit.
  const combatUnits = [...units, { name: 'Drache', strength: 554 }];
  const strongestFirst = units.map((_, i) => i).sort((a, b) => units[b].strength - units[a].strength);
  const weakestFirst = [...strongestFirst].reverse();

  function unitName(side, index) {
    if (side?.theme) return monsterThemes[side.theme].units[index];
    if (index === 3 && side?.race != null) return races[side.race].mage;
    return combatUnits[index].name;
  }

  // One training site sets the batch size. Other requirements unlock the unit once per realm.
  const recruitment = byRealm('recruitment', (g, p) => {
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
      const limit = missing.length ? 0 : (unit.base || 0) + (unit.batch || 1) * trained;
      return { limit, missing };
    });
  });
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
  // Total experience for levels 1 to 20. Every second level raises the price of the next by one.
  const levelXp = [0];
  for (let n = 1; n < 20; n++) levelXp.push(levelXp[n - 1] + 1 + Math.ceil(n / 2));
  function level(p) {
    let n = levelXp.length;
    while (p.xp < levelXp[n - 1]) n--;
    return n;
  }
  const size = (p) => sum(p.army);
  // Guards fight in their own lair, where all of them find a place.
  function front(side) {
    const { army } = side;
    if (!side.effects || size(side) <= frontSize) return army;
    let places = frontSize;
    const placed = army.map(() => 0);
    for (const i of strongestFirst) {
      placed[i] = Math.min(places, army[i]);
      places -= placed[i];
    }
    return placed;
  }
  const reserve = (side) => size(side) - sum(front(side));
  function frontPower(side) {
    const army = front(side);
    let power = 0;
    for (let i = 0; i < army.length; i++) power += army[i] * combatUnits[i].strength;
    return power;
  }
  const troopPower = (side) => frontPower(side) + reserve(side) * reservePower;
  const trainingPower = (p) => (p.tech?.war >= 1 ? trainingBonus * sum(front(p)) : 0);
  // Everything the hero contributes without any troops.
  const heroParts = (p) =>
    [
      ['Stufe ' + level(p), level(p) * 10],
      [races[p.race].name, races[p.race].power],
    ].filter(([, n]) => n);
  const moraleLoss = (p, power) => Math.round(power * (p.moralePenalty || 0));
  const armyPower = (p) => {
    const power = troopPower(p) + trainingPower(p);
    return power - moraleLoss(p, power);
  };
  const heroPower = (p) => level(p) * 10 + races[p.race].power;
  const strength = (p) => heroPower(p) + armyPower(p);

  // The realm feeds a small guard for free. Everything beyond is paid in groups of three.
  const freeSupply = 3;
  // Knights and battle mages each require two supply, protection or healing points.
  const unitWeight = (i) => (i === 2 || i === 3 ? 2 : 1);
  function supply(p) {
    let weight = 0;
    for (let i = 0; i < p.army.length; i++) weight += p.army[i] * unitWeight(i);
    const total = Math.ceil(Math.max(0, weight - freeSupply) / 3);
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

  function lossesByType(army, n) {
    const lost = army.map(() => 0);
    for (const i of weakestFirst) {
      lost[i] = Math.min(n, army[i]);
      n -= lost[i];
    }
    return lost;
  }
  // Who starves at the end of the round if nothing changes, for the warning and the actual loss alike.
  const starving = (p) => lossesByType(p.army, shortage(p));

  // A garrison nobody attacked this round calls one missing guard back, the weakest first.
  function reinforce(g) {
    for (const c of g.cells) {
      if (!c.guards || c.assault === g.round) continue;
      const full = expeditions[c.rank].army;
      const i = weakestFirst.find((unit) => c.guards[unit] < full[unit]);
      c.guards = c.guards.map((n, unit) => n + Number(unit === i));
      if (full.every((n, unit) => c.guards[unit] === n)) {
        delete c.guards;
        delete c.assault;
      }
    }
  }

  const armyText = (army, side) =>
    army
      .map((n, i) => (n ? n + ' × ' + unitName(side, i) : ''))
      .filter(Boolean)
      .join(', ') || 'keine';

  return {
    upkeep,
    freeSupply,
    size,
    front,
    frontSize,
    reserve,
    reservePower,
    frontPower,
    troopPower,
    units,
    heroPower,
    archerDefense,
    mageSiege,
    trainingPower,
    moraleLoss,
    moraleText,
    lossesByType,
    armyText,
    starving,
    reinforce,
    strongestFirst,
    weakestFirst,
    unitWeight,
    unitName,
    upkeepStatus,
    recruitment,
    recruitPlan,
    shortage,
    recruitCost,
    level,
    levelXp,
    strength,
    heroParts,
    supply,
  };
})();
if (typeof module !== 'undefined') module.exports = GameArmy;
