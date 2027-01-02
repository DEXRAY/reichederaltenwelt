// Attack bonuses, forecasts and battle resolution use the same matchup.
const GameCombat = (() => {
  'use strict';
  const {
    units,
    front,
    frontPower,
    reserve,
    reservePower,
    level,
    heroPower,
    archerDefense,
    mageSiege,
    trainingPower,
    moraleLoss,
    moraleText,
    lossesByType,
    weakestFirst,
    unitWeight,
    armyText,
  } = typeof module === 'undefined' ? GameArmy : require('./army.js');
  const { sum, tier, die, signed, check, goods, terrain, resources, dispatch } =
    typeof module === 'undefined' ? GameRules : require('./rules.js');
  const { monsterBonus, retreat, control, encounter, guarded, reach, nextReach, remapped } =
    typeof module === 'undefined' ? GameMap : require('./map.js');
  const { buildingCounts, tavernBonus } =
    typeof module === 'undefined' ? GameBuildings : require('./buildings.js');
  const { credit, fieldCredit } = typeof module === 'undefined' ? GameEconomy : require('./economy.js');
  const { award, firstVictory } = typeof module === 'undefined' ? GameScoring : require('./scoring.js');

  // Every pip is worth 10, or 6 % of the average strength in large battles.
  const pipValue = (attack, defense) => Math.max(10, Math.round(0.03 * (attack + defense)));
  // With two d6 the signed roll difference has multiplicities 1,2,...,6,...,2,1.
  function battleOdds(attack, defense) {
    const pip = pipValue(attack, defense);
    let count = 0;
    for (let d = -5; d <= 5; d++) {
      if (attack + pip * d > defense) count += 6 - Math.abs(d);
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

  // Knights take on archers first, the remaining knights and the archers take on militia.
  // Everyone at the front counters one enemy at most and is countered once at most.
  function countered(mine, enemy) {
    const archers = Math.min(mine[1], enemy[2]);
    return [Math.min(mine[0], enemy[2] - archers + enemy[1]), archers, 0, 0];
  }
  function formation(side, enemy, extras, defending, siege) {
    const line = front(side);
    const weakened = countered(line, front(enemy));
    const lost = sum(weakened.map((n, i) => n && n * units[i].weakness));
    const monsters = side.effects && enemy.kind === 'Monster';
    const reserves = reserve(side) * reservePower;
    const hero = side.effects ? heroPower(side) + (monsters ? monsterBonus.hero : 0) : 0;
    const archers = defending ? line[1] * archerDefense : 0;
    const mages = siege ? line[3] * mageSiege : 0;
    const monsterMages = monsters ? line[3] * monsterBonus.mage : 0;
    const training = trainingPower(side);
    const base = frontPower(side);
    const loss = moraleLoss(side, base + reserves + training - lost + archers + mages + monsterMages);
    const parts = [];
    let total = 0;
    function add(label, n) {
      if (!n) return;
      parts.push([label, n]);
      total += n;
    }
    add('Held', hero);
    add('Front', base);
    add('Reserve', reserves);
    add('Berufssoldaten', training);
    add('Gekontert', -lost);
    add('Bogenschützen in Verteidigung', archers);
    add('Kampfmagier bei Belagerung', mages);
    add('Kampfmagier gegen Monster', monsterMages);
    if (loss) add(moraleText(side.moralePenalty), -loss);
    for (const [label, n] of extras) add(label, n);
    return {
      weakened,
      countered: lost,
      hero,
      vsMonsters: monsters ? monsterBonus.hero + monsterMages : 0,
      archers,
      mages,
      parts,
      total: Math.max(0, total),
    };
  }
  // Shield points pay for actual casualties in the usual loss order, arrows first.
  function protect(lost, points) {
    if (!points) return { lost, spent: 0 };
    let remaining = points;
    const reduced = [...lost];
    for (const i of weakestFirst) {
      const price = unitWeight(i);
      const saved = Math.min(reduced[i], Math.floor(remaining / price));
      remaining -= saved * price;
      reduced[i] -= saved;
    }
    return { lost: reduced, spent: points - remaining };
  }
  function arrows(p, other) {
    const targets = other.army.map(() => 0);
    if (p.effects.ready?.id === 'arrows') {
      const limit = Math.max(0, Math.min(3, sum(other.army) - Number(!!other.rank)));
      targets[0] = Math.min(limit, other.army[0]);
      targets[1] = Math.min(limit - targets[0], other.army[1]);
    }
    const hit = protect(targets, other.effects?.shield?.points);
    return { ...hit, fired: sum(targets) > 0 };
  }
  function boost(side, label, amount) {
    if (!amount) return;
    side.parts.push([label, amount]);
    (side.magic ??= []).push(label + ' ' + signed(amount));
    side.total += amount;
  }
  function unity(p, side) {
    if (p.effects?.ready?.id !== 'unity') return;
    const bonus = Math.min(60, 20 * p.army.filter(Boolean).length);
    boost(side, 'Banner der Eintracht', bonus);
    side.prepared = bonus > 0;
  }
  function matchup(g, p, other, key) {
    const attack = [],
      defense = [];
    if (key && p.tech.war === 3) attack.push(['Forschung Belagerung', 60]);
    if (key && key === p.home) attack.push(['Rückeroberung', 20]);
    if (other.effects) {
      if (key) {
        const town = g.vertices[key].town;
        if (town.owner === other.id)
          defense.push(
            [tier[town.level] + ' als Hauptstadt', town.level * 40],
            ['Stadtmauern', buildingCounts(g, other).wall * 40],
          );
      } else if (g.cells[other.pos].type === 'ore') defense.push(['Gebirge', 20]);
    }
    const hit = arrows(p, other);
    const field = hit.fired ? { ...other, army: other.army.map((n, i) => n - hit.lost[i]) } : other;
    const a = formation(p, field, attack, false, !!key);
    const d = formation(field, p, defense, true, !!key);
    d.arrows = hit;
    d.army = field.army;
    unity(field, d);
    const ready = p.effects.ready;
    const warGlory = (name) => (firstVictory(p, name) ? name : undefined);
    switch (ready?.id) {
      case 'unity':
        unity(p, a);
        break;
      case 'arrows':
        a.prepared = hit.fired;
        if (hit.fired) a.glory = warGlory('Brandpfeile');
        break;
      case 'spark':
        boost(a, 'Zündfunke', ready.bonus);
        a.prepared = true;
        break;
      case 'dragon':
        boost(a, 'Drachenbanner', Math.min(90, Math.max(40, sum(p.army) * 10)));
        a.prepared = true;
        a.glory = warGlory('Drachenbanner');
        break;
      case 'leap':
        if (!key) {
          boost(a, 'Flammensprung', 40);
          a.glory = warGlory('Flammensprung');
        }
        break;
      case 'mirror':
      case 'drain': {
        const mirror = ready.id === 'mirror';
        const amount = Math.min(d.total, mirror ? Math.min(30, a.countered) : 40);
        const label = mirror ? 'Spiegelwall' : 'Seelenraub';
        boost(d, label, -amount);
        boost(a, label, amount);
        if (!mirror) a.hero += amount;
        a.prepared = amount > 0;
        break;
      }
    }
    return { attack: a, defense: d };
  }
  // Round the combined quota once before assigning casualties to the weakest troops.
  // Ignore floating point noise right below a half, including in weighted forecasts.
  const roundLoss = (n) => Math.round(Math.max(0, n) + 1e-9);
  function losses(army, side, opponent, spared = 0, minimum = 0) {
    const quota = sum(army) * Math.min(1, (0.4 * opponent.total) / side.total);
    return lossesByType(army, Math.min(Math.max(minimum, roundLoss(quota)), Math.max(0, sum(army) - spared)));
  }
  // An experienced hero wears down the guards of a ruin faster, even without any troops.
  const attrition = (p) => 1 + Math.floor(level(p) / 4);
  const wornDown = (army, points) => Math.max(1, sum(army) - sum(protect(army, points).lost));
  // Apply the final outcome, including a possible reversal, before removing defenders.
  function defenderLosses(p, other, result, won) {
    if (other.rank && won) return { lost: other.army, spent: 0 };
    if (other.rank === 'dragon') return { lost: other.army.map(() => 0), spent: 0 };
    const { army, arrows: hit } = result.defense;
    // Every attack costs the defender at least one unit, so persistence can wear down any garrison.
    const monsters = other.kind === 'Monster';
    const least = monsters ? wornDown(army, attrition(p)) : 1;
    const normal = losses(army, result.defense, result.attack, Number(monsters), least);
    // Fleeing guards return after a repelled expedition. Only regular casualties persist.
    if (other.rank) return { lost: normal, spent: 0 };
    const shield = protect(normal, (other.effects?.shield?.points || 0) - hit.spent);
    return {
      lost: shield.lost.map((n, i) => n + hit.lost[i]),
      spent: shield.spent + hit.spent,
    };
  }

  // Use the same tie rule and integer casualties for the preview and the actual battle.
  function battleOutcome(p, sides, attackRoll, defenseRoll) {
    const pip = pipValue(sides.attack.total, sides.defense.total);
    const attack = { ...sides.attack, total: sides.attack.total + pip * attackRoll };
    const defense = { ...sides.defense, total: sides.defense.total + pip * defenseRoll };
    return {
      attack,
      defense,
      won: attack.total > defense.total,
      ours: protect(losses(p.army, attack, defense), p.effects.shield?.points),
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
          group.ours += chance * sum(result.ours.lost);
          group.theirs += chance * sum(defenderLosses(p, other, result, group === wins).lost);
        }
      }
    }
    const average = (group) =>
      group.count
        ? { ours: roundLoss(group.ours / group.count), theirs: roundLoss(group.theirs / group.count) }
        : null;
    return {
      ...sides,
      pip: pipValue(sides.attack.total, sides.defense.total),
      chance: odds.chance,
      victory: average(wins),
      defeat: average(defeats),
    };
  }
  const battleXp = { attack: 2, defense: 1, defeat: 1 };
  // A victory adds the stories told in the taverns. A defeat only teaches a hero who lost troops
  // or who fought for the own capital.
  const experience = (g, side, won, reward, taught) =>
    won ? reward + tavernBonus(g, side) : taught ? battleXp.defeat : 0;
  function settle(g, p, side, casualties, enemyLosses) {
    if (side.prepared) delete p.effects.ready;
    if (casualties.spent) {
      p.effects.shield.points -= casualties.spent;
      if (!p.effects.shield.points) delete p.effects.shield;
    }
    // A defender still waiting in local play has their next turn this round.
    const until = g.round + Number(!!g.online || p.done || p.id === g.active);
    p.lastBattle = { ours: casualties.lost, theirs: sum(enemyLosses), until };
  }
  function resolveBattle(g, p, other, key, random) {
    const sides = matchup(g, p, other, key);
    const odds = battleOdds(sides.attack.total, sides.defense.total);
    const result = battleOutcome(p, sides, die(random), die(random));
    const { attack, defense } = result;
    const ours = result.ours.lost;
    const won = resolveRoll(odds, result.won, random());
    const defenders = defenderLosses(p, other, result, won);
    const theirs = defenders.lost;
    const glory = won && attack.glory;
    if (glory) award(p, glory, 1);
    const broken = !!p.effects.peace;
    const magic = [
      ...(attack.magic || []).map((s) => 'Angriff · ' + s),
      ...(defense.magic || []).map((s) => 'Verteidigung · ' + s),
    ];
    if (defense.arrows.fired)
      magic.push('Brandpfeile · ' + sum(defense.arrows.lost) + (other.rank ? ' vertrieben' : ' gefallen'));
    if (result.ours.spent) magic.push('Angriff · Gnadenlicht −' + result.ours.spent + ' Schutz');
    if (defenders.spent) magic.push('Verteidigung · Gnadenlicht −' + defenders.spent + ' Schutz');
    if (glory) magic.push(glory + ' +1 Ruhm');
    if (broken) magic.push('Königsfrieden gebrochen');
    delete p.effects.peace;
    settle(g, p, attack, result.ours, theirs);
    if (other.effects) settle(g, other, defense, defenders, ours);
    p.army = p.army.map((n, i) => n - ours[i]);
    other.army = other.army.map((n, i) => n - theirs[i]);
    const xp = [
      experience(g, p, won, other.effects ? battleXp.attack : other.xp, sum(ours) || key === p.home),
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
      magic,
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
        (xp[0] ? ' +' + xp[0] + ' EP.' : '') +
        (magic.length ? ' ' + magic.join(' · ') + '.' : ''),
    };
  }

  function fight(g, p, other, key, random) {
    const { won, report } = resolveBattle(g, p, other, key, random);
    if (!won) {
      retreat(g, p);
      return 'Niederlage gegen ' + other.name + ' · Rückzug. ' + report;
    }
    p.raids++;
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
  // Orcs also loot the good of the field a ruin turns into.
  const plunder = (p, site) => (p.race === 3 && site.rolls ? moveYield : 0);
  function move(g, p, id, random) {
    const c = g.cells[id];
    const other = g.players.find((o) => o !== p && o.pos === id);
    const site = encounter(c);
    check(reach(g, p).includes(id), 'Ziel außer Reichweite.');
    if (other) return fight(g, p, other, null, random);
    if (site) {
      const { won, report } = resolveBattle(g, p, site, null, random);
      if (!won) {
        if (c.type === 'ruin') {
          c.guards = site.army;
          c.assault = g.round;
        }
        return site.title + ' · Niederlage. ' + report;
      }
      p.pos = id;
      delete c.guards;
      delete c.assault;
      if (c.type === 'dragon') {
        c.cleared = true;
      } else {
        const types = Object.keys(goods);
        c.type = types[Math.floor(random() * types.length)];
        c.roll = site.rolls[Math.floor(random() * site.rolls.length)];
        delete c.rank;
        delete c.theme;
        remapped(g);
      }
      award(p, site.name, site.fame);
      credit(p, site.title, 'gold', site.gold);
      const loot = plunder(p, site);
      if (loot) credit(p, 'Orks · Beute', c.type, loot);
      return (
        site.title +
        ' besiegt! +' +
        site.fame +
        ' Ruhm, +' +
        site.gold +
        ' Gold. ' +
        (site.rolls ? `${terrain[c.type]} entsteht (Trefferzahl ${c.roll}). ` : '') +
        (loot ? `Beute der Orks +${loot} ${resources[c.type]}. ` : '') +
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

  // Both directions of a fight between two heroes where they stand now, however far apart they are.
  // The plain strength hides counters, prepared spells and defensive bonuses.
  function duel(g, p, other) {
    const attack = forecast(g, p, other).chance,
      defense = forecast(g, other, p).chance;
    const edge = attack - defense;
    return { attack, defense, rating: edge > 0.25 ? 'strong' : edge < -0.25 ? 'weak' : 'even' };
  }
  // What each rival can do with their next hero action. The values are their chances of winning, 0 if out of reach.
  // A march only brings them to the capital, the siege itself follows one round later.
  function threats(g, p) {
    const { town, cells } = g.vertices[p.home];
    const open = cells.filter((i) => !guarded(g.cells[i]) && !g.players.some((o) => o.pos === i));
    return g.players
      .filter((o) => o !== p)
      .map((o) => {
        const range = nextReach(g, o);
        const siege = town.control === p.id ? forecast(g, o, p, p.home).chance : 0;
        const present = cells.includes(o.pos);
        return {
          from: o.id,
          hero: range.includes(p.pos) ? forecast(g, o, p).chance : 0,
          siege: present ? siege : 0,
          march: !present && open.some((i) => range.includes(i)) ? siege : 0,
        };
      });
  }

  return { move, fight, attrition, moveYield, plunder, battleXp, matchup, forecast, duel, threats };
})();
if (typeof module !== 'undefined') module.exports = GameCombat;
