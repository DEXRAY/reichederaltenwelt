// Local seats, heraldry, release date and entry into online play.
'use strict';

function createLobby(view, ui, workshop) {
  const { line, W, btn, icon, esc, app, tool, corners, bonusInfo, name, levels, raceInfo, dialog } = ui;
  const { bonusLine, symbols, note } = ui;

  const brand = `<div class="brand">
    <div class="crown">${line}<img src="assets/icons/crown.svg" alt="">${line}</div>
    <h1>Reiche <small>der</small><br>Alten Welt</h1>
  </div>`;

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
    // A finished or abandoned game makes room for the map everybody sees right now.
    if (view.net || view.game) view.map = Atlas.daily();
    view.net?.close();
    view.net = null;
    view.roomDraft = null;
    view.game = null;
    view.draftSite = null;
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
            <button type="button" data-do="local" aria-pressed="${!view.onlineMenu}">Lokal</button>
            <button type="button" data-do="online" aria-pressed="${view.onlineMenu}">${icon('users')} Online spielen</button>
          </div>
          ${
            view.onlineMenu
              ? onlineEntry()
              : `
          <div class="labelrow">Spieleranzahl <span>${icon('users')} ${view.count === 1 ? 'Solo' : 'Hotseat'}</span></div>
          <div class="numbers" role="group" aria-label="Spieleranzahl">
            ${[1, 2, 3, 4, 5, 6].map((n) => `<button data-do="count" data-key="${n}" aria-pressed="${n === view.count}">${n}</button>`).join('')}
          </div>
          ${goalEntry()}
          ${
            view.count === 1
              ? `<label class="solo-bonuses">
            <input id="solo-bonuses" type="checkbox" ${view.soloBonuses ? 'checked' : ''} aria-describedby="bonus-info">
            Rangboni aktivieren
          </label>
          <p id="bonus-info">${bonusInfo}</p>`
              : ''
          }
          <div class="seats">${view.seats
            .slice(0, view.count)
            .map(
              (s, i) => `
            <div class="seat">
              ${btn('heraldry', Art.crest(s.color, s.emblem), i, 'shield-picker', false, 'Farbe und Wappen · Spieler ' + (i + 1))}
              <label class="name-field"><input aria-label="Name Spieler ${i + 1}" maxlength="18" data-seat="${i}" value="${name(s)}" placeholder="Spieler ${i + 1}" autocomplete="off">${icon('edit')}</label>
              <label class="select-field"><select aria-label="Volk Spieler ${i + 1}" data-race="${i}" aria-describedby="mana-${i} race-${i}">
                ${W.races.map((r, j) => `<option value="${j}" ${s.race === j ? 'selected' : ''}>${r.name}</option>`).join('')}
              </select>${icon('down')}</label>
              ${
                i === 0
                  ? ''
                  : `<label class="select-field controller"><select aria-label="Spielertyp Spieler ${i + 1}" data-computer="${i}">
                  <option value="">Mensch</option>${levels(s.computer, 'KI ')}
                </select>${icon('down')}</label>`
              }
              <div class="seat-mana" id="mana-${i}">${startMana(s)}</div>
              <small class="race-info" id="race-${i}" aria-live="polite" ${s.computer ? 'hidden' : ''}>${symbols(W.races[s.race].bonus)}</small>
            </div>`,
            )
            .join('')}</div>
          ${btn('start', icon('swords') + 'Partie starten', '', 'primary start')}
          ${view.saved ? btn('resume', view.saved.win ? 'Ergebnis anzeigen' : view.saved.setup ? 'Gründung fortsetzen' : 'Partie fortsetzen · Runde ' + view.saved.round, '', 'resume') : ''}
          `
          }
          ${onlineResume}
          ${(view.onlineMenu ? recent?.outdated : view.oldSave) ? '<p class="old-save">Spielstand einer anderen Version. Bitte eine neue Partie starten.</p>' : ''}
        </div>
      </section>
      <section class="world">
        ${workshop.picture(view.map)}
        ${view.onlineMenu ? '' : `<div class="world-tools">${btn('shuffle', icon('shuffle') + 'Karte mischen', '', 'shuffle')}${btn('map', icon('edit') + 'Karte ändern', '', 'shuffle')}</div>`}
      </section>`;
    app.querySelector('.lobby').append(release);
  }

  // People see the starting mana, which also names their schools, and the bonus below it.
  // For a computer all of that waits behind the book symbol.
  const startMana = ({ race, computer }) =>
    computer
      ? note(W.races[race].name, raceInfo(W.races[race]))
      : `<span class="race-start" title="Startmana und Zauberschulen">${bonusLine(W.races[race])}</span>`;
  // Update in place, so the changed field keeps its focus.
  function showRace(i) {
    const seat = view.seats[i];
    app.querySelector('#mana-' + i).innerHTML = startMana(seat);
    const bonus = app.querySelector('#race-' + i);
    bonus.innerHTML = symbols(W.races[seat.race].bonus);
    bonus.hidden = !!seat.computer;
  }

  // Suggested lengths of a game. The field beside them still accepts any other goal.
  const goals = [
    {
      target: W.target,
      title: 'Aufstieg',
      length: 'kurz',
      info: 'Jeder frühe Ausbau zählt. Die stärksten Ruinen bleiben meist unberührt.',
    },
    {
      target: 36,
      title: 'Blütezeit',
      length: 'mittel',
      info: 'Mehr Raum für große Städte, Magie und Feldzüge.',
    },
    {
      target: 48,
      title: 'Legende',
      length: 'lang',
      info: 'Auch für die stärksten Ruinen und den Drachen bleibt Zeit.',
    },
  ];
  const isGoal = ({ target }) => target === Number(view.targetInput);
  const goalInfo = () =>
    (goals.find(isGoal)?.info ?? 'Eigenes Ruhmziel.') + ' Die Wertung erfolgt ab dem ersten Rundenende.';
  function goalEntry() {
    return `<div class="goal-entry">
      <label class="labelrow goal">${icon('crown')} Ruhmpunkte zum Sieg
        <input id="target" type="number" min="1" max="${Number.MAX_SAFE_INTEGER}" required value="${esc(view.targetInput)}">
      </label>
      <div class="goals" role="group" aria-label="Partielänge">
        ${goals.map((goal) => `<button type="button" data-do="goal" data-key="${goal.target}" aria-pressed="${isGoal(goal)}">${goal.title}<small>${goal.target} · ${goal.length}</small></button>`).join('')}
      </div>
      <p class="goal-info" aria-live="polite">${goalInfo()}</p>
    </div>`;
  }
  // Update in place, so the field keeps its focus while typing.
  function setGoal(text) {
    view.targetInput = text;
    const input = app.querySelector('#target');
    if (input.value !== text) input.value = text;
    app
      .querySelectorAll('.goals button')
      .forEach((button, i) => button.setAttribute('aria-pressed', isGoal(goals[i])));
    app.querySelector('.goal-info').textContent = goalInfo();
  }

  function onlineEntry() {
    return `<div class="online-entry">
      <h2>${line}Onlinepartie${line}</h2>
      ${goalEntry()}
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

  const colorNames = ['Rot', 'Blau', 'Grün', 'Violett', 'Orange', 'Türkis'];
  const motifNames = ['Löwe', 'Adler', 'Lilie', 'Stern', 'Widder', 'Sonne'];
  function heraldry(seat, id) {
    const choices = (field, names) =>
      names
        .map((label, i) => {
          const locked =
            field === 'color' && view.net?.state.roster.some((m, j) => j !== id && m.ready && m.color === i);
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

  return { heraldry, bindHeraldry, setup, setGoal, showRace, readHeraldry };
}
