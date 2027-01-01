const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { stamp } = require('../scripts/release.js');
const W = require('../src/game/game.js');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const index = read('index.html');
const files = (html) =>
  [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js))(\?[^"]*)?"/g)].map(([, file, query]) => ({
    file,
    query,
  }));

test('all released styles and scripts have a single cache key matching the rules', () => {
  const links = files(index);
  const loaded = links.map(({ file }) => file);
  assert.equal(loaded.length, new Set(loaded).size);
  for (const { file, query } of links) {
    assert.equal(query, '?v=' + W.version, file);
    assert.ok(read(file).trim(), file);
  }
  for (const dir of ['src', 'styles']) {
    for (const entry of fs.readdirSync(path.join(root, dir), { recursive: true })) {
      if (/\.(css|js)$/.test(entry))
        assert.ok(loaded.includes(path.posix.join(dir, ...entry.split(path.sep))), entry);
    }
  }
  const date = new Date(index.match(/<meta name="release" content="([^"]+)">/)[1]);
  assert.equal(stamp(index.replaceAll('?v=' + W.version, '?v=old'), date), index);
  assert.match(stamp(index, new Date(0)), /name="release" content="1970-01-01T00:00:00Z"/);
});

test('the browser loads the same rules, AI and host as Node in the declared order', () => {
  const context = vm.createContext({});
  for (const { file } of files(index)) {
    if (/^src\/(game|ai|multiplayer)\//.test(file)) vm.runInContext(read(file), context, { filename: file });
  }
  assert.equal(vm.runInContext('World.version', context), W.version);
  for (const [name, api] of Object.entries({
    World: W,
    Atlas: require('../src/game/atlas.js'),
    Computer: require('../src/ai/computer.js'),
    Room: require('../src/multiplayer/room.js'),
  })) {
    assert.deepEqual(Object.keys(vm.runInContext(name, context)), Object.keys(api), name);
  }
});

test('offline export bundles every stylesheet and script, the artwork and both font licenses', () => {
  const single = execFileSync(process.execPath, ['scripts/export.js'], { cwd: root, encoding: 'utf8' });
  assert.doesNotMatch(single, /<script[^>]+src=|rel="stylesheet"|assets\//);
  assert.equal(
    single.match(/<style>/g).length,
    files(index).filter(({ file }) => file.endsWith('.css')).length,
  );
  // Background threads run this part alone, without a page.
  const engine = single.match(/<script id="engine">([\s\S]+?)<\/script>/)[1];
  const thread = vm.createContext({});
  vm.runInContext(engine, thread);
  assert.equal(vm.runInContext('typeof ComputerTeam.serve', thread), 'function');
  assert.equal(single.match(/data:font\/woff2;base64,/g).length, 2);
  assert.ok(single.includes(read('assets/fonts/Cinzel-LICENSE.txt')));
  assert.ok(single.includes(read('assets/fonts/SourceSans-LICENSE.txt')));
  for (const { file } of files(index)) {
    if (file.endsWith('.js')) assert.ok(single.includes(read(file).split('\n')[0]), file);
  }
});
