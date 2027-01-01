// The maps of an evaluation: always another standard map, or maps of one code.
'use strict';
const W = require('../src/game/game.js');
const Atlas = require('../src/game/atlas.js');
const { rng } = require('./random.js');

// A code without a number gives every seed its own map of that kind, with a number they all share one map.
function boardFor(code, players, seed) {
  if (!code) return W.map(players, rng(seed * 3019));
  const { options, number } = Atlas.parse(code);
  return Atlas.create(Atlas.label(options, number ?? 1 + (seed % Atlas.lastNumber)), players).board;
}
const mapName = (code) => (code ? `${Atlas.title(code)} (${code})` : 'Standardkarte');
// Take "--map CODE" out of the arguments and reject a wrong code before any game starts.
function mapOption(args) {
  const i = args.indexOf('--map');
  if (i < 0) return null;
  const code = String(args.splice(i, 2)[1]).toUpperCase();
  Atlas.parse(code);
  return code;
}

module.exports = { boardFor, mapName, mapOption };
