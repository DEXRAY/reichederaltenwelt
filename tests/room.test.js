const test = require('node:test');
const assert = require('node:assert/strict');
const { rng } = require('../scripts/random.js');
const W = require('../src/game/game.js');
const Atlas = require('../src/game/atlas.js');
const Room = require('../src/multiplayer/room.js');

const version = W.version,
  session = '9'.repeat(32);
const guest = 'a'.repeat(32),
  third = 'b'.repeat(32);
const map = Atlas.label(Atlas.examples[0].options, 71);
const start = { kind: 'start' };
const ready = (name, race) => ({ kind: 'ready', name, race, ready: true });
const act = (type, options = {}) => ({ kind: 'act', cmd: { type, ...options } });
const packet = (room, token, body) => ({
  version,
  session,
  seq: room.members.find((m) => m.token === token).receipt.seq + 1,
  round: room.game?.round,
  map: room.map,
  ...body,
});
const join = (room, token) => Room.join(room, { version, session, token });
function request(room, token, body, connected = new Set([guest])) {
  Room.dispatch(room, token, packet(room, token, body), connected, rng(71));
  return room.members.find((m) => m.token === token).receipt;
}
function play(room, token, body) {
  const result = request(room, token, body);
  assert.ifError(result.error);
  return result;
}
function found(room) {
  const random = rng(31);
  while (room.game.setup) {
    if (Room.playComputer(room, random)) continue;
    const cmd = require('../src/ai/evaluation.js').placement(room.game, random);
    play(room, room.members[room.game.active].token, { kind: 'act', cmd });
  }
}
function game() {
  const room = Room.create('0032', session, 27, map);
  join(room, guest);
  play(room, null, ready('Host', 0));
  play(room, guest, ready('Gast', 3));
  play(room, null, start);
  found(room);
  for (const p of room.game.players) Object.assign(p.bag, { wood: 4, food: 5, gold: 2 });
  return room;
}

test('host starts only with 2–6 connected, ready players and each controls their own choice', () => {
  const room = Room.create('0032', session, 27, map);
  play(room, null, ready('Host', 0));
  assert.match(request(room, null, start).error, /zwei Spieler/);
  assert.equal(join(room, guest), 1);
  assert.match(request(room, null, start).error, /bereit/);
  assert.ok(request(room, guest, ready('<Gast>', 0)).error);
  assert.ok(request(room, guest, ready('Gast', 99)).error);
  play(room, guest, { ...ready('Gast', 4), id: 0 });
  assert.match(request(room, guest, start).error, /Host/);
  assert.match(request(room, null, start, new Set()).error, /verbunden/);
  assert.ok(request(room, null, { kind: 'remove', id: 1 }).error);
  join(room, third);
  play(room, null, { kind: 'remove', id: 2 });
  play(room, null, start);
  found(room);
  assert.equal(room.game.target, 27);
  assert.deepEqual(
    room.game.players.map((p) => [p.name, p.race]),
    [
      ['Host', 0],
      ['Gast', 4],
    ],
  );
  assert.ok(room.game.online);
  assert.equal(join(room, guest), 1);
  assert.throws(() => join(room, third), /läuft schon/);
  assert.throws(() => join(room, null));
  const seats = Room.create('9999', session, 24, map);
  for (let i = 1; i <= 5; i++) join(seats, String(i).repeat(32));
  assert.throws(() => join(seats, guest), /voll/);
  assert.throws(() => Room.create('123', session, 24, map));
});

test('a guest who joins after a removal gets a name that nobody else uses', () => {
  const room = Room.create('0032', session, 27, map);
  const names = () => room.members.map((m) => m.name);
  join(room, guest);
  join(room, third);
  assert.deepEqual(names(), ['Spieler 1', 'Spieler 2', 'Spieler 3']);
  assert.ifError(request(room, null, { kind: 'remove', id: 1 }, new Set([third])).error);
  join(room, 'c'.repeat(32));
  assert.deepEqual(names(), ['Spieler 1', 'Spieler 3', 'Spieler 4']);
});

