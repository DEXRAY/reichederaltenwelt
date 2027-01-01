const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/game/game.js');
const { guarded } = require('../src/game/map.js');
const Atlas = require('../src/game/atlas.js');
const Computer = require('../src/ai/computer.js');
const { rng } = require('../scripts/random.js');
const { boardFor, mapOption } = require('../scripts/maps.js');
const { low } = require('./helpers.js');

const [standard, ...others] = Atlas.examples.map((e) => e.options);
const named = (name) => Atlas.examples.find((e) => e.name === name).options;
// Any position of every dial, as a player could set it.
function anyOptions(random) {
  return Object.fromEntries(
    Object.entries(Atlas.dials).map(([key, { min, max, step }]) => [
      key,
      min + step * Math.floor(random() * ((max - min) / step + 1)),
    ]),
  );
}

test('a code restores all dials, its number is optional and typing errors are rejected', () => {
  const random = rng(3);
  for (let i = 0; i < 300; i++) {
    const options = anyOptions(random),
      code = Atlas.encode(options);
    assert.match(code, /^[0-9A-HJKMNP-TV-Z]{6}$/);
    const parsed = Atlas.parse(code);
    assert.equal(parsed.number, null);
    assert.equal(Atlas.encode(parsed.options), code);
    if (options.regions > 1 && options.regions <= Atlas.maxRegions(options.size))
      assert.deepEqual(parsed.options, options);
  }
  for (const e of Atlas.examples) {
    const id = Atlas.label(e.options, 42);
    assert.deepEqual(Atlas.parse(id), { options: e.options, number: 42 });
    assert.deepEqual(Atlas.parse(` ${id.toLowerCase().replace('-', ' ')} `), Atlas.parse(id));
    assert.equal(Atlas.title(id), e.name);
  }
  const code = Atlas.encode(others[0]);
  for (const wrong of [
    '',
    code.slice(1),
    code + '-0',
    code + '-12345',
    code + '-x',
    'ZZZZZZ',
    'UUUUUU',
    null,
  ])
    assert.throws(() => Atlas.parse(wrong), /Kartencode/, String(wrong));
  let accepted = 0;
  for (let i = 0; i < 6; i++)
    for (const c of '0123456789ABCDEFGHJKMNPQRSTVWXYZ') {
      try {
        if (c !== code[i]) accepted += !!Atlas.parse(code.slice(0, i) + c + code.slice(i + 1));
      } catch {
        /* Most wrong characters end up here. */
      }
    }
  assert.ok(accepted < 30, accepted + ' of 186 typing errors');
});

test('the documented codes still belong to their examples', () => {
  const text = fs.readFileSync(path.join(__dirname, '../docs/AUSWERTUNG.md'), 'utf8');
  for (const e of Atlas.examples)
    assert.ok(text.includes(`| ${e.name} | \`${Atlas.encode(e.options)}\` |`), e.name);
});

test('dials without effect share the code of the same map', () => {
  assert.equal(Atlas.encode({ ...standard, width: 4, sealed: 80 }), Atlas.encode(standard));
  const small = { ...others[0], size: 37 };
  assert.equal(
    Atlas.encode({ ...small, regions: 7 }),
    Atlas.encode({ ...small, regions: Atlas.maxRegions(37) }),
  );
});

test('the standard code gives the standard map, and no map depends on the number of players', () => {
  assert.deepEqual(Atlas.create(Atlas.label(standard, 7), 3).board, W.map(3, rng(7)));
  for (const options of others) {
    const [two, six] = [2, 6].map((seats) => Atlas.create(Atlas.label(options, 9), seats).board);
    assert.deepEqual(two.cells, six.cells);
    assert.equal(six.homes.length, 6);
    assert.notDeepEqual(two.cells, Atlas.create(Atlas.label(options, 10), 2).board.cells);
  }
  assert.throws(() => Atlas.create(Atlas.encode(standard), 2), /Nummer/);
});

test('everyone sees the same map within a quarter of an hour, and all examples take turns', () => {
  const noon = Date.UTC(2027, 0, 1, 12);
  assert.equal(Atlas.daily(noon), Atlas.daily(noon + 15 * 60 * 1000 - 1));
  const day = Array.from({ length: 96 }, (_, i) => Atlas.daily(noon + i * 15 * 60 * 1000));
  assert.equal(new Set(day).size, 96);
  assert.equal(new Set(day.map(Atlas.title)).size, Atlas.examples.length);
});

