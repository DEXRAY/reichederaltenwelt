// Collect plans before checking stocks. Trades and movement can close shortfalls.
const ComputerStrategy = (() => {
  'use strict';
  const W = typeof module === 'undefined' ? World : require('../game/game.js');
  const { extension, maxBy, preferred, blockadeValues } =
    typeof module === 'undefined' ? MapEvaluation : require('./evaluation.js');

  // How much every level wants an action, on every map and with any number of rivals. The numbers come
  // from tens of thousands of games between computers on all kinds of maps, each with slightly different
  // priorities, see scripts/learn.js. Entries with a dot only apply in the situation they name.
  const priorities = {
    village: 280,
    road: 110,
    'road.few': 30,
    upgrade2: 155,
    upgrade3: 195,
    'upgrade.tower': 35,
    tower: 150,
    'tower.raise': 220,
    'tower.more': 30,
    tavern: 215,
    quarry: 150,
    mint: 130,
    mill: 45,
    farm: 85,
    'farm.hungry': 150,
    range: 80,
    forge: 65,
    'forge.city': 115,
    stable: 130,
    market: 20,
    wall: 13,
    'wall.invaded': 105,
    barracks: 50,
    'barracks.invaded': 30,
    economy: 205,
    magic: 145,
    'magic.tower': 180,
    war: 70,
    'war.invaded': 130,
    'research.last': 18,
    'research.dwarves': 30,
    troops: 40,
    'recruit.invaded': 80,
    'recruit.early': -45,
    'recruit.size': 0,
    ruin: 270,
    'ruin.fame': 10,
    'ruin.march': 155,
    duel: 50,
    'duel.invader': 215,
    siege: 320,
    'siege.step': 105,
    'siege.march': 35,
    'home.march': 220,
    fetch: 170,
    stroll: 12,
    blockade: 9,
    glory: 95,
  };
  // Fights below these margins wait for a better moment, and a longer way has to be worth it.
  const margins = { ruin: -27, march: -18, duel: 5, siege: -1 };

  // Spend what the next plans leave over on the order that adds the most power.
  function planRecruitment(g, p, invader, plans, plan, w) {
    const limits = W.recruitment(g, p);
    const counts = W.units.map(() => 0);
    const urgency =
      w.troops +
      (invader ? w['recruit.invaded'] : 0) +
      (p.race === 3 ? 10 : 0) +
      w['recruit.early'] * Math.max(0, 1 - g.round / 20) +
      w['recruit.size'] * Math.max(0, W.size(p) - 5);
    // The first order of a turn takes no action, so only the goods for the two most urgent other
    // plans limit it.
    const bag = { ...p.bag };
    const goals = new Set();
    for (const { priority, cmd, cost } of [...plans].sort((a, b) => b.priority - a.priority)) {
      if (priority <= urgency || goals.size >= 2) break;
      const type = W.actionType(g, cmd);
      if (goals.has(type)) continue;
      goals.add(type);
      for (const [k, n] of Object.entries(cost)) bag[k] -= n;
    }
    const enough = (cost) => Object.entries(cost).every(([k, n]) => !n || bag[k] >= n);
    let best;

    // Visit each order once, strongest types first. Adding another unit cannot
    // reduce the price or the upkeep, so a failed budget check ends that branch.
    function extend(start) {
      for (let j = start; j < W.strongestFirst.length; j++) {
        const i = W.strongestFirst[j];
        for (counts[i] = 1; counts[i] <= limits[i].limit; counts[i]++) {
          const { cost, army } = W.recruitPlan(p, counts);
          const after = { ...p, army };
          const due = W.upkeep(after);
          if (bag.food < due.food || !enough(cost) || bag.gold - cost.gold < due.gold) break;
          const power = W.strength(after) + (invader ? W.archerDefense * counts[1] : 0);
          if (!best || power > best.power || (power === best.power && cost.gold < best.cost.gold)) {
            best = { power, cost, due, counts: [...counts] };
          }
          extend(j + 1);
        }
        counts[i] = 0;
      }
    }
    extend(0);
    // A repetition takes an action and has to compete with the other plans.
    const priority = W.actionAP(p, 'recruit') ? urgency : 1000;
    if (best) plan(priority, { type: 'recruit', counts: best.counts }, best.cost, best.due);
  }

  function candidates(g, p) {
    const w = priorities;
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
    const plans = [];
    function plan(priority, cmd, cost = {}, due = upkeep) {
      if (priority > 0 && !used(W.actionType(g, cmd))) plans.push({ priority, cmd, cost, due });
    }

    // Expand to productive new fields, then upgrade and train troops.
    const canBuild = !used('build'),
      canCast = !used('spell');
    const expansion = canBuild || !used('road') ? extension(g, p, preferred) : null;
    if (expansion?.type === 'village') plan(w.village, expansion, W.villageCost(g, p));
    if (expansion?.type === 'road')
      plan(w.road + (owned.length < 3 ? w['road.few'] : owned.length < 5 ? 20 : 0), expansion, W.roadCost);
    for (const key of canBuild ? owned : []) {
      const town = g.vertices[key].town;
      if (town.level < 3 && !W.upgradeProblem(g, p, town.level + 1)) {
        // The tower can only grow along with its settlement.
        const bonus =
          (town.build.includes('tower') ? w['upgrade.tower'] : 0) +
          (key === p.home && town.level === 1 ? 15 : 0);
        plan(w['upgrade' + (town.level + 1)] + bonus, { type: 'upgrade', key }, W.costs[town.level + 1]);
      }
      const next = W.towerPlan(g, p, key);
      if (next && !next.missing.length) plan(w['tower.raise'], { type: 'tower', key }, next.cost);
    }
    function build(item, priority) {
      if (!canBuild || counts[item]) return;
      const legal = owned.filter((k) => {
        const t = g.vertices[k].town;
        return t.build.length < W.buildingSlots[t.level] && !W.buildingProblem(g, k, item);
      });
      const key = maxBy(legal, (k) => g.vertices[k].town.level);
      if (key) plan(priority, { type: 'building', key, item }, W.buildings[item].cost);
    }
    build('barracks', w.barracks + (invader ? w['barracks.invaded'] : 0) + (owned.length >= 2 ? 25 : 0));
    if (counts.barracks) build('range', w.range);
    if (counts.barracks && owned.length >= 2) {
      // Knights are the shortest way to the strong ruins as soon as a city can train them.
      build('forge', owned.some((key) => g.vertices[key].town.level >= 2) ? w['forge.city'] : w.forge);
      if (counts.forge) build('stable', w.stable);
    }
    build('tower', w.tower + (race === 4 || owned.length >= 3 ? w['tower.more'] : 0));
    build('market', w.market);
    build('wall', invader && !occupied ? w['wall.invaded'] : w.wall);
    build('farm', bag.food <= upkeep.food + 1 ? w['farm.hungry'] : w.farm);
    build('quarry', w.quarry);
    build('mill', w.mill);
    build('mint', w.mint);
    // The daily experience pays off most when it starts early.
    build('tavern', w.tavern);
    const research = {
      economy: w.economy,
      magic: tower >= 2 ? w['magic.tower'] : w.magic,
      war: invader ? w['war.invaded'] : w.war,
    };
    for (const key of used('research') ? [] : Object.keys(tech)) {
      if (tech[key] === 3) continue;
      const bonus = (tech[key] === 2 ? w['research.last'] : 0) + (race === 2 ? w['research.dwarves'] : 0);
      plan(research[key] + bonus, { type: 'research', key }, W.price(p, key));
    }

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
      if (option.problem || option.due?.food > bag.food) return;
      if (option.due?.gold > bag.gold) priority -= 50;
      if (option.gloryLeft) priority += w.glory;
      plan(priority, cmd, option.cost, option.due);
    }
    // Orcs earn glory for the first victory with each war spell, so they also prepare fights they would win.
    function ignite(priority, other, key) {
      if (race !== 3 || p.ap < 2 || p.effects.ready) return;
      const light = other.army[0] + other.army[1];
      for (const index of [4, 3, 2]) {
        if (index === 3 && key) continue;
        if (index === 2 && !(light && (!other.rank || W.size(other) > 1))) continue;
        if (W.firstVictory(p, W.spells.red[index][0])) spell(priority + w.glory + index, 'red', index);
      }
    }
    // A preparation is only useful if it can change a reachable battle.
    function prepare(priority, other, key) {
      if (p.ap < 2 || p.effects.ready) return;
      const { attack } = W.matchup(g, p, other, key);
      const light = other.army[0] + other.army[1];
      if (light && (!other.rank || W.size(other) > 1)) spell(priority, 'red', 2);
      if (attack.countered) spell(priority, 'blue', 1);
      if (W.size(p)) spell(priority, 'white', 2);
      spell(priority + 3, 'red', 4);
      spell(priority + 2, 'dark', 3);
      spell(priority - 8, 'red', 0, margin(other, key) < -20 ? 'risk' : 'safe');
    }
    spell(130, 'white', 4);
    spell(155, 'green', 4);
    spell(145, 'blue', 4);
    spell(45, 'blue', 2);
    spell(80, 'green', 3);
    if (bag.food <= upkeep.food) spell(120, 'green', 0, 'food');
    if (bag.wood < 2) spell(10, 'green', 0, 'wood');
    if (bag.ore < 2 || bag.stone < 2) spell(80, 'red', 1);
    if (bag.gold <= upkeep.gold + 1) spell(90, 'blue', 0);
    // The once-only glory of these spells does not wait for the best moment.
    spell(bag.gold < 5 ? 80 : 10, 'dark', 2, 'loot');
    if (race === 4) spell(10, 'dark', 3);
    if (W.level(p) < W.levelXp.length && p.army[0] && (W.size(p) >= 4 || bag.food < upkeep.food))
      spell(45, 'dark', 0);
    spell(75, 'white', 1, 'heal');
    if (invader || W.size(p) >= 4) spell(35, 'white', 1, 'protect');
    if (W.size(p) < 9) {
      spell(70, 'green', 1);
      spell(140, 'white', 3, p.army[0] ? 'promote' : 'summon');
      spell(95, 'dark', 4, p.army[0] >= 2 ? 'offer' : 'summon');
      spell(p.lastBattle?.ours.some(Boolean) ? 40 : 5, 'dark', 1);
      spell(85, 'blue', 3);
    }
    if (!used('attack')) {
      // One more capital brings the majority.
      const decisive = W.control(g, p).length + 1 > g.players.length / 2;
      if (occupied && !capital.cells.includes(p.pos)) march(w['home.march'], capital.cells);
      for (const key of W.sieges(g, p)) {
        const enemy = g.players[g.vertices[key].town.control];
        if (margin(enemy, key) >= margins.siege || key === p.home) {
          // A conquest without a majority earns nothing yet, so it can wait for better moves.
          const step = key !== p.home && !decisive;
          plan(step ? w['siege.step'] : w.siege, { type: 'siege', key });
        } else prepare(140, enemy, key);
      }
      for (const o of opponents) {
        if (!reach.includes(o.pos)) continue;
        if (margin(o) >= margins.duel) {
          move(
            o === invader ? w['duel.invader'] : w.duel + (W.matchup(g, p, o).attack.glory ? w.glory : 0),
            o.pos,
          );
          ignite(100, o);
        } else prepare(95, o);
      }
      const targets = [];
      // Untouched garrisons of the same rank fight alike, whatever their theme.
      const known = {};
      for (const c of g.cells) {
        const site = W.encounter(c);
        if (!site || opponents.some((o) => o.pos === c.id)) continue;
        const advantage = c.guards ? margin(site) : (known[site.rank] ??= margin(site));
        if (reach.includes(c.id)) {
          if (advantage >= margins.ruin) {
            move(w.ruin + site.fame * w['ruin.fame'], c.id);
            ignite(w.ruin + site.fame * w['ruin.fame'], site);
          } else prepare(105, site);
        } else if (advantage >= margins.march) targets.push(c.id);
      }
      if (targets.length) {
        march(w['ruin.march'] + (race === 3 ? 40 : 0), targets);
        if (p.ap > 1) {
          spell(80, 'red', 3);
          spell(85, 'green', 2, 'march');
        }
      }
      if (!occupied) {
        const goals = g.homes.filter((k) => {
          const defender = g.vertices[k].town.control;
          return defender !== p.id && margin(g.players[defender], k) >= 15;
        });
        if (goals.length)
          march(
            w['siege.march'],
            goals.flatMap((k) => g.vertices[k].cells),
          );
      }
    }
    // Rating every realm is expensive and only matters for blockades and hostile spells.
    const hostile = canCast && (invader || bag.gold < 4);
    const totals = opponents.length && (free.length || hostile) ? W.totals(g) : null;
    if (totals) {
      const rival = invader || maxBy(opponents, (o) => totals[o.id] + o.dominion);
      if (bag.gold < 4) spell(40, 'dark', 2, 'steal', rival);
      if (invader) spell(70, 'green', 2, 'thicket', rival);
    }
    if (!used('recruit')) planRecruitment(g, p, invader, plans, plan, w);
    const blockades = blockadeValues(g, p, free, totals);
    return { plans, free, move, upkeep, markets: counts.market, blockades, w };
  }
  return { candidates, priorities, margins };
})();
if (typeof module !== 'undefined') module.exports = ComputerStrategy;