test('wrong version, session or seat never joins or changes the room, credentials stay private', () => {
  const room = game();
  const before = structuredClone(room);
  const old = { ...packet(room, guest, act('pass')), token: guest, version: '1.5' };
  assert.throws(() => Room.join(room, old), /Spielversion/);
  assert.throws(() => Room.dispatch(room, guest, old), /Spielversion/);
  assert.throws(() => Room.dispatch(room, guest, { ...old, version, session: 'other' }));
  assert.throws(() => Room.dispatch(room, third, { ...old, version }));
  assert.deepEqual(room, before);
  const snapshot = Room.snapshot(room, guest, new Set());
  assert.equal(snapshot.id, 1);
  assert.equal(snapshot.roster[1].connected, false);
  assert.ok(!JSON.stringify(snapshot).includes(guest));
  assert.equal(snapshot.roster[0].receipt, undefined);
});

test('two roads heading for one junction conflict and the later player keeps wood and AP', () => {
  const room = game(),
    g = room.game;
  const [a, b, mid, c, d] = g.cells.find((t) => t.type === 'dragon').points;
  const edge = (x, y) => [x, y].sort().join('/');
  g.roads[edge(a, b)].owner = 0;
  g.roads[edge(c, d)].owner = 1;
  const first = edge(mid, c),
    late = edge(b, mid);
  assert.ok(W.roads(g, g.players[0]).includes(late));
  assert.ok(W.roads(g, g.players[1]).includes(first));
  const before = structuredClone(g.players[0]);
  play(room, guest, { ...act('road', { edges: [first] }), player: 0 });
  assert.match(request(room, null, act('road', { edges: [late] })).error, /Fremde Straße/);
  assert.equal(room.game.roads[first].owner, 1);
  assert.deepEqual(room.game.players[0], before);
  assert.ok(!W.roads(room.game, before).includes(late));
  play(room, null, act('road', { edges: [W.roads(room.game, before)[0]] }));
  assert.ok(room.game.players.every((p) => p.ap === 1 && p.bag.wood === 3));
});

test('simultaneous neighboring village orders keep only the first build and charge only the winner', () => {
  const room = game(),
    g = room.game;
  const [a, first, second, b] = g.cells.find((c) => c.type === 'dragon').points;
  g.roads[[a, first].sort().join('/')].owner = 1;
  g.roads[[second, b].sort().join('/')].owner = 0;
  assert.ok(W.sites(g, g.players[1]).includes(first));
  assert.ok(W.sites(g, g.players[0]).includes(second));
  const order = act('village', { key: second });
  play(room, guest, act('village', { key: first }));
  const before = structuredClone(room.game);
  assert.match(request(room, null, order).error, /zwei Straßen/);
  assert.deepEqual(room.game, before);
  assert.equal(room.game.vertices[first].town.owner, 1);
  assert.equal(room.game.players[0].ap, 2);
  assert.ok(!W.sites(room.game, room.game.players[0]).includes(second));
});

test('a late hero move blocks field hits for a finished player in the shared round', () => {
  const room = game();
  const g = room.game;
  const [host, rival] = g.players;
  const [index, adjacent] = g.vertices[rival.home].cells;
  for (const c of g.cells) if (c.roll) c.roll = 12;
  Object.assign(g.cells[index], { type: 'stone', roll: 2 });
  rival.pos = adjacent;
  host.pos = g.cells[index].near.find((id) => id !== rival.pos && !W.encounter(g.cells[id]));
  play(room, guest, act('pass'));
  const intent = Room.intent(room.game, { type: 'move', index });
  play(room, null, act('move', { index, intent }));
  assert.equal(room.game.players[0].bag.stone, host.bag.stone + 2);
  Room.dispatch(room, null, packet(room, null, act('pass')), new Set([guest]), () => 0);
  const resumed = JSON.parse(JSON.stringify(room));
  const view = Room.snapshot(resumed, guest, new Set([guest])).game;
  assert.equal(view.round, 2);
  assert.equal(view.players[1].income.stone, 0);
  assert.deepEqual(view.players[1].blockedHits, [{ id: index, blocker: host.id, lost: 3 }]);
});