test('every setting gives a complete map in one piece with its passages and guards', () => {
  const random = rng(11);
  for (let i = 0; i < 150; i++) {
    const id = Atlas.label(anyOptions(random), Atlas.randomNumber(random));
    const { options } = Atlas.parse(id);
    const { board, passages, pockets, areas } = Atlas.create(id, 4),
      { cells } = board;
    assert.ok(Math.abs(cells.length - options.size) <= 2, id);
    const reached = new Set([0]);
    for (const c of reached) for (const n of cells[c].near) reached.add(n);
    assert.equal(reached.size, cells.length, id);
    assert.equal(cells.filter((c) => c.type === 'dragon').length, 1, id);
    for (const c of cells) {
      assert.ok(W.terrain[c.type], id);
      if (c.type === 'ruin') assert.ok(c.rank && W.monsterThemes[c.theme], id);
      else if (c.type === 'dragon') assert.equal(c.roll, undefined, id);
      else assert.ok(c.roll >= 2 && c.roll <= 12 && c.roll !== 7, id);
    }
    // Apart from guarded mines, ruins only part the land where they close a passage.
    const open = areas.length - pockets.length;
    if (!options.sealed) assert.equal(open, 1, id);
    if (options.sealed === 100) assert.ok(open >= options.regions, id);
    assert.ok(passages.length >= options.regions - 1, id);
    assert.equal(
      passages.filter((p) => p.closed).length,
      Math.round((passages.length * options.sealed) / 100),
    );
    for (const { guard, mine } of pockets) {
      assert.deepEqual(cells[mine].near, [guard], id);
      assert.equal(cells[mine].type, 'gold');
      assert.ok([5, 6, 8, 9].includes(cells[mine].roll), id);
      assert.ok(guarded(cells[guard]), id);
    }
  }
  const mines = Atlas.create(Atlas.label(named('Bewachte Minen'), 5), 2);
  assert.equal(mines.pockets.length, mines.board.cells.filter((c) => c.type === 'gold').length);
});

test('tight coasts and boards just below their planned size still get all guarded mines', () => {
  for (const id of ['79CS4K-5933', '9PZ86T-560', '7EFRKF-2813', '3RN21Y-4953', '6JCQT6-1143', 'MJZTWF-1116']) {
    const { options } = Atlas.parse(id),
      { board, pockets } = Atlas.create(id, 2);
    const mines = Math.round((7 * options.size) / 91);
    assert.equal(board.cells.filter((c) => c.type === 'gold').length, mines, id);
    assert.equal(pockets.length, Math.round((mines * options.mines) / 100), id);
  }
});

test('computers found realms and finish games on every example', () => {
  for (const [i, options] of Atlas.examples.map((e) => e.options).entries()) {
    const seats = 2 + (i % 5),
      dice = rng(50 + i);
    const players = Array.from({ length: seats }, (_, id) => ({
      name: 'Reich ' + id,
      race: (id + i) % 5,
      computer: id ? 'expert' : null,
    }));
    const g = W.create(players, Atlas.create(Atlas.label(options, 3), seats).board, 24, false, dice);
    g.players[0].computer = 'expert';
    while (!g.win && g.round < 90) {
      W.act(g, Computer.choose(g, dice), dice);
      g.handoff = null;
    }
    assert.ok(g.win, Atlas.examples[i].name);
  }
});

test('a beaten hero retreats overland to the capital, never across the water', () => {
  const { board } = Atlas.create(Atlas.label(named('Landenge'), 1), 2);
  const g = W.create(
    [
      { name: 'A', race: 0 },
      { name: 'B', race: 1 },
    ],
    board,
    24,
    false,
    low,
  );
  const steps = (from) => {
    const found = new Map(from.map((i) => [i, 0]));
    for (const [i, n] of found) for (const j of g.cells[i].near) if (!found.has(j)) found.set(j, n + 1);
    return found;
  };
  const { retreat } = require('../src/game/map.js');
  for (const [key, v] of Object.entries(g.vertices)) {
    const [hero, rival] = g.players;
    hero.home = key;
    hero.pos = null;
    rival.pos = v.cells[0];
    retreat(g, hero);
    const walk = steps(v.cells),
      free = g.cells.filter((c) => !guarded(c) && c.id !== rival.pos);
    assert.equal(walk.get(hero.pos), Math.min(...free.map((c) => walk.get(c.id))), key);
  }
});

test('evaluations use the standard map unless they get a code', () => {
  assert.deepEqual(boardFor(null, 4, 7000), W.map(4, rng(7000 * 3019)));
  const code = Atlas.encode(others[1]);
  assert.notDeepEqual(boardFor(code, 2, 1).cells, boardFor(code, 2, 2).cells);
  assert.deepEqual(boardFor(code + '-8', 2, 1), boardFor(code + '-8', 2, 2));
  const args = ['solo', '--map', code.toLowerCase(), '5'];
  assert.equal(mapOption(args), code);
  assert.deepEqual(args, ['solo', '5']);
  assert.equal(mapOption(args), null);
  assert.throws(() => mapOption(['--map', 'nein']), /Kartencode/);
});
