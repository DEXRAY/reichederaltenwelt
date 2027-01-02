// The host is the sole writer. Neither the seat number nor dice come from a command.
const Room = ((W, AI, Maps) => {
  'use strict';
  function requireValid(condition, message = 'Ungültige Anfrage.') {
    if (!condition) throw new Error(message);
  }
  function checkVersion(version) {
    requireValid(version === W.version, 'Andere Spielversion. Bitte alle das Spiel neu laden.');
  }
  // Everyone draws the map from its code, so it has to name one particular map.
  function checkMap(map) {
    requireValid(typeof map === 'string');
    const { options, number } = Maps.parse(map);
    requireValid(map === Maps.label(options, number), 'Ungültige Karte.');
  }
  // Six names per realm always leave one that none of the five other seats uses.
  const freeName = (others, seat, i) => {
    const name = W.computerName(seat, i);
    return others.some((m) => m.name === name) ? freeName(others, seat, i + 1) : name;
  };
  // Seats move up when somebody is removed, so their number alone may repeat a name.
  const freeNumber = (others, i) =>
    others.some((m) => m.name === 'Spieler ' + i) ? freeNumber(others, i + 1) : 'Spieler ' + i;
  const connectedSeat = (m, links) => m.token === null || !!m.computer || links.has(m.token);
  const humanSeat = (room, token) => room.members.findIndex((m) => !m.computer && m.token === token);
  function freeColor(members) {
    return [0, 1, 2, 3, 4, 5].find((c) => !members.some((m) => m.color === c));
  }
  function appearance(room, member, request) {
    const color = request.color ?? member.color;
    const emblem = request.emblem ?? member.emblem;
    requireValid(
      [color, emblem].every((i) => Number.isInteger(i) && i >= 0 && i < 6),
      'Ungültiges Wappen.',
    );
    const other = room.members.find((m) => m !== member && m.color === color);
    requireValid(!other?.ready, 'Diese Farbe ist schon vergeben. Bitte wähle eine andere.');
    if (other) other.color = member.color;
    Object.assign(member, { color, emblem });
  }
  function seat(token, id, others = []) {
    return {
      token,
      color: id,
      emblem: id,
      name: freeNumber(others, id + 1),
      race: id % W.races.length,
      ready: false,
      receipt: { seq: 0 },
    };
  }
  function create(code, session, target, map) {
    requireValid(
      typeof code === 'string' && /^\d{4}$/.test(code) && Number.isSafeInteger(target) && target > 0,
    );
    checkMap(map);
    return {
      version: W.version,
      code,
      session,
      target,
      map,
      members: [seat(null, 0)],
      game: null,
      offers: [],
      revision: 0,
    };
  }
  function join(room, hello) {
    checkVersion(room.version);
    checkVersion(hello.version);
    requireValid(hello.session === room.session, 'Der Code gehört inzwischen zu einer anderen Partie.');
    const { token } = hello;
    requireValid(typeof token === 'string' && /^[a-f0-9]{32}$/.test(token));
    const known = humanSeat(room, token);
    if (known >= 0) return known;
    requireValid(!room.game, 'Diese Partie läuft schon. Nutze den Wiedereinstieg im ursprünglichen Browser.');
    requireValid(room.members.length < 6, 'Der Raum ist voll.');
    const id = room.members.length;
    room.members.push({ ...seat(token, id, room.members), color: freeColor(room.members) });
    room.revision++;
    return id;
  }
  // Seats and acknowledgements are private. Only send the recipient's receipt, never any token.
  function snapshot(room, token, connected) {
    const id = humanSeat(room, token);
    requireValid(id >= 0);
    const { version, session, code, target, map, game, revision } = room;
    return {
      version,
      session,
      code,
      target,
      map,
      game,
      revision,
      id,
      roster: room.members.map((m) => ({
        name: m.name,
        race: m.race,
        color: m.color,
        emblem: m.emblem,
        ready: m.ready,
        computer: m.computer,
        connected: connectedSeat(m, connected),
      })),
      receipt: room.members[id].receipt,
      offers: room.offers.filter((o) => o.from === id || o.to === id),
    };
  }
  function lobby(room, id, request, connected, random) {
    const me = room.members[id];
    switch (request.kind) {
      case 'ready': {
        const { name, race, ready } = request;
        requireValid(
          typeof name === 'string' && name.trim() && name.length <= 18 && !/[<>"]/.test(name),
          'Bitte einen Namen mit höchstens 18 Zeichen ohne spitze Klammern oder Anführungszeichen wählen.',
        );
        requireValid(Number.isInteger(race) && W.races[race] && typeof ready === 'boolean');
        // Nobody gets ready for a map that the host has just replaced.
        requireValid(!ready || request.map === room.map, 'Der Host hat gerade die Karte geändert.');
        appearance(room, me, request);
        Object.assign(me, { name: name.trim(), race, ready });
        break;
      }
      case 'map': {
        requireValid(id === 0, 'Nur der Host kann die Karte ändern.');
        checkMap(request.map);
        if (request.map === room.map) break;
        room.map = request.map;
        for (const m of room.members) m.ready = !!m.computer;
        break;
      }
      case 'computer': {
        requireValid(id === 0, 'Nur der Host kann Computerspieler verwalten.');
        const { computer, race, id: slot } = request;
        requireValid(
          typeof computer === 'string' && Object.hasOwn(W.difficulties, computer),
          'Ungültige Spielstärke.',
        );
        requireValid(Number.isInteger(race) && W.races[race], 'Ungültiges Volk.');
        if (slot == null) {
          requireValid(room.members.length < 6, 'Der Raum ist voll.');
          const member = {
            name: freeName(room.members, { race, computer }, room.members.length),
            computer,
            race,
            ready: true,
            color: freeColor(room.members),
            emblem: room.members.length,
          };
          appearance(room, member, request);
          room.members.push(member);
        } else {
          const member = room.members[slot];
          requireValid(Number.isInteger(slot) && member?.computer, 'Ungültiger Computerplatz.');
          appearance(room, member, request);
          const others = room.members.filter((m) => m !== member);
          Object.assign(member, { name: freeName(others, { race, computer }, slot), computer, race });
        }
        break;
      }
      case 'remove': {
        requireValid(id === 0 && Number.isInteger(request.id) && request.id > 0);
        const member = room.members[request.id];
        requireValid(
          member && (member.computer || !connected.has(member.token)),
          'Dieser Spieler ist wieder verbunden.',
        );
        room.members.splice(request.id, 1);
        break;
      }
      case 'start': {
        requireValid(id === 0, 'Nur der Host kann starten.');
        requireValid(
          room.members.length >= 2 && room.members.every((m) => m.ready && connectedSeat(m, connected)),
          'Mindestens zwei Spieler müssen verbunden und alle bereit sein.',
        );
        const { board } = Maps.create(room.map, room.members.length);
        const g = W.create(room.members, board, room.target, false, random);
        g.online = true;
        room.game = g;
        break;
      }
      default:
        throw new Error('Die Partie hat noch nicht begonnen.');
    }
  }

  // Network messages disallow quotes in string values. Compare structured choices as one wire-safe token.
  const choiceToken = (choice) => encodeURIComponent(JSON.stringify(choice));

  // Protect the displayed target and automatic choices against concurrent changes.
  function intent(g, cmd) {
    const p = g.players[g.active];
    if (cmd.type === 'spell') return choiceToken(W.spellIntent(g, p, cmd));
    if (cmd.type === 'dismiss') return choiceToken(p.effects[cmd.slot]);
    if (cmd.type === 'siege') return [g.players[g.active].pos, g.vertices[cmd.key]?.town?.control].join('/');
    if (cmd.type !== 'move') return undefined;
    const occupant = g.players.find((p) => p.pos === cmd.index);
    const target = occupant ? 'p' + occupant.id : W.encounter(g.cells[cmd.index]) ? 'guards' : 'free';
    return g.players[g.active].pos + '/' + target;
  }
  function validateCommand(cmd) {
    requireValid(cmd && typeof cmd.type === 'string');
    if (cmd.type === 'move' || cmd.type === 'spell') requireValid(Number.isInteger(cmd.index));
    if (cmd.type === 'spell') {
      requireValid(typeof cmd.key === 'string' && Object.hasOwn(W.spells, cmd.key));
      requireValid(!!W.spells[cmd.key][cmd.index]);
      if (cmd.variant !== undefined) requireValid(typeof cmd.variant === 'string');
      if (cmd.enemy !== undefined) requireValid(Number.isInteger(cmd.enemy));
    }
    if (cmd.type === 'dismiss') requireValid(typeof cmd.slot === 'string');
    if (cmd.key != null) requireValid(typeof cmd.key === 'string');
    if (cmd.type === 'building') requireValid(typeof cmd.item === 'string');
    if (cmd.type === 'trade') {
      requireValid(typeof cmd.partner === 'string');
      const pairs = cmd.partner === 'market' ? cmd.exchanges : [cmd];
      requireValid(
        Array.isArray(pairs) && pairs.every((x) => typeof x.give === 'string' && typeof x.take === 'string'),
      );
    }
  }
  function action(room, id, request, random) {
    const current = room.game;
    requireValid(!current.win, 'Die Partie ist beendet.');
    requireValid(current.round === request.round, 'Diese Runde ist bereits vorbei.');
    if (current.setup) {
      requireValid(id === current.active, 'Ein anderes Reich setzt gerade sein Startdorf.');
      requireValid(
        request.kind === 'act' && request.cmd?.type === 'place',
        'Zuerst werden die Startdörfer gesetzt.',
      );
    }
    const actor = current.players[id];
    requireValid(!actor.done, 'Du hast diese Runde bereits beendet.');
    let cmd = request.cmd,
      from = id;
    if (request.kind === 'answer') {
      const offer = room.offers.find((o) => o.id === request.offer);
      requireValid(offer && (offer.to === id || offer.from === id), 'Dieses Angebot ist nicht mehr gültig.');
      if (request.accept === false) {
        room.offers = room.offers.filter((o) => o !== offer);
        return { message: 'Angebot geschlossen.' };
      }
      requireValid(offer.to === id && request.accept === true);
      cmd = offer.cmd;
      from = offer.from;
    } else {
      requireValid(request.kind === 'act');
      validateCommand(cmd);
      if (cmd.type === 'trade' && cmd.partner !== 'market') {
        requireValid(actor.ap > 0 && !actor.used.includes('trade'), 'Handel nicht mehr möglich.');
        const { other } = W.quoteTrade(current, actor, cmd);
        requireValid(!other.done && other.ap > 0, 'Der Handelspartner hat bereits abgeschlossen.');
        if (!other.computer) {
          requireValid(!room.offers.some((o) => o.from === id), 'Du hast schon ein offenes Angebot.');
          const { give, take, amount, receive, partner } = cmd;
          room.offers.push({
            id: id + '-' + request.seq,
            from: id,
            to: other.id,
            cmd: { type: 'trade', partner, give, take, amount, receive },
          });
          return { message: 'Handelsangebot gesendet.' };
        }
      }
    }
    // Discard the whole candidate on failure, including costs, dice effects and action points.
    const g = structuredClone(current);
    g.active = from;
    requireValid(cmd.intent === intent(g, cmd), 'Das Ziel hat sich geändert. Bitte wähle es erneut.');
    const attack = W.actionType(g, cmd) === 'attack';
    const message = W.act(g, cmd, random);
    if (!g.setup) g.active = 0;
    room.game = g;
    room.offers = room.offers.filter(
      (o) =>
        g.round === current.round &&
        !g.win &&
        g.players[o.from].ap > 0 &&
        g.players[o.to].ap > 0 &&
        !g.players[o.from].used.includes('trade'),
    );
    return { message, attack };
  }
  // One outstanding request per seat. Persist its result before broadcasting it so a lost
  // reply, a retransmission or a host reload cannot roll dice or spend an action twice.
  function dispatch(room, token, request, connected, random = Math.random) {
    checkVersion(room.version);
    checkVersion(request.version);
    requireValid(request.session === room.session);
    const id = humanSeat(room, token);
    requireValid(id >= 0);
    const me = room.members[id];
    const { seq } = request;
    requireValid(Number.isSafeInteger(seq) && seq > 0);
    if (seq <= me.receipt.seq) return false;
    requireValid(seq === me.receipt.seq + 1, 'Veraltete Anfrage. Bitte erneut verbinden.');
    try {
      const result = room.game
        ? action(room, id, request, random)
        : lobby(room, id, request, connected, random);
      me.receipt = { seq, ...result };
    } catch (error) {
      me.receipt = { seq, error: error instanceof TypeError ? 'Ungültige Aktion.' : error.message };
    }
    room.revision++;
    return true;
  }
  // Only the host schedules moves. Derive the order from saved actions so a reload
  // can continue an incomplete round without saving timers or a second queue.
  function nextComputer(room) {
    if (!room.game || room.game.win) return;
    if (room.game.setup) {
      const current = room.game.players[room.game.active];
      return current.computer ? current : undefined;
    }
    return room.game.players
      .filter((p) => p.computer && !p.done)
      .sort((a, b) => a.used.length - b.used.length)[0];
  }
  // The game as the next computer sees it on its turn.
  const computerView = (room) => ({ ...room.game, active: nextComputer(room).id });
  // The host may hand in the command of a computer that looked ahead on exactly this state.
  function playComputer(room, random = Math.random, cmd = null) {
    checkVersion(room.version);
    const p = nextComputer(room);
    if (!p) return false;
    const g = computerView(room);
    cmd ||= AI.choose(g, random);
    cmd.intent = intent(g, cmd);
    action(room, p.id, { kind: 'act', round: g.round, cmd }, random);
    room.revision++;
    return true;
  }
  return {
    create,
    join,
    dispatch,
    snapshot,
    checkVersion,
    checkMap,
    intent,
    nextComputer,
    computerView,
    playComputer,
  };
})(
  typeof module === 'undefined' ? World : require('../game/game.js'),
  typeof module === 'undefined' ? Computer : require('../ai/computer.js'),
  typeof module === 'undefined' ? Atlas : require('../game/atlas.js'),
);
if (typeof module !== 'undefined') module.exports = Room;
