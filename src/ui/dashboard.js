// Player comparison and per-seat display preferences.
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
    app,
    stack,
    duelCell,
  } = ui;
  const dispatch = createDispatch(view, ui);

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

  // Only sources that currently grant glory with their count, the most valuable first.
  const sources = (score) =>
    Object.entries(score.parts)
      .filter(([, n]) => n)
      .map(([source, n]) => [source, n, score.counts[source]])
      .sort(([, a], [, b]) => b - a);
  const points = (score) =>
    sources(score)
      .map(([source, n, count]) => `${count}&nbsp;×&nbsp;${source}&nbsp;+${n}`)
      .join(' · ');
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
    [
      'duel',
      'Siegchance im Duell · wenn du angreifst / wenn dieses Reich dich angreift',
      'Duell',
      (p) => duelCell(p),
    ],
    ['army', 'Truppen', 'Heer', W.size],
    ...['Miliz', 'Bogen', 'Ritter', 'Magier'].map((short, i) => [
      'unit' + i,
      W.units[i].name,
      short,
      (p) => p.army[i] || '–',
    ]),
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
  // The panel spans the whole window. Only wide screens have room for every tier and mana color as well.
  const defaultColumns = () => {
    const optional = innerWidth < 1800 ? ['tier', ...Object.keys(W.schools)] : [];
    return columns.map(([id]) => id).filter((id) => !optional.some((key) => id.startsWith(key)));
  };
  const availableColumns = () =>
    columns.filter(([id]) => !['dominion', 'duel'].includes(id) || view.game.players.length > 1);
  function realmTable(scores, compact = false) {
    const chosen = player().view?.columns ?? defaultColumns();
    const visible = availableColumns().filter(([id]) => !compact || id === 'score' || chosen.includes(id));
    const heads = visible
      .map(([, title, short]) => `<th scope="col" title="${title}" aria-label="${title}">${short}</th>`)
      .join('');
    const rows = view.game.players
      .map((p) => {
        const towns = W.towns(view.game, p).map((k) => view.game.vertices[k].town);
        const score = scores[p.id];
        const cells = visible
          .map(([id, , , value]) => {
            const text = value(p, towns, score);
            if (!compact || !id.endsWith('buffs')) return `<td class="col-${id}">${text}</td>`;
            // The panel keeps one line per realm and cuts long effects.
            const effects = text.replaceAll('<br>', ' · ');
            return `<td class="col-${id}" title="${effects}">${effects}</td>`;
          })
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
    const selected = p.view?.columns ?? defaultColumns();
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

  // Small screens start with the map. The comparison opens on demand there and remembers it.
  const folded = (p) => p.view?.folded ?? innerWidth <= 850;
  function dashboard(p, scores) {
    const open = !folded(p);
    return `<section class="dock">
      <div class="dock-head"><button type="button" data-do="fold" aria-expanded="${open}" aria-controls="comparison-body">${icon('down')}${icon('users')}Spielerübersicht</button>${btn('columns', 'Spalten')}${btn('scores', icon('crown') + 'Wertung')}</div>
      <div class="dock-body" id="comparison-body" tabindex="0" ${open ? '' : 'hidden'}>${realmTable(scores, true)}</div>
    </section>`;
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
          const { target, win } = view.game;
          const list = sources(score)
            .map(([source, n, count]) => `<li><i>${count} ×</i> <span>${source}</span> <b>+${n}</b></li>`)
            .join('');
          return `<section class="standing${p === player() && !win ? ' current' : ''}">
            <h3>${crest(p.id)}<span>${name(p)}</span>${win ? '' : `<small>${p.ap} AP</small>`}<b>${score.total} / ${target} ${terms.Ruhm}</b></h3>
            <ul>${list}</ul>
            ${p.dominion ? muted(`+${p.dominion} Herrschaftspunkte · Militärsieg ${score.total + p.dominion}/${target}`) : ''}
          </section>`;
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
    folded,
    configure,
    defaultColumns,
    overview,
    dispatchCard: dispatch.card,
    dispatchDetails: dispatch.details,
  };
}