test('both can alternate actions, finish on their second AP and advance only once', () => {
  const room = game();
  for (const p of room.game.players) p.bag.gold = 3;
  play(room, guest, act('research', { key: 'war' }));
  play(room, null, act('research', { key: 'war' }));
  const road = (i) => act('road', { edges: [W.roads(room.game, room.game.players[i])[0]] });
  play(room, guest, road(1));
  assert.equal(room.game.players[1].ap, 0);
  assert.equal(room.game.players[1].bag.wood, 3);
  assert.equal(room.game.players[1].done, true);
  assert.match(request(room, guest, act('pass')).error, /beendet/);
  assert.equal(room.game.round, 1);
  let rolls = 0;
  const final = packet(room, null, road(0));
  Room.dispatch(room, null, final, new Set(), () => {
    rolls++;
    return 0;
  });
  assert.deepEqual(room.game.rolls, [2, 2, 2]);
  assert.equal(rolls, 6);
  assert.equal(room.game.round, 2);
  assert.equal(room.game.handoff, null);
  assert.ok(room.game.players.every((p) => p.ap === 2 && !p.done));
  const resumed = JSON.parse(JSON.stringify(room));
  assert.equal(
    Room.dispatch(resumed, null, final, new Set(), () => assert.fail()),
    false,
  );
  assert.match(request(resumed, guest, { ...act('pass'), round: 1 }).error, /vorbei/);
  assert.equal(resumed.game.players[1].ap, 2);
  play(resumed, null, act('pass'));
  const next = structuredClone(resumed);
  assert.equal(Room.dispatch(resumed, null, final, new Set()), false);
  assert.deepEqual(resumed, next);
});

test('the host rejects a removed action without changing the game', () => {
  const room = game();
  const before = structuredClone(room.game);
  assert.ok(request(room, guest, act('harvest', { key: 'wood' })).error);
  assert.deepEqual(room.game, before);
});

test('a second action ends the turn but victory waits for all players', () => {
  const room = game();
  room.game.target = 2;
  room.game.players[0].honors.Auftrag = 3;
  room.game.players[0].bag.gold = 3;
  play(room, null, act('research', { key: 'war' }));
  play(room, null, act('recruit', { counts: [1, 0, 0, 0] }));
  assert.equal(room.game.players[0].done, false);
  play(room, null, act('road', { edges: [W.roads(room.game, room.game.players[0])[0]] }));
  assert.equal(room.game.players[0].done, true);
  assert.equal(room.game.win, null);
  play(room, guest, act('pass'));
  assert.equal(room.game.win.id, 0);
  assert.match(request(room, guest, act('pass')).error, /beendet/);
});

test('the host rolls a cleared ruin once and rejects the other player’s stale attack', () => {
  const room = game();
  const g = room.game,
    [host, other] = g.players;
  const c = g.cells.find((c) => c.rank === 4);
  [host.pos, other.pos] = c.near;
  host.army = [0, 0, 20, 0];
  const move = { type: 'move', index: c.id };
  const attack = packet(room, null, act('move', { index: c.id, intent: Room.intent(g, move) }));
  const stale = act('move', { index: c.id, intent: Room.intent({ ...g, active: 1 }, move) });
  const draws = [0.7, 0.5, 0.9, 0.4, 0.8];
  const connected = new Set([guest]);
  Room.dispatch(room, null, attack, connected, () => draws.shift());
  assert.ifError(room.members[0].receipt.error);
  assert.equal(draws.length, 0);
  const tile = Room.snapshot(room, guest, connected).game.cells[c.id];
  assert.equal(tile.type, 'food');
  assert.equal(tile.roll, 8);
  assert.match(request(room, guest, stale).error, /geändert/);
  assert.equal(room.game.players[1].ap, 2);
  const restored = structuredClone(room);
  Room.dispatch(restored, null, attack, connected, () => assert.fail('duplicate roll'));
  assert.deepEqual(restored, room);
});

test('stale destination cannot turn a move into a fight, confirmed combat is rolled only once by the host', () => {
  const room = game();
  const g = room.game,
    [host, other] = g.players;
  const index = g.vertices[host.home].cells.find((i) => i !== host.pos);
  const move = { type: 'move', index };
  const old = Room.intent(g, move);
  other.pos = index;
  assert.match(request(room, null, act('move', { index, intent: old })).error, /geändert/);
  assert.equal(room.game.players[0].ap, 2);
  let rolls = 0;
  const battle = packet(room, null, act('move', { index, intent: Room.intent(g, move), won: true, roll: 6 }));
  const dice = () => {
    rolls++;
    return 0;
  };
  Room.dispatch(room, null, battle, new Set([guest]), dice);
  assert.equal(room.members[0].receipt.attack, true);
  assert.equal(rolls, 3);
  const restored = JSON.parse(JSON.stringify(room));
  const before = structuredClone(restored);
  Room.dispatch(restored, null, battle, new Set([guest]), dice);
  assert.equal(rolls, 3);
  assert.deepEqual(restored, before);
});

