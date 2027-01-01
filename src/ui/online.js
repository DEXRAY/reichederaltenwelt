// Network lobby, reconnects and projecting host snapshots onto the local view.
'use strict';

function createOnlineLobby(view, ui, lobby, workshop, render) {
  const {
    dialog,
    app,
    W,
    modal,
    name,
    levels,
    raceInfo,
    btn,
    corners,
    esc,
    terms,
    icon,
    crest,
    computerLabel,
    notice,
    stack,
    row,
    muted,
    player,
  } = ui;
  const { heraldry, bindHeraldry, setup, readHeraldry } = lobby;

  function openRoom(options) {
    view.net?.close();
    dialog.close();
    view.mode = '';
    view.roomDraft = null;
    view.roomMap = null;
    view.game = null;
    view.onlineMenu = true;
    view.net = new Online(options, onlineState, onlineStatus);
    roomScreen();
    view.net.start();
  }
  function connectionText() {
    if (view.net.statusText) return view.net.statusText;
    if (view.net.data.pending) return 'Bestätigung vom Host ausstehend …';
    if (view.net.storageWarning) return 'Speichern nicht möglich. Bitte diesen Tab geöffnet lassen.';
    return '';
  }
  function onlineStatus() {
    if (!view.game) return roomScreen();
    const bar = app.querySelector('.online-bar');
    if (bar) bar.innerHTML = onlineBar();
  }

  function computerDialog(key) {
    const { roster } = view.net.state;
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
    const state = view.net.state;
    const message = connectionText();
    if (!state) {
      app.innerHTML = `<section class="panel setup-box connecting">${corners}<h2>${view.net.host ? 'Raum eröffnen' : 'Raum ' + view.net.data.code}</h2>
      <p role="status">${esc(message || 'Verbindung wird aufgebaut …')}</p>
      ${btn('online-back', 'Zurück zum Start', '', 'resume')}</section>`;
      return;
    }
    const { roster, id, code, target, map } = state;
    const me = roster[id];
    if (!view.roomDraft || me.ready)
      view.roomDraft = { name: me.name, race: me.race, color: me.color, emblem: me.emblem };
    if (roster.some((m, j) => j !== id && m.ready && view.roomDraft.color === m.color))
      view.roomDraft.color = me.color;
    const ready = roster.filter((m) => m.ready && m.connected).length;
    const busy = !!view.net.data.pending || view.net.stopped;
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
          <h2>${btn('heraldry', Art.crest(view.roomDraft.color, view.roomDraft.emblem), id, 'shield-picker', locked, 'Farbe und Wappen')} Dein Reich</h2>
          <label>Dein Name<input id="online-name" maxlength="18" required autocomplete="off" value="${esc(view.roomDraft.name)}" ${locked ? 'disabled' : ''}></label>
          <label>Dein Volk<select id="online-race" ${locked ? 'disabled' : ''}>${W.races
            .map(
              (r, j) =>
                `<option value="${j}" ${j === view.roomDraft.race ? 'selected' : ''}>${r.name}</option>`,
            )
            .join('')}</select></label>
          <small id="online-race-info">${raceInfo(W.races[view.roomDraft.race])}</small>
          ${btn('online-ready', me.ready ? 'Auswahl ändern' : icon('check') + 'Bereit', '', me.ready ? '' : 'primary', busy)}
        </section>
        <section class="panel setup-box room-seats">${corners}
          <h2>${icon('users')} ${ready} von ${roster.length} bereit</h2>
          ${roster
            .map(
              (m, i) => `<div class="room-seat">${crest(i)}
            <div>${name(m)}${i === id ? ' (du)' : ''}<small>${i === 0 ? 'Host · ' : ''}${m.ready ? W.races[m.race].name : 'Wählt ein Volk'}${computerLabel(m)}</small></div>
            ${
              m.computer && view.net.host
                ? btn('online-computer', icon('edit') + 'Ändern', i, '', busy)
                : !m.connected && view.net.host
                  ? btn('online-remove', 'Entfernen', i, '', busy)
                  : `<span class="${!m.connected ? 'short' : m.ready ? 'good' : 'muted'}">${!m.connected ? 'Offline' : m.ready ? 'Bereit' : 'Offen'}</span>`
            }</div>`,
            )
            .join('')}
          ${view.net.host && roster.length < 6 ? btn('online-computer', '+ Computer hinzufügen', '', 'add-computer', busy) : ''}
          <small>${view.net.host ? 'Teile den Code mit deinen Mitspielern. Sobald alle bereit sind, kannst du starten.' : 'Der Host startet die Partie, wenn alle bereit sind.'}</small>
          ${view.net.host ? btn('online-start', icon('swords') + 'Partie starten', '', 'primary', busy || roster.length < 2 || ready !== roster.length) : ''}
        </section>
        <section class="panel setup-box room-map">${corners}
          ${workshop.picture(map)}
          ${view.net.host ? btn('map', icon('edit') + 'Karte ändern', '', '', busy) : ''}
          <small>${view.net.host ? 'Nach einem Kartenwechsel bestätigen alle Mitspieler neu, dass sie bereit sind.' : 'Der Host wählt die Karte.'}</small>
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
    // Founding is serial, so nobody but the seat shown beside the map is to move.
    if (view.game.setup)
      return `${btn('online-roster', icon('users') + 'Raum ' + view.net.state.code)}
        <strong>${name(view.game.players[view.net.state.id])}</strong>
        <span role="status">${esc(connectionText())}</span>`;
    const waiting = view.game.players.filter((p) => !p.done);
    const { roster, code, offers } = view.net.state;
    const open = waiting.map((p) => name(p) + (roster[p.id].connected ? '' : ' (offline)')).join(', ');
    return `${btn('online-roster', icon('users') + 'Raum ' + code)}
      <strong aria-live="polite">${roster.length - waiting.length}/${roster.length} fertig</strong>
      <span class="open-turns" title="${open}">Noch am Zug · ${open}</span>
      ${offers.length ? btn('online-offers', 'Handel (' + offers.length + ')', '', 'trade-alert') : ''}
      <span role="status">${esc(connectionText())}</span>`;
  }
  function endPanel() {
    return `<div class="end-panel"><h3>${icon('check')} Runde beendet</h3>
      <p>Noch am Zug · ${view.game.players
        .filter((o) => !o.done)
        .map(name)
        .join(', ')}</p>
      <small>Du kannst die Karte und die Chronik weiter ansehen. Die nächste Runde startet automatisch.</small>
      ${btn('history', icon('log') + 'Chronik')}</div>`;
  }
  function onlineState(state, result) {
    if (!state.game) {
      const replaced = view.roomMap && view.roomMap !== state.map;
      view.roomMap = state.map;
      roomScreen();
      if (result?.error) notice(result.error);
      else if (replaced) notice('Die Karte wurde geändert. Bestätigt bitte erneut, dass ihr bereit seid.');
      return;
    }
    const oldRound = view.game?.round;
    const preserve =
      oldRound === state.game.round &&
      view.game?.setup?.step === state.game.setup?.step &&
      !result &&
      !state.game.win;
    if (!preserve) view.draftSite = null;
    const scroll = preserve && app.querySelector('.field')?.scrollTop;
    view.game = state.game;
    if (!view.game.setup) view.game.active = state.id;
    view.game.players[state.id].view = view.net.data.view;
    if (!preserve) view.mode = '';
    render(preserve);
    if (scroll) app.querySelector('.field').scrollTop = scroll;
    if (preserve && dialog.open && view.refreshDialog) {
      const area = dialog.querySelector('.contents');
      const { scrollTop, scrollLeft } = area;
      // The turn log grows at its end. Keep following it there, otherwise hold the reading position.
      const follow =
        area.querySelector('.chronicle') && area.scrollHeight - area.clientHeight - scrollTop < 2;
      view.refreshDialog();
      if (!follow) dialog.querySelector('.contents').scrollTo(scrollLeft, scrollTop);
    }
    if (view.game.win) return;
    if (result?.error) {
      modal(
        'Aktion nicht möglich',
        `<p>${esc(result.error)}</p>${btn('close', 'Verstanden', '', 'primary')}`,
      );
    } else if (result?.attack) {
      modal('Kampfbericht', '<p>' + esc(result.message) + '</p>' + btn('close', 'Weiter', '', 'primary'));
    } else if (oldRound && oldRound !== view.game.round) {
      notice('Runde ' + view.game.round + ' beginnt. Die neuen Erträge stehen im Botenbericht.');
    } else if (result?.message && !view.game.setup) notice(result.message);
  }
  function sendOnline(action) {
    if (!view.net.request(action)) {
      if (dialog.open) dialog.close();
      notice(connectionText() || 'Bitte warte auf die Verbindung zum Host.');
    }
  }
  function showRoster() {
    modal(
      'Raum ' + view.net.state.code,
      stack(
        view.game.players
          .map((p, i) =>
            row(
              name(p) + (i === 0 ? ' · Host' : ''),
              (p.computer
                ? 'KI ' + W.difficulties[p.computer]
                : view.net.state.roster[i].connected
                  ? 'Verbunden'
                  : 'Offline') +
                ' · ' +
                (view.game.setup
                  ? W.towns(view.game, p).length + ' von 2 Dörfern'
                  : p.done
                    ? 'Runde beendet'
                    : p.ap + ' AP'),
            ),
          )
          .join(''),
      ) +
        muted(
          view.game.setup
            ? name(player()) + ' setzt gerade ein Dorf mit Straße.'
            : 'Alle ziehen gleichzeitig. Die nächste Runde beginnt, wenn alle fertig sind.',
        ),
    );
    view.refreshDialog = showRoster;
  }
  function showOffers() {
    modal(
      'Handelsangebote',
      view.net.state.offers
        .map((o) => {
          const mine = o.from === view.game.active;
          const { give, take, amount: quantity, receive } = o.cmd;
          const giveText = quantity + ' ' + W.goods[give],
            takeText = receive + ' ' + W.goods[take];
          return stack(
            row(
              'Handel mit ' + name(view.game.players[mine ? o.to : o.from]),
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
    view.refreshDialog = showOffers;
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
        confirmReplacement({ target: input.valueAsNumber, map: view.map }, 'Neuen Raum eröffnen');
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
        sendOnline({
          kind: 'ready',
          ...view.roomDraft,
          map: view.net.state.map,
          ready: !view.net.state.roster[view.net.state.id].ready,
        });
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

  return { onlineBar, endPanel, openRoom, onlineClick, roomScreen, sendOnline };
}
