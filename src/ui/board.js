// Founding, playing board, turn handoff and victory screen.
'use strict';

function createBoard(view, ui, online, panels, heroPanel, camera) {
  const {
    tool,
    W,
    btn,
    powerSplit,
    heroXp,
    terms,
    icon,
    upkeepAmounts,
    foodWarning,
    payWarning,
    effects,
    muted,
    player,
    item,
    amount,
    name,
    crest,
    app,
    esc,
    corners,
    computerLabel,
    dialog,
    line,
    used,
    cost,
    duelBox,
    resourceName,
  } = ui;
  const { onlineBar, endPanel } = online;
  const { stockButton, dashboard, revealCurrentRow, standings, ranking } = panels;

  const season = () => ['Frühling', 'Sommer', 'Herbst', 'Winter'][(view.game.round - 1) % 4];

  const dice = () =>
    view.game.rolls.map((n) => `<b class="die">${n}</b>`).join('') ||
    '<small class="gold">Startvorrat</small>';

  const overviewButton = tool('overview', 'users', 'Spielerübersicht', true);
  const actionNames = {
    move: 'Held ziehen',
    attack: 'Angreifen',
    road: 'Straße',
    village: 'Dorf',
    upgrade: 'Ausbau',
    building: 'Gebäude',
    research: 'Forschen',
    spell: 'Zaubern',
    recruit: 'Rekrutieren',
  };

  // Say on the button itself what an action still lacks. It stays clickable, as its dialog helps further.
  const noOption = {
    road: 'Keine freie Kante',
    build: 'Kein Bauplatz',
    research: 'Alles erforscht',
    spell: 'Nichts zu wirken',
  };
  function lack(p, action) {
    const missing = action !== 'move' && !used(action) && W.shortfall(view.game, p, action);
    if (!missing) return '';
    const goods = Object.entries(missing);
    const spoken = goods.map(([k, n]) => n + ' ' + resourceName(k)).join(', ');
    return `<small class="lack" title="${goods.length ? 'Es fehlt ' + spoken : ''}">${
      goods.length ? 'fehlt ' + goods.map(([k, n]) => amount(k, n)).join(' ') : noOption[action]
    }</small>`;
  }
  const mapControls = (hero) => `<div class="map-controls">
    ${hero ? tool('zoom-hero', 'target', 'Zu meinem Helden') : ''}${tool('zoom-in', 'plus', 'Karte vergrößern')}${tool('zoom-out', 'minus', 'Karte verkleinern')}${tool('zoom-all', 'full', 'Ganze Karte')}</div>`;
  function status(p) {
    const race = W.races[p.race];
    const action = p.used
      .map((type) => actionNames[type])
      .filter(Boolean)
      .join(' · ');
    return `<div class="ap">Aktionen <span>${Array.from({ length: p.maxAp }, (_, i) => i + 1)
      .map((n) => `<i class="${p.ap >= n ? 'on' : ''}"></i>`)
      .join('')}</span><b>${p.ap} / ${p.maxAp}</b></div>
      ${action ? `<p class="used">Genutzt · ${action}</p>` : ''}
      ${btn(
        'profile',
        `<span>${race.hero} · Stufe ${W.level(p)}<small>${W.size(p)} ${W.size(p) === 1 ? 'Einheit' : 'Einheiten'} · ${heroXp(p)}</small><small>${powerSplit(p)}</small></span>
      <span class="stat" title="Kampfkraft">${terms.Kampfkraft}${W.strength(p)}</span><span class="stat" title="Bewegung">${icon('move')}${W.speed(p)}</span>`,
        p.id,
        'profile',
      )}
      <div class="supply">Unterhalt ${upkeepAmounts(p)}</div>
      ${foodWarning(p)}${payWarning(p)}${effects(p) ? muted(effects(p)) : ''}`;
  }
  function openingFields(key) {
    const tiles = view.game.vertices[key].cells.map((i) => view.game.cells[i]);
    const bonus = player().home ? W.startTypes(view.game, key) : [];
    const fields = tiles
      .map(
        (c) =>
          `<span>${c.roll ? item(c.type) : icon('swords')} ${W.terrain[c.type]} <b>${c.roll || '–'}</b></span>`,
      )
      .join('');
    return (
      `<div class="start-fields">${fields}</div>` +
      (bonus.length
        ? muted(
            'Startvorrat zusätzlich · ' +
              [...new Set(bonus)]
                .map((k) => amount(k, '+' + bonus.filter((t) => t === k).length))
                .join(' · '),
          )
        : '') +
      (tiles.some((c) => c.roll) ? '' : muted('Hier gibt es keine Produktion.'))
    );
  }
  function founding() {
    document.body.className = 'play founding';
    const { order, step } = view.game.setup,
      p = player(),
      mine = !view.net || view.net.state.id === p.id;
    const second = step >= view.game.players.length;
    const who = second ? 'Zweites Dorf' : 'Hauptstadt';
    const selection = mine ? (view.draftSite ? 'startRoad' : 'startSite') : 'watch';
    const sequence = order
      .map(
        (id, i) =>
          `<span class="${i === step ? 'present' : i < step ? 'placed' : ''}" title="${name(view.game.players[id])}" aria-label="${name(view.game.players[id])}">${crest(id)}${i < step ? icon('check') : ''}</span>`,
      )
      .join('');
    app.innerHTML = `<div class="play-header"><header class="toolbar">
      <strong>Gründung · ${step + 1}/${order.length}</strong>
      <div class="found-order">${sequence}</div>
      <nav>${tool('history', 'log', 'Chronik')}${tool('rules', 'book', 'Spielregeln')}${tool('menu', 'menu', 'Menü')}</nav>
      </header>${view.net ? `<div class="online-bar">${onlineBar()}</div>` : ''}</div>
      <div class="field"><aside class="panel side">
        ${corners}<div class="side-body"><div class="identity">${crest(p.id)}<div><h2>${name(p)}</h2><small>${W.races[p.race].name}${computerLabel(p)} · ${second ? 'Rückrunde' : 'Hinrunde'}</small></div></div>
        <h3>${who} ${view.draftSite ? '· Straße wählen' : 'setzen'}</h3>
        ${
          !mine
            ? muted(
                `${name(p)} ${view.net.state.roster[p.id].connected ? 'wählt den Standort.' : 'ist offline. Wir warten auf die Rückkehr.'}`,
              )
            : view.draftSite
              ? `${openingFields(view.draftSite)}<p>Wähle ein goldenes Plus für die kostenlose Straße am Dorf.</p>${btn('reselect', icon('back') + 'Anderer Standort')}`
              : `<p>Wähle einen goldenen Eckpunkt. ${second ? 'Dein zweites Dorf darf unabhängig liegen. Jedes angrenzende Produktionsfeld bringt dir einmalig 1 Einheit.' : 'Hier startet dein Held. Du erhältst je 1 Grundrohstoff und 2 Volksmana und je 1 Mana der beiden Nachbarfarben. Beide Dörfer zusammen brauchen mindestens ein Produktionsfeld.'}</p>`
        }
        ${!view.draftSite ? muted('Jeder setzt zweimal ein Dorf mit Straße. Im zweiten Durchgang kehrt sich die Reihenfolge um. Beide Gründungen sind kostenlos.') : ''}
      </div></aside>
      <section class="atlas">${Art.board(view.game, selection, view.draftSite)}${mapControls(false)}</section></div>`;
    camera.attach(view.net ? view.net.state.id : p.id);
  }
  function selectStart(key) {
    view.draftSite = key;
    render();
    if (innerWidth <= 850) app.querySelector('.atlas').scrollIntoView({ block: 'nearest' });
  }
  function render(keepDialog = false) {
    if (!keepDialog) dialog.close();
    if (view.game.win || view.game.handoff) return curtain();
    if (view.game.setup) return founding();
    document.body.className = 'play';
    const p = player(),
      scores = W.scores(view.game);
    const race = W.races[p.race];
    const actions = [
      ['move', 'move', 'Held ziehen'],
      ['road', 'road', 'Straße bauen'],
      ['build', 'build', 'Bauen'],
      ['recruit', 'shield', 'Rekrutieren'],
      ['spell', 'magic', p.effects.rune ? 'Doppelrune aktiv' : 'Zaubern'],
      ['research', 'book', 'Forschen'],
    ];
    app.innerHTML = `
      <div class="play-header"><header class="toolbar">
        ${btn('history', `<span>Runde ${view.game.round}<small>${season()}</small></span><span>${dice()}</span>`, '', 'season')}
        ${stockButton(p)}
        <nav>${overviewButton}${tool('history', 'log', 'Chronik')}${tool('rules', 'book', 'Spielregeln')}${tool('menu', 'menu', 'Menü')}</nav>
      </header>
      ${view.net ? '<div class="online-bar">' + onlineBar() + '</div>' : ''}
      </div>
      <div class="field">
        <aside class="panel side">
          ${corners}
          <div class="side-body">
          <div class="identity">${crest(p.id)}
            <div><h2>${name(p)}</h2><small>${race.name}</small></div>
            ${btn('scores', icon('crown') + scores[p.id].total + '/' + view.game.target, '', 'score', false, 'Ruhm und Rangliste')}
          </div>
          ${view.mode === 'move' ? '' : status(p)}
          ${
            view.net && !p.ap && view.mode !== 'range'
              ? endPanel()
              : view.mode
                ? instructions()
                : `
            <div class="actions main-actions">
              ${actions
                .map(([key, id, label]) => {
                  const done = used(key);
                  const hint = lack(p, key);
                  return btn(
                    key,
                    icon(done ? 'check' : id) + `<span>${label}${hint}</span>`,
                    '',
                    hint ? 'lacking' : '',
                    done,
                  );
                })
                .join('')}
            </div>
            <div class="actions turn-actions">
              ${btn('trade', icon(used('trade') ? 'check' : 'trade') + (used('trade') ? 'Gehandelt' : 'Handeln · 0 AP'), '', '', used('trade'))}
              ${btn('pass', icon('pass') + (view.net ? 'Beenden' : 'Passen'), '', 'pass')}
            </div>
          `
          }
          </div>
        </aside>
        <section class="atlas">
          ${Art.board(view.game, view.mode, view.mode === 'range' ? view.rangeOf : null)}
          ${mapControls(true)}
        </section>
      </div>
      ${dashboard(p, scores)}`;
    camera.attach(p.id);
    revealCurrentRow();
  }
  function curtain() {
    const { win, handoff } = view.game;
    const reports = (win || handoff).computers;
    document.body.className = 'between';
    const p = win ? view.game.players[win.id] : player();
    app.innerHTML = `<section class="panel curtain">
      ${corners}
      <h3>${line}${win ? win.reason : 'Runde ' + view.game.round + ' · ' + season()}${line}</h3>
      ${
        win
          ? ''
          : `<p class="result"><b>${name(view.game.players[handoff.prev])}</b> · ${esc(handoff.message)}</p>
      ${handoff.newRound ? `<p>Neue Produktion ${dice()}</p>${view.game.events.map(muted).join('')}` : ''}`
      }
      ${win?.message && view.game.players[win.prev].used.at(-1) === 'attack' ? `<p class="result">${name(view.game.players[win.prev])} · ${esc(win.message)}</p>` : ''}
      ${((win || handoff).upkeepReports || []).map((msg) => `<p class="danger">${esc(msg)}</p>`).join('')}
      ${
        reports?.length
          ? `<details class="computer-reports"><summary>Computerzüge (${reports.length} Aktionen)</summary>
        ${reports.map((r) => `<p><b>${name(view.game.players[r.id])}</b> · ${esc(r.message)}</p>`).join('')}</details>`
          : ''
      }
      ${crest(p.id)}
      <h2>${name(p)}${win ? ' gewinnt!' : ''}</h2>
      ${
        win
          ? `<p>Runde ${view.game.round} · ${win.reason === 'Militärsieg' ? W.scores(view.game)[p.id].total + ' Ruhm + ' + p.dominion + ' Herrschaftspunkte' : W.scores(view.game)[p.id].total + ' Ruhm · Ziel ' + view.game.target}</p>${standings()}${btn('lobby', icon('home') + 'Zurück zum Start', '', 'primary')}`
          : `<p>Du bist am Zug · ${p.ap} ${p.ap === 1 ? 'Aktionspunkt' : 'Aktionspunkte'}</p>
         ${btn('ready', 'Zug beginnen' + icon('arrow'), '', 'primary')}
          ${ranking(W.scores(view.game))}`
      }
      ${overviewButton}
      ${win ? btn('history', icon('log') + 'Chronik') : ''}
    </section>`;
    window.scrollTo(0, 0);
  }

  function instructions() {
    if (view.mode === 'move') return heroPanel();
    if (view.mode === 'range') {
      const other = view.game.players[view.rangeOf];
      return `<div class="instructions"><h2>Reichweite von ${name(other)}</h2>
        <p>Auf den roten Feldern kann dieser Held mit seiner nächsten Heldenaktion stehen oder angreifen.</p>
        ${btn('cancel', 'Zurück', '', 'primary')}${duelBox(other)}</div>`;
    }
    const data = {
      road: ['Straße bauen', `Wähle eine goldene Kante. Kosten · ${cost(W.roadCost)} und 1 AP.`],
      village: [
        'Dorf gründen',
        'Wähle ein goldenes Plus an deinem Straßennetz. Rote Kreuze markieren gesperrte Plätze. Halte mindestens zwei Straßen Abstand zu jeder Siedlung. Pro Kreuzung sind höchstens zwei Siedlungen erlaubt.',
      ],
      siege: ['Belagern', 'Wähle eine markierte Hauptstadt.'],
    }[view.mode];
    return `<div class="instructions"><h2>${data[0]}</h2><p>${data[1]}</p>
      ${btn('cancel', 'Abbrechen')}</div>`;
  }

  return { render, selectStart, overviewButton, openingFields };
}