test('host enforces shared hero and build actions even after reconnect', () => {
  const room = game();
  const [host, other] = room.game.players;
  const key = other.home;
  other.bag.stone = 4;
  play(room, guest, act('building', { key, item: 'market' }));
  const index = room.game.vertices[host.home].cells.find((i) => i !== host.pos);
  Object.assign(room.game.cells[index], { type: 'wood', roll: 5, rank: undefined });
  const move = (g, index) => act('move', { index, intent: Room.intent(g, { type: 'move', index }) });
  play(room, null, move(room.game, index));
  const restored = JSON.parse(JSON.stringify(room));
  const before = structuredClone(restored.game);
  const target = restored.game.players[1].pos;
  assert.match(request(restored, null, move(restored.game, target)).error, /bereits genutzt/);
  assert.match(request(restored, guest, act('upgrade', { key })).error, /bereits genutzt/);
  assert.deepEqual(restored.game, before);
});

test('only the recipient can accept a trade, and stocks are checked again at acceptance', () => {
  const room = game();
  const offer = act('trade', { partner: '0', give: 'gold', amount: 2, take: 'wood', receive: 1 });
  play(room, guest, offer);
  assert.equal(room.game.players[1].bag.gold, 2);
  const answer = { kind: 'answer', accept: true, offer: room.offers[0].id };
  assert.ok(request(room, guest, answer).error);
  play(room, guest, act('research', { key: 'war' }));
  assert.ok(request(room, null, answer).error);
  assert.equal(room.game.players[0].bag.wood, 4);
  play(room, null, { ...answer, accept: false });
  play(room, guest, act('trade', { partner: '0', give: 'food', amount: 2, take: 'wood', receive: 1 }));
  play(room, null, { ...answer, offer: room.offers[0].id });
  assert.equal(room.game.players[0].bag.wood, 3);
  assert.equal(room.game.players[1].bag.wood, 5);
  assert.equal(room.offers.length, 0);
});

test('only the host manages computer seats in the lobby, up to six seats in total', () => {
  const room = Room.create('0048', session, 24, map);
  join(room, guest);
  const add = { kind: 'computer', race: 2, computer: 'medium' };
  assert.match(request(room, guest, add).error, /Host/);
  assert.ok(request(room, null, { ...add, race: 100 }).error);
  assert.ok(request(room, null, { ...add, computer: 'unknown' }).error);
  assert.ok(request(room, null, { ...add, id: 1 }).error);
  play(room, null, add);
  assert.equal(room.members[2].name, 'Schmied Dolgrim');
  play(room, null, { ...add, id: 2, computer: 'hard', race: 0 });
  assert.ok(request(room, guest, { kind: 'remove', id: 2 }).error);
  assert.ok(request(room, guest, { ...add, id: 2 }).error);
  const seat = Room.snapshot(room, guest, new Set([guest])).roster[2];
  assert.deepEqual(seat, {
    color: 2,
    emblem: 2,
    name: 'Graf Otto',
    race: 0,
    computer: 'hard',
    ready: true,
    connected: true,
  });
  assert.throws(() => Room.snapshot(room, undefined, new Set([guest])));
  play(room, null, { kind: 'remove', id: 2 });
  for (let i = 0; i < 4; i++) play(room, null, add);
  // Names stay distinct when a seat is removed, added again or changed.
  play(room, null, { kind: 'remove', id: 2 });
  play(room, null, add);
  play(room, null, { ...add, id: 3 });
  assert.equal(new Set(room.members.map((m) => m.name)).size, 6);
  assert.match(request(room, null, add).error, /voll/);
  assert.throws(() => join(room, third), /voll/);
  play(room, null, ready('Host', 0));
  play(room, guest, ready('Guest', 1));
  play(room, null, start);
  found(room);
  assert.ok(request(room, null, add).error);
  assert.equal(room.game.players.length, 6);
  assert.equal(Room.nextComputer(room).id, 2);
});

