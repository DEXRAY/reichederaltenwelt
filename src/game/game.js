// Public rules API for browsers, computer players, multiplayer and tests. Only act applies a command.
const World = (() => {
  'use strict';
  const {
    map,
    startProblem,
    startRoads,
    retreat,
    startTypes,
    control,
    actionType,
    roadClear,
    roads,
    villageProblem,
    pioneer,
    sieges,
    monsterThemes,
    monsterBonus,
    expeditions,
    terrainCounts,
    distance,
    towns,
    productiveFields,
    fieldBlocker,
    fieldTypes,
    sites,
    startSites,
    speed,
    reach,
    nextReach,
    encounter,
    guarded,
    memory,
    remember,
    rebuilt,
    remapped,
    byLayout,
    byRealm,
  } = typeof module === 'undefined' ? GameMap : require('./map.js');
  const {
    target,
    check,
    difficulties,
    computerName,
    version,
    turnDefaults,
    races,
    startingStock,
    log,
    dispatch,
    dominionGain,
    actionUsed,
    actionAP,
    repeatable,
    roadCost,
    goods,
    costs,
    tier,
    buildingSlots,
    tech,
    price,
    schools,
    resources,
    terrain,
    trainingBonus,
    branches,
    signed,
    fieldYield,
  } = typeof module === 'undefined' ? GameRules : require('./rules.js');
  const {
    initialStock,
    startBonus,
    fieldCredit,
    discardSurplus,
    produce,
    pay,
    credit,
    affinities,
    schoolsFor,
    manaCircle,
    manaShares,
    capacity,
    surplus,
    enough,
  } = typeof module === 'undefined' ? GameEconomy : require('./economy.js');
  const {
    upkeepStatus,
    starving,
    reinforce,
    moraleText,
    units,
    recruitment,
    unitName,
    recruitPlan,
    armyText,
    shortage,
    strongestFirst,
    front,
    frontSize,
    reserve,
    reservePower,
    frontPower,
    trainingPower,
    recruitCost,
    level,
    levelXp,
    strength,
    heroPower,
    heroParts,
    supply,
    freeSupply,
    upkeep,
    archerDefense,
    mageSiege,
    size,
  } = typeof module === 'undefined' ? GameArmy : require('./army.js');
  const { scores, totals, worth, winner, roadCount, rankMinimum, racialGlory, firstVictory, longestRoad } =
    typeof module === 'undefined' ? GameScoring : require('./scoring.js');
  const { trade, marketTerms, quoteTrade } =
    typeof module === 'undefined' ? GameTrade : require('./trade.js');
  const {
    villageCost,
    upgradeProblem,
    buildings,
    buildingProblem,
    towerLevel,
    towerPlan,
    buildingCounts,
    tavernBonus,
    tavernLimit,
    buildingIncome,
    requiredTerrain,
    buildingSite,
    maxTower,
    product,
    tierCounts,
    townName,
  } = typeof module === 'undefined' ? GameBuildings : require('./buildings.js');
  const {
    cast,
    dismiss,
    beginMagic,
    endMagic,
    spellAP,
    spellPlan,
    spellOptions,
    spellIntent,
    spellEffects,
    repeatOptions,
    spells,
    requiredTower,
    spellTower,
    spellCost,
  } = typeof module === 'undefined' ? GameMagic : require('./magic.js');
  const { move, fight, attrition, moveYield, plunder, battleXp, matchup, forecast, duel, threats } =
    typeof module === 'undefined' ? GameCombat : require('./combat.js');

  const startingArmy = [2, 0, 0, 0];
  function create(
    config,
    board = map(config.length),
    gloryTarget = target,
    soloBonuses = false,
    random = Math.random,
  ) {
    check(Number.isSafeInteger(gloryTarget) && gloryTarget > 0, 'Ungültiges Ruhmziel.');
    check(config.length >= 1 && config.length <= 6 && config.length === board.homes.length);
    check(!config[0].computer, 'Der erste Platz gehört einem menschlichen Spieler.');
    for (const seat of config)
      check(!seat.computer || Object.hasOwn(difficulties, seat.computer), 'Ungültige Spielstärke.');
    const first = Math.floor(random() * config.length);
    const order = config.map((_, i) => (i + first) % config.length);
    const g = {
      ...structuredClone(board),
      setup: { order: order.concat([...order].reverse()), step: 0 },
      target: gloryTarget,
      soloBonuses: config.length === 1 && soloBonuses,
      round: 1,
      rolls: [],
      events: [],
      version,
      active: first,
      history: [],
      dispatches: [],
      dispatchCount: 0,
      handoff: null,
      win: null,
      players: config.map(({ name, race, computer, color, emblem }, id) => ({
        color: color ?? id,
        emblem: emblem ?? id,
        ...turnDefaults(),
        effects: {},
        lastBattle: null,
        moralePenalty: 0,
        id,
        name,
        race,
        computer: computer || null,
        home: null,
        pos: null,
        bag: initialStock(races[race]),
        income: startBonus(races[race]),
        gains: [
          { source: 'Startvorrat', items: { ...startingStock } },
          { source: 'Startbonus · ' + races[race].name, items: startBonus(races[race]) },
        ],
        xp: 0,
        army: [...startingArmy],
        tech: { economy: 0, war: 0, magic: 0 },
        honors: {},
        raids: 0,
        dominion: 0,
        dispatchSeen: 0,
      })),
    };
    log(
      g,
      g.players[first].name + ' beginnt die Gründung. Im zweiten Durchgang kehrt sich die Reihenfolge um.',
    );
    return g;
  }
  function restore(g) {
    check(g?.version === version, 'Dieser Spielstand gehört zu einer anderen Spielversion.');
    return g;
  }

  // Confirm the pair atomically so a reload can never leave a free village without its road.
  function place(g, { type, key, edge }, random) {
    const { order, step } = g.setup;
    check(type === 'place' && g.active === order[step], 'Zuerst werden die Startdörfer gesetzt.');
    const problem = startProblem(g, key);
    check(!problem, problem);
    check(startRoads(g, key).includes(edge), 'Wähle eine freie Straße direkt am Startdorf.');
    const p = g.players[g.active],
      capital = step < g.players.length;
    const town = { owner: p.id, level: 1, build: [] };
    if (capital) {
      town.capital = true;
      // Shadow elves begin with a mage tower.
      if (p.race === 4) town.build.push('tower');
      town.control = p.id;
      p.home = g.homes[p.id] = key;
      retreat(g, p);
    } else {
      for (const type of startTypes(g, key)) fieldCredit(p, 'Zweites Startdorf', type, 1, random);
      p.income = { ...p.bag };
    }
    g.vertices[key].town = town;
    g.roads[edge].owner = p.id;
    remapped(g);
    const message = (capital ? 'Hauptstadt' : 'Zweites Dorf') + ' und Straße gesetzt.';
    log(g, p.name + ' – ' + message);
    if (++g.setup.step === order.length) {
      g.setup = null;
      g.active = order[0];
      log(g, 'Gründung abgeschlossen. Die erste Produktion folgt in Runde 2.');
    } else g.active = order[g.setup.step];
    return message;
  }

  function finishTurn(g, message, random) {
    const prev = g.active;
    log(g, g.players[prev].name + ' – ' + message);
    const actor = g.players[prev];
    if (actor.ap > 0) return;
    endMagic(g, actor);
    actor.done = true;
    actor.dispatchSeen = g.dispatchCount;
    if (g.players.every((p) => p.done)) {
      const upkeepReports = [];
      for (const p of g.players) {
        // Both costs are fixed before desertion. Only the next round uses this payment's morale.
        const { gold, food, missingGold, missingFood, penalty } = upkeepStatus(p);
        const starved = starving(p);
        discardSurplus(g, p);
        p.bag.gold -= gold - missingGold;
        p.bag.food -= food - missingFood;
        p.moralePenalty = penalty;
        const reports = [];
        if (missingFood) {
          const lost = armyText(starved, p);
          p.army = p.army.map((n, i) => n - starved[i]);
          reports.push(p.name + ' verliert ' + lost + ' durch Hunger.');
          dispatch(g, { type: 'hunger', to: p.id, lost });
        }
        if (missingGold)
          reports.push(
            `${p.name} · Fehlender Sold ${missingGold} von ${gold} Gold. ${moraleText(penalty)} für alle Truppen in der nächsten Runde.`,
          );
        for (const report of reports) {
          upkeepReports.push(report);
          log(g, report);
        }
        const majority = g.players.length > 1 && control(g, p).length > g.players.length / 2;
        p.dominion = majority ? p.dominion + dominionGain(g.players.length) : 0;
      }
      const victory = winner(g.players, totals(g), g.target);
      if (victory) {
        g.win = { upkeepReports, message, prev, ...victory };
        return;
      }
      reinforce(g);
      g.round++;
      // The report covers the current and the previous round only.
      g.dispatches = g.dispatches.filter((entry) => entry.round >= g.round - 1);
      g.active = (prev + 1) % g.players.length;
      produce(g, random);
      for (const p of g.players) beginMagic(g, p);
      if (!g.online) g.handoff = { prev, message, upkeepReports, newRound: true };
    } else if (!g.online) {
      do {
        g.active = (g.active + 1) % g.players.length;
      } while (!g.players[g.active].ap);
      if (prev !== g.active) g.handoff = { prev, message, newRound: false };
    }
  }

  // Commands are validated against the current seat, never against UI selection.
  function execute(g, cmd, random) {
    check(g.version === version, 'Andere Spielversion.');
    check(!g.win && !g.handoff, 'Der Zug ist beendet.');
    const p = g.players[g.active];
    const { type, key, index } = cmd;
    const town = g.vertices[key]?.town;
    let message;
    check(!p.done, 'Du hast diese Runde bereits beendet.');
    check(p.ap > 0, 'Keine Aktionspunkte mehr.');
    if (type === 'dismiss') return dismiss(p, cmd.slot);
    const action = actionType(g, cmd);
    const repeated = repeatable(p, action);
    check(!actionUsed(p, action), 'Diese Aktion hast du in diesem Zug bereits genutzt.');
    switch (type) {
      case 'trade':
        message = trade(g, p, cmd);
        break;
      case 'road': {
        check(Array.isArray(cmd.edges) && cmd.edges.length === 1 && typeof cmd.edges[0] === 'string');
        check(
          g.roads[cmd.edges[0]]?.owner === undefined,
          'Hier wurde schon eine Straße gebaut. Wähle eine andere Kante.',
        );
        check(
          roadClear(g, cmd.edges[0], p),
          'Fremde Straße oder Siedlung am Eckpunkt. Hier ist kein Anschluss mehr möglich.',
        );
        check(roads(g, p).includes(cmd.edges[0]), 'Wähle genau eine angeschlossene Straße.');
        pay(p, roadCost);
        g.roads[cmd.edges[0]].owner = p.id;
        remapped(g);
        message = 'Eine Straße gebaut.';
        break;
      }
      case 'village': {
        const problem = villageProblem(g, key, p);
        check(!problem, problem);
        pay(p, villageCost(g, p));
        const bonus = pioneer(g, p, key);
        g.vertices[key].town = { owner: p.id, level: 1, build: [] };
        remapped(g);
        message = 'Dorf gegründet.';
        if (bonus.wood) {
          credit(p, 'Pionierbonus', 'wood', bonus.wood);
          message += ' Pionierbonus +1 Holz';
          if (bonus.extra) {
            const type = g.cells[bonus.fresh[Math.floor(random() * bonus.fresh.length)]].type;
            fieldCredit(p, 'Pionierbonus', type, 1, random);
            message += ' und +1 ' + (goods[type] || 'Mana');
          }
          message += '.';
        }
        break;
      }
      case 'upgrade': {
        check(town?.owner === p.id && town.level < 3);
        const problem = upgradeProblem(g, p, town.level + 1);
        check(!problem, problem);
        pay(p, costs[town.level + 1]);
        message = 'Ausbau zur ' + tier[++town.level] + '.';
        rebuilt(g, p);
        break;
      }
      case 'building': {
        check(town?.owner === p.id && town.build.length < buildingSlots[town.level]);
        check(Object.hasOwn(buildings, cmd.item));
        const problem = buildingProblem(g, key, cmd.item);
        check(!problem, problem);
        pay(p, buildings[cmd.item].cost);
        town.build.push(cmd.item);
        rebuilt(g, p);
        if (cmd.item === 'tower') credit(p, 'Magierturm', races[p.race].mana);
        message = buildings[cmd.item].name + ' errichtet.';
        break;
      }
      case 'tower': {
        check(town?.owner === p.id && towerLevel(town) > 0);
        const plan = towerPlan(g, p, key);
        check(plan, 'Der Magierturm ist bereits voll ausgebaut.');
        check(!plan.missing.length, 'Benötigt · ' + plan.missing.join(', '));
        pay(p, plan.cost);
        town.tower = plan.level;
        rebuilt(g, p);
        message = 'Magierturm auf Stufe ' + plan.level + ' ausgebaut.';
        break;
      }
      case 'recruit': {
        const { counts } = cmd;
        check(Array.isArray(counts) && counts.length === units.length);
        const limits = recruitment(g, p);
        for (const [i, n] of counts.entries()) {
          check(Number.isSafeInteger(n) && n >= 0);
          if (!n) continue;
          const { limit, missing } = limits[i];
          check(!missing.length, 'Es fehlt noch ' + missing.join(', ') + '.');
          check(n <= limit, 'Maximal ' + limit + ' × ' + unitName(p, i) + ' pro Rekrutierung.');
        }
        const plan = recruitPlan(p, counts);
        check(plan.total > 0, 'Wähle mindestens eine Einheit.');
        pay(p, plan.cost);
        p.army = plan.army;
        message = armyText(counts, p) + ' rekrutiert.' + (p.race === 3 ? ' +1 Miliz.' : '');
        break;
      }
      case 'research':
        check(Object.hasOwn(tech, key) && p.tech[key] < 3);
        pay(p, price(p, key));
        message = tech[key][p.tech[key]++][0] + ' erforscht.';
        break;
      case 'spell':
        message = cast(g, p, cmd, random);
        break;
      case 'move':
        message = move(g, p, index, random);
        delete p.effects.march;
        if (p.effects.ready?.id === 'leap') delete p.effects.ready;
        break;
      case 'siege':
        check(sieges(g, p).includes(key));
        message = fight(g, p, g.players[town.control], key, random);
        break;
      case 'pass':
        p.ap = 1;
        message = 'Für diese Runde gepasst.';
        break;
      default:
        throw new Error('Unbekannte Aktion.');
    }
    p.ap -= type === 'spell' ? spellAP(key, index) : actionAP(p, action);
    p.used.push(action);
    if (repeated) delete p.effects.rune;
    return message;
  }
  function act(g, cmd, random = Math.random) {
    if (g.setup) {
      check(g.version === version && !g.win, 'Andere Spielversion oder Partie beendet.');
      return place(g, cmd, random);
    }
    const message = execute(g, cmd, random);
    finishTurn(g, message, random);
    return message;
  }
  // Reuse the real costs, unit grants and market rules before showing a warning.
  // Don't roll a future battle or simulate end-of-round income.
  function foodRisks(g, cmd) {
    if (g.setup) return [];
    const active = g.players[g.active];
    if (actionType(g, cmd) === 'attack') return active.ap === 1 && shortage(active) ? [active] : [];
    const preview = structuredClone(g);
    execute(preview, cmd, () => 0);
    return preview.players.filter(
      (p) =>
        shortage(p) > 0 &&
        (shortage(p) > shortage(g.players[p.id]) || (p.id === g.active && !p.ap)) &&
        (p.id === g.active || cmd.type === 'trade'),
    );
  }

  // Prices of everything the map, the buildings and the research allow for an action, whatever is in stock.
  function openPrices(g, p, action) {
    switch (action) {
      case 'road':
        return roads(g, p).length ? [roadCost] : [];
      case 'research':
        return Object.keys(p.tech)
          .filter((k) => p.tech[k] < tech[k].length)
          .map((k) => price(p, k));
      case 'recruit':
        return recruitment(g, p).flatMap(({ limit }, i) => (limit ? [recruitCost(p, i)] : []));
      case 'spell':
        return affinities(p).flatMap((key) =>
          spells[key].flatMap((_, index) => {
            const cost = spellCost(p, key, index);
            if (spellTower(p, key, index) > maxTower(g, p)) return [];
            const ready = spellOptions(g, p, key, index).some((choice) =>
              (choice.targets || [choice]).some((plan) => !plan.problem),
            );
            return ready || !enough(p, cost) ? [cost] : [];
          }),
        );
      case 'build':
        return towns(g, p).reduce(
          (list, key) => {
            const { level, build } = g.vertices[key].town;
            const tower = towerPlan(g, p, key);
            if (costs[level + 1] && !upgradeProblem(g, p, level + 1)) list.push(costs[level + 1]);
            if (tower && !tower.missing.length) list.push(tower.cost);
            if (build.length < buildingSlots[level])
              for (const id in buildings) if (!buildingProblem(g, key, id)) list.push(buildings[id].cost);
            return list;
          },
          sites(g, p).length ? [villageCost(g, p)] : [],
        );
    }
  }
  // Null if some option is affordable, otherwise what the closest one still lacks. Empty if there is no option.
  function shortfall(g, p, action) {
    let closest = {},
      least = Infinity;
    for (const cost of openPrices(g, p, action)) {
      const missing = Object.entries(cost).filter(([k, n]) => n > p.bag[k]);
      const total = missing.reduce((n, [k, needed]) => n + needed - p.bag[k], 0);
      if (!total) return null;
      if (total < least) {
        least = total;
        closest = Object.fromEntries(missing.map(([k, n]) => [k, n - p.bag[k]]));
      }
    }
    return closest;
  }

  return {
    goods,
    schools,
    resources,
    terrain,
    races,
    units,
    strongestFirst,
    unitName,
    monsterThemes,
    monsterBonus,
    trainingBonus,
    front,
    frontSize,
    reserve,
    reservePower,
    frontPower,
    trainingPower,
    buildings,
    branches,
    tech,
    spells,
    tier,
    signed,
    buildingSlots,
    fieldYield,
    costs,
    roadCost,
    villageCost,
    version,
    difficulties,
    computerName,
    target,
    dominionGain,
    expeditions,
    requiredTower,
    spellTower,
    spellAP,
    spellPlan,
    spellOptions,
    spellIntent,
    spellEffects,
    repeatOptions,
    affinities,
    schoolsFor,
    manaCircle,
    manaShares,
    terrainCounts,
    distance,

    map,
    create,
    act,
    towns,
    startBonus,
    buildingCounts,
    tavernBonus,
    tavernLimit,
    buildingIncome,
    requiredTerrain,
    buildingSite,
    buildingProblem,
    towerLevel,
    maxTower,
    towerPlan,
    capacity,
    surplus,
    product,
    recruitment,
    recruitCost,
    recruitPlan,
    moveYield,
    plunder,
    battleXp,
    attrition,
    level,
    levelXp,
    strength,
    heroPower,
    heroParts,
    control,
    supply,
    freeSupply,
    upkeep,
    upkeepStatus,
    moraleText,
    price,
    spellCost,
    marketTerms,
    quoteTrade,
    enough,
    productiveFields,
    fieldBlocker,
    fieldTypes,
    roads,
    roadClear,
    startTypes,
    roadCount,
    rankMinimum,
    racialGlory,
    firstVictory,
    sites,
    villageProblem,
    startSites,
    startRoads,
    upgradeProblem,
    tierCounts,
    pioneer,
    longestRoad,
    speed,
    reach,
    nextReach,
    sieges,
    scores,
    totals,
    worth,
    restore,
    actionType,
    actionUsed,
    actionAP,
    repeatable,
    archerDefense,
    mageSiege,
    size,
    shortage,
    starving,
    foodRisks,
    encounter,
    guarded,
    matchup,
    forecast,
    duel,
    threats,
    townName,
    shortfall,
    armyText,
    memory,
    remember,
    byLayout,
    byRealm,
  };
})();
if (typeof module !== 'undefined') module.exports = World;
