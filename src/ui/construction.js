// Settlement and building screens, upgrade offers and road planning.
'use strict';

function createConstruction(view, ui, setMode, battle) {
  const {
    W,
    player,
    used,
    command,
    terms,
    cost,
    btn,
    modal,
    muted,
    resourceName,
    townTitle,
    locate,
    slots,
    balance,
    stack,
    row,
    dialog,
    towerName,
    name,
    icon,
    amount,
    resourceIcon,
    symbols,
    rule,
  } = ui;

  function townFields(v) {
    return (
      `${W.fieldYield[v.town.level]} je Feldtreffer · ` +
      v.cells
        .map((id) => view.game.cells[id])
        .map((c) => {
          const blocked = c.roll && W.fieldBlocker(view.game, view.game.players[v.town.owner], c.id);
          return W.terrain[c.type] + (c.roll ? ' (' + c.roll + ')' : '') + (blocked ? ' · blockiert' : '');
        })
        .join(' · ')
    );
  }
  function construction(key, listed = false) {
    const p = player();
    const t = view.game.vertices[key].town;
    const next = t.level + 1;
    const price = W.costs[next];
    const reason =
      price &&
      (used('upgrade') ? 'Bauaktion in dieser Runde bereits genutzt.' : W.upgradeProblem(view.game, p, next));
    const upgrade = price
      ? command({ type: 'upgrade', key }, 'Ausbauen', !!reason || !W.enough(p, price), '')
      : '';
    return `<div class="construction">
      ${price ? `<small class="upgrade-info"><span>Ausbau zu ${terms[W.tier[next]]}${listed ? '' : ' · ' + upgradeGain(next)}</span><span>${cost(price)}</span></small>` : ''}
      ${reason ? `<small class="short">${reason}</small>` : ''}
      <div class="build-actions">${upgrade}${btn('building', 'Gebäude', key, '', used('build'))}</div>
    </div>`;
  }
  function planRoad() {
    const p = player();
    if (!W.roads(view.game, p).length)
      return modal(
        'Straße bauen',
        muted(
          'Es gibt keine freie Kante an deinem Netz. Fremde Straßen und Siedlungen sperren ihre Eckpunkte.',
        ),
      );
    if (W.enough(p, W.roadCost)) return setMode('road');
    const missing = Object.entries(W.roadCost).filter(([k, n]) => p.bag[k] < n);
    const wanted = missing[0][0];

    modal(
      'Straße bauen',
      `<p>Dir ${missing.length === 1 ? 'fehlt' : 'fehlen'} ${missing.map(([k, n]) => n - p.bag[k] + ' ' + resourceName(k)).join(' und ')}. Deine Straßenbauaktion ist noch frei.</p>` +
        (used('trade')
          ? muted('Du hast in diesem Zug bereits gehandelt.')
          : btn('trade', resourceName(wanted) + ' ertauschen · 0 AP', wanted)),
    );
  }
  function buildEntry(key) {
    const v = view.game.vertices[key],
      t = v.town;
    return `<section class="row build-entry">
      <div class="build-place">${locate(key)}<div>
        <div class="build-heading"><strong>${townTitle(key)}</strong>${slots(t)}</div>
        <small>${townFields(v)}</small>
        ${t.build.length ? `<br><small>${buildingNames(t)}</small>` : ''}
      </div></div>
      ${construction(key, true)}
    </section>`;
  }
  const upgradeGain = (level) => {
    const extra = W.buildingSlots[level] - W.buildingSlots[level - 1];
    return `+${extra} ${extra === 1 ? 'Bauplatz' : 'Bauplätze'} · ${W.fieldYield[level]} je Feldtreffer · +${W.worth(W.tier[level]) - W.worth(W.tier[level - 1])} ${terms.Ruhm}`;
  };
  // Every settlement of the same tier gains the same, so the list explains each step only once.
  function upgradeGains(p) {
    const next = new Set(W.towns(view.game, p).map((key) => view.game.vertices[key].town.level + 1));
    return [2, 3]
      .filter((level) => next.has(level))
      .map(
        (level) =>
          `<small class="upgrade-gain">Ausbau zu ${terms[W.tier[level]]} · ${upgradeGain(level)}</small>`,
      )
      .join('');
  }
  function tierBalance(p) {
    const counts = W.tierCounts(view.game, p);
    return `<p class="tier-balance">${[1, 2, 3].map((n) => `<span class="stat">${terms[W.tier[n]]} ${counts[n]}</span>`).join('')}${rule('tiers')}</p>
      ${upgradeGains(p)}`;
  }
  function build(returnKey) {
    const p = player();
    const canSettle = W.sites(view.game, p).length;
    const villagePrice = W.villageCost(view.game, p);
    modal(
      'Bauen',
      balance(W.goods) +
        stack(
          row(
            terms.Dorf,
            cost(villagePrice) +
              '<br>Mindestens zwei Straßen Abstand.' +
              (canSettle ? '' : '<br>Kein freier Bauplatz an deinem Straßennetz.'),
            btn('village', 'Gründen', '', '', used('village') || !canSettle || !W.enough(p, villagePrice)),
          ),
        ) +
        '<h3>Ausbau und Gebäude</h3>' +
        tierBalance(p) +
        `<div class="stack build-list">${W.towns(view.game, p).map(buildEntry).join('')}</div>`,
      true,
    );
    if (returnKey) dialog.querySelector(`[data-do="building"][data-key="${returnKey}"]`)?.focus();
  }
  function terrainBadge(id) {
    const type = W.requiredTerrain(id);
    if (!type) return '';
    const biome = W.terrain[type];
    return ` <span class="terrain-badge" title="Nur bei angrenzendem Feld vom Typ ${biome} baubar">
      <svg viewBox="-51 -59 102 118" aria-hidden="true"><use href="#tile-${type}"/></svg>Nur mit ${biome}</span>`;
  }
  function buildingNames(town) {
    const ids = town.build;
    return [...new Set(ids)]
      .map((id) => {
        const count = ids.filter((k) => k === id).length;
        const name = id === 'tower' ? towerName(W.towerLevel(town)) : W.buildings[id].name;
        return (count > 1 ? count + ' × ' : '') + name;
      })
      .join(', ');
  }
  function towerUpgrade(key) {
    const p = player();
    const plan = W.towerPlan(view.game, p, key);
    return plan
      ? row(
          towerName(plan.level) +
            (plan.level === 3 && W.maxTower(view.game, p) < 3
              ? ` · +${W.worth('Magierturm III')} ` + terms.Ruhm
              : ' · Ausbau'),
          cost(plan.cost) +
            (plan.missing.length
              ? '<br>Benötigt · ' + plan.missing.join(', ')
              : '<br>Kein zusätzlicher Bauplatz nötig.'),
          command(
            { type: 'tower', key },
            'Turm ausbauen',
            !!plan.missing.length || !W.enough(p, plan.cost),
            '',
          ),
        )
      : '';
  }
  function town(key) {
    const p = player(),
      v = view.game.vertices[key],
      t = v.town;
    const mine = t.owner === p.id;
    modal(
      townTitle(key),
      `
      <div class="build-place">${locate(key)}<p>${name(view.game.players[t.owner])}${t.capital && t.control !== t.owner ? ' · Besetzt von ' + name(view.game.players[t.control]) : ''}</p></div>
      ${muted(townFields(v))}
      ${slots(t)}
      ${muted('Gebäude · ' + (buildingNames(t) || 'Keine'))}
      ${mine ? balance(W.goods) + construction(key) + towerUpgrade(key) : ''}
      ${W.sieges(view.game, p).includes(key) ? battle(p, view.game.players[t.control], key) : ''}
      ${mine ? btn('build', icon('back') + 'Bauübersicht', '', '', used('build')) : ''}`,
    );
  }
  function building(key) {
    const fromBuild = dialog.querySelector('.build-list');
    const tower = towerUpgrade(key);
    const p = player();
    const counts = W.buildingCounts(view.game, p);
    const town = view.game.vertices[key].town;
    const free = W.buildingSlots[town.level] - town.build.length;
    const locked = [];
    const list = Object.entries(W.buildings)
      .filter(([id]) => W.buildingSite(view.game, key, id))
      .sort(([a], [b]) => Number(!!W.requiredTerrain(b)) - Number(!!W.requiredTerrain(a)))
      .map(([id, building]) => {
        const name = building.name + terrainBadge(id);
        const price = building.cost;
        const product = W.product(building, p);
        let detail = building.detail || '';
        if (id === 'market') {
          const { rate, maxGive, limit } = W.marketTerms(counts.market + 1);
          detail = `Marktkurs 1 für ${rate}. Du kannst bis zu ${maxGive} geben und ${limit} erhalten.`;
        }
        const problem = W.buildingProblem(view.game, key, id);
        const missing = Object.entries(price)
          .filter(([k, n]) => n > p.bag[k])
          .map(([k, n]) => amount(k, n - p.bag[k]) + ' ' + W.goods[k]);
        const reason =
          problem ||
          (!free
            ? 'Kein freier Bauplatz'
            : used('building')
              ? 'Bauaktion verbraucht'
              : missing.length
                ? 'Fehlt · ' + missing.join(' · ')
                : '');
        if (reason) {
          locked.push(`<tr><th scope="row">${name}</th><td>${cost(price)}</td><td>${reason}</td></tr>`);
          return '';
        }
        const frequency =
          'in geraden Runden' +
          (id === 'tower' ? ', ab Turmstufe II jede Runde' : building.urban ? ', ab Stadt jede Runde' : '');
        const yieldText = product ? `+1 ${resourceIcon(product)} ${frequency}. ` : '';
        return row(
          name +
            (counts[id] ? ` <span class="gold">· ${counts[id]} im Reich</span>` : '') +
            ` <span class="row-cost">${cost(price)}</span>`,
          yieldText + symbols(detail),
          command({ type: 'building', key, item: id }, 'Bauen', false, ''),
        );
      })
      .join('');
    modal(
      'Gebäude',
      (fromBuild
        ? btn('build', icon('back') + 'Bauübersicht', key)
        : btn('town', icon('back') + 'Zur Siedlung', key)) +
        balance(W.goods) +
        `<div class="build-heading"><strong>${townTitle(key)}</strong>${slots(town)}</div>` +
        muted(townFields(view.game.vertices[key])) +
        muted('Je ein Gebäude pro Rohstoff und ein Magierturm je Siedlung.') +
        (list || tower ? stack(tower + list) : muted('Hier ist derzeit kein Bau möglich.')) +
        (locked.length
          ? `<table class="locked-buildings"><caption>Derzeit nicht baubar</caption><thead><tr><th>Gebäude</th><th>Kosten</th><th>Grund</th></tr></thead><tbody>${locked.join('')}</tbody></table>`
          : ''),
      true,
    );
  }

  return { town, build, building, planRoad };
}