test('computer moves interleave with network players, survive host reload and wait for every human', () => {
  let room = Room.create('0049', session, 24, map);
  const random = rng(98);
  play(room, null, { kind: 'computer', race: 2, computer: 'easy' });
  join(room, guest);
  play(room, null, { kind: 'computer', race: 3, computer: 'hard' });
  play(room, null, ready('Host', 0));
  play(room, guest, ready('Guest', 1));
  assert.equal(Room.playComputer(room), false);
  play(room, null, start);
  found(room);
  assert.ok(Room.playComputer(room, random));
  assert.equal(room.game.players[1].used.length, 1);
  play(room, guest, act('pass'));
  room = JSON.parse(JSON.stringify(room));
  assert.equal(join(room, guest), 2);
  assert.equal(Room.nextComputer(room).id, 3);
  const before = room.revision;
  let steps = 0;
  while (Room.playComputer(room, random)) assert.ok(++steps <= 7);
  assert.equal(room.revision, before + steps);
  assert.equal(room.game.round, 1);
  assert.deepEqual(
    room.game.players.map((p) => p.done),
    [false, true, true, true],
  );
  assert.ok(!room.game.players[1].used.includes('harvest'));
  assert.equal(room.game.players[0].ap, 2);
  play(room, null, act('pass'));
  assert.equal(room.game.round, 2);
  assert.equal(room.game.active, 0);
  assert.equal(Room.nextComputer(room).id, 1);
  assert.ok(room.game.players.every((p) => p.ap === 2 && !p.done));
});

test('host can play with only a computer and its trade decisions do not leave pending offers', () => {
  const room = Room.create('0099', session, 24, map);
  play(room, null, { kind: 'computer', race: 3, computer: 'hard' });
  play(room, null, ready('Host', 0));
  play(room, null, start);
  found(room);
  room.game.players[0].bag.gold = 3;
  Object.assign(room.game.players[1].bag, { wood: 2, stone: 2, food: 6, ore: 2, gold: 2 });
  const offer = act('trade', { partner: '1', give: 'gold', amount: 1, take: 'food', receive: 2 });
  assert.match(request(room, null, offer).error, /lehnt ab/);
  offer.cmd.amount = 3;
  play(room, null, offer);
  assert.equal(room.offers.length, 0);
  assert.equal(room.game.players[1].bag.gold, 5);
  play(room, null, act('pass'));
  for (let i = 0; i < 4 && room.game.round === 1; i++) Room.playComputer(room);
  assert.equal(room.game.round, 2);
});

test('founding is serial, survives a host reload, and becomes simultaneous only after the last pair', () => {
  let room = Room.create('6791', session, 24, map);
  join(room, guest);
  play(room, null, ready('Host', 0));
  play(room, guest, ready('Guest', 3));
  Room.dispatch(room, null, packet(room, null, start), new Set([guest]), () => 0.8);
  assert.deepEqual(room.game.setup.order, [1, 0, 0, 1]);
  assert.equal(Room.nextComputer(room), undefined);
  const choice = (key) => act('place', { key, edge: W.startRoads(room.game, key)[0] });
  const before = structuredClone(room.game);
  assert.match(request(room, null, choice('-5,-5')).error, /anderes Reich/);
  assert.match(request(room, guest, act('pass')).error, /Startdörfer/);
  assert.match(
    request(room, guest, act('trade', { partner: '0', give: 'gold', amount: 1, take: 'wood', receive: 1 }))
      .error,
    /Startdörfer/,
  );
  assert.deepEqual(room.game, before);
  assert.equal(room.offers.length, 0);
  const order = packet(room, guest, choice('5,5'));
  Room.dispatch(room, guest, order, new Set([guest]));
  room = JSON.parse(JSON.stringify(room));
  assert.equal(join(room, guest), 1);
  assert.equal(Room.dispatch(room, guest, order, new Set([guest])), false);
  assert.equal(room.game.setup.step, 1);
  play(room, null, choice('-5,-5'));
  assert.equal(room.game.active, 0);
  play(room, null, choice('0,-10'));
  assert.equal(room.game.active, 1);
  play(room, guest, choice('0,10'));
  assert.equal(room.game.setup, null);
  for (const p of room.game.players) p.bag.gold = 2;
  for (const token of [guest, null]) play(room, token, act('research', { key: 'war' }));
  assert.ok(room.game.players.every((p) => p.ap === 1 && W.roadCount(room.game, p) === 2));
});

