// Both play modes choose one action at a time against the latest board.
const Computer = (() => {
  'use strict';
  const W = typeof module === 'undefined' ? World : require('../game/game.js');
  const { placement, maxBy, preferred, skilled } =
    typeof module === 'undefined' ? MapEvaluation : require('./evaluation.js');
  const { candidates } = typeof module === 'undefined' ? ComputerStrategy : require('./strategy.js');
  const { search, solve, settings } = typeof module === 'undefined' ? ComputerSearch : require('./search.js');

  // Reserve the first goal's cost and upkeep, then exchange only surplus stock.
  function marketTrade(bag, markets, goal, due, deficit) {
    const goods = Object.keys(W.goods);
    const take = maxBy(goods, deficit);
    const surplus = (k) => bag[k] - (goal[k] || 0) - (due[k] || 0);
    const give = maxBy(
      goods.filter((k) => k !== take),
      surplus,
    );
    if (markets >= 3 && deficit(take)) {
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
    if (deficit(take) && surplus(give) >= W.marketTerms(markets).rate)
      return { type: 'trade', partner: 'market', exchanges: [{ give, take }] };
  }

  // Easy samples three options, medium adds variation and hard accounts for upkeep.
  function select(choices, p, random) {
    const { bag } = p;
    const easy = p.computer === 'easy',
      hard = skilled(p);
    if (!choices.length) return { type: 'pass' };
    if (easy) {
      const sample = () => choices[Math.floor(random() * choices.length)];
      return maxBy([sample(), sample(), sample()], (x) => x.priority).cmd;
    }
    if (!hard) return maxBy(choices, (x) => x.priority + random() * 36).cmd;
    // A hard opponent avoids desertion first, then unpaid wages.
    return maxBy(
      choices,
      ({ priority, cost, due }) =>
        priority -
        (cost.food && bag.food - cost.food < due.food ? 100 : 0) -
        (cost.gold && bag.gold - cost.gold < due.gold ? 50 : 0),
    ).cmd;
  }

  function choose(g, random = Math.random) {
    const p = g.players[g.active];
    if (!p.computer || p.done || g.win) return null;
    if (g.setup) return placement(g, random);
    if (p.computer === 'extreme') return solve(foresee(g, p, random), choose);
    const { plans, free, move, upkeep, markets, blockades } = candidates(g, p);
    const { bag } = p;
    const hard = skilled(p),
      expert = p.computer === 'expert';
    if (p.effects.rune) {
      const repeats = plans.filter((x) => W.repeatable(p, x.cmd.type) && W.enough(p, x.cost));
      if (repeats.length) return select(repeats, p, random);
      // A concurrent action may have taken a planned site. Check all remaining groups again.
      const alternative = W.repeatOptions(g, p, {}).find((cmd) => W.repeatable(p, cmd.type));
      if (alternative) return alternative;
    }
    plans.sort((a, b) => b.priority - a.priority);
    const { cost: goal, due } = plans.find((x) => Object.keys(x.cost).length) || { cost: {}, due: upkeep };
    // Cleared dragon lairs are legal destinations but do not grant any resource.
    const deficit = (k) => Math.max(0, (goal[k] || 0) + (due[k] || 0) - (bag[k] || 0));
    const need = (k) =>
      deficit(k) * 6 + (preferred[k] || 0) / (1 + (bag[k === 'mana' ? W.races[p.race].mana : k] || 0));
    if (hard && !W.actionUsed(p, 'trade')) {
      const offer = marketTrade(bag, markets, goal, due, deficit);
      // A very hard opponent keeps its stock unless the deal completes the purchase.
      const open = Object.keys(W.goods).reduce((n, k) => n + deficit(k), 0);
      if (offer && !(expert && open > offer.exchanges.length)) return offer;
    }
    if (free.length) {
      // One expected resource denied is worth 80 priority points. Compare
      // destinations before capping the action below a favorable ruin attack.
      const current = blockades.get(p.pos) || 0;
      const priority = (i) => {
        const key = g.cells[i].type;
        const gain = (blockades.get(i) || 0) - current;
        if (hard && bag[key] < upkeep[key]) return 148 + Math.max(0, gain) * 80;
        return (hard && deficit(key) > 0 ? 91 : 40) + gain * 80;
      };
      // Break ties with the realm's own needs. A valuable blockade may be
      // worth keeping instead of walking to a low-value resource.
      const dest = maxBy(free, (i) => priority(i) + need(g.cells[i].type) / 100);
      move(Math.min(148, priority(dest)), dest);
    }
    const choices = plans.filter((x) => W.enough(p, x.cost));
    return select(choices, p, random);
  }

  // Start with the move of a very hard computer and every market deal that pays for one of its plans.
  function* foresee(g, p, random) {
    const seat = { ...p, computer: settings.policy };
    const view = { ...g, players: g.players.map((o) => (o === p ? seat : o)) };
    const first = choose(view, random);
    const trades = [];
    if (!W.actionUsed(p, 'trade')) {
      const { plans, markets } = candidates(view, seat);
      for (const { cost, due } of plans.filter((x) => !W.enough(p, x.cost))) {
        const deficit = (k) => Math.max(0, (cost[k] || 0) + (due[k] || 0) - (p.bag[k] || 0));
        const offer = marketTrade(p.bag, markets, cost, due, deficit);
        if (offer) trades.push(offer);
      }
    }
    return yield* search(view, seat, first, trades, random);
  }
  // The same decision as choose, but whoever asks plays the samples of the look-ahead.
  function* ponder(g, random = Math.random) {
    const p = g.players[g.active];
    if (p.computer !== 'extreme' || p.done || g.win || g.setup) return choose(g, random);
    return yield* foresee(g, p, random);
  }

  // Resolve consecutive computer seats between humans; the next human has just one handoff.
  // Pauses before every action, so the page can stay responsive while a computer looks ahead. It may
  // hand in the command of a computer that it has already asked.
  function* turns(g, random = Math.random) {
    if (g.online || g.win || !g.players[g.active].computer) return;
    const handoff = g.handoff;
    const reports = [];
    // The round may change before the last computer acts. The next human still has to learn about it.
    let change = handoff?.newRound && handoff;
    while (!g.win && g.players[g.active].computer) {
      const cmd = yield;
      const p = g.players[g.active];
      g.handoff = null;
      const message = W.act(g, cmd || choose(g, random), random);
      reports.push({ id: p.id, message });
      if (g.handoff?.newRound) change = g.handoff;
    }
    if (change && g.handoff)
      Object.assign(g.handoff, { newRound: true, upkeepReports: change.upkeepReports });
    if (handoff && g.handoff) Object.assign(g.handoff, { prev: handoff.prev, message: handoff.message });
    if (g.win || g.handoff) (g.win || g.handoff).computers = reports;
  }
  function localTurns(g, random) {
    const pending = turns(g, random);
    while (!pending.next().done);
  }
  return { choose, ponder, turns, localTurns };
})();
if (typeof module !== 'undefined') module.exports = Computer;
