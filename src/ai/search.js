// Look-ahead of the strongest computer players. Plays possible actions forward before choosing one.
const ComputerSearch = (() => {
  'use strict';
  const W = typeof module === 'undefined' ? World : require('../game/game.js');
  const { maxBy, expectedYield } = typeof module === 'undefined' ? MapEvaluation : require('./evaluation.js');
  const { candidates } = typeof module === 'undefined' ? ComputerStrategy : require('./strategy.js');

  // What a realm brings into the rest of the game. Every number is public in the player overview.
  function features(g, p, glory) {
    let goods = 0,
      mana = 0;
    for (const [id, quantity] of W.productiveFields(g, p)) {
      if (W.fieldBlocker(g, p, id)) continue;
      const { type, roll } = g.cells[id];
      if (type === 'mana') mana += expectedYield(roll, quantity);
      else goods += expectedYield(roll, quantity);
    }
    const counts = W.buildingCounts(g, p);
    const income = Object.values(W.buildingIncome(g, p, 2)).reduce((a, b) => a + b, 0);
    const stock = Object.keys(W.goods).reduce((n, k) => n + Math.min(5, p.bag[k]), 0);
    const held = W.control(g, p).length;
    const home = g.vertices[p.home].town.control === p.id;
    return [
      glory + p.dominion,
      held - Number(home),
      Number(!home),
      goods,
      mana,
      income,
      stock,
      Math.min(12, p.bag[W.races[p.race].mana]),
      Math.sqrt(W.strength(p)),
      W.level(p),
      W.maxTower(g, p),
      p.tech.economy + p.tech.war + p.tech.magic,
      W.longestRoad(g, p),
      counts.barracks + counts.range + counts.forge + counts.stable,
      counts.tavern,
      W.towns(g, p).length,
    ];
  }
  // Learned from self-play with scripts/learn.js: how much each feature above speaks for the later winner, at the
  // beginning and at the end of the race for glory.
  const weights = {
    early: [0.03, -0.54, -0.66, 0.2, 0.04, 0.13, 0.03, 0.09, 0, 0.1, 0.15, 0.36, -0.04, -0.19, 0.69, 0.2],
    late: [0.24, 0.09, -0.43, 0.03, 0.16, 0.32, 0.09, 0, 0.09, 0.2, 0.91, 0.2, 0.02, -0.05, 0.22, 0.27],
  };
  // Estimated chance of every realm to win from here. The chances add up to 1.
  function chances(g) {
    if (g.win) return g.players.map((p) => Number(p.id === g.win.id));
    const totals = W.totals(g);
    const progress = Math.min(1, Math.max(...g.players.map((p) => totals[p.id] + p.dominion)) / g.target);
    const scores = g.players.map((p) => {
      let score = 0;
      for (const [i, n] of features(g, p, totals[p.id]).entries())
        score += n * (weights.early[i] * (1 - progress) + weights.late[i] * progress);
      return score;
    });
    const top = Math.max(...scores);
    const odds = scores.map((n) => Math.exp(n - top));
    const all = odds.reduce((a, b) => a + b, 0);
    return odds.map((n) => n / all);
  }

  function stream(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A private copy of the game that can be reset without rebuilding the map.
  function workspace(g, level) {
    const { cells, vertices, roads, players, history, dispatches, ...rest } = g;
    const copy = { ...rest, vertices: {}, roads: {} };
    // Give all corners and all roads the same shape, which makes reading them faster.
    const corners = Object.entries(vertices).map(([key, from]) => {
      return { from, to: (copy.vertices[key] = { ...from, town: undefined }) };
    });
    const edges = Object.entries(roads).map(([key, from]) => {
      return { from, to: (copy.roads[key] = { ...from, owner: undefined }) };
    });
    // What is known about the initial position helps every sample.
    const memo = W.memory();
    return () => {
      Object.assign(copy, structuredClone(rest), {
        online: false,
        handoff: null,
        history: [],
        dispatches: [],
        cells: cells.map((c) => ({ ...c })),
        players: structuredClone(players),
      });
      for (const { from, to } of corners)
        to.town = from.town && { ...from.town, build: [...from.town.build] };
      for (const { from, to } of edges) to.owner = from.owner;
      for (const p of copy.players) p.computer = level;
      W.remember(copy, memo);
      return copy;
    };
  }

  // Play one action and then the strategy of a very hard computer for everyone. The dice are our own and
  // depend only on the sample, round and seat, so all actions face the same luck.
  function playout(g, me, cmd, seed, depth, policy) {
    const end = g.round + depth;
    let next = cmd;
    while (!g.win && g.round < end) {
      const { round, active } = g;
      const combat = stream(seed + round * 977 + active * 43 + g.players[active].used.length * 7919);
      const production = stream(seed * 31 + round * 157);
      W.act(g, next || policy(g, combat), () => (g.round === round ? combat() : production()));
      g.handoff = null;
      next = null;
    }
    return chances(g)[me];
  }

  // Play samples of one position. Each depends on nothing but its job, so threads can share the work.
  function rollout(g, policy) {
    const reset = workspace(g, settings.policy);
    return ({ cmd, seed }) => playout(reset(), g.active, cmd, seed, settings.depth, policy);
  }
  // Run a search on the spot.
  function solve(search, policy) {
    let play,
      step = search.next();
    while (!step.done) {
      const { g, jobs } = step.value;
      play ??= rollout(g, policy);
      step = search.next(jobs.map(play));
    }
    return step.value;
  }

  // Everything worth a closer look. Includes options the fixed priorities never consider.
  function options(g, p, first, trades) {
    const list = new Map();
    const add = (priority, cmd) => {
      const key = JSON.stringify(cmd);
      if (!(list.get(key)?.priority >= priority)) list.set(key, { priority, cmd });
    };
    add(1000, first);
    const { plans, free, blockades } = candidates(g, p);
    for (const { cmd, cost, priority } of plans) if (W.enough(p, cost)) add(priority, cmd);
    for (const cmd of trades) add(150, cmd);
    const used = (type) => W.actionUsed(p, type);
    if (!used('move')) {
      const value = (i) => (blockades.get(i) || 0) + 2 / (1 + (p.bag[g.cells[i].type] ?? 3));
      [...free]
        .sort((a, b) => value(b) - value(a))
        .slice(0, 4)
        .forEach((index, i) => add(60 - i, { type: 'move', index }));
      const attack = (other, cmd, key) => {
        const { chance } = W.forecast(g, p, other, key);
        if (chance >= 0.15) add(60 + 80 * chance, cmd);
      };
      for (const index of W.reach(g, p)) {
        const other = g.players.find((o) => o !== p && o.pos === index) || W.encounter(g.cells[index]);
        if (other) attack(other, { type: 'move', index });
      }
      for (const key of W.sieges(g, p))
        attack(g.players[g.vertices[key].town.control], { type: 'siege', key }, key);
    }
    if (!used('spell')) {
      for (const key of W.affinities(p))
        W.spells[key].forEach((_, index) => {
          for (const option of W.spellOptions(g, p, key, index))
            for (const { cmd, problem } of option.targets || [option]) if (!problem) add(70, cmd);
        });
    }
    if (!used('village') && W.enough(p, W.villageCost(g, p)))
      for (const key of W.sites(g, p)) add(90, { type: 'village', key });
    if (!used('recruit')) {
      W.recruitment(g, p).forEach(({ limit, missing }, unit) => {
        if (missing.length) return;
        for (const n of new Set([limit, 1])) {
          const counts = W.units.map((_, i) => (i === unit ? n : 0));
          if (n && W.enough(p, W.recruitPlan(p, counts).cost)) add(65, { type: 'recruit', counts });
        }
      });
    }
    add(50, { type: 'pass' });
    return [...list.values()].sort((a, b) => b.priority - a.priority);
  }

  // Sequential halving: every round samples the remaining actions equally and drops the worse half.
  // Yields the samples of a round as jobs and expects their results in the same order.
  function* search(g, p, first, trades, random) {
    const { playouts, width, caution } = settings;
    const list = options(g, p, first, trades).slice(0, width);
    if (list.length === 1) return first;
    // Nobody needs the past of the game to play on.
    const position = { ...g, history: [], dispatches: [] };
    const seed = Math.floor(random() * 2 ** 31);
    for (const option of list) option.results = [];
    const mean = ({ results }) => results.reduce((a, b) => a + b, 0) / results.length;
    let rest = list,
      rounds = Math.ceil(Math.log2(list.length)),
      samples = 0;
    for (; rounds > 0; rounds--) {
      const target =
        samples + Math.max(1, Math.floor(playouts / Math.ceil(Math.log2(list.length)) / rest.length));
      const jobs = rest.flatMap(({ cmd }) =>
        Array.from({ length: target - samples }, (_, i) => ({ cmd, seed: seed + (samples + i) * 100003 })),
      );
      const results = yield { g: position, jobs };
      for (const option of rest) option.results.push(...results.splice(0, target - samples));
      samples = target;
      rest = [...rest].sort((a, b) => mean(b) - mean(a)).slice(0, Math.ceil(rest.length / 2));
    }
    const best = rest[0];
    if (caution && best.cmd !== first) {
      // Leave the familiar move only for a clear gain over the same luck.
      const n = Math.min(best.results.length, list[0].results.length);
      const gains = Array.from({ length: n }, (_, i) => best.results[i] - list[0].results[i]);
      const m = gains.reduce((a, b) => a + b, 0) / n;
      const error = Math.sqrt(gains.reduce((a, b) => a + (b - m) ** 2, 0) / n / Math.max(1, n - 1));
      if (m < caution * error) return first;
    }
    return best.cmd;
  }
  const settings = { playouts: 48, depth: 3, width: 16, caution: 1, policy: 'expert' };
  return { features, weights, chances, search, solve, rollout, settings };
})();
if (typeof module !== 'undefined') module.exports = ComputerSearch;
