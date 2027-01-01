// Collect plans before checking stocks. Trades and movement can close shortfalls.
const ComputerStrategy = (() => {
  'use strict';
  const W = typeof module === 'undefined' ? World : require('../game/game.js');
  const { extension, maxBy, preferred, blockadeValues, skilled } =
    typeof module === 'undefined' ? MapEvaluation : require('./evaluation.js');

  // Compare whole orders. Only the best affordable formation competes with the
  // other actions, so unlocking more combinations doesn't bias the random choice.
  function planRecruitment(g, p, invader, plan) {
    const hard = skilled(p);
    const limits = W.recruitment(g, p);
    const counts = W.units.map(() => 0);
    const priorities = [38, 97, 102, 102].map(
      (base, i) =>
        base + (invader ? 64 : 0) + (p.race === 3 ? 10 : 0) + (hard && i >= 1 && p.army[1] < 3 ? 28 : 0),
    );
    // Upkeep and the shared action make every further order of a large army less urgent.
    const fatigue = hard ? 5 * Math.max(0, W.size(p) - 5) : 0;
    let best;

    // Visit each order once, strongest types first. Adding another unit cannot
    // reduce the price or the upkeep, so a failed budget check ends that branch.
    function extend(start, priority) {
      for (let j = start; j < W.strongestFirst.length; j++) {
        const i = W.strongestFirst[j];
        const score = Math.max(priority, priorities[i]);
        for (counts[i] = 1; counts[i] <= limits[i].limit; counts[i]++) {
          const { cost, army, total } = W.recruitPlan(p, counts);
          const after = { ...p, army };
          const due = W.upkeep(after);
          if (p.computer !== 'easy' && p.bag.food < due.food) break;
          if (!W.enough(p, cost)) {
            // A missing component can still guide market trades and resource moves.
            if (total === 1) plan(score - fatigue, { type: 'recruit', counts: [...counts] }, cost, due);
            break;
          }
          if (hard && p.bag.gold - cost.gold < due.gold) break;
          const power = W.strength(after) + (invader ? W.archerDefense * counts[1] : 0);
          if (!best || power > best.power || (power === best.power && cost.gold < best.cost.gold)) {
            best = { power, cost, due, counts: [...counts], score: score + Math.min(20, 5 * (total - 1)) };
          }
          extend(j + 1, score);
        }
        counts[i] = 0;
      }
    }
    extend(0, 0);
    if (best) plan(best.score - fatigue, { type: 'recruit', counts: best.counts }, best.cost, best.due);
  }

  // What a very hard computer adds to the priorities of a hard one. Found by self-play: the strongest
  // look-ahead showed the direction, many quick games against hard computers the size.
  // Small realms fall to conquest, so "guard" counts on top while the capital is in danger.
  const learned = {
    few: {
      plans: {
        village: 10,
        upgrade2: 50,
        upgrade3: 25,
        tower: 40,
        tavern: 60,
        mill: 10,
        quarry: 20,
        mint: 20,
        farm: -10,
        market: -25,
        barracks: -30,
        range: -15,
        economy: 70,
        magic: 20,
        war: -10,
        recruit: -45,
        spell: -20,
      },
      guard: { recruit: 25, barracks: 55, range: 65, wall: 15, war: 20 },
      earlyRecruit: -50,
    },
    many: {
      plans: {
        village: 20,
        road: 40,
        upgrade2: 65,
        upgrade3: 45,
        tower: 75,
        tavern: 45,
        mill: 15,
        quarry: 35,
        mint: 15,
        market: -30,
        barracks: -70,
        range: -40,
        wall: -5,
        economy: 60,
        magic: 45,
        war: -10,
        recruit: -60,
        spell: -15,
      },
      guard: {},
      earlyRecruit: -70,
    },
  };
  function adjustment(g, { type, key, item }, danger) {
    const { plans, guard, earlyRecruit } = g.players.length <= 3 ? learned.few : learned.many;
    const tier = type === 'upgrade' ? g.vertices[key].town.level + 1 : '';
    const name = item || (type === 'research' ? key : type + tier);
    const early = type === 'recruit' ? earlyRecruit * Math.max(0, 1 - g.round / 20) : 0;
    return (plans[name] || 0) + early + danger * (guard[name] || 0);
  }
  // How close the strongest rival is to taking the capital. 0 is safe, 1 an even fight.
  function threat(g, p) {
    if (g.vertices[p.home].town.control !== p.id) return 1.5;
    const margins = g.players
      .filter((o) => o !== p)
      .map((o) => {
        const { attack, defense } = W.matchup(g, o, p, p.home);
        return attack.total - defense.total;
      });
    return Math.min(1.5, Math.max(0, 1 + Math.max(...margins) / 40));
  }

  // What one more point of glory adds to the priority of a spell or an attack.
  const gloryValue = 45;
  function candidates(g, p) {
    const easy = p.computer === 'easy',
      hard = skilled(p),
      expert = p.computer === 'expert';
    const used = (type) => W.actionUsed(p, type);
    const { bag, tech, race } = p;
    const upkeep = W.upkeep(p);
    const owned = W.towns(g, p),
      counts = W.buildingCounts(g, p),
      tower = W.maxTower(g, p);
    const capital = g.vertices[p.home],
      occupied = capital.town.control !== p.id;
    const opponents = g.players.filter((o) => o !== p);
    const invader = opponents.find((o) => capital.cells.includes(o.pos) || o.id === capital.town.control);
    const danger = expert && opponents.length && opponents.length < 3 ? threat(g, p) : 0;
    const plans = [];
    function plan(priority, cmd, cost = {}, due = upkeep) {
      if (used(W.actionType(g, cmd))) return;
      if (expert) priority += adjustment(g, cmd, danger);
      if (priority > 0) plans.push({ priority, cmd, cost, due });
    }

    // Expand to productive new fields, then upgrade and train troops.
    const canBuild = !used('build'),
      canCast = !used('spell');
    const expansion = canBuild || !used('road') ? extension(g, p, preferred) : null;
    if (expansion?.type === 'village')
      plan(hard || owned.length < 4 ? 160 : 111, expansion, W.villageCost(g, p));
    if (expansion?.type === 'road') {
      const urgency = owned.length < 3 ? 136 : 79;
      plan(urgency + (hard && owned.length < 5 ? 20 : 0), expansion, W.roadCost);
    }
    for (const key of canBuild ? owned : []) {
      const town = g.vertices[key].town;
      if (town.level < 3 && !W.upgradeProblem(g, p, town.level + 1)) {
        const value = town.level === 1 ? (key === p.home ? 120 : 103) : hard ? 118 : 69;
        // The tower can only grow along with its settlement.
        const bonus = (race === 0 && town.level === 1 ? 9 : 0) + (town.build.includes('tower') ? 12 : 0);
        plan(value + (hard ? bonus : 0), { type: 'upgrade', key }, W.costs[town.level + 1]);
      }
      const next = W.towerPlan(g, p, key);
      if (next && !next.missing.length)
        plan(race === 4 || next.level === 3 ? 126 : hard ? 116 : 83, { type: 'tower', key }, next.cost);
    }
    function build(item, priority) {
      if (!canBuild || (counts[item] && !(hard && item === 'market' && counts.market < 3))) return;
      const legal = owned.filter((k) => {
        const t = g.vertices[k].town;
        return t.build.length < W.buildingSlots[t.level] && !W.buildingProblem(g, k, item);
      });
      const key = maxBy(legal, (k) => g.vertices[k].town.level);
      if (key) plan(priority, { type: 'building', key, item }, W.buildings[item].cost);
    }
    build('barracks', invader ? 148 : hard && owned.length >= 2 ? 116 : 94);
    if (counts.barracks) build('range', hard ? 119 : 100);
    if (counts.range && owned.length >= 2) {
      // Knights are the shortest way to the strong ruins as soon as a city can train them.
      const city = owned.some((key) => g.vertices[key].town.level >= 2);
      build('forge', hard && city ? 122 : 75);
      if (counts.forge) build('stable', hard ? 132 : 74);
    }
    build('tower', race === 4 ? 115 : hard && owned.length >= 3 ? 105 : 80);
    build('market', hard ? (counts.market ? 60 : 86) : 62);
    build('wall', invader && !occupied ? 164 : 49);
    build('farm', bag.food <= upkeep.food + 1 ? 128 : 73);
    build('quarry', 80);
    build('mill', 81);
    build('mint', hard ? 100 : 84);
    // The daily experience pays off most when it starts early.
    build('tavern', hard ? 118 : 56);
    const research = {
      economy: 96,
      magic: hard && tower >= 2 ? 100 : 65,
      war: invader ? 172 : hard ? 124 : 108,
    };
    for (const key of used('research') ? [] : Object.keys(tech)) {
      if (tech[key] === 3) continue;
      const priority = tech[key] === 2 ? 130 : research[key];
      plan(priority + (hard && race === 2 ? 14 : 0), { type: 'research', key }, W.price(p, key));
    }
    if (!used('recruit')) planRecruitment(g, p, invader, plan);

    const reach = W.reach(g, p);
    const free = reach.filter((i) => !W.guarded(g.cells[i]) && !opponents.some((o) => o.pos === i));
    const move = (score, index) => plan(score, { type: 'move', index });
    const march = (priority, targets) => {
      // Count the steps overland. The straight line may lead across the water.
      const steps = new Map(targets.map((t) => [t, 0]));
      for (const [i, n] of steps)
        for (const next of g.cells[i].near) if (!steps.has(next)) steps.set(next, n + 1);
      const distance = (i) => steps.get(i);
      const best = maxBy(free, (i) => -distance(i) + (bag[g.cells[i].type] < 3 ? 0.25 : 0));
      if (best != null && distance(best) < distance(p.pos)) move(priority, best);
    };
    const margin = (other, key) => {
      const fight = W.matchup(g, p, other, key);
      return fight.attack.total - fight.defense.total;
    };
    function spell(priority, key, index, variant, enemy) {
      if (!canCast || tower < W.spellTower(p, key, index) || !W.enough(p, W.spellCost(p, key, index))) return;
      const cmd = { type: 'spell', key, index };
      if (variant) cmd.variant = variant;
      if (enemy) cmd.enemy = enemy.id;
      const option = W.spellPlan(g, p, cmd);
      if (option.problem || (!easy && option.due?.food > bag.food)) return;
      if (hard && option.due?.gold > bag.gold) priority -= 50;
      // Königsfrieden already has its glory in the priority.
      if (expert && option.gloryLeft && option.id !== 'peace') priority += gloryValue;
      plan(priority, cmd, option.cost, option.due);
    }
    // Orcs earn glory for the first victory with each war spell, so they also prepare fights they would win.
    function ignite(priority, other, key) {
      if (!expert || race !== 3 || p.ap < 2 || p.effects.ready) return;
      const light = other.army[0] + other.army[1];
      for (const index of [4, 3, 2]) {
        if (index === 3 && key) continue;
        if (index === 2 && !(light && (!other.rank || W.size(other) > 1))) continue;
        if (W.firstVictory(p, W.spells.red[index][0])) spell(priority + gloryValue + index, 'red', index);
      }
    }
    // A preparation is only useful if it can change a reachable battle.
    function prepare(priority, other, key) {
      if (p.ap < 2 || p.effects.ready) return;
      const { defense } = W.matchup(g, p, other, key);
      const light = other.army[0] + other.army[1];
      if (light && (!other.rank || W.size(other) > 1)) spell(priority, 'red', 2);
      if (defense.counters.some(Boolean)) spell(priority, 'blue', 1);
      if (W.size(p)) spell(priority, 'white', 2);
      spell(priority + 3, 'red', 4);
      spell(priority + 2, 'dark', 3);
      spell(priority - 8, 'red', 0, margin(other, key) < -20 ? 'risk' : 'safe');
    }
    spell(182, 'white', 4);
    spell(169, 'green', 4);
    spell(179, 'blue', 4);
    spell(126, 'blue', 2);
    spell(141, 'green', 3);
    if (bag.food <= upkeep.food) spell(180, 'green', 0, 'food');
    if (bag.wood < 2) spell(71, 'green', 0, 'wood');
    if (bag.ore < 2 || bag.stone < 2) spell(93, 'red', 1);
    if (bag.gold <= upkeep.gold + 1) spell(119, 'blue', 0);
    if (bag.gold < 5) spell(125, 'dark', 2, 'loot');
    // These spells earn glory once, so the first cast does not wait for the best moment.
    if (expert && race === 4) {
      spell(60, 'dark', 2, 'loot');
      spell(60, 'dark', 3);
    }
    if (W.level(p) < W.levelXp.length) {
      spell(63, 'white', 0);
      if (p.army[0] && (W.size(p) >= 4 || bag.food < upkeep.food)) spell(87, 'dark', 0);
    }
    spell(132, 'white', 1, 'heal');
    if (invader || W.size(p) >= 4) spell(90, 'white', 1, 'protect');
    if (W.size(p) < 9) {
      spell(93, 'green', 1);
      spell(108, 'white', 3, p.army[0] ? 'promote' : 'summon');
      spell(115, 'dark', 4, p.army[0] >= 2 ? 'offer' : 'summon');
      spell(p.lastBattle?.ours.some(Boolean) ? 127 : 83, 'dark', 1);
      spell(114, 'blue', 3);
    }
    if (!used('attack')) {
      if (occupied && !capital.cells.includes(p.pos)) march(190, capital.cells);
      for (const key of W.sieges(g, p)) {
        const enemy = g.players[g.vertices[key].town.control];
        if (margin(enemy, key) >= 0 || key === p.home) {
          // A conquest without a majority earns nothing yet, so it can wait for better moves.
          const held = W.control(g, p).length + 1;
          const step = hard && key !== p.home && held <= g.players.length / 2;
          plan(step ? 100 : 200, { type: 'siege', key });
        } else prepare(188, enemy, key);
      }
      for (const o of opponents) {
        if (!reach.includes(o.pos)) continue;
        if (margin(o) >= (hard ? 15 : 0)) {
          const glory = expert && W.matchup(g, p, o).attack.glory ? gloryValue : 0;
          move(o === invader ? 184 : 104 + glory, o.pos);
          ignite(150, o);
        } else prepare(145, o);
      }
      const targets = [];
      // Untouched garrisons of the same rank fight alike, whatever their theme.
      const known = {};
      for (const c of g.cells) {
        const site = W.encounter(c);
        if (!site || opponents.some((o) => o.pos === c.id)) continue;
        const advantage = c.guards ? margin(site) : (known[site.rank] ??= margin(site));
        if (reach.includes(c.id)) {
          if (advantage >= (easy ? -30 : 0)) {
            move(144 + site.fame * 6, c.id);
            ignite(146 + site.fame * 6, site);
          } else prepare(153, site);
        } else if (advantage >= 15) targets.push(c.id);
      }
      if (targets.length) {
        march(race === 3 ? 127 : 88, targets);
        if (p.ap > 1) {
          spell(132, 'red', 3);
          spell(129, 'green', 2, 'march');
        }
      }
      if (hard && !occupied) {
        const goals = g.homes.filter((k) => {
          const defender = g.vertices[k].town.control;
          return defender !== p.id && margin(g.players[defender], k) >= 15;
        });
        if (goals.length)
          march(
            bag.food >= upkeep.food ? 145 : 65,
            goals.flatMap((k) => g.vertices[k].cells),
          );
      }
    }
    // Rating every realm is expensive and only matters for blockades and hostile spells.
    const hostile = canCast && (invader || bag.gold < 4);
    const totals = hard && opponents.length && (free.length || hostile) ? W.totals(g) : null;
    if (totals) {
      const rival = invader || maxBy(opponents, (o) => totals[o.id] + o.dominion);
      if (bag.gold < 4) spell(89, 'dark', 2, 'steal', rival);
      if (invader) spell(117, 'green', 2, 'thicket', rival);
    }
    const blockades = blockadeValues(g, p, free, totals);
    return { plans, free, move, upkeep, markets: counts.market, blockades };
  }
  return { candidates };
})();
if (typeof module !== 'undefined') module.exports = ComputerStrategy;
