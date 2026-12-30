(() => {
  'use strict';
  const W = World;
  const { icon, item } = Art;
  const app = document.querySelector('#app'),
    dialog = document.querySelector('#dialog');
  const saveKey = 'reiche-der-alten-welt-1';
  const bonusInfo = `Je +2 Ruhm ab ${W.rankMinimum.roads} zusammenhängenden Straßen, ${W.rankMinimum.xp} Helden-EP oder ${W.rankMinimum.power} Truppenstärke ohne Boni.`;
  const towerName = (level) => 'Magierturm ' + ['–', 'I', 'II', 'III'][level];
  const seats = Array.from({ length: 6 }, (_, i) => ({
    name: 'Spieler ' + (i + 1),
    race: i % W.races.length,
    color: i,
    emblem: i,
  }));
  let count = 2,
    targetInput = String(W.target),
    soloBonuses = false,
    board = W.map(count),
    game = null,
    saved = null,
    oldSave = false,
    net = null,
    roomDraft = null,
    onlineMenu = false,
    mode = '',
    draftSite = null,
    enlarged = false,
    refreshDialog = null,
    storageWarning = false,
    noticeTimer;
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const name = (p) => esc(p.name);
  const computerLabel = (p) => (p.computer ? ' · KI ' + W.difficulties[p.computer] : '');
  const levels = (selected, prefix = '') =>
    Object.entries(W.difficulties)
      .map(
        ([key, title]) =>
          `<option value="${key}" ${selected === key ? 'selected' : ''}>${prefix}${title}</option>`,
      )
      .join('');
  const defaultName = (i, computer) => (computer ? 'Computer ' : 'Spieler ') + (i + 1);

  const player = () => game.players[game.active];
  const btn = (act, body, key = '', cls = '', disabled = false, title = '') =>
    `<button type="button" class="${cls}" data-do="${act}" data-key="${key}" ${disabled || blocked(act) ? 'disabled' : ''} ${title ? `title="${title}" aria-label="${title}"` : ''}>${body}</button>`;
  const tool = (act, id, title, show = false) =>
    btn(act, icon(id) + (show ? `<span>${title}</span>` : ''), '', 'tool', false, title);
  const corners = '<i class="corner"></i>'.repeat(4);
  const line = '<i class="flourish"></i>';
  const brand = `<div class="brand">
    <div class="crown">${line}<img src="assets/crown.svg" alt="">${line}</div>
    <h1>Reiche <small>der</small><br>Alten Welt</h1>
  </div>`;
  document.querySelector('#sea').innerHTML =
    Art.definitions() +
    `
    <svg class="route" viewBox="0 0 1440 900" preserveAspectRatio="none">
      <path d="M-20 720Q210 730 395 842T796 702M1026-20Q1113 62 1246 104T1463 296"/>
    </svg>${Art.ship}${Art.compass}`;
  function notice(text) {
    const box = document.querySelector('#notice');
    clearTimeout(noticeTimer);
    const header = net && app.querySelector('.play-header');
    box.style.top = header ? header.offsetHeight + 8 + 'px' : '';
    box.textContent = text;
    box.classList.add('visible');
    noticeTimer = setTimeout(() => box.classList.remove('visible'), 3500);
  }
  function modal(title, html, wide = false) {
    refreshDialog = null;
    dialog.className = wide ? 'panel wide' : 'panel';
    dialog.innerHTML = `${corners}<header><h2 id="modal-heading">${title}</h2>${tool('close', 'close', 'Schließen')}</header>
      <div class="contents">${html}</div>`;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.contents').scrollTop = 0;
  }
  function save() {
    if (net) {
      net.data.view = player().view || {};
      net.save();
      return;
    }
    saved = game;
    try {
      localStorage.setItem(saveKey, JSON.stringify(game));
    } catch {
      if (!storageWarning) notice('Speichern ist hier nur bis zum Neuladen möglich.');
      storageWarning = true;
    }
  }
  const resourceName = (key) => (key === 'mana' ? 'Mana' : W.goods[key] || W.schools[key] + 'mana');
  const term = (label, svg) =>
    `<span class="term" role="img" aria-label="${label}" title="${label}" tabindex="0">${svg}</span>`;
  const resourceIcon = (k) => term(resourceName(k), item(k));
  const terms = {
    ...Object.fromEntries(Object.keys(W.resources).map((k) => [resourceName(k), resourceIcon(k)])),
    Mana: resourceIcon('mana'),
    Ruhm: term('Ruhm', icon('crown')),
    Bewegung: term('Bewegung', icon('move')),
    Kampfkraft: term(
      'Kampfkraft',
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 2l-1 6-10 10-5-5L16 3zM4 10l10 10-2 2-4-4-5 5-2-2 5-5-4-4z"/></svg>',
    ),
    ...Object.fromEntries(
      ['house', 'city', 'keep'].map((sprite, i) => {
        const label = W.tier[i + 1];
        return [
          label,
          term(
            label,
            `<svg class="place-icon" viewBox="-36 -33 72 56"><use href="#${sprite}" transform="${i === 2 ? 'translate(0 16) scale(.83)' : 'scale(1.3)'}"/></svg>`,
          ),
        ];
      }),
    ),
  };
  // Only game-authored descriptions, never player names or HTML.
  const symbols = (text) =>
    text.replace(/[a-zäöüß]+/gi, (word) => (Object.hasOwn(terms, word) ? terms[word] : word));
  const manaNote = (p) =>
    W.affinities(p)
      .map((k, i) => `<span class="mana-share">${resourceIcon(k)} ${W.manaShares[i]} %</span>`)
      .join(' · ');
  const bonusLine = (race) =>
    Object.entries(W.startBonus(race))
      .map(([k, n]) => `<span>+${n} ${resourceIcon(k)}</span>`)
      .join(' ');
  const raceInfo = (race) =>
    `<span class="race-start">Start ${bonusLine(race)}</span>${symbols(race.bonus)}<br>Zauberschulen · ${W.schoolsFor(
      race.mana,
    )
      .map((k) => term(W.schools[k], item(k)))
      .join(' · ')}`;
  const release = document.createElement('time');
  release.className = 'release';
  function showRelease(date) {
    release.dateTime = date.toISOString();
    release.textContent =
      'Version ' +
      W.version +
      ' · ' +
      date.toLocaleString('de-DE', {
        timeZone: 'Europe/Berlin',
        dateStyle: 'medium',
        timeStyle: 'long',
      });
  }
  showRelease(new Date(document.querySelector('meta[name="release"]').content));
  // GitHub Pages dates the deployed file. Keep the bundled timestamp when offline.
  if (location.hostname.endsWith('.github.io')) {
    fetch(location.pathname, { method: 'HEAD' })
      .then((response) => {
        const published = Date.parse(response.headers.get('Last-Modified'));
        if (response.ok && Number.isFinite(published)) showRelease(new Date(published));
      })
      .catch(() => {});
  }
  function setup() {
    net?.close();
    net = null;
    roomDraft = null;
    game = null;
    draftSite = null;
    enlarged = false;
    const recent = Online.latest();
    const onlineResume =
      recent && !recent.outdated
        ? btn('online-resume', icon('users') + 'Wieder einsteigen · ' + esc(recent.code), '', 'resume')
        : '';
    document.body.className = 'setup';
    app.innerHTML = `<nav class="tools">${tool('rules', 'book', 'Spielregeln', true)}${document.fullscreenEnabled ? tool('fullscreen', 'full', 'Vollbild') : ''}</nav>
      <section class="lobby">
        ${brand}
        <div class="panel setup-box">
          ${corners}
          <div class="game-modes">
            <button type="button" data-do="local" aria-pressed="${!onlineMenu}">Lokal</button>
            <button type="button" data-do="online" aria-pressed="${onlineMenu}">${icon('users')} Online spielen</button>
          </div>
          ${
            onlineMenu
              ? onlineEntry()
              : `
          <div class="labelrow">Spieleranzahl <span>${icon('users')} ${count === 1 ? 'Solo' : 'Hotseat'}</span></div>
          <div class="numbers" role="group" aria-label="Spieleranzahl">
            ${[1, 2, 3, 4, 5, 6].map((n) => `<button data-do="count" data-key="${n}" aria-pressed="${n === count}">${n}</button>`).join('')}
          </div>
          <label class="labelrow goal">${icon('crown')} Ruhmpunkte zum Sieg
            <input id="target" type="number" min="1" max="${Number.MAX_SAFE_INTEGER}" required value="${esc(targetInput)}">
          </label>
          <p class="goal-info">Die Wertung erfolgt ab dem ersten Rundenende.</p>
          ${
            count === 1
              ? `<label class="solo-bonuses">
            <input id="solo-bonuses" type="checkbox" ${soloBonuses ? 'checked' : ''} aria-describedby="bonus-info">
            Rangboni aktivieren
          </label>
          <p id="bonus-info">${bonusInfo}</p>`
              : ''
          }
          <div class="seats">${seats
            .slice(0, count)
            .map(
              (s, i) => `
            <div class="seat">
              ${btn('heraldry', Art.crest(s.color, s.emblem), i, 'shield-picker', false, 'Farbe und Wappen · Spieler ' + (i + 1))}
              <label class="name-field"><input aria-label="Name Spieler ${i + 1}" maxlength="18" data-seat="${i}" value="${name(s)}" placeholder="Spieler ${i + 1}" autocomplete="off">${icon('edit')}</label>
              <label class="select-field"><select aria-label="Volk Spieler ${i + 1}" data-race="${i}" aria-describedby="race-${i}">
                ${W.races.map((r, j) => `<option value="${j}" ${s.race === j ? 'selected' : ''}>${r.name}</option>`).join('')}
              </select>${icon('down')}</label>
              ${
                i === 0
                  ? ''
                  : `<label class="controller">Spielertyp
                <select aria-label="Spielertyp Spieler ${i + 1}" data-computer="${i}">
                  <option value="">Mensch</option>${levels(s.computer, 'Computer · ')}
                </select>
              </label>`
              }
              <small class="race-info" id="race-${i}" aria-live="polite">${raceInfo(W.races[s.race])}</small>
            </div>`,
            )
            .join('')}</div>
          ${btn('start', icon('swords') + 'Partie starten', '', 'primary start')}
          ${saved ? btn('resume', saved.win ? 'Ergebnis anzeigen' : saved.setup ? 'Gründung fortsetzen' : 'Partie fortsetzen · Runde ' + saved.round, '', 'resume') : ''}
          `
          }
          ${onlineResume}
          ${(onlineMenu ? recent?.outdated : oldSave) ? '<p class="old-save">Spielstand einer anderen Version. Bitte eine neue Partie starten.</p>' : ''}
        </div>
      </section>
      <section class="world">
        ${Art.board(board)}
        ${onlineMenu ? '' : btn('shuffle', icon('shuffle') + 'Karte mischen', '', 'shuffle')}
      </section>`;
    app.querySelector('.lobby').append(release);
  }
  // Each browser keeps its own perspective, local preferences and unfinished lobby edits.
  // Game state is a projection of the last acknowledged snapshot, including on the host.
  function blocked(action) {
    if (game?.setup && ['pick', 'place'].includes(action))
      return !!net && (net.state.id !== game.active || !!net.data.pending);
    if (
      !net ||
      !game ||
      ![
        'pass',
        'trade',
        'road',
        'build',
        'building',
        'tower',
        'village',
        'upgrade',
        'attack',
        'move',
        'recruit',
        'spell',
        'aim',
        'siege',
        'research',
        'pick',
      ].includes(action)
    )
      return false;
    return player().done || !player().ap;
  }
  function onlineEntry() {
    return `<div class="online-entry">
      <h2>${line}Onlinepartie${line}</h2>
      <label class="labelrow goal">${icon('crown')} Ruhmpunkte zum Sieg
        <input id="target" type="number" min="1" max="${Number.MAX_SAFE_INTEGER}" required value="${esc(targetInput)}">
      </label>
      ${btn('online-create', icon('swords') + 'Raum eröffnen', '', 'primary')}
      <p class="muted">2 bis 6 Spieler ziehen gleichzeitig. Als Host bleibst du während der Partie verbunden.</p>
      <h3>Mit Code beitreten</h3>
      <div class="code-entry">
        <input id="join-code" maxlength="4" inputmode="numeric" pattern="[0-9]{4}" required placeholder="0000" aria-label="Vierstelliger Raumcode" autocomplete="off">
        ${btn('online-join', 'Beitreten ' + icon('arrow'))}
      </div>
      <small>WebRTC über PeerJS. Teile den Code nur mit Mitspielern und verwende einen Spitznamen.</small>
    </div>`;
  }
  function openRoom(options) {
    net?.close();
    dialog.close();
    mode = '';
    roomDraft = null;
    game = null;
    onlineMenu = true;
    net = new Online(options, onlineState, onlineStatus);
    roomScreen();
    net.start();
  }
  function connectionText() {
    if (net.statusText) return net.statusText;
    if (net.data.pending) return 'Bestätigung vom Host ausstehend …';
    if (net.storageWarning) return 'Speichern nicht möglich. Bitte diesen Tab geöffnet lassen.';
    return '';
  }
  function onlineStatus() {
    if (!game) return roomScreen();
    const bar = app.querySelector('.online-bar');
    if (bar) bar.innerHTML = onlineBar();
  }
  const crest = (id) => {
    const seat = game?.players[id] ?? net?.state?.roster?.[id] ?? seats[id];
    return Art.crest(seat.color, seat.emblem);
  };
  const colorNames = ['Rot', 'Blau', 'Grün', 'Violett', 'Orange', 'Türkis'];
  const motifNames = ['Löwe', 'Adler', 'Lilie', 'Stern', 'Widder', 'Sonne'];
  function heraldry(seat, id) {
    const choices = (field, names) =>
      names
        .map((label, i) => {
          const locked =
            field === 'color' && net?.state.roster.some((m, j) => j !== id && m.ready && m.color === i);
          const shield = field === 'color' ? Art.crest(i, seat.emblem) : Art.crest(seat.color, i);
          return `<button type="button" data-choice="${field}" value="${i}" aria-pressed="${seat[field] === i}" title="${label}" aria-label="${label}" ${locked ? 'disabled' : ''}>${shield}</button>`;
        })
        .join('');
    return `<section class="heraldry"><strong>Spielerfarbe</strong><div>${choices('color', colorNames)}</div>
      <strong>Schildmotiv</strong><div>${choices('emblem', motifNames)}</div></section>`;
  }
  function bindHeraldry() {
    dialog.querySelector('.heraldry').onclick = (e) => {
      const choice = e.target.closest('[data-choice]');
      if (!choice || choice.disabled) return;
      const root = choice.closest('.heraldry');
      for (const b of choice.parentElement.children) b.setAttribute('aria-pressed', String(b === choice));
      const { color, emblem } = readHeraldry();
      for (const b of root.querySelectorAll('button'))
        b.innerHTML = b.dataset.choice === 'color' ? Art.crest(+b.value, emblem) : Art.crest(color, +b.value);
    };
  }
  function readHeraldry() {
    return Object.fromEntries(
      [...dialog.querySelectorAll('.heraldry [aria-pressed=true]')].map((b) => [b.dataset.choice, +b.value]),
    );
  }
  function computerDialog(key) {
    const { roster } = net.state;
    const member = key === '' ? null : roster[Number(key)];
    const race = member?.race ?? roster.length % W.races.length;
    modal(
      member ? name(member) : 'Computerspieler',
      `
      <div class="computer-settings">
        <label>Spielstärke<select id="computer-level">${levels(member?.computer || 'medium')}</select></label>
        <label>Volk<select id="computer-race">${W.races
          .map((r, j) => `<option value="${j}" ${j === race ? 'selected' : ''}>${r.name}</option>`)
          .join('')}</select></label>
        ${heraldry(member ?? { color: Art.colors.findIndex((_, c) => !roster.some((m) => m.color === c)), emblem: roster.length }, member ? Number(key) : -1)}
        <small id="computer-bonus">${raceInfo(W.races[race])}</small>
        ${btn('online-computer-save', member ? 'Änderungen übernehmen' : 'Computer hinzufügen', key, 'primary')}
        ${member ? btn('online-remove', 'Computer entfernen', key) : ''}
      </div>`,
    );
    bindHeraldry();
    dialog.querySelector('#computer-race').onchange = (e) => {
      dialog.querySelector('#computer-bonus').innerHTML = raceInfo(W.races[Number(e.target.value)]);
    };
  }
  function roomScreen() {
    document.body.className = 'online-room';
    const state = net.state;
    const message = connectionText();
    if (!state) {
      app.innerHTML = `<section class="panel setup-box connecting">${corners}<h2>${net.host ? 'Raum eröffnen' : 'Raum ' + net.data.code}</h2>
      <p role="status">${esc(message || 'Verbindung wird aufgebaut …')}</p>
      ${btn('online-back', 'Zurück zum Start', '', 'resume')}</section>`;
      return;
    }
    const { roster, id, code, target } = state;
    const me = roster[id];
    if (!roomDraft || me.ready)
      roomDraft = { name: me.name, race: me.race, color: me.color, emblem: me.emblem };
    if (roster.some((m, j) => j !== id && m.ready && roomDraft.color === m.color)) roomDraft.color = me.color;
    const ready = roster.filter((m) => m.ready && m.connected).length;
    const busy = !!net.data.pending || net.stopped;
    const locked = me.ready || busy;
    const focus = document.activeElement?.id;
    const pos = document.activeElement?.selectionStart;
    app.innerHTML = `<div class="room-wrap">
      <header class="room-title">
        <div><h2>Onlinepartie</h2><small>${target} ${terms.Ruhm} zum Sieg · Version ${W.version}</small></div>
        <div class="room-code">Raumcode <strong>${code}</strong></div>
      </header>
      <div class="room-columns">
        <section class="panel setup-box room-profile">${corners}
          <h2>${btn('heraldry', Art.crest(roomDraft.color, roomDraft.emblem), id, 'shield-picker', locked, 'Farbe und Wappen')} Dein Reich</h2>
          <label>Dein Name<input id="online-name" maxlength="18" required autocomplete="off" value="${esc(roomDraft.name)}" ${locked ? 'disabled' : ''}></label>
          <label>Dein Volk<select id="online-race" ${locked ? 'disabled' : ''}>${W.races
            .map(
              (r, j) => `<option value="${j}" ${j === roomDraft.race ? 'selected' : ''}>${r.name}</option>`,
            )
            .join('')}</select></label>
          <small id="online-race-info">${raceInfo(W.races[roomDraft.race])}</small>
          ${btn('online-ready', me.ready ? 'Auswahl ändern' : icon('check') + 'Bereit', '', me.ready ? '' : 'primary', busy)}
        </section>
        <section class="panel setup-box room-seats">${corners}
          <h2>${icon('users')} ${ready} von ${roster.length} bereit</h2>
          ${roster
            .map(
              (m, i) => `<div class="room-seat">${crest(i)}
            <div>${name(m)}${i === id ? ' (du)' : ''}<small>${i === 0 ? 'Host · ' : ''}${m.ready ? W.races[m.race].name : 'Wählt ein Volk'}${computerLabel(m)}</small></div>
            ${
              m.computer && net.host
                ? btn('online-computer', icon('edit') + 'Ändern', i, '', busy)
                : !m.connected && net.host
                  ? btn('online-remove', 'Entfernen', i, '', busy)
                  : `<span class="${!m.connected ? 'short' : m.ready ? 'good' : 'muted'}">${!m.connected ? 'Offline' : m.ready ? 'Bereit' : 'Offen'}</span>`
            }</div>`,
            )
            .join('')}
          ${net.host && roster.length < 6 ? btn('online-computer', '+ Computer hinzufügen', '', 'add-computer', busy) : ''}
          <small>${net.host ? 'Teile den Code mit deinen Mitspielern. Sobald alle bereit sind, kannst du starten.' : 'Der Host startet die Partie, wenn alle bereit sind.'}</small>
          ${net.host ? btn('online-start', icon('swords') + 'Partie starten', '', 'primary', busy || roster.length < 2 || ready !== roster.length) : ''}
        </section>
      </div>
      <footer>${btn('online-back', 'Zurück zum Start')}<span role="status">${esc(message)}</span></footer>
    </div>`;
    if (focus === 'online-name' || focus === 'online-race') {
      const field = document.getElementById(focus);
      field.focus({ preventScroll: true });
      if (pos != null) field.setSelectionRange(pos, pos);
    }
  }
  function onlineBar() {
    const waiting = game.players.filter((p) => !p.done);
    const { roster, code, offers } = net.state;
    const open = waiting.map((p) => name(p) + (roster[p.id].connected ? '' : ' (offline)')).join(', ');
    return `${btn('online-roster', icon('users') + 'Raum ' + code)}
      <strong aria-live="polite">${roster.length - waiting.length}/${roster.length} fertig</strong>
      <span class="open-turns" title="${open}">Noch am Zug · ${open}</span>
      ${offers.length ? btn('online-offers', 'Handel (' + offers.length + ')', '', 'trade-alert') : ''}
      <span role="status">${esc(connectionText())}</span>`;
  }
  function endPanel() {
    return `<div class="end-panel"><h3>${icon('check')} Runde beendet</h3>
      <p>Noch am Zug · ${game.players
        .filter((o) => !o.done)
        .map(name)
        .join(', ')}</p>
      <small>Du kannst die Karte und die Chronik weiter ansehen. Die nächste Runde startet automatisch.</small>
      ${btn('history', icon('log') + 'Chronik')}</div>`;
  }
  function onlineState(state, result) {
    if (!state.game) {
      roomScreen();
      if (result?.error) notice(result.error);
      return;
    }
    const oldRound = game?.round;
    const preserve =
      oldRound === state.game.round &&
      game?.setup?.step === state.game.setup?.step &&
      !result &&
      !state.game.win;
    if (!preserve) draftSite = null;
    const scroll = preserve && app.querySelector('.field')?.scrollTop;
    game = state.game;
    if (!game.setup) game.active = state.id;
    game.players[state.id].view = net.data.view;
    if (!preserve) mode = '';
    render(preserve);
    if (scroll) app.querySelector('.field').scrollTop = scroll;
    if (preserve && dialog.open && refreshDialog) {
      const area = dialog.querySelector('.contents');
      const { scrollTop, scrollLeft } = area;
      refreshDialog();
      dialog.querySelector('.contents').scrollTo(scrollLeft, scrollTop);
    }
    if (game.win) return;
    if (result?.error) {
      modal(
        'Aktion nicht möglich',
        `<p>${esc(result.error)}</p>${btn('close', 'Verstanden', '', 'primary')}`,
      );
    } else if (result?.attack) {
      modal('Kampfbericht', '<p>' + esc(result.message) + '</p>' + btn('close', 'Weiter', '', 'primary'));
    } else if (oldRound && oldRound !== game.round) {
      notice('Runde ' + game.round + ' beginnt. Die neuen Erträge stehen im Minilog.');
    } else if (result?.message && !game.setup) notice(result.message);
  }
  function sendOnline(action) {
    if (!net.request(action)) {
      if (dialog.open) dialog.close();
      notice(connectionText() || 'Bitte warte auf die Verbindung zum Host.');
    }
  }
  function showRoster() {
    modal(
      'Raum ' + net.state.code,
      stack(
        game.players
          .map((p, i) =>
            row(
              name(p) + (i === 0 ? ' · Host' : ''),
              (p.computer
                ? 'KI ' + W.difficulties[p.computer]
                : net.state.roster[i].connected
                  ? 'Verbunden'
                  : 'Offline') +
                ' · ' +
                (game.setup
                  ? W.towns(game, p).length + ' von 2 Dörfern'
                  : p.done
                    ? 'Runde beendet'
                    : p.ap + ' AP'),
            ),
          )
          .join(''),
      ) +
        muted(
          game.setup
            ? name(player()) + ' setzt gerade ein Dorf mit Straße.'
            : 'Alle ziehen gleichzeitig. Die nächste Runde beginnt, wenn alle fertig sind.',
        ),
    );
    refreshDialog = showRoster;
  }
  function showOffers() {
    modal(
      'Handelsangebote',
      net.state.offers
        .map((o) => {
          const mine = o.from === game.active;
          const { give, take, amount: quantity, receive } = o.cmd;
          const giveText = quantity + ' ' + W.goods[give],
            takeText = receive + ' ' + W.goods[take];
          return stack(
            row(
              'Handel mit ' + name(game.players[mine ? o.to : o.from]),
              'Du gibst ' +
                (mine ? giveText : takeText) +
                ' und erhältst ' +
                (mine ? takeText : giveText) +
                '.',
            ) +
              (mine ? '' : btn('online-accept', 'Annehmen', o.id, 'primary')) +
              btn('online-decline', mine ? 'Zurückziehen' : 'Ablehnen', o.id),
          );
        })
        .join('') || muted('Keine offenen Angebote.'),
    );
    refreshDialog = showOffers;
  }
  function confirmReplacement(options, label) {
    const latest = Online.latest();
    if (!latest || latest.outdated || latest.room?.game?.win || latest.code === options.join)
      return openRoom(options);
    modal(
      'Onlinepartie wechseln',
      `<p>Dein gespeicherter Zugang zu Raum ${esc(latest.code)} wird ersetzt.${latest.room ? ' Als Host verlierst du damit auch den gespeicherten Spielstand.' : ''}</p>
      ${btn('online-replace', label, esc(JSON.stringify(options)), 'primary')}${btn('close', 'Abbrechen')}`,
    );
  }
  function onlineClick(act, key) {
    switch (act) {
      case 'online-create': {
        const input = app.querySelector('#target');
        if (!input.reportValidity()) break;
        confirmReplacement({ target: input.valueAsNumber }, 'Neuen Raum eröffnen');
        break;
      }
      case 'online-replace':
        openRoom(JSON.parse(key));
        break;
      case 'online-join': {
        const input = app.querySelector('#join-code');
        if (!input.reportValidity()) break;
        const resume = Online.latest();
        if (resume?.code === input.value && !resume.room) openRoom({ resume });
        else confirmReplacement({ join: input.value }, 'Raum beitreten');
        break;
      }
      case 'online-resume': {
        const resume = Online.latest();
        if (resume && !resume.outdated) openRoom({ resume });
        break;
      }
      case 'online-back':
        setup();
        break;
      case 'online-ready': {
        const input = app.querySelector('#online-name');
        if (!input.reportValidity()) break;
        if (!input.value.trim() || /[<>"]/.test(input.value)) {
          notice('Wähle einen Namen ohne spitze Klammern oder doppelte Anführungszeichen.');
          break;
        }
        sendOnline({ kind: 'ready', ...roomDraft, ready: !net.state.roster[net.state.id].ready });
        break;
      }
      case 'online-computer':
        computerDialog(key);
        break;
      case 'online-computer-save': {
        const computer = dialog.querySelector('#computer-level').value;
        const race = Number(dialog.querySelector('#computer-race').value);
        dialog.close();
        sendOnline({
          kind: 'computer',
          id: key === '' ? null : Number(key),
          computer,
          race,
          ...readHeraldry(),
        });
        break;
      }
      case 'online-remove':
        dialog.close();
        sendOnline({ kind: 'remove', id: Number(key) });
        break;
      case 'online-start':
        sendOnline({ kind: 'start' });
        break;
      case 'online-roster':
        showRoster();
        break;
      case 'online-offers':
        showOffers();
        break;
      case 'online-accept':
      case 'online-decline':
        sendOnline({ kind: 'answer', offer: key, accept: act === 'online-accept' });
        break;
    }
  }
  function start() {
    oldSave = false;
    game = W.create(
      seats.slice(0, count).map((s, i) => ({ ...s, name: s.name.trim() || defaultName(i, s.computer) })),
      board,
      Number(targetInput),
      soloBonuses,
    );
    board = W.map(count);
    Computer.localTurns(game);
    save();
    render();
  }
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && net) {
      const resume = Online.latest();
      if (resume && !resume.outdated) openRoom({ resume });
      else setup();
    }
  });
  app.addEventListener('input', (e) => {
    const d = e.target.dataset;
    if (e.target.id === 'solo-bonuses') soloBonuses = e.target.checked;
    if (e.target.id === 'target') targetInput = e.target.value;
    if (roomDraft && e.target.id === 'online-name') roomDraft.name = e.target.value;
    if (roomDraft && e.target.id === 'online-race') {
      roomDraft.race = Number(e.target.value);
      app.querySelector('#online-race-info').innerHTML = raceInfo(W.races[roomDraft.race]);
    }
    if (d.seat !== undefined) seats[d.seat].name = e.target.value;
    if (d.computer !== undefined) {
      const i = Number(d.computer),
        seat = seats[i],
        level = e.target.value;
      if (!seat.name.trim() || seat.name === defaultName(i, seat.computer)) {
        seat.name = defaultName(i, level);
        app.querySelector(`[data-seat="${i}"]`).value = seat.name;
      }
      seat.computer = level;
    }
    if (d.race !== undefined) {
      seats[d.race].race = Number(e.target.value);
      const race = W.races[e.target.value];
      document.getElementById('race-' + d.race).innerHTML = raceInfo(race);
    }
  });
  app.addEventListener('focusin', (e) => {
    if (e.target.hasAttribute('data-seat')) e.target.select();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && draftSite && !dialog.open) selectStart(null);
    if (e.key === 'Escape' && mode && !dialog.open) setMode('');
    if ((e.key === ' ' || e.key === 'Enter') && e.target.matches('g.hit')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-do]');
    if (!el || el.disabled) return;
    const { do: act, key } = el.dataset;
    if (blocked(act)) return;
    if (act.startsWith('online-')) return onlineClick(act, key);
    switch (act) {
      case 'heraldry': {
        const seat = net ? roomDraft : seats[+key];
        modal(
          'Farbe und Wappen',
          heraldry(seat, +key) +
            muted(net ? 'Bereite Spieler behalten ihre Farbe.' : 'Schon vergebene Farben werden getauscht.') +
            btn('apply-shield', 'Übernehmen', key, 'primary'),
        );
        bindHeraldry();
        break;
      }
      case 'apply-shield': {
        const choice = readHeraldry();
        dialog.close();
        if (net) {
          Object.assign(roomDraft, choice);
          roomScreen();
        } else {
          const seat = seats[+key];
          const other = seats.find((s) => s.color === choice.color);
          other.color = seat.color;
          Object.assign(seat, choice);
          setup();
        }
        break;
      }
      case 'local':
      case 'online':
        onlineMenu = act === 'online';
        setup();
        break;
      case 'fullscreen':
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        ).catch(() => notice('Vollbild ist hier nicht verfügbar.'));
        break;
      case 'count':
        if (count !== +key) {
          count = +key;
          board = W.map(count);
          setup();
        }
        break;
      case 'shuffle':
        board = W.map(count);
        document.querySelector('.world .map').outerHTML = Art.board(board);
        break;
      case 'start':
        if (!document.querySelector('#target').reportValidity()) break;
        if (saved && !saved.win)
          modal(
            'Neue Partie',
            `<p>Die gespeicherte Partie aus Runde ${saved.round} wird ersetzt.</p>${btn('replace', 'Neue Partie starten', '', 'primary')}`,
          );
        else start();
        break;
      case 'replace':
        dialog.close();
        start();
        break;
      case 'resume':
        game = W.restore(saved);
        if (!game.win && player().computer) {
          Computer.localTurns(game);
          save();
        }
        render();
        break;
      case 'close':
        dialog.close();
        break;
      case 'rules':
        rules();
        break;
      default:
        handle(act, key);
    }
  });
  try {
    const data = JSON.parse(localStorage.getItem(saveKey));
    if (data && data.version !== W.version) oldSave = true;
    else if (data?.players && !data.online) saved = W.restore(data);
  } catch {
    /* Private browsing can disable storage. */
  }

  const season = () => ['Frühling', 'Sommer', 'Herbst', 'Winter'][(game.round - 1) % 4];
  const amount = (key, n, excess) =>
    `<span class="amount${excess ? ' excess' : ''}" title="${resourceName(key)}${excess ? ' · ' + excess + ' über dem Lagerlimit nach Versorgung' : ''}" aria-label="${n} ${resourceName(key)}">${item(key)}${n}</span>`;
  const cost = (items, bag = player().bag) =>
    Object.entries(items)
      .filter(([, n]) => n)
      .map(([k, n]) => `<span class="${bag[k] < n ? 'short' : ''}">${amount(k, n)}</span>`)
      .join(' ');
  const command = (cmd, body, disabled = false, cls = 'primary') =>
    btn(
      'cmd',
      body,
      esc(JSON.stringify(net ? { ...cmd, intent: Room.intent(game, cmd) } : cmd)),
      cls,
      disabled || blocked(cmd.type) || used(W.actionType(game, cmd)),
    );
  const stack = (html) => `<div class="stack">${html}</div>`;
  const row = (heading, detail, action = '') =>
    `<div class="row"><div><strong>${heading}</strong><small>${detail}</small></div>${action}</div>`;
  const muted = (text) => `<p class="muted">${text}</p>`;
  const balance = (resources = W.resources) =>
    `<div class="balance">${Object.keys(resources)
      .map((k) => amount(k, player().bag[k]))
      .join('')}</div>`;
  function stockButton(p) {
    const cap = W.capacity(game, p);
    const excess = W.surplus(game, p);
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
  const dice = () =>
    game.rolls.map((n) => `<b class="die">${n}</b>`).join('') || '<small class="gold">Startvorrat</small>';
  const buffs = ({ effects: e }) =>
    [
      e.barrier && 'Barriere',
      e.boost && 'Stärke +' + e.boost,
      e.shield && 'Schutz +' + e.shield,
      e.speed && 'Windlauf +' + e.speed,
    ].filter(Boolean);
  const debuffs = ({ effects: e, moralePenalty }) =>
    [
      moralePenalty && W.moraleText(moralePenalty),
      e.roots && 'Wurzeln',
      e.curse && 'Fluch −' + e.curse,
    ].filter(Boolean);

  const effects = (p) => [...buffs(p), ...debuffs(p)].join(' · ');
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
  const used = (type) => W.actionUsed(player(), type);
  function points(score) {
    return Object.entries(score.parts)
      .filter(([, n]) => n)
      .map(([k, n]) => k + ' +' + n)
      .join(' · ');
  }
  function ranking(scores) {
    return `<div class="ranking" style="--cols:${Math.min(3, game.players.length)}">${game.players
      .map((o) =>
        btn(
          'scores',
          `<span>${crest(o.id)}${name(o)} <b>${icon('crown')}${scores[o.id].total} / ${game.target}</b></span>
      <small>${o.dominion ? '+' + o.dominion + ' Herrschaftspunkte · ' : ''}${points(scores[o.id])}</small>`,
          '',
          o === player() ? 'current' : '',
        ),
      )
      .join('')}</div>`;
  }
  function upkeepAmounts(p) {
    const { gold, food } = W.upkeep(p);
    return amount('gold', gold) + ' ' + amount('food', food);
  }
  function payWarning(p) {
    const { missingGold, gold, penalty } = W.upkeepStatus(p);
    return missingGold
      ? `<p class="short">Fehlender Sold ${missingGold} von ${gold} Gold · Nächste Runde ${W.moraleText(penalty)}</p>`
      : '';
  }
  function foodWarning(p) {
    const missing = W.shortage(p);
    return missing
      ? `<p class="danger" role="alert">Nahrungsdefizit von ${missing}. Am Rundenende droht der Verlust von ${missing} ${missing === 1 ? 'Einheit' : 'Einheiten'}.</p>`
      : '';
  }
  function status(p) {
    const race = W.races[p.race];
    const action = p.used
      .map((type) => actionNames[type])
      .filter(Boolean)
      .join(' · ');
    return `<div class="ap">Aktionen <span>${[1, 2].map((n) => `<i class="${p.ap >= n ? 'on' : ''}"></i>`).join('')}</span><b>${p.ap} / 2</b></div>
      ${action ? `<p class="used">Genutzt · ${action}</p>` : ''}
      ${btn(
        'profile',
        `<span>${race.hero} · Stufe ${W.level(p)}<small>${W.size(p)} ${W.size(p) === 1 ? 'Einheit' : 'Einheiten'} · ${p.xp} EP</small><small>${powerSplit(p)}</small></span>
      <span class="stat" title="Kampfkraft">${terms.Kampfkraft}${W.strength(p)}</span><span class="stat" title="Bewegung">${icon('move')}${p.effects.roots ? 0 : W.speed(p)}</span>`,
        p.id,
        'profile',
      )}
      <div class="supply">Unterhalt ${upkeepAmounts(p)}</div>
      ${foodWarning(p)}${payWarning(p)}${effects(p) ? muted(effects(p)) : ''}`;
  }
  function openingFields(key) {
    const tiles = game.vertices[key].cells.map((i) => game.cells[i]);
    const bonus = player().home ? W.startTypes(game, key) : [];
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
    const { order, step } = game.setup,
      p = player(),
      mine = !net || net.state.id === p.id;
    const second = step >= game.players.length;
    const who = second ? 'Zweites Dorf' : 'Hauptstadt';
    const selection = mine ? (draftSite ? 'startRoad' : 'startSite') : 'watch';
    const sequence = order
      .map(
        (id, i) =>
          `<span class="${i === step ? 'present' : i < step ? 'placed' : ''}" title="${name(game.players[id])}" aria-label="${name(game.players[id])}">${crest(id)}${i < step ? icon('check') : ''}</span>`,
      )
      .join('');
    app.innerHTML = `<div class="play-header"><header class="toolbar">
      <strong>Gründung · ${step + 1}/${order.length}</strong>
      <div class="found-order">${sequence}</div>
      <nav>${tool('history', 'log', 'Chronik')}${tool('rules', 'book', 'Spielregeln')}${tool('menu', 'menu', 'Menü')}</nav>
      </header>${net ? `<div class="online-bar">${btn('online-roster', icon('users') + 'Raum ' + net.state.code)} <strong>${name(game.players[net.state.id])}</strong> <span>${esc(connectionText())}</span></div>` : ''}</div>
      <div class="field"><aside class="panel side">
        ${corners}<div class="identity">${crest(p.id)}<div><h2>${name(p)}</h2><small>${W.races[p.race].name}${computerLabel(p)} · ${second ? 'Rückrunde' : 'Hinrunde'}</small></div></div>
        <h3>${who} ${draftSite ? '· Straße wählen' : 'setzen'}</h3>
        ${
          !mine
            ? muted(
                `${name(p)} ${net.state.roster[p.id].connected ? 'wählt den Standort.' : 'ist offline. Wir warten auf die Rückkehr.'}`,
              )
            : draftSite
              ? `${openingFields(draftSite)}<p>Wähle ein goldenes Plus für die kostenlose Straße am Dorf.</p>${btn('reselect', icon('back') + 'Anderer Standort')}`
              : `<p>Wähle einen goldenen Eckpunkt. ${second ? 'Dein zweites Dorf darf unabhängig liegen. Jedes angrenzende Produktionsfeld bringt dir einmalig 1 Einheit.' : 'Hier startet dein Held. Du erhältst je 1 Grundrohstoff und 2 Volksmana und je 1 Mana der beiden Nachbarfarben. Beide Dörfer zusammen brauchen mindestens ein Produktionsfeld.'}</p>`
        }
        ${!draftSite ? muted('Jeder setzt zweimal ein Dorf mit Straße. Im zweiten Durchgang kehrt sich die Reihenfolge um. Beide Gründungen sind kostenlos.') : ''}
        ${btn('zoom', enlarged ? 'Ganze Karte' : 'Karte vergrößern')}
      </aside>
      <section class="atlas${enlarged ? ' enlarged' : ''}">${Art.board(game, selection, draftSite)}</section></div>`;
  }
  function selectStart(key) {
    const area = app.querySelector('.atlas'),
      left = area.scrollLeft,
      top = area.scrollTop;
    draftSite = key;
    render();
    app.querySelector('.atlas').scrollTo(left, top);
    if (innerWidth <= 850) app.querySelector('.atlas').scrollIntoView({ block: 'nearest' });
  }
  function render(keepDialog = false) {
    if (!keepDialog) dialog.close();
    if (game.win || game.handoff) return curtain();
    if (game.setup) return founding();
    document.body.className = 'play';
    const p = player(),
      scores = W.scores(game);
    const race = W.races[p.race];
    const actions = [
      ['move', 'move', 'Held ziehen'],
      ['road', 'road', 'Straße bauen'],
      ['build', 'build', 'Bauen'],
      ['recruit', 'shield', 'Rekrutieren'],
      ['spell', 'magic', 'Zaubern'],
      ['research', 'book', 'Forschen'],
    ];
    app.innerHTML = `
      <div class="play-header"><header class="toolbar">
        ${btn('history', `<span>Runde ${game.round}<small>${season()}</small></span><span>${dice()}</span>`, '', 'season')}
        ${stockButton(p)}
        <nav>${overviewButton}${tool('history', 'log', 'Chronik')}${tool('rules', 'book', 'Spielregeln')}${tool('menu', 'menu', 'Menü')}</nav>
      </header>
      ${net ? '<div class="online-bar">' + onlineBar() + '</div>' : ''}
      </div>
      <div class="field">
        <aside class="panel side">
          ${corners}
          <div class="identity">${crest(p.id)}
            <div><h2>${name(p)}</h2><small>${race.name}</small></div>
            ${btn('scores', icon('crown') + scores[p.id].total + '/' + game.target, '', 'score', false, 'Ruhm und Rangliste')}
          </div>
          ${mode === 'move' ? '' : status(p)}
          ${
            net && !p.ap
              ? endPanel()
              : mode
                ? instructions()
                : `
            <h3>${line}Kostenlos${line}</h3>
            <div class="actions">
              ${btn('trade', icon(used('trade') ? 'check' : 'trade') + (used('trade') ? 'Gehandelt' : 'Handeln'), '', '', used('trade'))}
            </div>
            <h3>${line}1 Aktionspunkt${line}</h3>
            <div class="actions main-actions">
              ${actions
                .map(([key, id, label]) => {
                  const done = used(key);
                  const reason = key === 'move' && p.effects.roots ? 'Held ist verwurzelt.' : '';
                  return btn(
                    key,
                    icon(done ? 'check' : id) + label,
                    '',
                    '',
                    done || reason,
                    !done && reason ? label + ' · ' + reason : '',
                  );
                })
                .join('')}
            </div>
            ${btn('pass', icon('pass') + (net ? 'Runde beenden' : 'Runde passen'), '', 'pass')}
          `
          }
        </aside>
        <section class="atlas">
          ${Art.board(game, mode)}
        </section>
      </div>
      ${dashboard(p, scores)}`;
    revealCurrentRow();
  }
  function curtain() {
    const { win, handoff } = game;
    const reports = (win || handoff).computers;
    document.body.className = 'between';
    const p = win ? game.players[win.id] : player();
    app.innerHTML = `<section class="panel curtain">
      ${corners}
      <h3>${line}${win ? win.reason : 'Runde ' + game.round + ' · ' + season()}${line}</h3>
      ${
        win
          ? ''
          : `<p class="result"><b>${name(game.players[handoff.prev])}</b> · ${esc(handoff.message)}</p>
      ${handoff.newRound ? `<p>Neue Produktion ${dice()}</p>${game.events.map(muted).join('')}` : ''}`
      }
      ${win?.message && game.players[win.prev].used.at(-1) === 'attack' ? `<p class="result">${name(game.players[win.prev])} · ${esc(win.message)}</p>` : ''}
      ${((win || handoff).upkeepReports || []).map((msg) => `<p class="danger">${esc(msg)}</p>`).join('')}
      ${
        reports?.length
          ? `<details class="computer-reports"><summary>Computerzüge (${reports.length} Aktionen)</summary>
        ${reports.map((r) => `<p><b>${name(game.players[r.id])}</b> · ${esc(r.message)}</p>`).join('')}</details>`
          : ''
      }
      ${crest(p.id)}
      <h2>${name(p)}${win ? ' gewinnt!' : ''}</h2>
      ${
        win
          ? `<p>Runde ${game.round} · ${win.reason === 'Militärsieg' ? W.scores(game)[p.id].total + ' Ruhm + ' + p.dominion + ' Herrschaftspunkte' : W.scores(game)[p.id].total + ' Ruhm · Ziel ' + game.target}</p>${standings()}${btn('lobby', icon('home') + 'Zurück zum Start', '', 'primary')}`
          : `<p>Du bist am Zug · ${p.ap} ${p.ap === 1 ? 'Aktionspunkt' : 'Aktionspunkte'}</p>
         ${btn('ready', 'Zug beginnen' + icon('arrow'), '', 'primary')}
          ${ranking(W.scores(game))}`
      }
      ${overviewButton}
    </section>`;
    window.scrollTo(0, 0);
  }
  function submit(cmd, confirmed = false) {
    let message;
    try {
      if (net && cmd.intent !== Room.intent(game, cmd))
        throw new Error('Das Ziel hat sich geändert. Bitte wähle es erneut.');
      if (!confirmed) {
        const risks = W.foodRisks(game, cmd);
        if (risks.length) {
          modal(
            'Nahrung knapp',
            risks.map((o) => '<strong>' + name(o) + '</strong>' + foodWarning(o)).join('') +
              btn('confirm', 'Trotzdem ausführen', esc(JSON.stringify(cmd)), 'primary') +
              btn('close', 'Abbrechen'),
          );
          return;
        }
      }
      if (net) {
        sendOnline({ kind: 'act', cmd });
        return;
      }
      message = W.act(game, cmd);
      Computer.localTurns(game);
    } catch (error) {
      if (dialog.open) {
        let msg = dialog.querySelector('.error');
        if (!msg) {
          msg = document.createElement('p');
          msg.className = 'error';
          dialog.querySelector('header').after(msg);
        }
        msg.textContent = error.message;
      } else notice(error.message);
      return;
    }
    mode = '';
    draftSite = null;
    document.querySelector('#notice').classList.remove('visible');
    save();
    render();
    if (cmd.type === 'place') {
      if (!game.setup && !game.handoff) notice('Die Gründung ist abgeschlossen. Runde 1 beginnt.');
      return;
    }
    if (cmd.type === 'trade') {
      const p = player();
      const keys = new Set((cmd.exchanges || [cmd]).flatMap(({ give, take }) => [give, take]));
      modal(
        'Handel abgeschlossen',
        `<p>${esc(message)}</p>` +
          row(
            'Dein neuer Bestand',
            [...keys].map((k) => amount(k, p.bag[k]) + ' ' + W.goods[k]).join(' · '),
          ) +
          btn('close', 'Fertig', '', 'primary'),
      );
    } else if (!game.handoff && !game.win) {
      if (player().used.at(-1) === 'attack')
        modal('Kampfbericht', '<p>' + esc(message) + '</p>' + btn('close', 'Weiter', '', 'primary'));
      else notice(message);
    }
  }
  function setMode(next) {
    mode = next;
    render();
    if (mode && innerWidth <= 850) document.querySelector('.atlas').scrollIntoView({ block: 'nearest' });
  }
  function instructions() {
    if (mode === 'move') return heroPanel();
    const data = {
      road: ['Straße bauen', `Wähle eine goldene Kante. Kosten · ${cost(W.roadCost)} und 1 AP.`],
      village: [
        'Dorf gründen',
        'Wähle ein goldenes Plus an deinem Straßennetz. Rote Kreuze markieren gesperrte Plätze. Halte mindestens zwei Straßen Abstand zu jeder Siedlung. Pro Kreuzung sind höchstens zwei Siedlungen erlaubt.',
      ],
      siege: ['Belagern', 'Wähle eine markierte Hauptstadt.'],
    }[mode];
    return `<div class="instructions"><h2>${data[0]}</h2><p>${data[1]}</p>
      ${btn('cancel', 'Abbrechen')}</div>`;
  }
  // Both the compact panel and the full comparison use the same live values.
  const columns = [
    ['score', 'Ruhmpunkte', terms.Ruhm, (p, t, score) => score.total],
    ['dominion', 'Herrschaftspunkte', 'Herrschaft', (p) => p.dominion],
    ['level', 'Heldenstufe', 'Stufe', W.level],
    ['power', 'Armeestärke', terms.Kampfkraft, W.strength],
    ['army', 'Truppen', 'Heer', W.size],
    ['upkeep', 'Unterhalt in Gold und Nahrung', 'Unterhalt', upkeepAmounts],
    ['roads', 'Straßen', 'Straßen', (p) => W.roadCount(game, p)],
    ['longest', 'Längste Straße', 'Längste', (p) => W.longestRoad(game, p)],
    ['towns', 'Siedlungen', 'Orte', (p, t) => t.length],
    ['buildings', 'Gebäude', 'Gebäude', (p, t) => t.reduce((a, b) => a + b.build.length, 0)],
    ['tower', 'Höchste Turmstufe', 'Turm', (p) => W.maxTower(game, p) || '–'],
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
  const availableColumns = () => columns.filter(([id]) => id !== 'dominion' || game.players.length > 1);
  function realmTable(scores, compact = false) {
    const chosen = player().view?.columns ?? defaultColumns;
    const visible = availableColumns().filter(([id]) => !compact || id === 'score' || chosen.includes(id));
    const heads = visible
      .map(([, title, short]) => `<th scope="col" title="${title}" aria-label="${title}">${short}</th>`)
      .join('');
    const rows = game.players
      .map((p) => {
        const towns = W.towns(game, p).map((k) => game.vertices[k].town);
        const score = scores[p.id];
        const cells = visible
          .map(([id, , , value]) => `<td class="col-${id}">${value(p, towns, score)}</td>`)
          .join('');
        return `<tr class="${p === player() && !game.win ? 'current' : ''}"><th scope="row" title="${name(p)} · ${W.races[p.race].name}${computerLabel(p)}">${crest(p.id)}<span>${name(p)}</span>${compact ? '' : '<small>' + W.races[p.race].name + computerLabel(p) + '</small>'}</th>${cells}</tr>`;
      })
      .join('');
    return `<table class="realms" aria-label="${compact ? 'Reiche im Vergleich' : 'Spielerübersicht'}"><thead><tr><th scope="col">Reich</th>${heads}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  function overview() {
    modal('Spielerübersicht', realmTable(W.scores(game)));
    dialog.classList.add('overview');
    refreshDialog = overview;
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
  function spellLine({ caster, key, index }) {
    return W.spells[key][index][0] + ' · von ' + name(game.players[caster]);
  }
  function activeMagic(p) {
    const lines = p.activeSpells.map((spell) => {
      const description = W.spells[spell.key][spell.index][2];
      return `<span title="${esc(description)}">${spellLine(spell)}</span>`;
    });
    return lines.join('<br>') || 'Keine';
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
        const c = game.cells[id];
        return `<li class="short"><span>${W.terrain[c.type]} · Wurf ${c.roll} · blockiert durch ${name(game.players[blocker])}</span><b>${lost} ${resourceName(c.type)} entgangen</b></li>`;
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
      ${panel('minilog', icon('log') + 'Minilog · Runde ' + game.round + '<span>' + name(p) + '</span>', miniLog(p), btn('history', 'Chronik'))}</div>`;
  }
  function updateView(p, changes) {
    p.view = { ...p.view, ...changes };
    save();
    dialog.close();
    app.querySelector('.dock').outerHTML = dashboard(p, W.scores(game));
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
    const scores = W.scores(game);
    return stack(
      [...game.players]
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
              W.longestRoad(game, p) +
              (p.dominion
                ? ` · +${p.dominion} Herrschaftspunkte · Militärsieg ${score.total + p.dominion}/${game.target}`
                : '') +
              (game.win ? '' : ' · ' + p.ap + ' AP'),
          );
        })
        .join(''),
    );
  }
  const partList = (parts) => parts.map(([label, n]) => label + ' ' + W.signed(n)).join(' · ');
  const powerSplit = (p) =>
    `<span class="hero-power">Held ${W.signed(W.heroPower(p))}</span> · Truppen ${W.signed(W.strength(p) - W.heroPower(p))}`;
  function profile(p) {
    const r = W.races[p.race];
    modal(
      name(p),
      `
      <h3>${r.hero} · ${r.role}${computerLabel(p)}</h3>
      <p>Stufe ${W.level(p)} · ${p.xp} EP · ${p.effects.roots ? 0 : W.speed(p)} Bewegung</p>
      ${muted(r.name + ' · ' + symbols(r.bonus))}<p class="race-start">Startbonus ${bonusLine(r)}</p>
      ${stack(
        row(
          'Kampfkraft ' + W.strength(p) + ' · ' + W.size(p) + ' Einh.',
          powerSplit(p) + '<br>' + W.armyText(p.army, p),
        ) +
          row('Kampfkraft des Helden', partList(W.heroParts(p))) +
          (p.tech.war
            ? row(
                'Berufssoldaten',
                `${W.size(p)} × ${W.trainingBonus} = +${W.trainingPower(p)} für die Truppen`,
              )
            : '') +
          row(
            'Gegen Monster',
            `Held +${W.monsterBonus.hero} Stärke · ${r.mage} +${W.monsterBonus.mage} je Einheit`,
          ) +
          row('Unterhalt', upkeepAmounts(p) + ' am Rundenende') +
          row(
            'Siedlungen',
            W.towns(game, p).length +
              ' eigene · ' +
              W.control(game, p).length +
              ' Hauptstädte unter Kontrolle',
          ) +
          row('Aktive Zauber', activeMagic(p)),
      )}
      ${p === player() ? btn('move', icon('move') + 'Held ziehen', '', 'primary', used('move') || p.effects.roots) : ''}`,
    );
  }
  function storageWarningText(p) {
    const excess = W.surplus(game, p);
    return Object.keys(excess).length
      ? `<p class="surplus">Ohne weitere Ausgaben verfällt am Rundenende ${cost(excess)}</p>`
      : '';
  }
  function stock() {
    const p = player();
    const fromBuildings = W.buildingIncome(game, p, game.round + 1);
    const cap = W.capacity(game, p);
    const list = (keys) =>
      Object.entries(keys)
        .map(([key, label]) => `<div>${amount(key, p.bag[key])} ${label}</div>`)
        .join('');
    modal(
      'Vorräte',
      `<div class="inventory"><div><h3>Rohstoffe</h3>${list(W.goods)}</div><div><h3>Mana</h3>${list(W.schools)}</div></div>
      ${row('Lager nach dem Unterhalt', `Je Rohstoff ${cap.goods} · je Manafarbe ${cap.mana}. Siedlungen vergrößern das Warenlager, der höchste Magierturm den Manaspeicher.`)}
      ${storageWarningText(p)}
      ${row(game.rolls.length ? 'Produktion in Runde ' + game.round : 'Startvorrat mit zweitem Dorf', cost(p.income, p.income))}
      ${Object.keys(fromBuildings).length ? row('Gebäudeerträge für die nächste Runde', cost(fromBuildings, fromBuildings)) : ''}
      ${muted('Unterhalt am Rundenende · ' + upkeepAmounts(p))}${btn('trade', icon(used('trade') ? 'check' : 'trade') + (used('trade') ? 'Gehandelt' : 'Handeln'), '', '', used('trade'))}`,
    );
  }
  const decimal = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
  const odds = (chance) => `<strong class="odds">Siegchance ${decimal.format(100 * chance)} %</strong>`;
  const expected = (outcome, side) => outcome?.[side] ?? '–';
  function targetInfo(other, { chance, victory, defeat, attack, defense }) {
    const enemyHero = other.effects ? ' gegen ' + W.signed(defense.hero) : '';
    return `${odds(chance)}<br>Kampfkraft ${attack.total} gegen ${defense.total} · <span class="hero-power">Held ${W.signed(attack.hero)}${enemyHero}</span><br>Ø eigene Verluste · bei&nbsp;Sieg&nbsp;${expected(victory, 'ours')} · bei&nbsp;Niederlage&nbsp;${expected(defeat, 'ours')}`;
  }
  function heroPanel() {
    const p = player();
    return `<div class="hero-panel">
      <div class="hero-heading"><strong>${W.races[p.race].hero} · Stufe ${W.level(p)}</strong>${btn('cancel', 'Zurück')}</div>
      <p class="stat">${terms.Kampfkraft} ${W.strength(p)} · ${icon('move')} ${W.speed(p)} · ${p.ap} AP</p>
      <p>${powerSplit(p)}</p>
      <p>${W.armyText(p.army, p)}</p>
      ${muted('Wähle ein helles Feld oder ein Angriffsziel. Pro Runde hast du eine Heldenaktion.')}
      <h3>${icon('swords')} Angriffsziele</h3>
      ${attackTargets()}
    </div>`;
  }
  function markTarget(event) {
    const target = event.target.closest('.hero-panel .row');
    if (!target) return;
    const button = target.querySelector('button');
    const marker = app.querySelector(`.map [data-target="${button.dataset.do}-${button.dataset.key}"]`);
    marker?.classList.toggle('highlight', event.type === 'mouseover' || event.type === 'focusin');
  }
  for (const event of ['mouseover', 'mouseout', 'focusin', 'focusout'])
    app.addEventListener(event, markTarget);
  function attackTargets() {
    const p = player();
    const range = W.reach(game, p);
    const sieges = W.sieges(game, p);
    const targets = [];
    const distant = [];
    function addTarget(title, other, button, key) {
      const forecast = W.forecast(game, p, other, key);
      targets.push({ chance: forecast.chance, html: row(title, targetInfo(other, forecast), button) });
    }
    for (const i of range) {
      const site = W.encounter(game.cells[i]);
      if (!site || game.players.some((o) => o !== p && o.pos === i)) continue;
      addTarget(
        (site.theme ? Art.monster(site.theme) : '') + site.title + ' · +' + site.fame + ' ' + terms.Ruhm,
        site,
        btn('cell', 'Angreifen', i),
      );
    }
    for (const key of sieges) {
      const t = game.vertices[key].town;
      addTarget(
        'Hauptstadt von ' + name(game.players[t.owner]),
        game.players[t.control],
        btn('siege', 'Belagern', key),
        key,
      );
    }
    for (const o of game.players) {
      if (o === p) continue;
      const title = name(o) + ' · ' + W.size(o) + ' Einh. · Stärke ' + W.strength(o);
      const reachable = range.includes(o.pos);
      const button = btn('cell', 'Angreifen', o.pos, '', !reachable);
      if (reachable) addTarget(title, o, button);
      else distant.push(row(title, powerSplit(o) + '<br>Außer Reichweite', button));
    }
    targets.sort((a, b) => b.chance - a.chance);
    const rows = targets.map((target) => target.html).concat(distant);
    return `
      ${rows.length ? stack(rows.join('')) : muted('Kein Abenteuer in Reichweite. Ziehe näher an eine Ruine oder den Drachenhort heran.')}
      ${sieges.length || game.players.length === 1 ? '' : muted('Ziehe auf eines der drei Felder einer fremd kontrollierten Hauptstadt, um sie zu belagern.')}`;
  }
  function battlePreview({ chance, victory, defeat }) {
    const line = (label, result) =>
      `<tr><th scope="row">${label}</th>${result ? `<td>${expected(result, 'ours')}</td><td>${expected(result, 'theirs')}</td>` : '<td colspan="2">Nicht möglich</td>'}</tr>`;
    return `<section class="forecast">
      ${odds(chance)}
      <meter min="0" max="1" value="${chance}" aria-label="Siegchance"></meter>
      <table>
        <thead><tr><th>Ø Verluste</th><th>Dein Heer</th><th>Gegner</th></tr></thead>
        <tbody>${line('Bei Sieg', victory)}${line('Bei Niederlage', defeat)}</tbody>
      </table>
    </section>`;
  }
  function roster(side) {
    if (!side.theme) return W.armyText(side.army, side);
    return (
      side.army
        .map((n, i) => (n ? `${n} × ${W.unitName(side, i)} (${W.units[i].name})` : ''))
        .filter(Boolean)
        .join(', ') || 'keine'
    );
  }
  // The hero line names each source, so it is clear what the hero adds without troops.
  function formationInfo(label, p, side) {
    const parts = p.effects ? W.heroParts(p) : [];
    if (side.vsMonsters) parts.push(['gegen Monster', W.monsterBonus.hero]);
    const hero = p.effects
      ? `<br><span class="hero-power">${W.races[p.race].hero} ${W.signed(side.hero)}</span> · ${partList(parts)}`
      : '';
    const counters = side.counters
      .map((n, i) => (n ? W.unitName(p, i) + ' +' + n : ''))
      .filter(Boolean)
      .join(' · ');
    return row(
      label + ' · ' + W.size(p) + ' Einh.',
      roster(p) + hero + (counters ? `<br><span class="good">Konter · ${counters}</span>` : ''),
    );
  }
  // Both columns list fixed numbers that add up to the strength before the dice.
  function powerTable(attack, defense, opponent) {
    const sides = [attack, defense].map((side) => new Map(side.parts));
    const labels = new Set(['Held', 'Truppen', ...sides.flatMap((side) => [...side.keys()])]);
    const line = (label) =>
      `<tr${label === 'Held' ? ' class="hero-power"' : ''}><th scope="row">${label}</th>${sides
        .map((side) => `<td>${side.has(label) ? W.signed(side.get(label)) : '–'}</td>`)
        .join('')}</tr>`;
    return `<table class="power-table">
      <thead><tr><th>Kampfkraft</th><th>Dein Heer</th><th>${opponent}</th></tr></thead>
      <tbody>${[...labels].map(line).join('')}</tbody>
      <tfoot><tr><th scope="row">Gesamt vor dem Würfeln</th><td>${attack.total}</td><td>${defense.total}</td></tr></tfoot>
    </table>`;
  }
  function battle(p, other, key, siteId) {
    const npc = siteId !== undefined;
    const prediction = W.forecast(game, p, other, key);
    const { attack, defense } = prediction;
    const cmd = key ? { type: 'siege', key } : { type: 'move', index: npc ? siteId : other.pos };
    return (
      battlePreview(prediction) +
      powerTable(attack, defense, npc ? other.kind : name(other)) +
      command(cmd, 'Angreifen · 1 AP') +
      stack(
        formationInfo('Dein Heer', p, attack) + formationInfo(npc ? other.kind : name(other), other, defense),
      ) +
      muted(
        'Beide Seiten addieren 10 × W6. Gleichstände gehen an die Verteidigung. Eine Schicksalswende begrenzt die Siegchance beider Seiten auf 95 %. Die schwächsten Einheiten fallen zuerst.' +
          (npc
            ? other.rank === 'dragon'
              ? ' Der Drache fällt nur bei deinem Sieg.'
              : ' Bei deinem Sieg fällt die gesamte Besatzung.'
            : key
              ? ' Bei Sieg übernimmst du die Hauptstadt.'
              : ' Bei Sieg bekommst du 2 Gold und besetzt das Feld.'),
      )
    );
  }
  function cell(id) {
    const p = player(),
      c = game.cells[id],
      site = W.encounter(c);
    const other = game.players.find((o) => o.pos === id);
    const can = W.reach(game, p).includes(id);
    const production = c.roll && W.productiveFields(game, p).get(id);
    const blocker = c.roll && W.fieldBlocker(game, p, id);
    const fieldInfo = blocker
      ? `<p class="short">${name(blocker)} blockiert dieses Feld. Dein Ertrag · 0 je Treffer. Gebäude produzieren weiter.</p>`
      : (production ? `<p class="stat">Dein Ertrag · ${amount(c.type, '+' + production)} je Treffer</p>` : '') +
        (other === p ? muted('Dein Held blockiert Feldtreffer für alle anderen Reiche.') : '');
    const details = site
      ? `<p class="gold">Beute · ${site.fame} ${terms.Ruhm} · ${site.xp} EP · ${site.gold} ${terms.Gold}</p>` +
        muted(
          'Der Angriff verbraucht deine Heldenaktion. Bei Sieg betrittst du das Feld.' +
            (site.rolls
              ? ' Die Ruine wird zum Rohstofffeld mit Trefferzahl ' + site.rolls.join(' oder ') + '.'
              : ' Der Drache verschwindet, der Hort bleibt leer.'),
        )
      : c.roll
        ? `<p class="stat">${item(c.type)} ${resourceName(c.type)} · Produktion bei ${c.roll}</p>${fieldInfo}${c.type === 'mana' ? muted(manaNote(p)) : ''}`
        : muted('Abenteuer bereits abgeschlossen.');
    let body;
    if (other && other !== p && can) body = battle(p, other);
    else if (can && site) body = battle(p, site, null, id);
    else if (other)
      body =
        row(
          name(other),
          W.races[other.race].hero + ' · Stärke ' + W.strength(other) + '<br>' + powerSplit(other),
          btn('profile', 'Details', other.id),
        ) +
        (other === p
          ? btn('move', 'Held ziehen', '', 'primary', used('move') || p.effects.roots)
          : muted(used('attack') ? 'Heldenaktion bereits genutzt.' : 'Außer Reichweite.'));
    else if (can)
      body =
        (c.roll ? muted('Beim Betreten erhältst du ' + W.moveYield + ' ' + resourceName(c.type) + '.') : '') +
        command({ type: 'move', index: id }, 'Hierhin ziehen · 1 AP');
    else
      body = muted(
        used(site ? 'attack' : 'move')
          ? 'Heldenaktion bereits genutzt.'
          : 'Außer Reichweite. ' +
              W.speed(p) +
              ' Bewegung pro Aktion, Gebirge kosten für Nichtzwerge 2 Schritte.',
      );
    const sites = c.points
      .filter((k) => game.vertices[k].town)
      .map(townRow)
      .join('');
    const title = site?.theme ? Art.monster(site.theme) + site.title : site?.title || W.terrain[c.type];
    const guards = site && !can ? row(site.kind, roster(site)) : '';
    modal(title, details + guards + body + (sites ? stack(sites) : ''), !!site || !!other);
  }
  const townTitle = (t) => terms[W.tier[t.level]] + (t.capital ? ' · Hauptstadt' : '');
  function townRow(k) {
    const t = game.vertices[k].town;
    const fields = game.vertices[k].cells.map((i) => W.terrain[game.cells[i].type]).join(' · ');
    return row(
      townTitle(t) + (W.towerLevel(t) ? ' · ' + towerName(W.towerLevel(t)) : ''),
      name(game.players[t.owner]) + ' · ' + slots(t) + '<br>' + fields,
      btn('town', t.owner === game.active ? 'Verwalten' : 'Details', k),
    );
  }
  function slots(t) {
    const total = W.buildingSlots[t.level];
    const free = total - t.build.length;
    return `<strong class="slots ${free ? 'gold' : 'muted'}">${free} von ${total} ${total === 1 ? 'Bauplatz' : 'Bauplätzen'} frei</strong>`;
  }
  function townFields(v) {
    return (
      `${W.fieldYield[v.town.level]} je Feldtreffer · ` +
      v.cells
        .map((id) => game.cells[id])
        .map((c) => {
          const blocked = c.roll && W.fieldBlocker(game, game.players[v.town.owner], c.id);
          return W.terrain[c.type] + (c.roll ? ' (' + c.roll + ')' : '') + (blocked ? ' · blockiert' : '');
        })
        .join(' · ')
    );
  }
  function construction(key) {
    const p = player();
    const t = game.vertices[key].town;
    const next = t.level + 1;
    const price = W.costs[next];
    const extra = price && W.buildingSlots[next] - W.buildingSlots[t.level];
    const reason =
      price &&
      (used('upgrade') ? 'Bauaktion in dieser Runde bereits genutzt.' : W.upgradeProblem(game, p, next));
    const upgrade = price
      ? command({ type: 'upgrade', key }, 'Ausbauen', !!reason || !W.enough(p, price), '')
      : '';
    return `<div class="construction">
      ${price ? `<small class="upgrade-info"><span>Ausbau zu ${terms[W.tier[next]]} · +${extra} ${extra === 1 ? 'Bauplatz' : 'Bauplätze'} · ${W.fieldYield[next]} je Feldtreffer · +1 ${terms.Ruhm}</span><span>${cost(price)}</span></small>` : ''}
      ${reason ? `<small class="short">${reason}</small>` : ''}
      <div class="build-actions">${upgrade}${btn('building', 'Gebäude', key, '', used('build'))}</div>
    </div>`;
  }
  function planRoad() {
    const p = player();
    if (!W.roads(game, p).length)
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
    const v = game.vertices[key],
      t = v.town;
    return `<section class="row build-entry">
      <div class="build-heading"><strong>${townTitle(t)}</strong>${slots(t)}</div>
      <small>${townFields(v)}</small>
      ${t.build.length ? `<small>${buildingNames(t)}</small>` : ''}
      ${construction(key)}
    </section>`;
  }
  function tierBalance(p) {
    const counts = W.tierCounts(game, p);
    return `<p class="tier-balance">${[1, 2, 3].map((n) => `<span class="stat">${terms[W.tier[n]]} ${counts[n]}</span>`).join('')}</p>
      ${muted('Nach jedem Ausbau brauchst du mindestens so viele Dörfer wie Städte und so viele Städte wie Metropolen.')}`;
  }
  function build(returnKey) {
    const p = player();
    const canSettle = W.sites(game, p).length;
    const villagePrice = W.villageCost(game, p);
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
        `<div class="stack build-list">${W.towns(game, p).map(buildEntry).join('')}</div>`,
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
        return (count > 1 ? count + ' × ' : '') + name + terrainBadge(id);
      })
      .join(', ');
  }
  function towerUpgrade(key) {
    const p = player();
    const plan = W.towerPlan(game, p, key);
    return plan
      ? row(
          towerName(plan.level) +
            (plan.level === 3 && W.maxTower(game, p) < 3 ? ' · +2 ' + terms.Ruhm : ' · Ausbau'),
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
      v = game.vertices[key],
      t = v.town;
    const mine = t.owner === p.id;
    modal(
      townTitle(t),
      `
      <p>${name(game.players[t.owner])}${t.capital && t.control !== t.owner ? ' · Besetzt von ' + name(game.players[t.control]) : ''}</p>
      ${muted(townFields(v))}
      ${slots(t)}
      ${muted('Gebäude · ' + (buildingNames(t) || 'Keine'))}
      ${mine ? balance(W.goods) + construction(key) + towerUpgrade(key) : ''}
      ${W.sieges(game, p).includes(key) ? battle(p, game.players[t.control], key) : ''}
      ${mine ? btn('build', icon('back') + 'Bauübersicht', '', '', used('build')) : ''}`,
    );
  }
  function building(key) {
    const fromBuild = dialog.querySelector('.build-list');
    const tower = towerUpgrade(key);
    const p = player();
    const counts = W.buildingCounts(game, p);
    const town = game.vertices[key].town;
    const free = W.buildingSlots[town.level] - town.build.length;
    const locked = [];
    const list = Object.entries(W.buildings)
      .filter(([id]) => W.buildingSite(game, key, id))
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
        const problem = W.buildingProblem(game, key, id);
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
          id === 'tower' ? 'in geraden Runden, ab Turmstufe II jede Runde' : 'in geraden Runden';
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
        `<div class="build-heading"><strong>${townTitle(town)}</strong>${slots(town)}</div>` +
        muted(townFields(game.vertices[key])) +
        muted('Je ein Gebäude pro Rohstoff und ein Magierturm je Siedlung.') +
        (list || tower ? stack(tower + list) : muted('Hier ist derzeit kein Bau möglich.')) +
        (locked.length
          ? `<table class="locked-buildings"><caption>Derzeit nicht baubar</caption><thead><tr><th>Gebäude</th><th>Kosten</th><th>Grund</th></tr></thead><tbody>${locked.join('')}</tbody></table>`
          : ''),
      true,
    );
  }
  function recruit() {
    const plural = ['Miliz', 'Bogenschützen', 'Ritter', 'Kampfmagier'];
    const p = player();
    const limits = W.recruitment(game, p);
    function unitRow(unit, index) {
      const { limit, missing } = limits[index];
      const available = limit && W.enough(p, W.recruitCost(p, index));
      const requirement =
        !available && limit
          ? '<span class="short">Zu wenig Vorräte</span>'
          : limit
            ? `<span class="gold">Max. ${limit} · +1 je ${unit.training === 'tower' ? 'Magierturm ab Stufe II' : W.buildings[unit.training].name}</span>`
            : `<span class="short">Benötigt noch · ${missing.join(', ')}</span>`;
      const label = index === 3 ? W.unitName(p, index) + ' (Kampfmagier)' : unit.name;
      const traits = [];
      if (p.tech.war) traits.push(`+${W.trainingBonus} durch Berufssoldaten`);
      if (unit.beats)
        traits.push(`+${unit.counter} gegen je 1 ${unit.beats.map((i) => plural[i]).join(' oder ')}`);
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
          'Wähle eine oder mehrere Truppenarten für 1 AP. Ritter und Kampfmagier zählen beim Unterhalt doppelt.' +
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
        <small>Heer ${W.size(p)} → ${W.size(after)} · Unterhalt ${upkeepAmounts(p)} → ${upkeepAmounts(after)}</small>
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
          path + (n < 3 ? cost(W.price(p, key)) : 'Abgeschlossen · +3 ' + terms.Ruhm),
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
    const tower = W.maxTower(game, p);
    const list = W.spells[key]
      .map(([title, , text, target], index) => {
        const c = W.spellCost(p, key, index);
        const required = W.spellTower(p, key, index);
        if (!Number.isFinite(required))
          return row(title, 'Nur für Völker mit ' + resourceIcon(key) + ' als Volksmana.');
        const disabled = tower < required || !W.enough(p, c) || (target && game.players.length === 1);
        return row(
          title + ' ' + cost(c),
          (required
            ? `<span class="${tower < required ? 'short' : 'gold'}">${towerName(required)}</span> · `
            : '') + symbols(text),
          target
            ? btn('aim', 'Ziel', key + index, '', disabled)
            : command({ type: 'spell', key, index }, 'Wirken', disabled, ''),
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
            '<br>Manaquellen · ' +
            manaNote(p),
        ) +
        stack(list) +
        (tower < 3
          ? muted(
              symbols(
                'Turm I im Gebäudemenü bauen. In der Siedlungsverwaltung ausbauen. Stufe II benötigt eine Stadt und zwei eigene Siedlungen, III eine Metropole und drei. Der erste Turm III bringt 2 Ruhm.',
              ),
            ) + btn('build', 'Zu den Siedlungen', '', '', used('build'))
          : ''),
    );
  }
  function aim(value) {
    const key = value.slice(0, -1),
      index = Number(value.slice(-1));
    const list = game.players
      .filter((p) => p !== player())
      .map((p) =>
        row(
          name(p),
          p.effects.barrier ? 'Geschützt' : 'Stärke ' + W.strength(p) + ' · ' + powerSplit(p),
          command(
            { type: 'spell', key, index, enemy: p.id },
            'Wirken',
            p.effects.barrier || (key === 'blue' && !p.army.some(Boolean)),
            '',
          ),
        ),
      )
      .join('');
    modal(
      W.spells[key][index][0],
      muted(W.spells[key][index][2]) + stack(list) + btn('spell', icon('back') + 'Zurück', key),
    );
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
    const players = game.players
      .filter((o) => o !== p && (!net || o.ap > 0))
      .map((o) => `<option value="${o.id}">${name(o)}</option>`)
      .join('');
    const markets = W.buildingCounts(game, p).market;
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
        trade = W.quoteTrade(game, p, cmd);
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
        if (market || net || other?.computer) return submit(cmd);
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
  function victoryRule() {
    const goal = game?.target ?? Number(targetInput);
    if (!Number.isSafeInteger(goal) || goal < 1)
      return 'Wähle vor dem Start ein positives, ganzzahliges Ruhmziel.';
    const seats = game?.players.length ?? (onlineMenu ? 2 : count);
    if (seats === 1) {
      const bonuses =
        (game?.soloBonuses ?? soloBonuses) ? 'Rangboni aktiv. ' + bonusInfo : 'Rangboni sind ausgeschaltet.';
      return `Du gewinnst, wenn du am Rundenende mindestens ${goal} Ruhm hast. Solo gibt es keinen Militärsieg. ${bonuses}`;
    }
    return `Wer am Rundenende mit mindestens ${goal} Ruhm allein führt, gewinnt. Wer am Rundenende mehr als die Hälfte aller Hauptstädte kontrolliert, erhält ${W.dominionGain} Herrschaftspunkte. Erreichen Ruhm und Herrschaftspunkte zusammen ${goal}, hat dieser Militärsieg Vorrang. Bei Verlust der Mehrheit verfallen alle Herrschaftspunkte sofort.`;
  }
  function rules() {
    const chapter = (title, body) => `<details><summary>${title}</summary>${body}</details>`;
    modal(
      'Spielregeln',
      `
      <p>${victoryRule()}</p>
      <h3>Die Gründung</h3>
      <p>Das Los bestimmt, wer beginnt. Setzt reihum ein Dorf mit einer angrenzenden Straße. Der letzte Spieler setzt sofort noch einmal, danach geht es rückwärts. Dein erstes Dorf ist deine Hauptstadt. Nur Hauptstädte tragen ein Fähnchen. Haus und Zahl 1 stehen für ein Dorf, das Stadttor mit 2 für eine Stadt und die Burg mit 3 für eine Metropole. Das zweite braucht keinen Anschluss. Beide Gründungen sind kostenlos und bringen keinen Pionierbonus. Erst danach beginnt Runde 1, online mit gleichzeitigen Zügen.</p>
      <p>Die Karte hat immer gleich viele Felder jeder Art. Ihre Positionen und die Zahlen werden gemischt. 2 und 12 kommen jeweils nur viermal vor. 6 und 8 werden besonders häufig gewürfelt.</p>
      ${chapter(
        'Runden und Hotseat',
        `
        <p>Jeder kann pro Runde zwei unterschiedliche Aktionen nacheinander ausführen. Jede kostet 1 Aktionspunkt (AP). Im Hotseat wechselt der Zug dann zum nächsten Spieler. Pro Runde hast du eine Heldenaktion und eine Bauaktion. Du kannst entweder ziehen oder angreifen, auch bei einer Belagerung. Für die Bauaktion wählst du zwischen Dorfgründung, Siedlungsausbau, Gebäudebau und Magierturmausbau. Straßenbau ist eine eigene Aktion. Im Solomodus beginnst du nach der Rundenübersicht direkt deinen nächsten Zug. Passen beendet alle eigenen Aktionen dieser Runde.</p>
        <p>Haben alle gepasst oder keine AP mehr, folgen Unterhalt und Siegprüfung. Die Reihenfolge bleibt gleich. Die neue Runde beginnt mit der Produktion. Der Spielstand wird nach jeder Aktion lokal gespeichert, sofern der Browser es erlaubt.</p>`,
      )}
      ${chapter(
        'Computerspieler',
        `<p>Im Hotseat wählst du ab dem zweiten Platz unter „Spielertyp“ zwischen Mensch und Computer. Online fügt der Host Computer im Raum hinzu. Volk und Spielstärke können vor dem Start für jeden Computer einzeln festgelegt werden.</p>
         <p>Leicht probiert unterschiedliche Aktionen aus. Mittel setzt Prioritäten für Ausbau, Forschung und Kämpfe. Schwer plant auch Marktgeschäfte und Feldzüge und reagiert gezielt auf Rivalen. Alle spielen mit denselben Kosten, Aktionspunkten und Würfelchancen. Computer eröffnen keine Handelsgespräche. Sie tauschen nur Überschüsse gegen knappe Waren, verlangen einen Mengenvorteil und schützen die Versorgung ihrer Armee. Bedrohst du sie unmittelbar, verweigern sie den Handel.</p>
         <p>Im Hotseat ziehen Computer automatisch vor der nächsten Übergabe. Online führt der Host die Computerzüge aus. Ihre Aktionen stehen in der Chronik.</p>`,
      )}
      ${chapter(
        'Online spielen',
        `<p>Der Host eröffnet einen Raum und teilt den vierstelligen Code. Jeder wählt sein Volk und klickt auf „Bereit“. Der Host startet, sobald alle bereit und verbunden sind. Es spielen 2 bis 6 Personen.</p>
         <p>Alle ziehen gleichzeitig. Der Host würfelt und prüft Aktionen in der Reihenfolge ihres Eintreffens. Ist beispielsweise eine Straße schon belegt, behältst du Holz, Stein und Aktionspunkt. Handelsangebote kannst du in der Leiste oben annehmen oder ablehnen.</p>
         <p>Mit deiner zweiten Aktion oder beim Passen endet dein Zug sofort. Sobald alle fertig sind, beginnt die nächste Runde. Über den Raumcode siehst du, wer noch zieht. Auch während du wartest, bleiben Karte und Chronik zugänglich.</p>
         <p>Der Host speichert den Stand und muss zum Spielen verbunden bleiben. Bei Verbindungsverlust versucht das Spiel, euch wieder zu verbinden. Nach dem Schließen nutzt jeder im selben Browser „Wieder einsteigen“. Alle müssen dieselbe Spielversion verwenden. Ältere Spielstände lassen sich auch lokal nicht fortsetzen.</p>`,
      )}
      ${chapter(
        'Rohstoffe und Handel',
        `
        <p>Dein Held startet mit zwei Milizen. Du erhältst je 1 Holz, Stein, Nahrung, Erz und Gold sowie 2 Volksmana und je 1 Mana der beiden Nachbarfarben. Das zweite Dorf liefert einmalig je 1 Einheit pro angrenzendem Produktionsfeld. Zwei Wälder liefern dabei zusammen 2 Holz. Manaquellen liefern 1 zufälliges Mana. Mindestens eines deiner beiden Dörfer muss an ein Produktionsfeld grenzen. Ab Runde 2 fallen zu Rundenbeginn dreimal zwei Würfel. Bei jedem Treffer erhält jedes angrenzende Dorf 1 Einheit, jede Stadt und jede Metropole 2 Einheiten. Ein Dorf und eine Stadt am selben Wald bringen also zusammen 3 Holz pro Treffer. Das gilt auch bei wiederholten Würfen und für Manaquellen. Eine 7 löst ein Ereignis aus. Würfe und Ereignisse stehen in der Chronik.</p>
        <p>Steht beim Würfeln ein fremder Held auf einem Feld, erhältst du dort keine Erträge aus Treffern. Das gilt auch für Manaquellen. Ein roter Ring um die Zahl markiert blockierte Felder deiner Siedlungen. Gebäude wie der Bauernhof produzieren weiter. Dein Held blockiert nur andere Reiche.</p>
        <p>Du kannst einmal je Zug kostenlos handeln. Ohne Marktplatz gibst du 4 gleiche Waren für 1 andere. Mit einem Marktplatz tauschst du bis zu zweimal je 3 gegen 1. Mit zwei Marktplätzen sind drei Tauschpaare möglich. Mit drei Marktplätzen gibst du pro Paar zwei frei kombinierbare Waren für eine andere ab, insgesamt bis zu sechs gegen drei. Wähle den Umfang und bestätige den gesamten Tausch.</p>
        <p>Mit Mitspielern vereinbart ihr eigene Mengen. Der Handelspartner muss zustimmen.</p>
        <p>Nach der Versorgung verfällt alles über dem Lagerlimit. Je Rohstoff passen 7 plus die Anzahl deiner Siedlungen ins Lager (maximal 16), je Manafarbe 5 plus 2 pro Stufe deines höchsten Magierturms. Bis zum Rundenende kannst du Überschüsse noch nutzen.</p>
        <div class="legend">${Object.entries({ ...W.goods, mana: 'Mana' })
          .map(([k, n]) => `<span>${item(k)} ${W.terrain[k]} · ${n}</span>`)
          .join('')}</div>`,
      )}
      ${chapter(
        'Bauen und Forschen',
        `
        <p>Eine Straße kostet 1 Holz, 1 Stein und eine Aktion. Du kannst nur eine Straße pro Zug bauen. An keinem der beiden Eckpunkte darf eine fremde Straße oder Siedlung liegen. Das gilt auch bei der Gründung. Ein neues Dorf muss an dein Straßennetz angeschlossen sein. Ab der vierten Siedlung kostet die Gründung 1 Gold extra, ab der siebten kommt 1 Erz hinzu.</p>
        <p>Zwischen zwei Siedlungen muss mindestens ein Eckpunkt frei bleiben. Das sind zwei Straßenlängen, auch wenn dort noch keine Straße gebaut wurde. Das gilt für Dörfer, Städte, Metropolen und Hauptstädte aller Reiche. An einer Y-Kreuzung dürfen nur zwei der drei benachbarten Eckpunkte besiedelt sein.</p>
        <p>Der Ausbau richtet sich nach der Zahl deiner eigenen Siedlungen. Von jeder kleineren Stufe brauchst du danach noch mindestens genauso viele. Für die erste Stadt brauchst du also ein weiteres Dorf, für die zweite Stadt zwei weitere. Für die erste Metropole müssen eine weitere Stadt und ein Dorf vorhanden sein, für die zweite zwei weitere Städte und zwei Dörfer. Der Abstand zu anderen Städten spielt dabei keine Rolle.</p>
        <p>Ein neues Dorf an zwei bisher unerschlossenen Produktionsfeldern erhält nach der Bezahlung 1 Holz. Bei drei neuen Feldern kommt 1 Ertrag eines zufällig gewählten neuen Feldes hinzu.</p>
        <p>Ein Dorf hat 1 Bauplatz, eine Stadt 2 und eine Metropole 4. Jede Siedlung kann je ein Produktionsgebäude pro Rohstoff bauen. Rohstoffgebäude brauchen ein passendes Nachbarfeld und liefern in geraden Runden je 1 Einheit. Die Schmiede braucht ein Gebirge. Für den Schießplatz brauchst du eine Kaserne im Reich, für den Stall zusätzlich eine Schmiede. Tippe auf die Siedlung, um sie auszubauen. Erforsche drei Stufen je Zweig für dauerhafte Vorteile.</p>
        <p>Rote Zahlen bei Kosten zeigen fehlende Vorräte. Bei Engpässen kannst du einmal pro Zug kostenlos handeln. Klicke oben auf die Vorräte, um deine Erträge zu sehen.</p>`,
      )}
      ${chapter(
        'Völker, Helden und Magie',
        `
        ${W.races.map((r) => row(r.name + ' · ' + r.hero + ' (' + r.role + ')', raceInfo(r) + '<br>Kampfmagier · ' + r.mage + ' · 2 Gold und 1 ' + resourceName(r.mana))).join('')}
        <p>Dein Held erhält nur das Startmana. Ein Magierturm liefert 1 Volksmana in geraden Runden, ab Stufe II in jeder Runde. Jede Schule hat einen Grundzauber. Für alle weiteren Zauber brauchst du die angegebene Turmstufe. Baue einen Turm pro Siedlung und verbessere ihn ohne weiteren Bauplatz. Stufe II braucht eine Stadt und insgesamt 2 eigene Siedlungen, III eine Metropole und 3 Siedlungen. Zauber wirken weltweit.</p>
        <p>Der Manakreis verbindet Licht, Arkan, Schatten, Feuer und Natur wieder mit Licht. Deine Schule erlaubt alle Stufen. Die beiden Nachbarschulen brauchen für den Grundzauber Turm I, für Stufe I Turm II und für Stufe II Turm III. Ihre Meisterzauber bleiben gesperrt. Manaquellen liefern pro Einheit zufällig zu 50 % Volksmana und zu je 25 % eine der Nachbarfarben. Das gilt auch bei Bewegung.</p>
        <p>Der Helm markiert den Helden samt Armee. „Held ziehen“ zeigt die Reichweite und listet die Angriffsziele nach absteigender Siegchance auf. Fahre mit der Maus über ein Ziel, um es auf der Karte zu finden. Ziehe bis zu 2 Felder pro Aktion, Gebirge kosten 2 Schritte. Auf einem freien Ressourcenfeld erhältst du ${W.moveYield} Einheiten des dortigen Rohstoffs oder Manas. Jede Ruine und der Drache können nur einmal besiegt werden. Je 3 Erfahrungspunkte (EP) steigt der Held eine Stufe auf, bis Stufe 10. Jede Stufe gibt +10 Stärke. Auch ein erfolgloser Angriff verbraucht die Heldenaktion. Nach einer Niederlage bleiben die überlebenden Wächter zurück, dein Held bleibt am Ausgangsort. Bei einem Sieg betritt er das Feld. Erst nächste Runde kannst du wieder ziehen oder angreifen.</p>
        <p>Jede Ruine trägt das Zeichen ihrer Bewohner. Benachbarte Ruinen gehören häufig derselben Fraktion an. Untote, Goblins und Räuber bewachen jeweils vier oder fünf Ruinen. Sie zählen als Monster und kämpfen wie die Truppentypen in Klammern. Gegen Monster erhält dein Held +${W.monsterBonus.hero} Stärke und jeder Kampfmagier zusätzlich +${W.monsterBonus.mage}. Diese Boni gelten in allen Ruinen. Nach einem Sieg entsteht dort ein zufälliges Rohstofffeld. Solange dein Held dort steht, profitieren nur deine angrenzenden Siedlungen von Treffern. Der Drachenhort bleibt nach dem Sieg leer.</p>
        ${Object.entries(W.monsterThemes)
          .map(([id, t]) =>
            row(
              Art.monster(id) + t.name,
              t.units.map((name, i) => name + ' (' + W.units[i].name + ')').join(' · '),
            ),
          )
          .join('')}
        <p>Dein Held kann jedes erreichbare Ziel auch allein angreifen. Die Besatzungen nutzen dieselben Boni wie deine Truppen.</p>
        ${Object.values(W.expeditions)
          .map((site) =>
            row(
              site.count + ' × ' + site.name,
              W.armyText(site.army) +
                ' · ' +
                site.fame +
                ' Ruhm' +
                (site.rolls ? ' · Trefferzahl ' + site.rolls.join(' oder ') : ''),
            ),
          )
          .join('')}`,
      )}
      ${chapter(
        'Kämpfe und Versorgung',
        `
        <p>Für 1 AP kannst du mehrere Truppenarten gleichzeitig anwerben. Die Höchstmengen gelten je Truppenart. Alle eigenen Siedlungen zählen zusammen. Du kannst immer 1 Miliz anwerben. Jede Kaserne erhöht das Limit für Milizen um 1.</p>
        <p>Mit einer Kaserne kannst du pro Schießplatz 1 Bogenschützen anwerben. Ab zwei Siedlungen, darunter eine Stadt oder Metropole, kommen mit Kaserne pro Magierturm ab Stufe II 1 Kampfmagier und mit zusätzlicher Schmiede pro Stall 1 Ritter hinzu. Die Kosten fallen pro Einheit an.</p>
        <p>Einheiten erhalten Stärke nach den eingesetzten Rohstoffen. Holz zählt 10, Erz 16, Gold und Mana 14 je Stück. Milizen haben keinen Bonus. Alle Boni sind feste Zahlen. Jeder Bogenschütze erhält +${W.units[1].counter}, wenn ihm eine gegnerische Miliz gegenübersteht, und bei jeder Verteidigung zusätzlich +${W.archerDefense}. Jeder Ritter erhält +${W.units[2].counter}, wenn ihm eine Miliz oder ein Bogenschütze gegenübersteht. Gezählt werden Paare. 5 Bogenschützen gegen 3 Milizen bringen also 3 × ${W.units[1].counter} = +${3 * W.units[1].counter}. Bogenschützen und Ritter zählen ihre Gegner getrennt.</p>
        <p>Die Kampfkraft des Helden besteht aus +10 je Stufe, dem Volksbonus und laufenden Zaubern. Berufssoldaten bringen +${W.trainingBonus} Kampfkraft je Einheit im Heer. Die Kampfansicht zeigt sie golden hervorgehoben und getrennt von den Truppen.</p>
        <p>Kampfmagier erhalten je +${W.monsterBonus.mage} Stärke gegen Monster und +${W.mageSiege} bei Belagerungen, im Angriff wie in der Verteidigung. Die Vorschau enthält alle Boni, auch +20 für die Verteidigung im Gebirge. Beide Seiten addieren je einen W6 × 10. Die Verteidigung gewinnt Gleichstände. Bei extremem Kräfteverhältnis kann eine Schicksalswende das Ergebnis drehen. Für beide Seiten liegt die Siegchance immer zwischen 5 und 95 %.</p>
        <p>Die Vorschau wertet alle 36 Würfelpaare samt möglicher Schicksalswende aus. Die Ø-Verluste zeigen, wie viele Einheiten im Schnitt bei einem Sieg oder einer Niederlage fallen. Vorschau und Ergebnis runden Verluste auf ganze Einheiten auf.</p>
        <p>Bei gleicher Kampfkraft verlieren beide Seiten etwa 40 % ihrer Truppen, bei vorhandenen Truppen mindestens eine Einheit. Überlegenheit und günstige Konter reduzieren den Anteil. Auf beiden Seiten fallen zuerst Milizen, dann Bogenschützen, Kampfmagier und zuletzt Ritter. Nach einem gescheiterten Angriff auf eine Ruine bleibt mindestens ein Verteidiger zurück. Bei einem Sieg fällt die gesamte Besatzung. Der Drache kämpft allein und fällt nur bei einem Sieg des Angreifers. Der Verlierer eines Feldkampfs zieht sich zur eigenen Hauptstadt zurück.</p>
        <p>Für eine Belagerung stehe auf einem der drei Felder einer fremd kontrollierten Hauptstadt. Die verteidigende Armee hilft von überall, mit +40 je Siedlungsstufe und +40 je eigener Stadtmauer. Diese Boni gelten nur für die Verteidigung der eigenen Hauptstadt. Bei ihrer Rückeroberung bekommst du +20 Angriff. Bei Sieg wechselt die Kontrolle. Besitzer behalten Produktion und Bauplätze und können die Hauptstadt zurückerobern.</p>
        <p>Am Rundenende kostet jede angefangene Gruppe von drei Einheiten einen Rohstoff. Ritter und Kampfmagier zählen doppelt. Logistik senkt den Gesamtbedarf auf zwei Drittel, aufgerundet. Du zahlst je zur Hälfte Gold und Nahrung, bei ungeradem Bedarf ein Gold mehr.</p>
        <p>Pro fehlender Nahrung verlierst du eine Einheit, die schwächsten zuerst. Fehlender Sold senkt in der nächsten Runde die Kampfkraft aller Truppen um bis zu 50 %. Fehlt die Hälfte des Goldes, verlieren sie 25 %. Held und Befestigungen bleiben unverändert. Vorübergehende Zauber enden beim Rundenwechsel.</p>`,
      )}
      ${chapter(
        'Ruhmespunkte',
        `
        <p>Dorf 1, Stadt 2, Metropole 3 (Werte ersetzen sich). Ruinen I und II je 1, Ruinen III und IV je 2, Drache 4, abgeschlossener Forschungszweig 3. Der erste Magierturm der Stufe III bringt 2 Ruhm. Mächtige Zauber und die Stärke deines Volkes bringen weiteren Ruhm. Der Volksbonus beträgt bis zu 3 Punkte.</p>
        <p>Im Mehrspielermodus gibt es je 2 zusätzliche Punkte für die alleinige Führung in jeder Kategorie. Die Schwellen liegen bei ${W.rankMinimum.roads} zusammenhängenden Straßen, ${W.rankMinimum.power} Truppenstärke ohne Boni und ${W.rankMinimum.xp} Helden-EP. Für die längste Straße zählt ein durchgehender Weg. Jede Kante zählt nur einmal, an Abzweigungen wählst du den längsten Weg. Fremde Straßen dürfen keine gemeinsamen Eckpunkte haben. Bei Gleichstand entfällt der jeweilige Bonus. Die Krone zeigt die Wertung. Unten kannst du die Spielerübersicht und das Minilog getrennt einklappen. Deine Spaltenauswahl gilt für deinen Platz. Das Minilog zeigt alle Zugänge der Runde vor Ausgaben, dein Heer, seinen Unterhalt und Zauber mit ihrem Urheber. Über das Gruppensymbol öffnest du die Spielerübersicht mit den Vorräten, der Armeestärke und den aktiven Effekten aller Reiche.</p>`,
      )}
      ${btn('close', 'Verstanden', '', 'primary')}`,
      true,
    );
  }
  function handle(act, key) {
    if (!game) return;
    const p = player();
    switch (act) {
      case 'fold':
        updateView(p, { [key]: !p.view?.[key] });
        app.querySelector(`[data-do=fold][data-key="${key}"]`).focus({ preventScroll: true });
        break;
      case 'columns':
        configure(p);
        break;
      case 'default-columns':
      case 'apply-columns':
        updateView(p, {
          columns:
            act === 'default-columns'
              ? defaultColumns
              : [...dialog.querySelectorAll('.column-options input:checked')].map((el) => el.value),
        });
        break;
      case 'confirm':
        submit(JSON.parse(key), true);
        break;
      case 'cmd':
        submit(JSON.parse(key));
        break;
      case 'ready':
        game.handoff = null;
        save();
        render();
        break;
      case 'lobby':
        mode = '';
        dialog.close();
        setup();
        break;
      case 'menu':
        modal(
          'Spielmenü',
          stack(
            overviewButton +
              btn('rules', icon('book') + 'Spielregeln') +
              btn('history', icon('log') + 'Chronik') +
              (document.fullscreenEnabled ? btn('fullscreen', icon('full') + 'Vollbild') : '') +
              btn('lobby', icon('home') + 'Zurück zum Start') +
              btn('close', 'Weiterspielen', '', 'primary'),
          ),
        );
        break;
      case 'history':
        modal('Chronik', stack(game.history.map((h) => row('Runde ' + h.round, esc(h.text))).join('')));
        refreshDialog = () => handle('history');
        break;
      case 'overview':
        overview();
        break;
      case 'scores':
        modal('Ruhm', standings() + muted(victoryRule()) + overviewButton);
        break;
      case 'stock':
        stock();
        break;
      case 'profile':
        profile(game.players[+key]);
        refreshDialog = () => handle('profile', key);
        break;
      case 'cell':
        cell(+key);
        if (net && !p.ap) refreshDialog = () => handle('cell', key);
        break;
      case 'town':
        town(key);
        if (net && !p.ap) refreshDialog = () => handle('town', key);
        break;
      case 'build':
        build(key);
        break;
      case 'building':
        building(key);
        break;
      case 'research':
        research();
        break;
      case 'recruit':
        recruit();
        break;
      case 'spell':
        spell(key || undefined);
        break;
      case 'aim':
        aim(key);
        break;
      case 'trade':
        trade(key || undefined);
        break;
      case 'pass':
        modal(
          'Runde passen',
          `<p>Du verzichtest auf ${p.ap === 1 ? 'deinen letzten Aktionspunkt' : 'deine ' + p.ap + ' verbleibenden Aktionspunkte'} in dieser Runde.</p>
        ${storageWarningText(p)}
        ${command({ type: 'pass' }, 'Jetzt passen')}${btn('close', 'Weiterspielen')}`,
        );
        break;
      case 'road':
        planRoad();
        break;
      case 'village':
      case 'siege':
        setMode(act);
        break;
      case 'move':
        if (used('move')) return;
        if (p.effects.roots)
          modal(
            'Wurzeln',
            muted('Du bist bis zum Rundenende gebunden. Der Zauber Heilung hebt den Effekt auf.') +
              (W.affinities(p).includes('white') ? btn('spell', 'Lichtzauber', 'white') : ''),
          );
        else setMode('move');
        break;
      case 'cancel':
        setMode('');
        break;
      case 'zoom':
        enlarged = !enlarged;
        app.querySelector('.atlas').classList.toggle('enlarged', enlarged);
        app.querySelector('[data-do=zoom]').textContent = enlarged ? 'Ganze Karte' : 'Karte vergrößern';
        break;
      case 'reselect':
        selectStart(null);
        break;
      case 'pick':
        if (game.setup) {
          if (!draftSite) selectStart(key);
          else
            modal(
              p.home ? 'Zweites Dorf gründen' : 'Hauptstadt gründen',
              `<p>${name(p)}</p>${openingFields(draftSite)}` +
                muted('Dorf und angrenzende Straße sind kostenlos. Die Wahl ist anschließend verbindlich.') +
                command({ type: 'place', key: draftSite, edge: key }, 'Dorf und Straße setzen') +
                btn('close', 'Straße ändern') +
                btn('reselect', 'Anderer Standort'),
            );
        } else if (mode === 'road') {
          modal(
            'Straße bauen',
            muted(`Eine Kante für ${cost(W.roadCost)}. In diesem Zug kannst du keine weitere Straße bauen.`) +
              command({ type: 'road', edges: [key] }, 'Straße bauen · 1 AP'),
          );
        } else if (mode === 'village') {
          const known = W.productiveFields(game, p);
          const bonus = W.pioneer(game, p, key, known);
          const fields = game.vertices[key].cells
            .map((id) => {
              const c = game.cells[id];
              if (!c.roll) return row(W.terrain[c.type], 'Keine Produktion');
              const blocker = W.fieldBlocker(game, p, id);
              return row(
                item(c.type) + ' ' + W.terrain[c.type] + ' · ' + c.roll,
                (known.has(id) ? 'Bereits erschlossen' : 'Neu') +
                  ' · +1 ' +
                  resourceName(c.type) +
                  ' je Treffer' +
                  (blocker ? ' · derzeit blockiert durch ' + name(blocker) : ''),
              );
            })
            .join('');
          modal(
            'Dorf gründen',
            stack(fields) +
              muted(
                bonus.extra
                  ? 'Pionierbonus · +1 Holz und 1 Ertrag eines zufälligen neuen Feldes'
                  : bonus.wood
                    ? 'Pionierbonus · +1 Holz'
                    : 'Kein Pionierbonus',
              ) +
              cost(W.villageCost(game, p)) +
              command({ type: 'village', key }, 'Dorf gründen · 1 AP'),
          );
        } else if (mode === 'siege')
          modal('Hauptstadt', battle(p, game.players[game.vertices[key].town.control], key), true);
        break;
    }
  }
  setup();
})();
