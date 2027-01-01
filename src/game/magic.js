// Spell catalogue, shared deterministic previews, casting and effects across turns.
const GameMagic = (() => {
  'use strict';
  const { affinities, pay, credit, enough } =
    typeof module === 'undefined' ? GameEconomy : require('./economy.js');
  const {
    races,
    check,
    sum,
    goods,
    dispatch,
    actionUsed,
    actionGroup,
    price,
    costs,
    buildingSlots,
    roadCost,
    log,
  } = typeof module === 'undefined' ? GameRules : require('./rules.js');
  const { maxTower, buildings, buildingProblem, towerPlan, upgradeProblem, villageCost } =
    typeof module === 'undefined' ? GameBuildings : require('./buildings.js');
  const { strongestFirst, unitWeight, lossesByType, unitName, armyText, upkeep, recruitCost, recruitment } =
    typeof module === 'undefined' ? GameArmy : require('./army.js');
  const { award, firstVictory } = typeof module === 'undefined' ? GameScoring : require('./scoring.js');
  const { productiveFields, fieldBlocker, roads, sites, towns } =
    typeof module === 'undefined' ? GameMap : require('./map.js');

  // Display name, base cost, description, rule id, optional choices.
  const spells = {
    red: [
      [
        'Zündfunke',
        2,
        'Wähle für den nächsten Angriff sichere +20 Kampfkraft oder je 50 % Chance auf +10 oder +40.',
        'spark',
        ['safe', 'risk'],
      ],
      ['Lavastrom', 4, '+2 Stein und +2 Erz.', 'lava'],
      [
        'Brandpfeile',
        4,
        'Vor deinem nächsten passenden Angriff fallen bis zu 3 Milizen oder Bogenschützen. In Ruinen fliehen sie nur für diesen Kampf. Ein Wächter bleibt.',
        'arrows',
      ],
      [
        'Flammensprung',
        7,
        '+4 Bewegung beim nächsten Marsch. Greifst du dabei an, erhältst du +40 Kampfkraft.',
        'leap',
      ],
      ['Drachenbanner', 9, 'Nächster Angriff +10 je Einheit, mindestens +40, höchstens +90.', 'dragon'],
    ],
    green: [
      [
        'Keimsegen',
        2,
        '+1 der gewählten Ware sofort und +1 zu Beginn deines nächsten Zugs.',
        'seed',
        ['wood', 'food'],
      ],
      [
        'Ruf der Waldläufer',
        4,
        '1 Bogenschütze jetzt und 1 weiterer zu Beginn deines nächsten Zugs.',
        'rangers',
      ],
      [
        'Wandelwald',
        5,
        '+4 Bewegung beim nächsten Marsch oder Gestrüpp für ein anderes Reich. Es hat im nächsten Zug nur 1 Bewegungspunkt und ist im Zug danach immun.',
        'forest',
        ['march', 'thicket'],
      ],
      [
        'Erntemond',
        7,
        'Je +1 der bis zu 3 knappsten erschlossenen Grundwaren, jetzt und in den nächsten 2 Runden. Die Vorräte werden jedes Mal neu verglichen.',
        'harvest',
      ],
      [
        'Wilde Jagd',
        9,
        '1 Bogenschütze und 2 Milizen jetzt, 1 Ritter zu Beginn deines nächsten Zugs.',
        'hunt',
      ],
    ],
    blue: [
      ['Goldgriff', 2, 'Verwandle 1 Erz in 3 Gold. Dein Handel bleibt verfügbar.', 'gold'],
      [
        'Spiegelwall',
        4,
        'Kontert der Gegner beim nächsten Angriff deine Truppen, bekommst du bis zu 30 der verlorenen Kampfkraft zurück. Die Gegenseite verliert ebenso viel.',
        'mirror',
      ],
      [
        'Doppelrune',
        5,
        'Wiederhole in diesem Zug einmal Bauen, Straßenbau, Forschung oder Rekrutierung. Die Wiederholung kostet wie üblich 1 AP und die Rohstoffe.',
        'rune',
      ],
      [
        'Spiegelschmiede',
        5,
        'Kopiere den stärksten Typ im Heer. Du erhältst 1 Ritter, 1 Kampfmagier, 2 Bogenschützen oder 4 Milizen.',
        'copy',
      ],
      [
        'Zeitfalte',
        9,
        'In den nächsten 3 Zügen je 3 statt 2 AP. Die Grenzen je Aktionsart bleiben bestehen.',
        'time',
      ],
    ],
    white: [
      ['Erleuchtung', 2, 'Dein Held erhält sofort 2 EP.', 'light'],
      [
        'Gnadenlicht',
        4,
        '2 Schutzpunkte gegen künftige Kampfverluste oder 2 Heilpunkte für die stärksten Verwundeten des letzten Kampfes. Ritter und Kampfmagier kosten je 2 Punkte.',
        'grace',
        ['protect', 'heal'],
      ],
      [
        'Banner der Eintracht',
        5,
        'Im nächsten Kampf +20 Kampfkraft je eigener Truppenart, höchstens +60. Auch bei Verteidigung.',
        'unity',
      ],
      [
        'Ritterschlag',
        7,
        'Rufe 1 Ritter oder erhebe 1 Miliz zum Ritter und erhalte zusätzlich 3 Helden-EP.',
        'knight',
        ['summon', 'promote'],
      ],
      [
        'Königsfrieden',
        9,
        'Höchstens zweimal pro Partie. Beim ersten Mal +1 Ruhm sofort und +1 am Ende des nächsten eigenen Zugs, wenn du bis dahin keinen Kampf beginnst. Verteidigen ist erlaubt. Beim zweiten Mal nur +1 Ruhm.',
        'peace',
      ],
    ],
    dark: [
      ['Verbotenes Wissen', 2, 'Opfere deine schwächste Einheit für 3 Helden-EP.', 'sacrifice'],
      [
        'Knochenruf',
        4,
        '2 Milizen und je 1 weitere für jeden eigenen Verlust im letzten Kampf, maximal 4 insgesamt.',
        'bones',
      ],
      [
        'Grabzehnt',
        5,
        '1 Gold je Gefallenem beider Seiten im letzten Kampf, höchstens 4. Oder stiehl bis zu 2 Gold oberhalb des gegnerischen Soldbedarfs.',
        'tithe',
        ['loot', 'steal'],
      ],
      [
        'Seelenraub',
        8,
        'Übertrage im nächsten Angriff bis zu 40 gegnerische Kampfkraft für diesen Kampf auf deinen Helden.',
        'drain',
      ],
      [
        'Pakt der Nacht',
        9,
        'Rufe 2 Nachtweber oder opfere 2 Milizen für 3 Nachtweber.',
        'pact',
        ['summon', 'offer'],
      ],
    ],
  };
  const requiredTower = Object.fromEntries(Object.keys(spells).map((k) => [k, [0, 1, 1, 2, 3]]));
  function spellTower(p, key, index) {
    const rank = requiredTower[key]?.[index],
      affinity = affinities(p).indexOf(key);
    if (affinity < 0 || !Number.isInteger(rank) || (affinity > 0 && rank === 3)) return Infinity;
    return affinity === 0 ? rank : rank + 1;
  }
  const spellCost = (p, key, i) => ({
    [key]: Math.max(
      1,
      spells[key][i][1] - Number(p.tech.magic === 3) - Number(p.race === 4 && key === 'dark'),
    ),
  });
  // The first casts of these spells earn glory for the people of their school. Together with the other
  // path of each people that makes six points.
  const gloryCasts = {
    peace: 2,
    harvest: 1,
    hunt: 2,
    copy: 1,
    time: 2,
    bones: 1,
    tithe: 1,
    drain: 1,
    pact: 2,
  };
  function gloryLeft(p, key, index) {
    const [name, , , id] = spells[key][index];
    return races[p.race].mana === key ? Math.max(0, (gloryCasts[id] || 0) - (p.honors[name] || 0)) : 0;
  }
  const spellAP = (key, index) => (spells[key][index][3] === 'rune' ? 0 : 1);
  const hostile = (variant) => variant === 'thicket' || variant === 'steal';
  const preparations = ['spark', 'arrows', 'leap', 'dragon', 'mirror', 'unity', 'drain'];
  const groupNames = { build: 'Bauen', road: 'Straßenbau', research: 'Forschung', recruit: 'Rekrutierung' };
  const zero = () => [0, 0, 0, 0];
  const addUnits = (army, delta) => army.map((n, i) => n + delta[i]);
  const delivery = (p, pool) =>
    pool
      .slice()
      .sort((a, b) => p.bag[a] - p.bag[b])
      .slice(0, 3);
  const title = (e) => spells[e.key][e.index][0];

  // Check for a legal follow-up after paying the rune. Keep one example per group for the AI.
  function repeatOptions(g, p, cost) {
    const can = (c) => Object.entries(c).every(([k, n]) => p.bag[k] - (cost[k] || 0) >= n);
    function building() {
      for (const key of towns(g, p)) {
        const t = g.vertices[key].town;
        if (t.level < 3 && can(costs[t.level + 1]) && !upgradeProblem(g, p, t.level + 1))
          return { type: 'upgrade', key };
        const tower = towerPlan(g, p, key);
        if (tower && !tower.missing.length && can(tower.cost)) return { type: 'tower', key };
        if (t.build.length >= buildingSlots[t.level]) continue;
        const item = Object.keys(buildings).find(
          (id) => can(buildings[id].cost) && !buildingProblem(g, key, id),
        );
        if (item) return { type: 'building', key, item };
      }
      const key = can(villageCost(g, p)) && sites(g, p)[0];
      if (key) return { type: 'village', key };
    }
    const options = [];
    for (const group of new Set(p.used.map(actionGroup))) {
      if (group === 'build') options.push(building());
      if (group === 'road' && can(roadCost)) {
        const edge = roads(g, p)[0];
        if (edge) options.push({ type: 'road', edges: [edge] });
      }
      if (group === 'research') {
        const key = Object.keys(p.tech).find((k) => p.tech[k] < 3 && can(price(p, k)));
        if (key) options.push({ type: 'research', key });
      }
      if (group === 'recruit') {
        const limits = recruitment(g, p);
        const i = strongestFirst.find((j) => limits[j].limit && can(recruitCost(p, j)));
        if (i != null) {
          const counts = zero();
          counts[i] = 1;
          options.push({ type: 'recruit', counts });
        }
      }
    }
    return options.filter(Boolean);
  }

  // The actual spell, UI, host and AI share one plan. No draws or mutations in this function.
  function spellPlan(g, p, { key, index, variant, enemy }) {
    check(
      typeof key === 'string' && Object.hasOwn(spells, key) && Number.isInteger(index) && spells[key][index],
    );
    const [name, , description, id, variants] = spells[key][index];
    const cost = spellCost(p, key, index),
      required = spellTower(p, key, index);
    const plan = {
      name,
      id,
      description,
      cost,
      required,
      label: 'Wirken',
      problem: '',
      delta: zero(),
      items: {},
      gloryLeft: gloryLeft(p, key, index),
      victoryGlory: firstVictory(p, name),
    };
    const block = (reason) => {
      if (!plan.problem) plan.problem = reason;
    };
    if (!Number.isFinite(required)) block('Diese Zauberstufe ist deinem Volk verschlossen.');
    else if (maxTower(g, p) < required) block('Benötigt Magierturm Stufe ' + required + '.');
    if (variants ? !variants.includes(variant) : variant !== undefined) {
      block('Ungültige Zaubervariante.');
      return plan;
    }
    const other = Number.isInteger(enemy) ? g.players[enemy] : null;
    if (hostile(variant) ? !other || p === other : enemy !== undefined) {
      block('Ungültiges Ziel.');
      return plan;
    }
    if (!p.ap || p.done || actionUsed(p, 'spell')) block('Kein Zauber mehr verfügbar.');
    if (!enough(p, cost)) block('Zu wenig Mana.');
    const { effects: e, lastBattle: last } = p;
    const { delta, items } = plan;
    const schedule = (slot, state = {}) => {
      if (e[slot])
        block(slot === 'ready' ? 'Bereits vorbereitet · ' + title(e.ready) + '.' : 'Bereits aktiv.');
      plan.slot = slot;
      plan.effect = { key, index, id, caster: p.id, ...state };
    };
    if (preparations.includes(id)) schedule('ready');
    if ((id === 'leap' || variant === 'march') && (e.march || e.ready?.id === 'leap'))
      block('Marschbonus bereits aktiv.');
    switch (id) {
      case 'spark':
        plan.label = variant === 'safe' ? 'Sicher +20' : 'Wagnis +10 / +40';
        break;
      case 'lava':
        items.stone = 2;
        items.ore = 2;
        break;
      case 'seed':
        items[variant] = 1;
        plan.label = goods[variant];
        schedule('seed', { resource: variant });
        break;
      case 'hunt':
      case 'rangers':
        delta[1] = 1;
        if (id === 'hunt') delta[0] = 2;
        schedule(id, { remaining: 1 });
        break;
      case 'forest':
        if (g.players.length === 1) plan.description = '+4 Bewegung beim nächsten Marsch.';
        if (
          e.march ||
          g.players.some((o) => o.effects.thicket?.caster === p.id && o.effects.thicket.phase !== 'immune')
        )
          block('Dein Wandelwald wirkt bereits als ' + (e.march ? 'Marschbonus.' : 'Gestrüpp.'));
        if (variant === 'march') {
          plan.label = 'Marsch +4';
          schedule('march');
        } else {
          if (other.effects.thicket) block('Gestrüpp oder Immunität aktiv.');
          plan.label = 'Gestrüpp';
          // In simultaneous play everyone gets a complete movement window next round.
          plan.effect = {
            key,
            index,
            id,
            caster: p.id,
            phase: g.online || other.done ? 'pending' : 'active',
          };
          plan.slot = 'thicket';
        }
        break;
      case 'harvest': {
        const open = new Set(
          [...productiveFields(g, p).keys()]
            .filter((i) => !fieldBlocker(g, p, i))
            .map((i) => g.cells[i].type),
        );
        const pool = Object.keys(goods).filter((k) => open.has(k));
        if (!pool.length) block('Keine freie Grundware erschlossen.');
        for (const k of delivery(p, pool)) items[k] = 1;
        plan.label =
          Object.keys(items)
            .map((k) => '+1 ' + goods[k])
            .join(', ') || 'Ernten';
        schedule('harvest', { pool, remaining: 2 });
        break;
      }
      case 'gold':
        if (!p.bag.ore) block('1 Erz fehlt.');
        plan.label = '1 Erz → 3 Gold';
        items.gold = 3;
        cost.ore = 1;
        break;
      case 'rune': {
        plan.options = repeatOptions(g, p, cost);
        const groups = plan.options.map((cmd) => actionGroup(cmd.type));
        if (!groups.length) block('Keine bezahlbare Wiederholung verfügbar.');
        plan.label = groups.length === 1 ? groupNames[groups[0]] + ' freigeben' : 'Einmal wiederholen';
        schedule('rune', { groups });
        break;
      }
      case 'copy': {
        const i = strongestFirst.find((j) => p.army[j]);
        if (i == null) block('Keine Einheit als Vorlage.');
        else {
          delta[i] = [4, 2, 1, 1][i];
          plan.label = '+' + armyText(delta, p);
        }
        break;
      }
      case 'time':
        schedule('time', { remaining: 3 });
        break;
      case 'light':
        plan.xp = 2;
        break;
      case 'grace':
        if (e.shield && variant === 'heal') block('Lege zuerst deinen Schutz ab.');
        if (variant === 'protect') {
          plan.label = '2 Schutzpunkte';
          schedule('shield', { points: 2 });
        } else {
          let left = 2;
          for (const i of strongestFirst) {
            const weight = unitWeight(i);
            delta[i] = Math.min(last?.ours[i] || 0, Math.floor(left / weight));
            left -= weight * delta[i];
          }
          if (!sum(delta)) block('Keine Verwundeten.');
          plan.label = sum(delta) ? armyText(delta, p) + ' heilen' : 'Heilen';
          plan.spent = delta;
        }
        break;
      case 'knight':
        delta[2] = 1;
        plan.label = 'Ritter rufen';
        if (variant === 'promote') {
          if (!p.army[0]) block('Keine Miliz.');
          delta[0] = -1;
          plan.xp = 3;
          plan.label = 'Miliz aufwerten · +3 EP';
        }
        break;
      case 'peace': {
        // Every cast leaves one honor, so they also count the casts.
        const casts = p.honors[name] || 0;
        if (!plan.gloryLeft) block('Schon ' + gloryCasts.peace + '-mal gewirkt, mehr geht nicht.');
        else if (e.peace) block('Bereits aktiv.');
        if (casts) plan.label = '+1 Ruhm, zum letzten Mal';
        else {
          schedule('peace', { until: g.round + 1 });
          plan.result = '+1 Ruhm. Ohne eigenen Angriff bis Ende des nächsten Zugs +1 weiterer.';
        }
        break;
      }
      case 'sacrifice': {
        const i = strongestFirst.findLast((j) => p.army[j]);
        if (i == null) block('Keine Einheit zum Opfern.');
        else {
          delta[i] = -1;
          plan.label = '1 ' + unitName(p, i) + ' opfern · +3 EP';
          plan.xp = 3;
        }
        break;
      }
      case 'bones': {
        const count = Math.min(2, last ? sum(last.ours) : 0);
        delta[0] = 2 + count;
        plan.label = '+' + delta[0] + ' Milizen';
        if (count) plan.spent = lossesByType(last.ours, count);
        break;
      }
      case 'tithe':
        if (g.players.length === 1)
          plan.description = '1 Gold je Gefallenem beider Seiten im letzten Kampf, höchstens 4.';
        if (variant === 'steal') {
          items.gold = Math.max(0, Math.min(2, other.bag.gold - upkeep(other).gold));
          if (!items.gold) block('Kein Gold über dem Soldbedarf.');
          plan.label = items.gold + ' Gold stehlen';
        } else {
          items.gold = last ? Math.min(4, sum(last.ours) + last.theirs) : 0;
          if (!items.gold) block('Keine Beute.');
          plan.label = 'Plündern · +' + items.gold + ' Gold';
          if (items.gold) {
            plan.enemySpent = Math.min(items.gold, last.theirs);
            plan.spent = lossesByType(last.ours, items.gold - plan.enemySpent);
          }
        }
        break;
      case 'pact':
        delta[3] = 2;
        plan.label = '2 Nachtweber';
        if (variant === 'offer') {
          if (p.army[0] < 2) block('2 Milizen nötig.');
          delta[0] = -2;
          delta[3] = 3;
          plan.label = '2 Milizen für 3 Nachtweber';
        }
        break;
    }
    if (delta.some(Boolean) && !plan.problem) plan.due = upkeep({ ...p, army: addUnits(p.army, delta) });
    plan.result ??= plan.label === 'Wirken' ? description : plan.label;
    if (plan.gloryLeft && id !== 'peace') plan.result = plan.result.replace(/\.$/, '') + ' · +1 Ruhm.';
    return plan;
  }

  function spellOptions(g, p, key, index) {
    const choices = [];
    for (const variant of spells[key][index][4] || [undefined]) {
      const cmd = { type: 'spell', key, index };
      if (variant) cmd.variant = variant;
      if (hostile(variant)) {
        const targets = g.players
          .filter((o) => o.id !== p.id)
          .map((o) => {
            const target = { ...cmd, enemy: o.id };
            return { cmd: target, ...spellPlan(g, p, target) };
          });
        if (targets.length) choices.push({ variant, targets });
      } else choices.push({ cmd, ...spellPlan(g, p, cmd) });
    }
    return choices;
  }
  function spellIntent(g, p, cmd) {
    const plan = spellPlan(g, p, cmd);
    return [
      cmd.key,
      cmd.index,
      cmd.variant,
      cmd.enemy,
      plan.cost,
      plan.problem,
      plan.delta,
      plan.due,
      plan.items,
      plan.effect,
      plan.gloryLeft,
      plan.spent,
      plan.enemySpent,
    ];
  }

  function record(g, p, e, result, to = p.id, follow = false) {
    dispatch(g, { type: 'spell', from: p.id, to, key: e.key, index: e.index, result, follow });
  }
  function cast(g, p, cmd, random) {
    const plan = spellPlan(g, p, cmd);
    check(!plan.problem, plan.problem);
    const { id, cost, delta, items, effect, slot, name } = plan;
    const target = hostile(cmd.variant) ? g.players[cmd.enemy] : p;
    pay(p, cost);
    let result = plan.result;
    if (id === 'spark') {
      effect.bonus = cmd.variant === 'safe' ? 20 : random() < 0.5 ? 10 : 40;
      result = '+' + effect.bonus + ' beim nächsten Angriff.';
    }
    if (id === 'seed') result = '+1 ' + goods[cmd.variant] + ' jetzt und im nächsten Zug.';
    if (cmd.variant === 'steal')
      result = items.gold + ' Gold gestohlen' + (plan.gloryLeft ? ' · +1 Ruhm.' : '.');
    if (cmd.variant === 'thicket') result = 'Gestrüpp · 1 Bewegungspunkt im nächsten Zug.';
    if (plan.gloryLeft) award(p, name, 1);
    if (cmd.variant === 'steal') target.bag.gold -= items.gold;
    if (slot) target.effects[slot] = effect;
    for (const [k, n] of Object.entries(items)) credit(p, name, k, n);
    if (plan.spent) {
      p.lastBattle.ours = p.lastBattle.ours.map((n, i) => n - plan.spent[i]);
      p.lastBattle.theirs -= plan.enemySpent || 0;
    }
    p.army = addUnits(p.army, delta);
    p.xp += plan.xp || 0;
    record(g, p, cmd, result, target.id);
    return name + (target !== p ? ' gegen ' + target.name : '') + ' · ' + result;
  }

  function followUp(g, p, e, result) {
    record(g, p, e, result, p.id, true);
    log(g, p.name + ' – ' + title(e) + ' · ' + result);
  }
  // Apply deliveries once, after normal production and before the first command.
  function beginMagic(g, p) {
    const e = p.effects;
    if (e.thicket) {
      if (e.thicket.phase === 'immune') delete e.thicket;
      else e.thicket.phase = e.thicket.phase === 'pending' ? 'active' : 'immune';
    }
    if (e.time) {
      p.maxAp = p.ap = 3;
      e.time.remaining--;
    }
    for (const slot of ['seed', 'harvest', 'rangers', 'hunt']) {
      const next = e[slot];
      if (!next) continue;
      let result;
      if (next.resource || next.pool) {
        const items = next.pool ? delivery(p, next.pool) : [next.resource];
        for (const k of items) {
          credit(p, title(next), k);
          p.income[k]++;
        }
        result = items.map((k) => '+1 ' + goods[k]).join(', ');
      } else {
        const units = slot === 'rangers' ? [0, 1, 0, 0] : [0, 0, 1, 0];
        p.army = addUnits(p.army, units);
        result = '+' + armyText(units, p);
      }
      followUp(g, p, next, result);
      if (slot !== 'seed') next.remaining--;
      if (!next.remaining) delete e[slot];
    }
  }
  function endMagic(g, p) {
    const e = p.effects;
    delete e.rune;
    if (e.time?.remaining === 0) delete e.time;
    if (e.peace?.until === g.round) {
      award(p, 'Frieden gewahrt', 1);
      followUp(g, p, e.peace, 'Frieden gewahrt · +1 Ruhm.');
      delete e.peace;
    }
    if (p.lastBattle?.until === g.round) p.lastBattle = null;
  }

  const dismissible = ['ready', 'march', 'shield'];
  function dismiss(p, slot) {
    check(dismissible.includes(slot) && p.effects[slot], 'Keine solche Vorbereitung.');
    const name = title(p.effects[slot]);
    delete p.effects[slot];
    return name + ' abgelegt.';
  }
  function spellEffects(p) {
    return Object.entries(p.effects).map(([slot, e]) => {
      let detail = spells[e.key][e.index][2];
      switch (slot) {
        case 'ready':
          if (e.bonus) detail = 'Nächster Angriff +' + e.bonus + ' Kampfkraft';
          break;
        case 'march':
          detail = 'Nächster Marsch +4 Bewegung';
          break;
        case 'shield':
          detail = e.points + ' Schutzpunkt' + (e.points === 1 ? '' : 'e');
          break;
        case 'thicket':
          detail = {
            pending: 'Nächster Zug nur 1 Bewegungspunkt',
            active: 'Dieser Zug nur 1 Bewegungspunkt',
            immune: 'Dieser Zug immun gegen Gestrüpp',
          }[e.phase];
          break;
        case 'seed':
          detail = 'Nächster Zug +1 ' + goods[e.resource];
          break;
        case 'rangers':
          detail = 'Nächster Zug +1 Bogenschütze';
          break;
        case 'hunt':
          detail = 'Nächster Zug +1 Ritter';
          break;
        case 'harvest':
          detail = 'Lieferungen übrig · ' + e.remaining + ' aus ' + e.pool.map((k) => goods[k]).join(', ');
          break;
        case 'time':
          detail = 'Weitere Züge mit 3 AP · ' + e.remaining;
          break;
        case 'rune':
          detail = 'Einmal wiederholen · ' + e.groups.map((k) => groupNames[k]).join(' oder ');
          break;
        case 'peace':
          detail = '+1 Ruhm ohne eigenen Angriff bis Ende deines Zugs in Runde ' + e.until;
          break;
      }
      return {
        ...e,
        slot,
        name: title(e),
        detail,
        negative: slot === 'thicket' && e.phase !== 'immune',
        dismissible: dismissible.includes(slot),
      };
    });
  }
  return {
    spells,
    requiredTower,
    spellTower,
    spellCost,
    spellAP,
    spellPlan,
    spellOptions,
    spellIntent,
    spellEffects,
    repeatOptions,
    beginMagic,
    endMagic,
    cast,
    dismiss,
  };
})();
if (typeof module !== 'undefined') module.exports = GameMagic;
