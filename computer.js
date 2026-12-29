// Both play modes ask for one decision at a time, always against the latest board.
const Computer = ((W) => {
  'use strict';
  // The balance simulations share the map evaluation and expansion planner.
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const maxBy = (list, f) => {
    let top,
      best = -Infinity;
    for (const x of list) {
      const v = f(x);
      if (v > best) {
        top = x;
        best = v;
      }
    }
    return top;
  };
  const dist = (a, b) =>
    Math.max(Math.abs(a.y - b.y) / 3, (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) / 3) / 2);
  // Extend from any built settlement, favoring a legal site two edges away.
  function extension(g, p, weights) {
    const v = g.vertices,
      own = W.towns(g, p);
    const known = new Set(own.flatMap((k) => v[k].cells));
    const score = (k) =>
      W.pioneer(g, p, k, known).fresh.length * 2 +
      W.maxTier(g, p, k) +
      sum(
        v[k].cells.map((i) => {
          const c = g.cells[i],
            weight = weights[c.type] || 0;
          return weight * (known.has(i) ? 0.38 : 1) * (c.roll ? 1 + (6 - Math.abs(7 - c.roll)) / 10 : 0);
        }),
      );
    const ready = !W.actionUsed(p, 'build') && maxBy(W.sites(g, p), score);
    if (ready) return { type: 'village', key: ready };
    const roads = W.roads(g, p);
    const choices = [];
    for (const e of roads) {
      for (const mid of g.roads[e].ends) {
        if (v[mid].town || v[mid].roads.some((t) => g.roads[t].owner === p.id)) continue;
        // Evaluate both the immediate site and the continuation with the same spacing rule as a build.
        if (!W.villageProblem(g, mid, p, false)) {
          choices.push([e, 30 + score(mid)]);
          continue;
        }
        for (const f of v[mid].roads) {
          if (f === e || !W.roadClear(g, f, p)) continue;
          const k = g.roads[f].ends.find((end) => end !== mid);
          if (!W.villageProblem(g, k, p, false)) choices.push([e, score(k)]);
        }
      }
    }
    const pick = maxBy(choices, (x) => x[1]);
    const e = pick?.[0] || roads[0];
    return e ? { type: 'road', edges: [e] } : null;
  }
  const preferred = {
    wood: 3,
    stone: 3,
    food: 1.6,
    gold: 4,
    ore: 3.5,
    mana: 1.7,
  };

  function placement(g, random = Math.random) {
    const p = g.players[g.active],
      sites = W.startSites(g);
    const known = W.productiveFields(g, p);
    const types = new Set([...known.keys()].map((i) => g.cells[i].type));
    const easy = p.computer === 'easy',
      hard = p.computer === 'hard';
    const value = (k) =>
      sum(
        g.vertices[k].cells.map((id) => {
          const c = g.cells[id];
          if (!c.roll || known.has(id)) return 0;
          const weight = {
            wood: 3,
            food: 3,
            stone: 2.5,
            gold: 2.6,
            ore: 2.3,
            mana: p.race === 4 ? 2.5 : 1.6,
          }[c.type];
          return weight * (1 + (6 - Math.abs(7 - c.roll)) / 5) * (types.has(c.type) ? 0.55 : 1);
        }),
      );
    const key = maxBy(sites, (k) => {
      const diversity = new Set(W.startTypes(g, k)).size;
      const space = p.home ? Math.min(5, dist(g.vertices[p.home], g.vertices[k])) : 0;
      return value(k) + diversity * (p.home ? 2 : 1) + space + random() * (easy ? 12 : hard ? 0.25 : 4);
    });
    const edge = maxBy(W.startRoads(g, key), (e) => {
      const mid = g.roads[e].ends.find((x) => x !== key);
      if (g.vertices[mid].roads.some((r) => g.roads[r].owner === p.id)) return 25;
      return Math.max(
        0,
        ...g.vertices[mid].roads.map((r) => {
          const next = g.roads[r].ends.find((x) => x !== mid);
          return next !== key && W.roadClear(g, r, p) && !W.villageProblem(g, next, p, false)
            ? value(next)
            : 0;
        }),
      );
    });
    return { type: 'place', key, edge };
  }

  // Higher priorities win. Easy samples three options, medium adds variation and
  // hard takes the highest priority after accounting for food.
  // Generate plans before checking stocks: a harvest, movement or market trade can close a shortfall.
  function choose(g, random = Math.random) {
    const p = g.players[g.active];
    if (!p.computer || p.done || g.win) return null;
    if (g.setup) return placement(g, random);
    const easy = p.computer === 'easy',
      hard = p.computer === 'hard';
    const used = (type) => W.actionUsed(p, type);
    const { bag, tech, race } = p;
    const supply = W.supply(p);
    const harvests = W.harvests(g, p);
    const crops = Object.keys(harvests);
    const canHarvest = !used('harvest') && crops.length;
    if (!p.ap)
      return canHarvest ? { type: 'harvest', key: maxBy(crops, (k) => harvests[k].total) } : { type: 'pass' };
    if (easy && canHarvest) return { type: 'harvest', key: crops[Math.floor(random() * crops.length)] };
    const owned = W.towns(g, p),
      counts = W.buildingCounts(g, p),
      tower = W.maxTower(g, p);
    const capital = g.vertices[p.home],
      occupied = capital.town.control !== p.id;
    const opponents = g.players.filter((o) => o !== p);
    const invader = opponents.find((o) => capital.cells.includes(o.pos) || o.id === capital.town.control);
    const plans = [];
    function plan(priority, cmd, cost = {}) {
      if (priority > 0 && !used(W.actionType(g, cmd))) plans.push({ priority, cmd, cost });
    }

    // Expand to productive new fields, then upgrade and train troops.
    const expansion = extension(g, p, preferred);
    if (expansion?.type === 'village') plan(owned.length < 4 ? 160 : 111, expansion, W.villageCost(g, p));
    if (expansion?.type === 'road') plan(owned.length < 3 ? 136 : 79, expansion, { wood: 1 });
    for (const key of owned) {
      const town = g.vertices[key].town;
      if (town.level < 3 && !W.upgradeProblem(g, p, key, town.level + 1)) {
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
        return t.build.length < t.level * 2 && !W.buildingProblem(g, k, item);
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
    build('farm', bag.food <= supply + 1 ? 128 : 73);
    build('quarry', 80);
    build('mill', 81);
    build('mint', hard ? 100 : 84);
    build('tavern', hard && p.xp < 6 ? 93 : 56);
    const research = { economy: 96, magic: 65, war: invader ? 172 : hard ? 124 : 108 };
    for (const key of Object.keys(tech)) {
      if (tech[key] === 3) continue;
      const priority = tech[key] === 2 ? 130 : research[key];
      plan(priority + (hard && race === 2 ? 14 : 0), { type: 'research', key }, W.price(p, key));
    }
    const limits = W.recruitment(g, p);
    if (W.size(p) < 10 || invader) {
      for (const i of [3, 4, 2, 1, 0]) {
        if (!limits[i].limit) continue;
        const costs = W.recruitCost(p, i);
        if (!easy && bag.food - (costs.food || 0) < supply) continue;
        const priority =
          [38, 60, 97, 102, 102][i] +
          (invader ? 64 : 0) +
          (race === 3 ? 10 : 0) +
          (hard && i >= 2 && p.army[2] < 3 ? 28 : 0);
        plan(priority, { type: 'recruit', index: i, count: 1 }, costs);
      }
    }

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
    if (bag.food < supply) spell(180, 'green', 0);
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
        if (W.expeditionNeeds(p.army, site.rank, g.round).length) continue;
        const advantage = margin(site);
        if (reach.includes(c.id)) {
          if (advantage >= (easy ? -30 : 0)) move(144 + site.fame * 6, c.id);
          else if (p.ap === 2) spell(153, 'red', 2);
        } else if (advantage >= 15) targets.push(c.id);
      }
      if (targets.length) march(race === 3 ? 127 : 88, targets);
      if (hard && !occupied && W.siegeReady(g, p)) {
        const goals = g.homes.filter((k) => {
          const defender = g.vertices[k].town.control;
          return defender !== p.id && margin(g.players[defender], k) >= 15;
        });
        if (goals.length)
          march(
            g.round >= 7 ? 145 : 65,
            goals.flatMap((k) => g.vertices[k].cells),
          );
      }
    }
    if (hard && opponents.length) {
      const scores = W.scores(g);
      const rival = invader || maxBy(opponents, (o) => scores[o.id].total);
      if (rival.bag.gold && bag.gold < 4) spell(89, 'dark', 1, rival);
      if (W.size(rival)) {
        spell(127, 'blue', 3, rival);
        spell(invader ? 162 : 53, 'red', tower && p.bag.red >= 4 ? 1 : 0, rival);
      }
    }

    plans.sort((a, b) => b.priority - a.priority);
    const goal = plans.find((x) => Object.keys(x.cost).length)?.cost || {};
    // Cleared ruins are legal destinations but do not grant any resource.
    const deficit = (k) => Math.max(0, (goal[k] || 0) + (k === 'food' ? supply : 0) - (bag[k] || 0));
    const need = (k) =>
      deficit(k) * 6 + (preferred[k] || 0) / (1 + (bag[k === 'mana' ? W.races[race].mana : k] || 0));
    if (canHarvest) {
      const key = maxBy(crops, (k) => need(k) * Math.min(harvests[k].total, 1 + deficit(k)));
      return { type: 'harvest', key };
    }
    if (hard && !used('trade')) {
      const goods = Object.keys(W.goods);
      const take = maxBy(goods, deficit);
      const surplus = (k) => bag[k] - (goal[k] || 0) - (k === 'food' ? supply : 0);
      const give = maxBy(
        goods.filter((k) => k !== take),
        surplus,
      );
      if (counts.market >= 3 && deficit(take)) {
        // Reserve upkeep and planned costs before mixing up to three pairs.
        const stock = Object.fromEntries(goods.map((k) => [k, surplus(k)]));
        const exchanges = [];
        while (exchanges.length < 3 && stock[take] < 0) {
          const first = maxBy(goods, (k) => stock[k]);
          if (stock[first] < 1) break;
          stock[first]--;
          const second = maxBy(goods, (k) => stock[k]);
          if (stock[second] < 1) break;
          stock[second]--;
          stock[take]++;
          exchanges.push({ give: first, second, take });
        }
        if (exchanges.length) return { type: 'trade', partner: 'market', exchanges };
      }
      if (deficit(take) && surplus(give) >= W.rate(g, p))
        return { type: 'trade', partner: 'market', exchanges: [{ give, take }] };
    }
    if (free.length) {
      const dest = maxBy(free, (i) => need(g.cells[i].type));
      const resource = g.cells[dest].type;
      move(hard && deficit(resource) > 0 ? 91 : 40, dest);
    }
    const choices = plans.filter((x) => W.enough(p, x.cost));
    if (!choices.length) return { type: 'pass' };
    if (easy) {
      const sample = () => choices[Math.floor(random() * choices.length)];
      return maxBy([sample(), sample(), sample()], (x) => x.priority).cmd;
    }
    if (!hard) return maxBy(choices, (x) => x.priority + random() * 36).cmd;
    // A hard opponent keeps enough food for upkeep and can collect a missing resource first.
    return maxBy(
      choices,
      ({ priority, cost }) => priority - (cost.food && bag.food - cost.food < supply ? 100 : 0),
    ).cmd;
  }

  // Resolve consecutive computer seats between humans; the next human has just one handoff.
  function localTurns(g, random = Math.random) {
    if (g.online || g.win || !g.players[g.active].computer) return;
    const handoff = g.handoff;
    const reports = [];
    while (!g.win && g.players[g.active].computer) {
      const p = g.players[g.active];
      g.handoff = null;
      const message = W.act(g, choose(g, random), random);
      reports.push({ id: p.id, message });
    }
    if (handoff && g.handoff) Object.assign(g.handoff, { prev: handoff.prev, message: handoff.message });
    if (g.win || g.handoff) (g.win || g.handoff).computers = reports;
  }
  return { choose, localTurns, placement, extension, dist, maxBy, preferred };
})(typeof module === 'undefined' ? World : require('./game.js'));
if (typeof module !== 'undefined') module.exports = Computer;
