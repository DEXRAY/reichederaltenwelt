// Resource accounting, production rolls, blockades and storage.
const GameEconomy = (() => {
  'use strict';
  const { races, startingStock, resources, goods, log, check, turnDefaults, die, terrain } =
    typeof module === 'undefined' ? GameRules : require('./rules.js');
  const { towns, fieldTypes, productiveFields, fieldBlocker } =
    typeof module === 'undefined' ? GameMap : require('./map.js');
  const { maxTower, buildingCounts, buildingIncome, tavernBonus } =
    typeof module === 'undefined' ? GameBuildings : require('./buildings.js');
  const { upkeep, size } = typeof module === 'undefined' ? GameArmy : require('./army.js');

  const startBonus = (race) => Object.fromEntries(schoolsFor(race.mana).map((k, i) => [k, i ? 1 : 2]));
  const manaCircle = ['white', 'blue', 'dark', 'red', 'green'];
  const affinities = (p) => schoolsFor(races[p.race].mana);
  function schoolsFor(own) {
    const i = manaCircle.indexOf(own);
    return [own, manaCircle[(i + 4) % 5], manaCircle[(i + 1) % 5]];
  }

  const manaShares = [50, 25, 25];
  function fieldCredit(p, source, type, n, random) {
    if (type !== 'mana') return credit(p, source, type, n);
    const colors = affinities(p);
    for (let i = 0; i < n; i++) {
      const draw = random() * 100;
      credit(p, source, colors[draw < manaShares[0] ? 0 : draw < manaShares[0] + manaShares[1] ? 1 : 2]);
    }
  }
  function initialStock(race) {
    const bag = { ...startingStock };
    for (const [k, n] of Object.entries(startBonus(race))) bag[k] += n;
    return bag;
  }

  function capacity(g, p) {
    return { goods: Math.min(16, 7 + towns(g, p).length), mana: 5 + 2 * maxTower(g, p) };
  }
  // Preview and round end reserve gold and food for the army before calculating spoilage.
  function surplus(g, p) {
    const cap = capacity(g, p);
    const due = upkeep(p);
    const excess = {};
    for (const key of Object.keys(resources)) {
      const limit = key in goods ? cap.goods : cap.mana;
      const after = p.bag[key] - (due[key] || 0);
      if (after > limit) excess[key] = after - limit;
    }
    return excess;
  }
  function discardSurplus(g, p) {
    const lost = [];
    for (const [key, amount] of Object.entries(surplus(g, p))) {
      p.bag[key] -= amount;
      lost.push(amount + ' ' + resources[key]);
    }
    if (lost.length) log(g, p.name + ' · Lager voll, verfallen sind ' + lost.join(', ') + '.');
  }

  function enough(p, cost) {
    for (const k in cost) if (!(p.bag[k] >= cost[k])) return false;
    return true;
  }
  function debit(p, items) {
    for (const [k, n] of Object.entries(items)) p.bag[k] -= n;
  }
  function pay(p, cost) {
    check(enough(p, cost), 'Zu wenig Vorräte.');
    debit(p, cost);
  }

  // Record gross arrivals at the point of credit. Spending and upkeep never offset them.
  function credit(p, source, key, n = 1) {
    if (!n) return;
    p.bag[key] += n;
    let entry = p.gains.find((row) => row.source === source);
    if (!entry) {
      entry = { source, items: {} };
      p.gains.push(entry);
    }
    entry.items[key] = (entry.items[key] || 0) + n;
  }
  function receive(p, source, items) {
    for (const [key, n] of Object.entries(items)) credit(p, source, key, n);
  }
  function produce(g, random) {
    const before = g.players.map((p) => ({ ...p.bag }));
    g.rolls = [];
    g.events = [];
    for (const p of g.players) {
      Object.assign(p, turnDefaults());
      if (g.round % 2 === 0) {
        const types = fieldTypes(g, p);
        if (p.race === 2 && types.has('ore')) credit(p, 'Zwerge · Gebirge', 'ore');
        if (p.race === 3 && types.has('food')) credit(p, 'Orks · Kornfeld', 'food');
      }
      const counts = buildingCounts(g, p);
      buildingIncome(g, p, g.round, (label, key) => credit(p, label, key));
      if (g.round % 2 === 0 && counts.barracks && size(p) < 5) p.army[0]++;
      if (g.round % 3 === 0 && p.tech.economy >= 3) credit(p, 'Bankwesen', 'gold');
      p.xp += tavernBonus(g, p);
    }
    const events = [
      ['Goldrausch', { gold: 1 }],
      ['Volle Kornspeicher', { food: 1 }],
      ['Wanderhändler', { wood: 1 }],
      ['Magischer Sturm', null],
    ];
    for (let i = 0; i < 3; i++) {
      const n = die(random) + die(random);
      g.rolls.push(n);
      if (n === 7) {
        const [name, gain] = events[Math.floor(random() * events.length)];
        if (!gain) {
          for (const p of g.players) credit(p, name, races[p.race].mana);
          g.events.push(name + ' (alle +1 Volksmana)');
          continue;
        }
        for (const p of g.players) receive(p, name, gain);
        g.events.push(
          name +
            ' (alle ' +
            Object.entries(gain)
              .map(([k, v]) => '+' + v + ' ' + resources[k])
              .join(', ') +
            ')',
        );
      }
    }
    for (const p of g.players) {
      const produced = new Set();
      for (const [id, quantity] of productiveFields(g, p)) {
        const c = g.cells[id];
        const hits = g.rolls.filter((r) => r === c.roll).length;
        if (!hits) continue;
        const blocker = fieldBlocker(g, p, id);
        if (blocker) {
          p.blockedHits.push({ id, blocker: blocker.id, lost: hits * quantity });
          continue;
        }
        fieldCredit(p, terrain[c.type] + ' · Wurf ' + c.roll, c.type, hits * quantity, random);
        produced.add(c.type);
      }
      if (p.tech.economy >= 2) {
        for (const type of ['wood', 'stone']) {
          if (produced.has(type)) credit(p, 'Forstwirtschaft', type);
        }
      }
      if (p.tech.magic && produced.has('mana')) fieldCredit(p, 'Manaspeicher', 'mana', 1, random);
      if (produced.size && p.tech.economy && g.round % 2 === 0) credit(p, 'Handelsgilden', 'gold');
      p.income = Object.fromEntries(Object.keys(resources).map((k) => [k, p.bag[k] - before[p.id][k]]));
    }
    log(g, 'Produktion ' + g.rolls.join(' · ') + (g.events.length ? ' – ' + g.events.join(', ') : ''));
  }

  return {
    credit,
    fieldCredit,
    affinities,
    pay,
    capacity,
    debit,
    receive,
    initialStock,
    startBonus,
    discardSurplus,
    produce,
    schoolsFor,
    manaCircle,
    manaShares,
    surplus,
    enough,
  };
})();
if (typeof module !== 'undefined') module.exports = GameEconomy;
