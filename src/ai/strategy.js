// Collect plans before checking stocks. Trades and movement can close shortfalls.
const ComputerStrategy = (() => {
  'use strict';
  const W = typeof module === 'undefined' ? World : require('../game/game.js');
  const { extension, maxBy, preferred, blockadeValues } =
    typeof module === 'undefined' ? MapEvaluation : require('./evaluation.js');

  // How much every level wants an action, on every map and with any number of rivals. The numbers come
  // from tens of thousands of games between computers on all kinds of maps, each with slightly different
  // priorities. Entries with a dot only apply in the situation they name.
  const priorities = {
    village: 235,
    road: 130,
    'road.few': 75,
    upgrade2: 185,
    upgrade3: 180,
    'upgrade.tower': 12,
    tower: 150,
    'tower.raise': 185,
    'tower.more': 30,
    tavern: 175,
    quarry: 125,
    mint: 115,
    mill: 70,
    farm: 75,
    'farm.hungry': 130,
    range: 80,
    forge: 75,
    'forge.city': 120,
    stable: 130,
    market: 55,
    wall: 30,
    'wall.invaded': 145,
    'wall.danger': 0,
    barracks: 20,
    'barracks.danger': 0,
    'range.danger': 0,
    'barracks.invaded': 55,
    economy: 185,
    magic: 130,
    'magic.tower': 165,
    war: 80,
    'war.invaded': 130,
    'research.last': 35,
    'research.dwarves': 14,
    militia: 0,
    troops: 40,
    'troops.archers': 28,
    'recruit.invaded': 64,
    'recruit.danger': 0,
    'recruit.early': -70,
    'recruit.size': -3,
    ruin: 210,
    'ruin.fame': 16,
    'ruin.march': 140,
    duel: 55,
    'duel.invader': 185,
    siege: 200,
    'siege.step': 100,
    'siege.march': 70,
    'siege.decisive': 0,
    'home.march': 190,
    fetch: 155,
    stroll: 40,
    blockade: 20,
    glory: 78,
  };
  // Fights below these margins wait for a better moment, and a longer way has to be worth it.
  const margins = { ruin: -15, march: 5, duel: 10, siege: 0 };

  // Compare whole orders. Only the best affordable formation competes with the
  // other actions, so unlocking more combinations doesn't bias the choice.
  function planRecruitment(g, p, invader, danger, plan, w) {
    const limits = W.recruitment(g, p);
    const counts = W.units.map(() => 0);
    const basis =
      (invader ? w['recruit.invaded'] : 0) +
      danger * w['recruit.danger'] +
      (p.race === 3 ? 10 : 0) +
      w['recruit.early'] * Math.max(0, 1 - g.round / 20) +
      w['recruit.size'] * Math.max(0, W.size(p) - 5);
    const value = (i) =>
      basis + (i ? w.troops + 5 * Math.min(i, 2) + (p.army[1] < 3 ? w['troops.archers'] : 0) : w.militia);
    let best;

    // Visit each order once, strongest types first. Adding another unit cannot
    // reduce the price or the upkeep, so a failed budget check ends that branch.
    function extend(start, priority) {
      for (let j = start; j < W.strongestFirst.length; j++) {
        const i = W.strongestFirst[j];
        const score = Math.max(priority, value(i));
        for (counts[i] = 1; counts[i] <= limits[i].limit; counts[i]++) {
          const { cost, army, total } = W.recruitPlan(p, counts);
          const after = { ...p, army };
          const due = W.upkeep(after);
          if (p.bag.food < due.food) break;
          if (!W.enough(p, cost)) {
            // A missing component can still guide market trades and resource moves.
            if (total === 1) plan(score, { type: 'recruit', counts: [...counts] }, cost, due);
            break;
          }
          if (p.bag.gold - cost.gold < due.gold) break;
          const power = W.strength(after) + (invader ? W.archerDefense * counts[1] : 0);
          if (!best || power > best.power || (power === best.power && cost.gold < best.cost.gold)) {
            best = { power, cost, due, counts: [...counts], score: score + Math.min(20, 5 * (total - 1)) };
          }
          extend(j + 1, score);
        }
        counts[i] = 0;
      }
    }
    extend(0, -Infinity);
    if (best) plan(best.score, { type: 'recruit', counts: best.counts }, best.cost, best.due);
  }

  // How close the strongest rival is to taking the capital. 0 is safe, 1 an even fight.
  function threat(g, p, opponents) {
    if (!opponents.length) return 0;
    if (g.vertices[p.home].town.control !== p.id) return 1.5;
    const margins = opponents.map((o) => {
      const { attack, defense } = W.matchup(g, o, p, p.home);
      return attack.total - defense.total;
    });
    return Math.min(1.5, Math.max(0, 1 + Math.max(...margins) / 40));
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
    const danger = threat(g, p, opponents);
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
    build(
      'barracks',
      w.barracks +
        (invader ? w['barracks.invaded'] : 0) +
        (owned.length >= 2 ? 25 : 0) +
        danger * w['barracks.danger'],
    );
    if (counts.barracks) build('range', w.range + danger * w['range.danger']);
    if (counts.range && owned.length >= 2) {
      // Knights are the shortest way to the strong ruins as soon as a city can train them.
      build('forge', owned.some((key) => g.vertices[key].town.level >= 2) ? w['forge.city'] : w.forge);
      if (counts.forge) build('stable', w.stable);
    }
    build('tower', w.tower + (race === 4 || owned.length >= 3 ? w['tower.more'] : 0));
    build('market', w.market);
    build('wall', invader && !occupied ? w['wall.invaded'] : w.wall + danger * w['wall.danger']);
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
    if (!used('recruit')) planRecruitment(g, p, invader, danger, plan, w);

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
      // Königsfrieden already has its glory in the priority.
      if (option.gloryLeft && option.id !== 'peace') priority += w.glory;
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
      const { defense } = W.matchup(g, p, other, key);
      const light = other.army[0] + other.army[1];
      if (light && (!other.rank || W.size(other) > 1)) spell(priority, 'red', 2);
      if (defense.counters.some(Boolean)) spell(priority, 'blue', 1);
      if (W.size(p)) spell(priority, 'white', 2);
      spell(priority + 3, 'red', 4);
      spell(priority + 2, 'dark', 3);
      spell(priority - 8, 'red', 0, margin(other, key) < -20 ? 'risk' : 'safe');
    }
    spell(130, 'white', 4);
    spell(140, 'green', 4);
    spell(145, 'blue', 4);
    spell(55, 'blue', 2);
    spell(80, 'green', 3);
    if (bag.food <= upkeep.food) spell(120, 'green', 0, 'food');
    if (bag.wood < 2) spell(10, 'green', 0, 'wood');
    if (bag.ore < 2 || bag.stone < 2) spell(70, 'red', 1);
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
            w['siege.march'] + (decisive ? w['siege.decisive'] : 0),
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
    const blockades = blockadeValues(g, p, free, totals);
    return { plans, free, move, upkeep, markets: counts.market, blockades, w };
  }
  return { candidates, priorities };
})();
if (typeof module !== 'undefined') module.exports = ComputerStrategy;
