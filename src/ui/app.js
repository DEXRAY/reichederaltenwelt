// Wire the screens to the same browser state and dispatch user input.
'use strict';

(() => {
  // Mutable browser state shared by the controllers. Only view.game is the rules snapshot.
  const view = {
    seats: Array.from({ length: 6 }, (_, i) => ({
      name: 'Spieler ' + (i + 1),
      race: i % World.races.length,
      color: i,
      emblem: i,
    })),
    count: 2,
    targetInput: String(World.target),
    soloBonuses: false,
    map: Atlas.daily(),
    game: null,
    saved: null,
    oldSave: false,
    net: null,
    roomDraft: null,
    roomMap: null,
    onlineMenu: false,
    mode: '',
    draftSite: null,
    rangeOf: null,
    refreshDialog: null,
    storageWarning: false,
    noticeTimer: null,
  };
  const ui = createComponents(view);
  Object.assign(ui, createHints(ui));
  Object.assign(ui, createDuel(view, ui));
  const camera = createCamera(ui.app);
  const {
    player,
    notice,
    W,
    defaultName,
    app,
    raceInfo,
    dialog,
    blocked,
    modal,
    muted,
    btn,
    name,
    foodWarning,
    esc,
    row,
    amount,
    stack,
    icon,
    command,
    used,
    cost,
    item,
    resourceName,
    note,
    openRule,
  } = ui;
  const workshop = createWorkshop(ui);
  const lobby = createLobby(view, ui, workshop);
  const { setup, setGoal, heraldry, bindHeraldry, readHeraldry } = lobby;
  const online = createOnlineLobby(view, ui, lobby, workshop, (keepDialog) => render(keepDialog));
  const { openRoom, onlineClick, roomScreen, sendOnline } = online;
  const panels = createDashboard(view, ui, save);
  const { updateView, folded, configure, defaultColumns, overview, standings, dispatchDetails } = panels;
  const { stock, profile, research, recruit, spell, aim, trade, storageWarningText } = createDialogs(
    view,
    ui,
    submit,
  );
  const { cell, battle, heroPanel } = createHeroPanel(view, ui);
  const { town, build, building, planRoad } = createConstruction(view, ui, setMode, battle);
  const { rules, victoryRule } = createHelp(view, ui);
  const chronicle = createChronicle(view, ui);
  const { render, selectStart, overviewButton, openingFields } = createBoard(
    view,
    ui,
    online,
    panels,
    heroPanel,
    camera,
  );

  const saveKey = 'reiche-der-alten-welt-1';

  document.querySelector('#sea').innerHTML =
    Art.definitions() +
    `
    <svg class="route" viewBox="0 0 1440 900" preserveAspectRatio="none">
      <path d="M-20 720Q210 730 395 842T796 702M1026-20Q1113 62 1246 104T1463 296"/>
    </svg>${Art.ship}${Art.compass}`;

  function save() {
    if (view.net) {
      view.net.data.view = player().view || {};
      view.net.save();
      return;
    }
    view.saved = view.game;
    try {
      localStorage.setItem(saveKey, JSON.stringify(view.game));
    } catch {
      if (!view.storageWarning) notice('Speichern ist hier nur bis zum Neuladen möglich.');
      view.storageWarning = true;
    }
  }

  // A name the player typed stays. A suggested one follows the difficulty and the realm.
  function changeSeat(i, change) {
    const seat = view.seats[i];
    const suggested = !seat.name.trim() || seat.name === defaultName(i, seat);
    Object.assign(seat, change);
    if (!suggested) return;
    seat.name = defaultName(i, seat);
    app.querySelector(`[data-seat="${i}"]`).value = seat.name;
  }

  function start() {
    camera.reset();
    view.oldSave = false;
    view.game = W.create(
      view.seats.slice(0, view.count).map((s, i) => ({ ...s, name: s.name.trim() || defaultName(i, s) })),
      Atlas.create(view.map, view.count).board,
      Number(view.targetInput),
      view.soloBonuses,
    );
    computerTurns(render);
  }
  const thinking = document.querySelector('#thinking');
  const team = ComputerTeam.browser();
  // Extreme computers look ahead for a moment. Their threads keep the page alive.
  // Saving first keeps the human's own action, and resuming a saved game continues the computers.
  async function computerTurns(done) {
    const turns = Computer.turns(view.game);
    let cmd;
    const finish = () => {
      app.inert = false;
      thinking.hidden = true;
      save();
      done();
    };
    save();
    while (!turns.next(cmd).done) {
      cmd = null;
      if (view.game.setup || player().computer !== 'extreme') continue;
      think(player());
      cmd = await team.choose(view.game);
    }
    finish();
  }
  function think(p) {
    app.inert = true;
    dialog.close();
    document.querySelector('#notice').classList.remove('visible');
    thinking.textContent = p.name + ' überlegt …';
    thinking.hidden = false;
  }
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && view.net) {
      const resume = Online.latest();
      if (resume && !resume.outdated) openRoom({ resume });
      else setup();
    }
  });
  app.addEventListener('input', (e) => {
    const d = e.target.dataset;
    if (e.target.id === 'solo-bonuses') view.soloBonuses = e.target.checked;
    if (e.target.id === 'target') setGoal(e.target.value);
    if (view.roomDraft && e.target.id === 'online-name') view.roomDraft.name = e.target.value;
    if (view.roomDraft && e.target.id === 'online-race') {
      view.roomDraft.race = Number(e.target.value);
      app.querySelector('#online-race-info').innerHTML = raceInfo(W.races[view.roomDraft.race]);
    }
    if (d.seat !== undefined) view.seats[d.seat].name = e.target.value;
    if (d.computer !== undefined) changeSeat(Number(d.computer), { computer: e.target.value });
    if (d.race !== undefined) {
      changeSeat(Number(d.race), { race: Number(e.target.value) });
      const race = W.races[e.target.value];
      document.getElementById('race-' + d.race).innerHTML = raceInfo(race);
    }
  });
  app.addEventListener('focusin', (e) => {
    if (e.target.hasAttribute('data-seat')) e.target.select();
  });
  document.addEventListener('keydown', (e) => {
    // Escape closes an open rule first and leaves the view behind it alone.
    if (e.key === 'Escape' && !dialog.open && !openRule()) {
      if (view.draftSite) selectStart(null);
      if (view.mode) setMode('');
    }
    if ((e.key === ' ' || e.key === 'Enter') && e.target.matches('g.hit')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    mapKeys(e);
  });
  // Plus, minus and zero zoom, the arrows move an enlarged map. Scrollable panels keep their arrows.
  function mapKeys(e) {
    if (dialog.open || app.inert || !app.querySelector('.atlas') || e.ctrlKey || e.metaKey || e.altKey)
      return;
    if (e.target.matches('input, select, textarea')) return;
    const arrow = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (e.key === '+') camera.zoom(1);
    else if (e.key === '-') camera.zoom(-1);
    else if (e.key === '0') camera.reset();
    else if (arrow && camera.zoomed() && !e.target.closest('.dock, .side')) camera.pan(...arrow);
    else return;
    e.preventDefault();
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-do]');
    if (!el || el.disabled) return;
    const { do: act, key } = el.dataset;
    if (blocked(act)) return;
    if (act.startsWith('online-')) return onlineClick(act, key);
    switch (act) {
      case 'heraldry': {
        const seat = view.net ? view.roomDraft : view.seats[+key];
        modal(
          'Farbe und Wappen',
          heraldry(seat, +key) +
            muted(
              view.net ? 'Bereite Spieler behalten ihre Farbe.' : 'Schon vergebene Farben werden getauscht.',
            ) +
            btn('apply-shield', 'Übernehmen', key, 'primary'),
        );
        bindHeraldry();
        break;
      }
      case 'apply-shield': {
        const choice = readHeraldry();
        dialog.close();
        if (view.net) {
          Object.assign(view.roomDraft, choice);
          roomScreen();
        } else {
          const seat = view.seats[+key];
          const other = view.seats.find((s) => s.color === choice.color);
          other.color = seat.color;
          Object.assign(seat, choice);
          setup();
        }
        break;
      }
      case 'local':
      case 'online':
        view.onlineMenu = act === 'online';
        setup();
        break;
      case 'fullscreen':
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        ).catch(() => notice('Vollbild ist hier nicht verfügbar.'));
        break;
      case 'count':
        if (view.count !== +key) {
          view.count = +key;
          setup();
        }
        break;
      case 'goal':
        setGoal(key);
        break;
      case 'shuffle':
        view.map = Atlas.label(Atlas.parse(view.map).options, Atlas.randomNumber());
        app.querySelector('.world-map').outerHTML = workshop.picture(view.map);
        break;
      case 'map':
        workshop.open(view.net ? view.net.state.map : view.map);
        break;
      case 'apply-map':
        dialog.close();
        if (view.net) sendOnline({ kind: 'map', map: workshop.chosen() });
        else {
          view.map = workshop.chosen();
          setup();
        }
        break;
      case 'start':
        if (!document.querySelector('#target').reportValidity()) break;
        if (view.saved && !view.saved.win)
          modal(
            'Neue Partie',
            `<p>Die gespeicherte Partie aus Runde ${view.saved.round} wird ersetzt.</p>${btn('replace', 'Neue Partie starten', '', 'primary')}`,
          );
        else start();
        break;
      case 'replace':
        dialog.close();
        start();
        break;
      case 'resume':
        view.game = W.restore(view.saved);
        computerTurns(render);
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
    if (data && data.version !== W.version) view.oldSave = true;
    else if (data?.players && !data.online) view.saved = W.restore(data);
  } catch {
    /* Private browsing can disable storage. */
  }

  function submit(cmd, confirmed = false) {
    let message;
    try {
      if (view.net && cmd.intent !== Room.intent(view.game, cmd))
        throw new Error('Das Ziel hat sich geändert. Bitte wähle es erneut.');
      if (!confirmed) {
        const risks = W.foodRisks(view.game, cmd);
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
      if (view.net) {
        sendOnline({ kind: 'act', cmd });
        return;
      }
      message = W.act(view.game, cmd);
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
    view.mode = '';
    view.draftSite = null;
    document.querySelector('#notice').classList.remove('visible');
    computerTurns(() => report(cmd, message));
  }
  function report(cmd, message) {
    render();
    if (cmd.type === 'place') {
      if (!view.game.setup && !view.game.handoff) notice('Die Gründung ist abgeschlossen. Runde 1 beginnt.');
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
    } else if (!view.game.handoff && !view.game.win) {
      if (cmd.type !== 'dismiss' && player().used.at(-1) === 'attack')
        modal('Kampfbericht', '<p>' + esc(message) + '</p>' + btn('close', 'Weiter', '', 'primary'));
      else notice(message);
    }
  }
  function setMode(next) {
    view.mode = next;
    render();
    if (view.mode && innerWidth <= 850) document.querySelector('.atlas').scrollIntoView({ block: 'nearest' });
  }

  function handle(act, key) {
    if (!view.game) return;
    const p = player();
    switch (act) {
      case 'fold':
        updateView(p, { folded: !folded(p) });
        app.querySelector('[data-do=fold]').focus({ preventScroll: true });
        break;
      case 'columns':
        configure(p);
        break;
      case 'default-columns':
      case 'apply-columns':
        updateView(p, {
          columns:
            act === 'default-columns'
              ? defaultColumns()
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
        view.game.handoff = null;
        save();
        render();
        break;
      case 'lobby':
        camera.reset();
        view.mode = '';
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
        chronicle.show();
        break;
      case 'copy-history':
        chronicle.copy();
        break;
      case 'dispatch':
        dispatchDetails();
        break;
      case 'overview':
        overview();
        break;
      case 'scores':
        modal(
          'Ruhm',
          standings() +
            muted(`Sieg ab ${view.game.target} Ruhm am Rundenende` + note('Sieg', victoryRule())) +
            overviewButton,
        );
        break;
      case 'stock':
        stock();
        break;
      case 'profile':
        profile(view.game.players[+key]);
        view.refreshDialog = () => handle('profile', key);
        break;
      case 'cell':
        cell(+key);
        if (view.net && !p.ap) view.refreshDialog = () => handle('cell', key);
        break;
      case 'town':
        town(key);
        if (view.net && !p.ap) view.refreshDialog = () => handle('town', key);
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
        setMode(act);
        break;
      case 'siege':
        modal(
          'Belagerung · ' + W.townName(view.game, key),
          battle(p, view.game.players[view.game.vertices[key].town.control], key),
          true,
        );
        break;
      case 'move':
        if (used('move')) return;
        setMode('move');
        break;
      case 'cancel':
        setMode('');
        break;
      case 'range':
        dialog.close();
        view.rangeOf = +key;
        setMode('range');
        break;
      case 'zoom-in':
      case 'zoom-out':
        camera.zoom(act === 'zoom-in' ? 1 : -1);
        break;
      case 'zoom-all':
        camera.reset();
        break;
      case 'zoom-hero':
        camera.show(Art.spot(view.game.cells[p.pos]));
        break;
      case 'locate':
        dialog.close();
        if (innerWidth <= 850) app.querySelector('.atlas').scrollIntoView({ block: 'nearest' });
        camera.show(Art.spot(view.game.vertices[key]));
        break;
      case 'reselect':
        selectStart(null);
        break;
      case 'pick':
        if (view.game.setup) {
          if (!view.draftSite) selectStart(key);
          else
            modal(
              p.home ? 'Zweites Dorf gründen' : 'Hauptstadt gründen',
              `<p>${name(p)}</p>${openingFields(view.draftSite)}` +
                muted('Dorf und angrenzende Straße sind kostenlos. Die Wahl ist anschließend verbindlich.') +
                command({ type: 'place', key: view.draftSite, edge: key }, 'Dorf und Straße setzen') +
                btn('close', 'Straße ändern') +
                btn('reselect', 'Anderer Standort'),
            );
        } else if (view.mode === 'road') {
          modal(
            'Straße bauen',
            muted(`Eine Kante für ${cost(W.roadCost)}. In diesem Zug kannst du keine weitere Straße bauen.`) +
              command({ type: 'road', edges: [key] }, 'Straße bauen · 1 AP'),
          );
        } else if (view.mode === 'village') {
          const known = W.productiveFields(view.game, p);
          const bonus = W.pioneer(view.game, p, key, known);
          const fields = view.game.vertices[key].cells
            .map((id) => {
              const c = view.game.cells[id];
              if (!c.roll) return row(W.terrain[c.type], 'Keine Produktion');
              const blocker = W.fieldBlocker(view.game, p, id);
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
              cost(W.villageCost(view.game, p)) +
              command({ type: 'village', key }, 'Dorf gründen · 1 AP'),
          );
        }
        break;
    }
  }
  setup();
})();
