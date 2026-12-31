// The strategy profiles are used only for analysis, never to play a computer seat.
'use strict';
const W = require('../src/game/game.js');
const { maxBy, dist, extension } = require('../src/ai/evaluation.js');
const keys = Object.keys(W.goods);
const strategies = ['build', 'study', 'magic', 'ruins', 'mix', 'rush', 'siege', 'guard'];
const needs = (cost, bag) => Object.keys(cost).filter((k) => cost[k] > bag[k]);
// Preserve enough food and gold to support the army after the planned purchase.
// The game also awards the Orcs a militia for an order, which can increase upkeep.
function budget(p, cmd, price) {
  if (!price && cmd.type !== 'recruit') return {};
  const { army, cost } =
    cmd.type === 'recruit' ? W.recruitPlan(p, cmd.counts) : { army: p.army, cost: price };
  const due = W.upkeep({ ...p, army });
  return { ...cost, food: (cost.food || 0) + due.food, gold: (cost.gold || 0) + due.gold };
}

function decide(g, p, opt) {
  const kind = opt.kind,
    bag = p.bag,
    used = (t) => W.actionUsed(p, t),
    me = p.id;
  const siegePlan = kind === 'siege',
    rush = kind === 'rush' || siegePlan,
    magic = kind === 'magic',
    study = kind === 'study',
    ruins = kind === 'ruins',
    mix = kind === 'mix',
    guard = kind === 'guard',
    combat = ruins || mix || rush || guard;
  const ts = W.towns(g, p),
    home = g.vertices[p.home].town;
  const others = g.players.filter((o) => o !== p);
  const bc = W.buildingCounts(g, p);
  const upkeep = W.upkeep(p);
  const option = [],
    cell = (i) => g.cells[i],
    pos = cell(p.pos);
  function add(priority, cmd, price) {
    if (!cmd || used(W.actionType(g, cmd))) return;
    option.push({ priority, cmd, cost: budget(p, cmd, price) });
  }
  function recruit(priority, index) {
    add(priority, { type: 'recruit', counts: W.units.map((_, i) => Number(i === index)) });
  }
  const tower = W.maxTower(g, p);
  const spell = (n, key, index, variant, enemy) => {
    if (opt.spells === false || used('spell') || tower < W.spellTower(p, key, index)) return;
    const cmd = { type: 'spell', key, index };
    if (variant) cmd.variant = variant;
    if (enemy) cmd.enemy = enemy.id;
    const choice = W.spellPlan(g, p, cmd);
    if (!choice.problem) add(n, cmd, choice.cost);
  };
  if (p.effects.rune) {
    const next = W.repeatOptions(g, p, {}).find((cmd) => W.repeatable(p, cmd.type));
    if (next) return next;
  }
  const studyBranch = (n, key) => {
    if (opt.tech !== false && p.tech[key] < 3) add(n, { type: 'research', key }, W.price(p, key));
  };
  const build = (n, item, count = 1) => {
    if (bc[item] >= count) return;
    const k = ts.find((k) => {
      const t = g.vertices[k].town;
      return t.build.length < W.buildingSlots[t.level] && !W.buildingProblem(g, k, item);
    });
    if (k) add(n, { type: 'building', item, key: k }, W.buildings[item].cost);
  };
  const capture = home.control !== me;
  const atHome = (o) => g.vertices[p.home].cells.includes(o.pos);
  const threat = !opt.passive && others.find((o) => atHome(o) || o.id === home.control);
  const reach = W.reach(g, p);
  const free = reach.filter((i) => !W.encounter(cell(i)) && !others.some((o) => o.pos === i));
  const move = (n, i) => {
    if (i != null) add(n, { type: 'move', index: i });
  };
  const march = (n, targets) => {
    const d = (i) => Math.min(...targets.map((j) => dist(cell(i), cell(j))));
    const i = maxBy(free, (j) => -d(j) + (bag[cell(j).type] < 3 ? 0.12 : 0));
    if (i != null && d(i) < d(p.pos)) move(n, i);
  };
  // Common response to an invading army, including attempts to retake the capital.
  if ((threat || guard) && others.length) {
    if (capture && !atHome(p)) march(220, g.vertices[p.home].cells);
    if (W.sieges(g, p).includes(p.home)) add(215, { type: 'siege', key: p.home });
    if (threat) {
      spell(232, 'white', 3, p.army[0] ? 'promote' : 'summon');
      spell(231, 'red', 2);
      spell(230, 'dark', 1);
      spell(229, 'green', 1);
      spell(224, 'green', 2, 'thicket', threat);
      if (!p.tech.war) studyBranch(222, 'war');
      if (!capture) {
        build(217, 'wall', 2);
        spell(216, 'white', 2);
      }
      if (capture) {
        spell(221, 'dark', 3);
        if (W.size(p) < 3 && p.ap > 1) {
          recruit(220, 0);
          spell(219, 'white', 1, 'protect');
        }
      }
    }
  }
  if (siegePlan) {
    spell(199, 'white', 3, p.army[0] ? 'promote' : 'summon');
    spell(197, 'dark', 1);
    spell(196, 'green', 1);
    if (!p.tech.war) studyBranch(192, 'war');
    if (!bc.barracks) build(187, 'barracks');
  }
  if (rush) {
    const enemy = maxBy(
      others.filter((o) => g.vertices[o.home].town.control !== me),
      (o) => -dist(pos, g.vertices[o.home]) - W.strength(o) / 100,
    );
    if (ts.length < 2 && opt.roads !== false) {
      const c = extension(g, p, opt.weights);
      if (c) add(192, c, c.type === 'road' ? W.roadCost : W.villageCost(g, p));
    }
    if (!p.army.slice(1).some(Boolean)) {
      build(191, 'barracks');
      build(190, 'range');
      if (bc.range && bc.barracks && !p.army[1]) {
        if (bag.wood < W.recruitCost(p, 1).wood) spell(189, 'green', 0, 'wood');
        recruit(188, 1);
      }
    }
    const siege = W.sieges(g, p)[0];
    if (siege) {
      const o = g.players[g.vertices[siege].town.control];
      if (p.ap > 1) {
        spell(209, 'white', 3, p.army[0] ? 'promote' : 'summon');
        spell(208, 'red', 2);
        spell(207, 'dark', 1);
        spell(206, 'green', 1);
        spell(205, 'dark', 3);
        spell(204, 'red', 0, 'safe');
        if (!p.tech.war) studyBranch(203, 'war');
      }
      const m = W.matchup(g, p, o, siege);
      if (!siegePlan || m.attack.total + 20 >= m.defense.total) add(202, { type: 'siege', key: siege });
      else {
        studyBranch(169, 'war');
        build(168, 'market');
        if (bag.ore < 2) spell(163, 'red', 1);
      }
    } else if (enemy) {
      const goals = g.vertices[enemy.home].cells;
      if (!siegePlan && p.ap > 1 && !used('move') && !free.some((i) => goals.includes(i)))
        spell(182, 'green', 2, 'march');
      if (!siegePlan || p.ap > 1 || !free.some((i) => goals.includes(i))) march(180, goals);
      if (!free.length && reach.includes(enemy.pos)) move(175, enemy.pos);
    }
    if (!enemy && capture === false) build(168, 'wall');
  }
  if (combat || threat) {
    const haste = rush || ruins;
    if (bc.barracks && (!guard || threat || W.size(p) < 5)) {
      build(141, 'range');
      if (ts.length >= 2) build(132, 'forge');
      if (bc.forge && home.level >= 2) build(130, 'stable');
      if (bc.range && (W.size(p) < 12 || threat)) {
        const recruitment = W.recruitment(g, p);
        for (const index of [2, 3, 1]) {
          if (recruitment[index].limit && (index !== 1 || p.army[1] < 4))
            recruit(index === 1 ? 136 : 149, index);
        }
      }
      if (bc.stable && bag.ore < W.recruitCost(p, 2).ore) spell(135, 'red', 1);
    }
    spell(174, 'white', 3, p.army[0] ? 'promote' : 'summon');
    spell(173, 'dark', 1);
    spell(172, 'green', 1);
    if (!p.tech.war) studyBranch(haste ? 167 : 119, 'war');
    if (guard) build(158, 'wall');
    if (!p.tech.war && !bag.gold && bag.food > 2) build(109, 'market');
    build(haste ? 140 : 112, 'barracks');
    if (p.tech.war === 1 && W.size(p) >= 5) studyBranch(131, 'war');
    if (p.tech.war === 2 && rush) studyBranch(138, 'war');
    if (!used('recruit') && W.size(p) < (haste || threat ? 10 : 5)) {
      recruit(haste ? 128 : 85, 0);
    }
    if (!used('attack') && (ruins || mix)) {
      const possible = g.cells.filter((c) => W.encounter(c) && !others.some((o) => o.pos === c.id));
      const strength = (c) => {
        const site = W.encounter(c),
          m = W.matchup(g, p, site);
        return m.attack.total - m.defense.total;
      };
      const target = maxBy(possible, (c) => {
        const d = strength(c);
        return (
          2 * W.encounter(c).fame -
          2 * dist(pos, c) -
          Math.max(0, 20 - d) / 4 +
          (reach.includes(c.id) ? 10 : 0)
        );
      });
      if (target) {
        const d = strength(target);
        if (reach.includes(target.id)) {
          if (d < 15 && p.ap > 1) spell(177, 'red', 2);
          if (d >= -15 || (ruins && d >= -35)) move(d >= 0 ? 166 : 126, target.id);
        } else if (d >= -50 && !used('move')) march(ruins ? 147 : 111, [target.id]);
      }
    }
  }
  spell(magic ? 178 : 156, 'white', 4);
  spell(magic ? 177 : 155, 'green', 4);
  if (bag.food <= upkeep.food) spell(144, 'green', 0, 'food');
  if (bag.wood < 2 && !magic) spell(127, 'green', 0, 'wood');
  if (study) {
    studyBranch(160, 'economy');
    studyBranch(150, 'magic');
    studyBranch(145, 'war');
    if (bag.ore < 2) spell(153, 'red', 1);
    build(147, 'forge');
  }
  if (magic) {
    spell(181, 'blue', 4);
    spell(179, 'red', 4);
    spell(178, 'dark', 4, p.army[0] >= 2 ? 'offer' : 'summon');
    spell(160, 'blue', 2);
    spell(158, 'green', 3);
    spell(157, 'blue', 3);
    spell(150, 'dark', 2, 'loot');
    if (bag.gold < 3) spell(140, 'blue', 0);
    build(162, 'tower');
    if (tower === 3) build(127, 'tower', 3);
    if (bc.tower >= 1 && p.tech.magic < 3 && bag.gold >= 4) studyBranch(114, 'magic');
  }
  if (bc.tower && !used('building')) {
    const k = maxBy(ts, (k) => W.towerLevel(g.vertices[k].town));
    const plan = W.towerPlan(g, p, k);
    if (plan && !plan.missing.length) add(magic ? 174 : 110, { type: 'tower', key: k }, plan.cost);
  }
  if (!combat && !study && !p.tech.economy && kind !== 'build') studyBranch(99, 'economy');
  if (!rush) build(study ? 170 : magic ? 168 : 121, 'market');
  if (guard && p.tech.war < 3) studyBranch(110, 'war');
  if (!rush && !ruins && !bc.tavern && others.length && !p.xp) build(97, 'tavern');
  if (!combat && others.length && W.size(p) <= 3) recruit(102, 0);
  if (!rush && !ruins && !study && !magic && !bc.quarry && home.level >= 2) build(93, 'quarry');
  if (!rush && !ruins && !study && !magic && !bc.mill && home.level >= 2) build(92, 'mill');
  if (opt.upgrades !== false) {
    for (const k of ts) {
      const t = g.vertices[k].town;
      if (t.level < 3 && !W.upgradeProblem(g, p, t.level + 1))
        add(
          t.level === 1 ? (k === p.home ? 143 : 117) : magic && k === p.home && ts.length >= 3 ? 159 : 104,
          { type: 'upgrade', key: k },
          W.costs[t.level + 1],
        );
    }
  }
  if (opt.roads !== false && !used('road')) {
    const c = extension(g, p, opt.weights);
    if (c)
      add(
        ts.length < 3 && !rush ? (c.type === 'village' ? 171 : 150) : c.type === 'village' ? 120 : 108,
        c,
        c.type === 'village' ? W.villageCost(g, p) : W.roadCost,
      );
  } else if (opt.roads !== false && used('road') && !used('village')) {
    const key = W.sites(g, p)[0];
    if (key) add(171, { type: 'village', key }, W.villageCost(g, p));
  }
  if (ts.length >= 3 || study || magic) {
    for (const key of ['economy', 'war', 'magic']) studyBranch(61, key);
    if (bag.ore < 2) spell(67, 'red', 1);
    if (!rush) build(68, 'tower', 2);
  }
  // Use the same shortfalls for the market and for the hero's resource moves.
  option.sort((a, b) => b.priority - a.priority);
  const plan = option.find((x) => x.priority >= 90 && x.cmd.type !== 'spell' && Object.keys(x.cost).length);
  const goal = plan?.cost || upkeep;
  const want =
    bag.food < upkeep.food
      ? 'food'
      : bag.gold < upkeep.gold
        ? 'gold'
        : needs(goal, bag).find((k) => k in W.goods);
  if (want && !used('trade')) {
    const reserve = { wood: 2, stone: 2, ore: study ? 2 : 0, ...goal };
    const rate = W.marketTerms(bc.market).rate;
    const amount = (k) => bag[k] - (reserve[k] || 0);
    const give = maxBy(
      keys.filter((k) => k !== want),
      amount,
    );
    if (amount(give) >= rate) return { type: 'trade', partner: 'market', exchanges: [{ give, take: want }] };
  }
  const best = option.find((x) => W.enough(p, x.cost));
  if (want && !used('move') && (!best || (plan && plan.priority > best.priority))) {
    const target = free.find((i) => cell(i).type === want);
    if (target != null) return { type: 'move', index: target };
  }
  return best?.cmd || { type: 'pass' };
}

module.exports = { strategies, decide, budget };
