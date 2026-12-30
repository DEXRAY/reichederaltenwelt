// Player comparison, per-seat display preferences and production log.
'use strict';

function createDashboard(view, ui, save) {
  const {
    W,
    amount,
    btn,
    crest,
    name,
    icon,
    player,
    terms,
    upkeepAmounts,
    resourceName,
    item,
    buffs,
    debuffs,
    computerLabel,
    modal,
    dialog,
    muted,
    esc,
    payWarning,
    activeMagic,
    spellLine,
    app,
    stack,
    row,
  } = ui;

  function stockButton(p) {
    const cap = W.capacity(view.game, p);
    const excess = W.surplus(view.game, p);
    const stocks = [...Object.keys(W.goods), ...W.affinities(p)].map((key) => {
      const limit = key in W.goods ? cap.goods : cap.mana;
      return `<span class="stock-value">${amount(key, p.bag[key], excess[key])}<small>/${limit}</small></span>`;
    });
    return btn(
      'stock',
      `<span class="stock-grid">${stocks.join('')}</span>`,
      '',
      'stock',
      false,
      `Vorräte und Mana · Lagerlimit nach Versorgung je Rohstoff ${cap.goods}, je Manafarbe ${cap.mana}`,
    );
  }

  function points(score) {
    return Object.entries(score.parts)
      .filter(([, n]) => n)
      .map(([k, n]) => k + ' +' + n)
      .join(' · ');
  }
  function ranking(scores) {
    return `<div class="ranking" style="--cols:${Math.min(3, view.game.players.length)}">${view.game.players
      .map((o) =>
        btn(
          'scores',
          `<span>${crest(o.id)}${name(o)} <b>${icon('crown')}${scores[o.id].total} / ${view.game.target}</b></span>
      <small>${o.dominion ? '+' + o.dominion + ' Herrschaftspunkte · ' : ''}${points(scores[o.id])}</small>`,
          '',
          o === player() ? 'current' : '',
        ),
      )
      .join('')}</div>`;
  }

  // Both the compact panel and the full comparison use the same live values.
  const columns = [
    ['score', 'Ruhmpunkte', terms.Ruhm, (p, t, score) => score.total],
    ['dominion', 'Herrschaftspunkte', 'Herrschaft', (p) => p.dominion],
    ['level', 'Heldenstufe', 'Stufe', W.level],
    ['power', 'Armeestärke', terms.Kampfkraft, W.strength],
    ['army', 'Truppen', 'Heer', W.size],
    ['upkeep', 'Unterhalt in Gold und Nahrung', 'Unterhalt', upkeepAmounts],
    ['roads', 'Straßen', 'Straßen', (p) => W.roadCount(view.game, p)],
    ['longest', 'Längste Straße', 'Längste', (p) => W.longestRoad(view.game, p)],
    ['towns', 'Siedlungen', 'Orte', (p, t) => t.length],
    ['buildings', 'Gebäude', 'Gebäude', (p, t) => t.reduce((a, b) => a + b.build.length, 0)],
    ['tower', 'Höchste Turmstufe', 'Turm', (p) => W.maxTower(view.game, p) || '–'],
    ...['Dörfer', 'Städte', 'Metropolen'].map((title, i) => [
      'tier' + i,
      title,
      terms[W.tier[i + 1]],
      (p, t) => t.filter((x) => x.level === i + 1).length,
    ]),
    ...Object.keys(W.resources).map((k) => [k, resourceName(k), item(k), (p) => p.bag[k]]),
    ['buffs', 'Buffs', 'Buffs', (p) => buffs(p).join('<br>') || '–'],
    ['debuffs', 'Debuffs', 'Debuffs', (p) => debuffs(p).join('<br>') || '–'],
  ];
  const defaultColumns = [
    'dominion',
    'level',
    'power',
    'army',
    'upkeep',
    'roads',
    'longest',
    'towns',
    'buildings',
  ];
  const availableColumns = () => columns.filter(([id]) => id !== 'dominion' || view.game.players.length > 1);
  function realmTable(scores, compact = false) {
    const chosen = player().view?.columns ?? defaultColumns;
    const visible = availableColumns().filter(([id]) => !compact || id === 'score' || chosen.includes(id));
    const heads = visible
      .map(([, title, short]) => `<th scope="col" title="${title}" aria-label="${title}">${short}</th>`)
      .join('');
    const rows = view.game.players
      .map((p) => {
        const towns = W.towns(view.game, p).map((k) => view.game.vertices[k].town);
        const score = scores[p.id];
        const cells = visible
          .map(([id, , , value]) => `<td class="col-${id}">${value(p, towns, score)}</td>`)
          .join('');
        return `<tr class="${p === player() && !view.game.win ? 'current' : ''}"><th scope="row" title="${name(p)} · ${W.races[p.race].name}${computerLabel(p)}">${crest(p.id)}<span>${name(p)}</span>${compact ? '' : '<small>' + W.races[p.race].name + computerLabel(p) + '</small>'}</th>${cells}</tr>`;
      })
      .join('');
    return `<table class="realms" aria-label="${compact ? 'Reiche im Vergleich' : 'Spielerübersicht'}"><thead><tr><th scope="col">Reich</th>${heads}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  function overview() {
    modal('Spielerübersicht', realmTable(W.scores(view.game)));
    dialog.classList.add('overview');
    view.refreshDialog = overview;
  }
  function configure(p) {
    const selected = p.view?.columns ?? defaultColumns;
    modal(
      'Spalten für ' + name(p),
      muted('Reich und Ruhm bleiben in der Kurzansicht sichtbar.') +
        '<div class="column-options">' +
        availableColumns()
          .slice(1)
          .map(
            ([id, title]) =>
              `<label><input type="checkbox" value="${id}" ${selected.includes(id) ? 'checked' : ''}>${title}</label>`,
          )
          .join('') +
        '</div>' +
        btn('apply-columns', 'Übernehmen', '', 'primary') +
        btn('default-columns', 'Standardspalten'),
    );
  }

  function miniLog(p) {
    const totals = {};
    const gains = (items) =>
      Object.entries(items)
        .filter(([, n]) => n > 0)
        .map(([k, n]) => amount(k, '+' + n))
        .join(' ');
    const rows = p.gains
      .map(({ source, items }) => {
        for (const [k, n] of Object.entries(items)) totals[k] = (totals[k] || 0) + n;
        const amounts = gains(items);
        return amounts ? `<li><span>${esc(source)}</span><b>${amounts}</b></li>` : '';
      })
      .join('');
    const blocked = p.blockedHits
      .map(({ id, blocker, lost }) => {
        const c = view.game.cells[id];
        return `<li class="short"><span>${W.terrain[c.type]} · Wurf ${c.roll} · blockiert durch ${name(view.game.players[blocker])}</span><b>${lost} ${resourceName(c.type)} entgangen</b></li>`;
      })
      .join('');
    return `<div class="receipts"><strong>Zugänge</strong> ${gains(totals) || 'Keine'}
      <ul>${rows}${blocked}</ul></div>
      <div class="forces"><strong>${W.size(p)} ${W.size(p) === 1 ? 'Einheit' : 'Einheiten'}</strong> · Unterhalt ${upkeepAmounts(p)}
        ${p.moralePenalty ? `<p class="short">Aktuell · ${W.moraleText(p.moralePenalty)}</p>` : ''}
        ${payWarning(p)}
        <p>${W.armyText(p.army, p)}</p>
        <strong>Aktive Zauber</strong> ${activeMagic(p)}
        ${p.hits.map((hit) => `<p class="short">Sofort · ${spellLine(hit)} · ${esc(hit.result)}</p>`).join('')}
      </div>`;
  }
  function dashboard(p, scores) {
    const panel = (key, title, body, extra = '') => {
      const open = !p.view?.[key];
      return `<section class="dock-panel ${key}">
       <div class="dock-head"><button type="button" data-do="fold" data-key="${key}" aria-expanded="${open}" aria-controls="${key}-body">${icon('down')}${title}</button>${extra}</div>
       <div class="dock-body" id="${key}-body" tabindex="0" ${open ? '' : 'hidden'}>${body}</div>
      </section>`;
    };
    return `<div class="dock">${panel('comparison', icon('users') + 'Spielerübersicht', realmTable(scores, true), btn('columns', 'Spalten') + btn('scores', icon('crown') + 'Wertung'))}
      ${panel('minilog', icon('log') + 'Minilog · Runde ' + view.game.round + '<span>' + name(p) + '</span>', miniLog(p), btn('history', 'Chronik'))}</div>`;
  }
  function updateView(p, changes) {
    p.view = { ...p.view, ...changes };
    save();
    dialog.close();
    app.querySelector('.dock').outerHTML = dashboard(p, W.scores(view.game));
    revealCurrentRow();
  }
  function revealCurrentRow() {
    const body = app.querySelector('#comparison-body');
    const row = body.querySelector('.current');
    if (!body.hidden && row) {
      body.scrollTop = Math.max(0, row.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom);
    }
  }
  function standings() {
    const scores = W.scores(view.game);
    return stack(
      [...view.game.players]
        .sort((a, b) => scores[b.id].total - scores[a.id].total)
        .map((p) => {
          const score = scores[p.id];
          const details = Object.entries(score.parts)
            .filter(([, n]) => n)
            .map(([k, n]) => k + ' +' + n)
            .join(' · ');
          return row(
            `<span class="stat">${crest(p.id)}${name(p)} · ${score.total} ${terms.Ruhm}</span>`,
            details +
              ' · Längste Straße ' +
              W.longestRoad(view.game, p) +
              (p.dominion
                ? ` · +${p.dominion} Herrschaftspunkte · Militärsieg ${score.total + p.dominion}/${view.game.target}`
                : '') +
              (view.game.win ? '' : ' · ' + p.ap + ' AP'),
          );
        })
        .join(''),
    );
  }

  return {
    stockButton,
    dashboard,
    revealCurrentRow,
    standings,
    ranking,
    updateView,
    configure,
    defaultColumns,
    overview,
  };
}
