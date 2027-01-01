// Hero profile, inventory, recruitment, research, spells and trade.
'use strict';

function createDialogs(view, ui, submit) {
  const {
    W,
    modal,
    name,
    computerLabel,
    muted,
    symbols,
    bonusLine,
    stack,
    row,
    powerSplit,
    lineup,
    heroXp,
    partList,
    upkeepAmounts,
    activeMagic,
    player,
    btn,
    icon,
    used,
    cost,
    amount,
    balance,
    dialog,
    resourceName,
    payWarning,
    command,
    terms,
    resourceIcon,
    towerName,
    manaNote,
    esc,
    item,
    duelBox,
  } = ui;

  function profile(p) {
    const r = W.races[p.race];
    modal(
      name(p),
      `
      <h3>${r.hero} · ${r.role}${computerLabel(p)}</h3>
      ${p === player() || view.game.win ? '' : duelBox(p)}
      <p>Stufe ${W.level(p)} · ${heroXp(p)} · ${W.speed(p)} Bewegung</p>
      ${muted(r.name + ' · ' + symbols(r.bonus))}<p class="race-start">Startbonus ${bonusLine(r)}</p>
      ${stack(
        row(
          'Kampfkraft ' + W.strength(p) + ' · ' + W.size(p) + ' Einh.',
          powerSplit(p) + '<br>' + W.armyText(p.army, p) + lineup(p),
        ) +
          row('Kampfkraft des Helden', partList(W.heroParts(p))) +
          (p.tech.war
            ? row(
                'Berufssoldaten',
                `${W.size(p) - W.reserve(p)} × ${W.trainingBonus} = +${W.trainingPower(p)} für die Truppen`,
              )
            : '') +
          row(
            'Gegen Monster',
            `Held +${W.monsterBonus.hero} Stärke · ${r.mage} +${W.monsterBonus.mage} je Einheit`,
          ) +
          row('Unterhalt', upkeepAmounts(p) + ' am Rundenende') +
          row(
            'Siedlungen',
            W.towns(view.game, p).length +
              ' eigene · ' +
              W.control(view.game, p).length +
              ' Hauptstädte unter Kontrolle',
          ) +
          row('Aktive Zauber', activeMagic(p)),
      )}
      ${p === player() ? btn('move', icon('move') + 'Held ziehen', '', 'primary', used('move')) : ''}`,
    );
  }
  function storageWarningText(p) {
    const excess = W.surplus(view.game, p);
    return Object.keys(excess).length
      ? `<p class="surplus">Ohne weitere Ausgaben verfällt am Rundenende ${cost(excess)}</p>`
      : '';
  }
  function stock() {
    const p = player();
    const fromBuildings = W.buildingIncome(view.game, p, view.game.round + 1);
    const cap = W.capacity(view.game, p);
    const list = (keys) =>
      Object.entries(keys)
        .map(([key, label]) => `<div>${amount(key, p.bag[key])} ${label}</div>`)
        .join('');
    modal(
      'Vorräte',
      `<div class="inventory"><div><h3>Rohstoffe</h3>${list(W.goods)}</div><div><h3>Mana</h3>${list(W.schools)}</div></div>
      ${row('Lager nach dem Unterhalt', `Je Rohstoff ${cap.goods} · je Manafarbe ${cap.mana}. Siedlungen vergrößern das Warenlager, der höchste Magierturm den Manaspeicher.`)}
      ${storageWarningText(p)}
      ${row(view.game.rolls.length ? 'Produktion in Runde ' + view.game.round : 'Startvorrat mit zweitem Dorf', cost(p.income, p.income))}
      ${Object.keys(fromBuildings).length ? row('Gebäudeerträge für die nächste Runde', cost(fromBuildings, fromBuildings)) : ''}
      ${muted('Unterhalt am Rundenende · ' + upkeepAmounts(p))}${btn('trade', icon(used('trade') ? 'check' : 'trade') + (used('trade') ? 'Gehandelt' : 'Handeln'), '', '', used('trade'))}`,
    );
  }

  function recruit() {
    const plural = ['Miliz', 'Bogenschützen'];
    const p = player();
    const limits = W.recruitment(view.game, p);
    function unitRow(unit, index) {
      const { limit, missing } = limits[index];
      const available = limit && W.enough(p, W.recruitCost(p, index));
      const requirement =
        !available && limit
          ? '<span class="short">Zu wenig Vorräte</span>'
          : limit
            ? `<span class="gold">Max. ${limit} · +${unit.batch || 1} je ${unit.training === 'tower' ? 'Magierturm ab Stufe II' : W.buildings[unit.training].name}</span>`
            : `<span class="short">Benötigt noch · ${missing.join(', ')}</span>`;
      const label = index === 3 ? W.unitName(p, index) + ' (Kampfmagier)' : unit.name;
      const traits = [];
      if (p.tech.war) traits.push(`+${W.trainingBonus} durch Berufssoldaten`);
      if (unit.beats)
        traits.push(
          'schwächt ' + unit.beats.map((i) => `1 ${plural[i]} um ${W.units[i].weakness}`).join(' oder '),
        );
      if (index === 1) traits.push(`+${W.archerDefense} bei Verteidigung`);
      if (index === 3)
        traits.push(`+${W.monsterBonus.mage} Stärke gegen Monster · +${W.mageSiege} bei Belagerungen`);
      const options = Array.from({ length: limit + 1 }, (_, n) => `<option value="${n}">${n} ×</option>`);
      return row(
        `${label} · ${p.army[index]} im Heer <span class="row-cost">Stärke ${unit.strength} · je ${cost(W.recruitCost(p, index))}</span>`,
        requirement + (traits.length ? `<br><span class="good">${traits.join(' · ')}</span>` : ''),
        `<select class="hire" data-unit="${index}" aria-label="Anzahl ${label}" ${available ? '' : 'disabled'}>${options.join('')}</select>`,
      );
    }
    modal(
      'Rekrutieren',
      balance(Object.assign({}, ...W.units.map((_, i) => W.recruitCost(p, i)))) +
        muted(
          'Wähle eine oder mehrere Truppenarten für 1 AP. Ritter und Kampfmagier zählen beim Unterhalt doppelt. ' +
            `An der Front kämpfen deine ${W.frontSize} stärksten Einheiten, jede weitere bringt +${W.reservePower}.` +
            (p.race === 3 ? ' Orks erhalten pro Aktion 1 Miliz zusätzlich.' : ''),
        ) +
        stack(W.units.map(unitRow).join('')),
      true,
    );
    dialog.classList.add('recruitment');
    const order = document.createElement('footer');
    dialog.append(order);
    const selectors = [...dialog.querySelectorAll('select.hire')];
    function preview() {
      const counts = selectors.map((select) => Number(select.value));
      const plan = W.recruitPlan(p, counts);
      const after = { ...p, army: plan.army, bag: { ...p.bag, gold: p.bag.gold - (plan.cost.gold || 0) } };
      const affordable = W.enough(p, plan.cost);
      const missing = Object.entries(plan.cost)
        .filter(([key, n]) => n > p.bag[key])
        .map(([key, n]) => n - p.bag[key] + ' ' + resourceName(key));
      order.innerHTML =
        `<div aria-live="polite">
        <strong>Gesamtkosten</strong> ${cost(plan.cost) || '–'}
        ${affordable ? '' : `<small class="short">Fehlend · ${missing.join(', ')}</small>`}
        <small>Heer ${W.size(p)} → ${W.size(after)} · Kampfkraft ${W.strength(p)} → ${W.strength(after)}</small>
        <small>Unterhalt ${upkeepAmounts(p)} → ${upkeepAmounts(after)}</small>
        ${affordable ? payWarning(after) : ''}
        </div>` +
        command(
          { type: 'recruit', counts },
          plan.total ? `${plan.total} anwerben · 1 AP` : 'Anwerben · 1 AP',
          !plan.total || !affordable,
        );
    }
    dialog.querySelector('.stack').onchange = preview;
    preview();
  }
  function research() {
    const p = player();
    const list = Object.entries(W.branches)
      .map(([key, label]) => {
        const n = p.tech[key];
        const path = W.tech[key]
          .map(
            ([title, desc], i) =>
              `<p class="${i === n ? 'gold' : ''}">${i < n ? '✓' : i + 1 + '.'} ${title} · ${symbols(desc)}</p>`,
          )
          .join('');
        return row(
          label + ' · ' + n + '/3',
          path + (n < 3 ? cost(W.price(p, key)) : `Abgeschlossen · +${W.worth('Forschung')} ` + terms.Ruhm),
          command({ type: 'research', key }, 'Forschen', n === 3 || !W.enough(p, W.price(p, key)), ''),
        );
      })
      .join('');
    modal('Forschen', balance(W.goods) + stack(list), true);
  }
  function spell(key = W.races[player().race].mana) {
    const p = player();
    const available = W.affinities(p);
    if (!available.includes(key)) key = available[0];
    const keys = W.manaCircle
      .map((k) =>
        btn('spell', amount(k, p.bag[k]), k, key === k ? 'chosen' : '', !available.includes(k), W.schools[k]),
      )
      .join('');
    const tower = W.maxTower(view.game, p);
    const list = W.spells[key]
      .map(([title], index) => {
        const required = W.spellTower(p, key, index);
        if (!Number.isFinite(required))
          return row(title, 'Nur für Völker mit ' + resourceIcon(key) + ' als Volksmana.');
        const choices = W.spellOptions(view.game, p, key, index);
        const buttons = choices
          .map((choice) => {
            if (!choice.targets) return spellButton(choice);
            const valid = choice.targets.filter((o) => !o.problem);
            if (valid.length === 1) return spellButton(valid[0], true);
            const variant = choice.variant === 'thicket' ? 'Gestrüpp' : 'Bestehlen';
            return (
              '<div>' +
              btn('aim', variant + ' · Ziel wählen', key + index, '', !valid.length) +
              (valid.length ? '' : '<small class="short">' + choice.targets[0].problem + '</small>') +
              '</div>'
            );
          })
          .join('');
        return row(
          title + ' ' + cost(choices[0].cost) + ' · ' + W.spellAP(key, index) + ' AP',
          (required
            ? '<span class="' +
              (tower < required ? 'short' : 'gold') +
              '">' +
              towerName(required) +
              '</span> · '
            : '') +
            symbols(choices[0].description) +
            gloryNote(choices[0]),
          '<div class="spell-choices">' + buttons + '</div>',
        );
      })
      .join('');
    modal(
      'Zaubern',
      `<div class="options">${keys}</div><h3>${W.schools[key]} · ${tower ? towerName(tower) : 'Kein Turm'}</h3>` +
        muted(
          (key === available[0]
            ? 'Eigene Schule · alle Stufen'
            : 'Nachbarschule · eine Turmstufe mehr, bis Zauberstufe II') +
            ' · Manaquellen ' +
            manaNote(p),
        ) +
        (W.spellEffects(p).length ? row('Aktive Zauber', activeMagic(p)) : '') +
        '<div class="stack spell-list">' +
        list +
        '</div>' +
        (tower < 3
          ? muted(
              symbols(
                'Turm I im Gebäudemenü bauen. In der Siedlungsverwaltung ausbauen. Stufe II benötigt eine Stadt und zwei eigene Siedlungen, III eine Metropole und drei. Schattenelfen genügt je eine Siedlungsstufe weniger. Der erste Turm III bringt ' +
                  W.worth('Magierturm III') +
                  ' Ruhm.',
              ),
            ) + btn('build', 'Zu den Siedlungen', '', '', used('build'))
          : ''),
      true,
    );
    view.refreshDialog = () => spell(key);
  }

  // Königsfrieden explains its own glory.
  const gloryNote = ({ id, gloryLeft, victoryGlory }) => {
    if (victoryGlory) return ' <span class="gold">+1 Ruhm beim ersten Sieg damit.</span>';
    return gloryLeft && id !== 'peace'
      ? ` <span class="gold">+1 Ruhm${gloryLeft > 1 ? `, noch ${gloryLeft}-mal` : ' beim ersten Wirken'}.</span>`
      : '';
  };
  function spellButton({ cmd, label, problem, due }, direct = false) {
    const target = direct ? name(view.game.players[cmd.enemy]) + ' · ' : '';
    const info =
      problem || (due ? 'Unterhalt · ' + amount('gold', due.gold) + ' ' + amount('food', due.food) : '');
    return (
      '<div>' +
      command(cmd, target + esc(label), !!problem, '') +
      (info ? '<small class="' + (problem ? 'short' : '') + '">' + info + '</small>' : '') +
      '</div>'
    );
  }
  function aim(value) {
    const key = value.slice(0, -1),
      index = Number(value.slice(-1));
    const { targets } = W.spellOptions(view.game, player(), key, index).find((o) => o.targets);
    const list = targets.map((o) => row(name(view.game.players[o.cmd.enemy]), '', spellButton(o))).join('');
    modal(
      W.spells[key][index][0],
      muted(W.spells[key][index][2]) + stack(list) + btn('spell', icon('back') + 'Zurück', key),
    );
    view.refreshDialog = () => aim(value);
  }
  function trade(wanted) {
    const p = player();
    const goods = Object.keys(W.goods);
    // Stable sorting breaks ties in stock bar order. Road construction requests its missing resource explicitly.
    const give = goods.filter((k) => k !== wanted).sort((a, b) => p.bag[b] - p.bag[a])[0];
    const take = wanted || goods.filter((k) => k !== give).sort((a, b) => p.bag[a] - p.bag[b])[0];
    const options = (initial) =>
      Object.entries(W.goods)
        .map(([k, label]) => `<option value="${k}" ${k === initial ? 'selected' : ''}>${label}</option>`)
        .join('');
    const players = view.game.players
      .filter((o) => o !== p && (!view.net || o.ap > 0))
      .map((o) => `<option value="${o.id}">${name(o)}</option>`)
      .join('');
    const markets = W.buildingCounts(view.game, p).market;
    const { rate, limit, maxGive } = W.marketTerms(markets);
    // Keep trades usable in embedded views that disallow form submission.
    modal(
      'Handeln',
      balance(W.goods) +
        `
      <div id="deal">
        <div class="deal-row">Handelspartner<select aria-label="Handelspartner" name="partner"><option value="market">Markt · 1 für ${rate}</option>${players}</select></div>
        <div class="offer stack"></div>
        <div class="quote" aria-live="polite"></div>
        <button type="button" class="primary"></button>
      </div>` +
        muted('Ein kostenloser Handel pro Zug. Alle Waren werden zusammen getauscht.'),
      true,
    );
    const deal = dialog.querySelector('#deal');
    const offer = deal.querySelector('.offer');
    const partner = deal.querySelector('[name=partner]');
    const button = deal.querySelector('button');
    const quote = deal.querySelector('.quote');
    function marketRows() {
      const pairs = offer.querySelector('.pairs');
      const count = Number(offer.querySelector('[name=receive]')?.value || 1);
      while (pairs.childElementCount > count) pairs.lastElementChild.remove();
      while (pairs.childElementCount < count) {
        const i = pairs.childElementCount;
        const previous = pairs.lastElementChild?.querySelectorAll('select');
        pairs.insertAdjacentHTML(
          'beforeend',
          `<div class="exchange">
          ${rate === 2 ? '1' : rate} × <select name="give${i || ''}" aria-label="Abgabe ${i + 1}">${options(previous?.[0].value || give)}</select>
          ${rate === 2 ? `+<select name="second${i || ''}" aria-label="Zweite Ware ${i + 1}"><option value="">Wie erste</option>${options('')}</select>` : ''}
          ${icon('arrow')} 1 × <select name="take${i || ''}" aria-label="Erhalt ${i + 1}">${options(previous?.[previous.length - 1].value || take)}</select>
        </div>`,
        );
      }
    }
    function showOffer() {
      if (partner.value === 'market') {
        const volumes = Array.from(
          { length: limit },
          (_, i) => `<option value="${i + 1}">${(i + 1) * rate} geben → ${i + 1} erhalten</option>`,
        ).join('');
        offer.innerHTML =
          muted(
            markets
              ? `${markets} ${markets === 1 ? 'Marktplatz' : 'Marktplätze'} · Bis zu ${maxGive} Rohstoffe abgeben. ${rate === 2 ? 'Beide Waren jeder Abgabe sind frei wählbar.' : 'Sorten je Paar frei wählbar.'}`
              : `Ohne Marktplatz kannst du ${rate} gleiche Rohstoffe gegen 1 anderen tauschen.`,
          ) +
          (markets
            ? `<label class="deal-row">Umfang<select name="receive">${volumes}</select></label>`
            : '') +
          '<div class="pairs stack"></div>';
      } else {
        offer.innerHTML = `
        <div class="deal-row">Ich gebe <input type="number" min="1" max="99" name="amount" aria-label="Anzahl Abgabe" value="1"><select name="give" aria-label="Abgabe">${options(give)}</select></div>
        <div class="deal-row">Ich erhalte <input type="number" min="1" max="99" name="receive" aria-label="Anzahl Erhalt" value="1"><select name="take" aria-label="Erhalt">${options(take)}</select></div>`;
      }
      update();
    }
    function update() {
      const market = partner.value === 'market';
      const cmd = { type: 'trade', partner: partner.value };
      if (market) {
        marketRows();
        cmd.exchanges = [...offer.querySelectorAll('.exchange')].map((pair) => {
          const selects = pair.querySelectorAll('select');
          const second = rate === 2 && selects[1].value;
          return {
            give: selects[0].value,
            take: selects[selects.length - 1].value,
            ...(second ? { second } : {}),
          };
        });
      } else {
        for (const input of offer.querySelectorAll('[name]'))
          cmd[input.name] = input.type === 'number' ? input.valueAsNumber : input.value;
      }
      button.textContent = market ? 'Tauschen' : 'Angebot vorlegen';
      let trade;
      try {
        trade = W.quoteTrade(view.game, p, cmd);
      } catch (error) {
        quote.innerHTML = '<span class="short">' + esc(error.message) + '</span>';
        button.disabled = true;
        return;
      }
      const { offered, requested, other } = trade;
      if (other?.computer) button.textContent = 'Computer stimmt zu · Tauschen';
      quote.innerHTML = Object.keys({ ...offered, ...requested })
        .map((k) => {
          const next = p.bag[k] - (offered[k] || 0) + (requested[k] || 0);
          return `<span>${item(k)} ${W.goods[k]} ${p.bag[k]} → ${next}</span>`;
        })
        .join('');
      button.disabled = false;
      button.onclick = () => {
        if (market || view.net || other?.computer) return submit(cmd);
        modal(
          'Handelsangebot',
          `<p>${name(other)}, nimmst du das Angebot von ${name(p)} an?</p>` +
            stack(
              row('Du erhältst', amount(cmd.give, cmd.amount) + ' ' + W.goods[cmd.give]) +
                row('Du gibst', amount(cmd.take, cmd.receive) + ' ' + W.goods[cmd.take]),
            ) +
            command(cmd, 'Annehmen') +
            btn('close', 'Ablehnen'),
        );
      };
    }
    partner.onchange = showOffer;
    offer.oninput = offer.onchange = update;
    showOffer();
  }

  return { stock, profile, research, recruit, spell, aim, trade, storageWarningText };
}
