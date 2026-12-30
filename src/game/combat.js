// Attack bonuses, forecasts and battle resolution use the same matchup.
const GameCombat = (() => {
  'use strict';
  const {
    units,
    troopPower,
    heroPower,
    archerDefense,
    mageSiege,
    trainingPower,
    moraleLoss,
    moraleText,
    lossesByType,
    armyText,
  } = typeof module === 'undefined' ? GameArmy : require('./army.js');
  const { sum, tier, die, signed, check, goods, terrain, resources, dispatch } =
    typeof module === 'undefined' ? GameRules : require('./rules.js');
  const { monsterBonus, retreat, control, encounter, reach } =
    typeof module === 'undefined' ? GameMap : require('./map.js');
  const { buildingCounts, tavernBonus } = typeof module === 'undefined' ? GameBuildings : require('./buildings.js');
  const { credit, fieldCredit } = typeof module === 'undefined' ? GameEconomy : require('./economy.js');
  const { award } = typeof module === 'undefined' ? GameScoring : require('./scoring.js');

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
  const battleXp = { attack: 2, defense: 1, defeat: 1 };
  // A victory adds the stories told in the taverns. A defeat only teaches a hero who lost troops.
  const experience = (g, side, won, reward, fallen) =>
    won ? reward + tavernBonus(g, side) : fallen ? battleXp.defeat : 0;
  function resolveBattle(g, p, other, key, random) {
    const sides = matchup(g, p, other, key);
    const odds = battleOdds(sides.attack.total, sides.defense.total);
    const result = battleOutcome(p, sides, die(random), die(random));
    const { attack, defense, ours } = result;
    const won = resolveRoll(odds, result.won, random());
    const theirs = defenderLosses(other, result, won);
    p.army = p.army.map((n, i) => n - ours[i]);
    other.army = other.army.map((n, i) => n - theirs[i]);
    const xp = [
      experience(g, p, won, other.effects ? battleXp.attack : other.xp, sum(ours)),
      other.effects ? experience(g, other, !won, battleXp.defense, sum(theirs)) : 0,
    ];
    p.xp += xp[0];
    if (other.effects) other.xp += xp[1];
    // Both sides read this entry, so losses are stored per side and not from the attacker's view.
    dispatch(g, {
      type: 'battle',
      from: p.id,
      to: other.effects ? other.id : null,
      target: other.effects ? null : other.title,
      town: key || null,
      won,
      power: [attack.total, defense.total],
      losses: [sum(ours), sum(theirs)],
      xp,
      fallen: [armyText(ours, p), armyText(theirs, other)],
    });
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
        '.' +
        (xp[0] ? ' +' + xp[0] + ' EP.' : ''),
    };
  }

  function fight(g, p, other, key, random) {
    const { won, report } = resolveBattle(g, p, other, key, random);
    if (!won) {
      retreat(g, p);
      return 'Niederlage gegen ' + other.name + ' · Rückzug. ' + report;
    }
    if (key) {
      g.vertices[key].town.control = p.id;
      if (control(g, other).length <= g.players.length / 2) other.dominion = 0;
    } else {
      const dest = other.pos;
      retreat(g, other);
      p.pos = dest;
      credit(p, 'Feldsieg · ' + other.name, 'gold', 2);
    }
    return (key ? 'Hauptstadt erobert' : 'Sieg über ' + other.name + ', +2 Gold') + '. ' + report;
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
      award(p, site.name, site.fame);
      credit(p, site.title, 'gold', site.gold);
      return (
        site.title +
        ' besiegt! +' +
        site.fame +
        ' Ruhm, +' +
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

  return { move, fight, moveYield, battleXp, matchup, forecast };
})();
if (typeof module !== 'undefined') module.exports = GameCombat;