test('the host alone allocates random mana and retransmission never rolls it twice', () => {
  const room = game(),
    p = room.game.players[1];
  for (const c of room.game.cells) if (c.type === 'mana') c.type = 'wood';
  const c = room.game.cells[room.game.vertices[p.home].cells[0]];
  Object.assign(c, { type: 'mana', roll: 2 });
  const before = p.bag.green;
  play(room, null, act('pass'));
  const req = packet(room, guest, act('pass'));
  const draws = [0, 0, 0, 0.5, 0, 0.5, 0.85];
  Room.dispatch(room, guest, req, new Set(), () => draws.shift());
  assert.deepEqual(draws, []);
  assert.equal(room.game.players[1].bag.green, before + 1);
  assert.equal(
    Room.dispatch(room, guest, req, new Set(), () => assert.fail()),
    false,
  );
  assert.equal(room.game.players[1].bag.green, before + 1);
});

test('ready colors are exclusive across people, bots and rejoining seats', () => {
  const room = Room.create('1254', session, 24, map);
  join(room, guest);
  play(room, guest, { ...ready('Gast', 2), color: 0, emblem: 5 });
  assert.equal(room.members[0].color, 1);
  assert.match(request(room, null, { ...ready('Host', 0), color: 0 }).error, /vergeben/);
  assert.match(request(room, null, { ...ready('Host', 0), emblem: 6 }).error, /Wappen/);
  play(room, null, { kind: 'computer', race: 1, computer: 'easy', color: 5, emblem: 0 });
  play(room, null, ready('Host', 0));
  assert.equal(join(room, guest), 1);
  play(room, null, start);
  assert.deepEqual(
    room.game.players.map((p) => [p.color, p.emblem]),
    [
      [1, 0],
      [0, 5],
      [5, 0],
    ],
  );
});

test('the host executes a mixed computer order once and respects the action after rejoining', () => {
  const room = Room.create('0310', session, 24, map);
  play(room, null, { kind: 'computer', race: 0, computer: 'expert' });
  play(room, null, ready('Host', 1));
  play(room, null, start);
  found(room);
  const p = room.game.players[1];
  Object.assign(room.game.vertices[p.home].town, { level: 2, build: ['barracks', 'range'] });
  for (const key in p.bag) p.bag[key] = 0;
  Object.assign(p.bag, { wood: 1, food: 2, gold: 5 });
  p.used = ['trade', 'move', 'research', 'road', 'building'];
  assert.equal(Room.playComputer(room, rng(37)), true);
  assert.deepEqual(room.game.players[1].army, [4, 1, 0, 0]);
  assert.equal(room.game.players[1].ap, 2);
  assert.equal(room.game.players[1].bag.gold, 2);
  const resumed = JSON.parse(JSON.stringify(room));
  assert.equal(Room.playComputer(resumed, rng(37)), true);
  assert.deepEqual(resumed.game.players[1].army, [4, 1, 0, 0]);
  assert.equal(resumed.game.players[1].used.filter((t) => t === 'recruit').length, 1);
});

