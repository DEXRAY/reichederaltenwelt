// Collect plans before checking stocks. Trades and movement can close shortfalls.
const ComputerStrategy = (() => {
  'use strict';
  const W = typeof module === 'undefined' ? World : require('../game/game.js');
  const { extension, dist, maxBy, preferred, blockadeValues } =
    typeof module === 'undefined' ? MapEvaluation : require('./evaluation.js');

  // Compare whole orders. Only the best affordable formation competes with the
  // other actions, so unlocking more combinations doesn't bias the random choice.
  function planRecruitment(g, p, invader, plan) {
    const hard = p.computer === 'hard';
    const limits = W.recruitment(g, p);
    const counts = W.units.map(() => 0);
    const priorities = [38, 97, 102, 102].map(
      (base, i) =>
        base + (invader ? 64 : 0) + (p.race === 3 ? 10 : 0) + (hard && i >= 1 && p.army[1] < 3 ? 28 : 0),
    );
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
            if (total === 1) plan(score, { type: 'recruit', counts: [...counts] }, cost, due);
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
    if (best) plan(best.score, { type: 'recruit', counts: best.counts }, best.cost, best.due);
  }

  function candidates(g, p) {
    const easy = p.computer === 'easy',
      hard = p.computer === 'hard';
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
    const expansion = extension(g, p, preferred);
    if (expansion?.type === 'village') plan(owned.length < 4 ? 160 : 111, expansion, W.villageCost(g, p));
    if (expansion?.type === 'road') plan(owned.length < 3 ? 136 : 79, expansion, W.roadCost);
    for (const key of owned) {
      const town = g.vertices[key].town;
      if (town.level < 3 && !W.upgradeProblem(g, p, town.level + 1)) {
        const value = town.level === 1 ? (key === p.home ? 120 : 103) : 69;
        plan(value + (hard && race === 0 ? 9 : 0), { type: 'upgrade', key }, W.costs[town.level + 1]);
      }
      const next = W.towerPlan(g, p, key);
      if (next && !next.missing.length)
        plan(race === 4 || next.level === 3 ? 126 : 83, { type: 'tower', key }, next.cost);
    }
    function build(item, priority) {
      if (counts[item] && !(hard && item === 'market' && counts.market < 3)) return;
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
      build('forge', 75);
      if (counts.forge) build('stable', 74);
    }
    build('tower', race === 4 ? 115 : 80);
    build('market', hard ? (counts.market === 2 ? 95 : 86) : 62);
    build('wall', invader && !occupied ? 164 : 49);
    build('farm', bag.food <= upkeep.food + 1 ? 128 : 73);
    build('quarry', 80);
    build('mill', 81);
    build('mint', hard ? 100 : 84);
    // First secure the experience bonus, then support a hero who keeps winning battles.
    build('tavern', !hard ? 56 : p.xp < 6 ? 93 : p.xp < 10 ? 56 : 104);
    const research = { economy: 96, magic: 65, war: invader ? 172 : hard ? 124 : 108 };
    for (const key of Object.keys(tech)) {
      if (tech[key] === 3) continue;
      const priority = tech[key] === 2 ? 130 : research[key];
      plan(priority + (hard && race === 2 ? 14 : 0), { type: 'research', key }, W.price(p, key));
    }
    if (!used('recruit')) planRecruitment(g, p, invader, plan);

    const reach = W.reach(g, p);
    const free = reach.filter((i) => !W.encounter(g.cells[i]) && !opponents.some((o) => o.pos === i));
    const move = (score, index) => plan(score, { type: 'move', index });
    const march = (priority, targets) => {
      const distance = (i) => Math.min(...targets.map((t) => dist(g.cells[i], g.cells[t])));
      const best = maxBy(free, (i) => -distance(i) + (bag[g.cells[i].type] < 3 ? 0.25 : 0));
      if (best != null && distance(best) < distance(p.pos)) move(priority, best);
    };
    const margin = (other, key) => {
      const fight = W.matchup(g, p, other, key);
      return fight.attack.total - fight.defense.total;
    };
    const spell = (priority, key, index, enemy) => {
      if (tower < W.spellTower(p, key, index) || enemy?.effects.barrier) return;
      const cost = W.spellCost(p, key, index);
      if (W.enough(p, cost)) plan(priority, { type: 'spell', key, index, enemy: enemy?.id }, cost);
    };
    if (p.effects.roots || p.effects.curse) spell(158, 'white', 0);
    spell(182, 'white', 4);
    spell(169, 'green', 4);
    if (bag.food < upkeep.food) spell(180, 'green', 0);
    if (bag.wood < 2) spell(71, 'green', 1);
    if (!bag.ore) spell(73, 'blue', 0);
    if (W.size(p) < 9) {
      spell(93, 'green', 2);
      spell(108, 'white', 3);
      spell(115, 'dark', 4);
    }
    if (!used('attack')) {
      if (occupied && !capital.cells.includes(p.pos)) march(190, capital.cells);
      for (const key of W.sieges(g, p)) {
        const enemy = g.players[g.vertices[key].town.control];
        if (margin(enemy, key) >= 0 || key === p.home) plan(200, { type: 'siege', key });
        else if (p.ap === 2) spell(188, 'red', 2);
      }
      for (const o of opponents) {
        if (!reach.includes(o.pos)) continue;
        if (margin(o) >= (hard ? 15 : 0)) move(o === invader ? 184 : 104, o.pos);
        else if (p.ap === 2) spell(145, 'red', 2);
      }
      const targets = [];
      for (const c of g.cells) {
        const site = W.encounter(c);
        if (!site || opponents.some((o) => o.pos === c.id)) continue;
        const advantage = margin(site);
        if (reach.includes(c.id)) {
          if (advantage >= (easy ? -30 : 0)) move(144 + site.fame * 6, c.id);
          else if (p.ap === 2) spell(153, 'red', 2);
        } else if (advantage >= 15) targets.push(c.id);
      }
      if (targets.length) march(race === 3 ? 127 : 88, targets);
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
    const scores = hard && opponents.length ? W.scores(g) : null;
    if (scores) {
      const rival = invader || maxBy(opponents, (o) => scores[o.id].total + o.dominion);
      if (rival.bag.gold && bag.gold < 4) spell(89, 'dark', 1, rival);
      if (W.size(rival)) {
        spell(127, 'blue', 3, rival);
        spell(invader ? 162 : 53, 'red', tower && p.bag.red >= 4 ? 1 : 0, rival);
      }
    }
    const blockades = blockadeValues(g, p, free, scores);
    return { plans, free, move, upkeep, markets: counts.market, blockades };
  }
  return { candidates };
})();
if (typeof module !== 'undefined') module.exports = ComputerStrategy;
