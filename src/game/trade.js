// Market rates, computer acceptance and atomic exchanges.
const GameTrade = (() => {
  'use strict';
  const { size, upkeep } = typeof module === 'undefined' ? GameArmy : require('./army.js');
  const { towns, reach } = typeof module === 'undefined' ? GameMap : require('./map.js');
  const { check, goods, sum } = typeof module === 'undefined' ? GameRules : require('./rules.js');
  const { capacity, debit, receive } = typeof module === 'undefined' ? GameEconomy : require('./economy.js');
  const { buildingCounts } = typeof module === 'undefined' ? GameBuildings : require('./buildings.js');

  function marketTerms(markets) {
    const rate = markets >= 3 ? 2 : markets ? 3 : 4;
    const limit = Math.min(3, markets + 1);
    return { rate, limit, maxGive: rate * limit };
  }

  function computerTrade(g, buyer, other, { give, take, amount, receive }) {
    const refuse = (reason) => other.name + ' lehnt ab. ' + reason;
    const occupied = g.vertices[other.home]?.town?.control === buyer.id;
    const nearbyArmy =
      size(buyer) > 0 &&
      (towns(g, other).some((k) => g.vertices[k].cells.includes(buyer.pos)) ||
        g.cells[buyer.pos]?.near.includes(other.pos) ||
        reach(g, buyer).includes(other.pos));
    check(!occupied && !nearbyArmy, refuse('Deine Armee bedroht das Reich unmittelbar.'));
    // Compare both sides with the same five pre-trade stocks, excluding mana.
    const bag = other.bag;
    const stock = Object.keys(goods).map((k) => bag[k]);
    const average = sum(stock) / stock.length;
    const useful = Math.min(amount, capacity(g, other).goods - bag[give]);
    check(useful > receive, refuse('Das Reich muss mehr einlagern können, als es abgibt.'));
    check(bag[take] > average, refuse('Kein Überschuss an ' + goods[take] + '.'));
    check(bag[give] < average, refuse('Kein Bedarf an ' + goods[give] + '.'));
    const remaining = bag[take] - receive;
    check(
      remaining >= (upkeep(other)[take] || 0),
      refuse('Die Armee braucht ' + goods[take] + ' für den Unterhalt.'),
    );
    check(
      remaining >= average * 0.8,
      refuse('Der verbleibende Vorrat an ' + goods[take] + ' wäre zu klein.'),
    );
  }
  // Check the entire offer against the original stocks before moving any goods.
  function quoteTrade(g, p, cmd) {
    const market = cmd.partner === 'market';
    const other = market ? null : g.players.find((o) => String(o.id) === String(cmd.partner));
    check(market || (other && other !== p), 'Ungültiger Handelspartner.');
    check(market || !p.computer, 'Computer eröffnen keinen Handel mit anderen Reichen.');
    const offered = {},
      requested = {};
    function pair(give, take, amount, receive) {
      check(
        Object.hasOwn(goods, give) && Object.hasOwn(goods, take) && give !== take,
        'Wähle zwei verschiedene Waren.',
      );
      offered[give] = (offered[give] || 0) + amount;
      requested[take] = (requested[take] || 0) + receive;
    }
    if (market) {
      const { rate, limit, maxGive } = marketTerms(buildingCounts(g, p).market);
      const { exchanges } = cmd;
      check(
        Array.isArray(exchanges) && exchanges.length > 0 && exchanges.length <= limit,
        'Ungültige Anzahl an Tauschvorgängen.',
      );
      let total = 0;
      for (const exchange of exchanges) {
        const { give, take, receive = 1, amount = rate * receive } = exchange;
        check(
          Number.isInteger(receive) && receive > 0 && amount === rate * receive,
          'Der Kurs beträgt 1 für ' + rate + '.',
        );
        total += amount;
        check(total <= maxGive, 'Du kannst höchstens ' + maxGive + ' Rohstoffe abgeben.');
        if (exchange.second !== undefined) {
          check(
            rate === 2 && receive === 1 && typeof exchange.second === 'string',
            'Gemischte Abgabe erst mit drei Marktplätzen.',
          );
          pair(give, take, 1, 1);
          pair(exchange.second, take, 1, 0);
        } else pair(give, take, amount, receive);
      }
    } else {
      const { give, take, amount, receive } = cmd;
      check(
        [amount, receive].every((n) => Number.isInteger(n) && n >= 1 && n <= 99),
        'Gib ganze Mengen von 1 bis 99 ein.',
      );
      pair(give, take, amount, receive);
      check(other.bag[take] >= receive, other.name + ' hat zu wenig ' + goods[take] + '.');
    }
    for (const [k, n] of Object.entries(offered)) {
      check(p.bag[k] >= n, 'Dir fehlen ' + (n - p.bag[k]) + ' ' + goods[k] + '.');
    }
    if (other?.computer) computerTrade(g, p, other, cmd);
    return { other, offered, requested };
  }
  function trade(g, p, cmd) {
    const { other, offered, requested } = quoteTrade(g, p, cmd);
    debit(p, offered);
    receive(p, other ? 'Handel · ' + other.name : 'Markt', requested);
    if (other) {
      debit(other, requested);
      receive(other, 'Handel · ' + p.name, offered);
    }
    const list = (items) =>
      Object.entries(items)
        .map(([k, n]) => n + ' ' + goods[k])
        .join(', ');
    return (
      'Tausch mit ' +
      (other ? other.name : 'Markt') +
      ' · ' +
      list(offered) +
      ' gegen ' +
      list(requested) +
      '.'
    );
  }

  return { trade, marketTerms, quoteTrade };
})();
if (typeof module !== 'undefined') module.exports = GameTrade;