test('the host rejects a stale automatic sacrifice and only charges the newly previewed unit once', () => {
  const room = game();
  const p = room.game.players[1];
  p.race = 4;
  p.bag.dark = 2;
  p.army = [0, 1, 1, 0];
  const cmd = { type: 'spell', key: 'dark', index: 0 };
  const preview = () => Room.intent({ ...room.game, active: p.id }, cmd);
  cmd.intent = preview();
  assert.doesNotMatch(cmd.intent, /[<>"]/);
  p.army[1] = 0;
  const before = structuredClone(room.game);
  assert.match(request(room, guest, { kind: 'act', cmd }).error, /geändert/);
  assert.deepEqual(room.game, before);
  cmd.intent = preview();
  const message = packet(room, guest, { kind: 'act', cmd });
  Room.dispatch(room, guest, message, new Set([guest]));
  const resumed = JSON.parse(JSON.stringify(room));
  assert.equal(Room.dispatch(resumed, guest, message, new Set([guest])), false);
  const updated = resumed.game.players[1];
  assert.deepEqual(updated.army, [0, 0, 0, 0]);
  assert.deepEqual([updated.xp, updated.ap, updated.bag.dark], [3, 1, 1]);
});

test('host validates the variant and actual amount stolen, including the wage reserve', () => {
  const room = game();
  const [p, rival] = room.game.players;
  p.race = 4;
  p.bag.dark = 7;
  room.game.vertices[p.home].town.build.push('tower');
  rival.bag.gold = 4;
  const cmd = { type: 'spell', key: 'dark', index: 2, variant: 'steal', enemy: 1 };
  for (const edit of [{ variant: 'food' }, { variant: [] }, { enemy: 0 }, { enemy: 1.5 }]) {
    const bad = { ...cmd, ...edit };
    bad.intent = Room.intent(room.game, bad);
    assert.ok(request(room, null, { kind: 'act', cmd: bad }).error);
  }
  cmd.intent = Room.intent(room.game, cmd);
  rival.bag.gold = W.upkeep(rival).gold + 1;
  const before = structuredClone(room.game);
  assert.match(request(room, null, { kind: 'act', cmd }).error, /geändert/);
  assert.deepEqual(room.game, before);
  cmd.intent = Room.intent(room.game, cmd);
  play(room, null, { kind: 'act', cmd });
  assert.equal(room.game.players[1].bag.gold, W.upkeep(rival).gold);
  assert.equal(room.game.players[0].bag.gold, p.bag.gold + 1);
});

test('reloading the host and retrying an end-of-round packet cannot duplicate delayed units', () => {
  const room = game();
  const [p] = room.game.players;
  p.race = 1;
  p.bag.green = 4;
  room.game.vertices[p.home].town.build.push('tower');
  const cmd = { type: 'spell', key: 'green', index: 1 };
  cmd.intent = Room.intent(room.game, cmd);
  play(room, null, { kind: 'act', cmd });
  play(room, null, act('pass'));
  const saved = JSON.parse(JSON.stringify(room));
  const message = packet(saved, guest, act('pass'));
  Room.dispatch(saved, guest, message, new Set([guest]));
  const resumed = JSON.parse(JSON.stringify(saved));
  assert.equal(Room.dispatch(resumed, guest, message, new Set([guest])), false);
  assert.equal(resumed.game.players[0].army[1], 2);
  assert.equal(resumed.game.dispatches.filter((e) => e.follow).length, 1);
});

test('only the host changes the map, which everybody then confirms again', () => {
  const room = Room.create('0311', session, 24, map);
  const island = Atlas.label(Atlas.examples[5].options, 12);
  join(room, guest);
  play(room, null, ready('Host', 1));
  play(room, guest, ready('Gast', 2));
  play(room, null, { kind: 'computer', computer: 'easy', race: 3 });
  const change = (token, next) => request(room, token, { kind: 'map', map: next });
  assert.match(change(guest, island).error, /Host/);
  for (const wrong of ['nein', undefined, island.split('-')[0], island.toLowerCase()])
    assert.ok(change(null, wrong).error, wrong);
  assert.ifError(change(null, map).error);
  assert.deepEqual(
    room.members.map((m) => m.ready),
    [true, true, true],
  );

  assert.ifError(change(null, island).error);
  assert.equal(Room.snapshot(room, guest, new Set([guest])).map, island);
  assert.deepEqual(
    room.members.map((m) => m.ready),
    [false, false, true],
  );
  assert.match(request(room, null, start).error, /bereit/);
  // An answer that was on its way while the host changed the map does not count.
  assert.match(request(room, guest, { ...ready('Gast', 2), map }).error, /Karte/);
  play(room, null, ready('Host', 1));
  play(room, guest, ready('Gast', 2));
  play(room, null, start);
  assert.deepEqual(room.game.cells, Atlas.create(island, 3).board.cells);
  assert.ok(change(null, map).error);
  assert.throws(() => Room.create('0312', session, 24, 'nein'), /Kartencode/);
});
