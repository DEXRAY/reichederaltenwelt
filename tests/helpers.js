// Controlled mid-game positions shared by the rules tests.
const W = require('../src/game/game.js');

const low = () => 0;
const high = () => 0.999;
function game(count = 2, target, soloBonuses) {
  const seats = Array.from({ length: count }, (_, id) => ({
    name: 'Spieler ' + (id + 1),
    race: id % W.races.length,
  }));
  // Small controlled economy for isolated action tests. Opening tests use the unmodified deck.
  const g = W.create(seats, W.map(count, low), target, soloBonuses, low);
  const corners = ['-5,-5', '5,5', '0,-10', '0,10', '5,-5', '-5,5'];
  for (const key of corners.slice(0, count)) {
    g.vertices[key].cells.forEach((id, i) =>
      Object.assign(g.cells[id], { type: ['wood', 'stone', 'food'][i], roll: [5, 8, 9][i], rank: undefined }),
    );
    const edge = W.startRoads(g, key)[0];
    W.act(g, { type: 'place', key, edge }, low);
    delete g.roads[edge].owner;
  }
  // These mid-game scenarios need enough stock to pay for several actions.
  for (const p of g.players)
    Object.assign(
      p.bag,
      { wood: 4, stone: 3, food: 5, ore: 2, gold: 2 },
      [{ gold: 3 }, { wood: 5 }, { ore: 3 }, { food: 6 }, { stone: 4 }][p.race],
    );
  g.setup = null;
  g.active = 0;
  return g;
}
function play(g, cmd, random = low) {
  W.act(g, cmd, random);
  if (g.handoff) g.handoff = null;
}
const pass = (g) => play(g, { type: 'pass' });
function settlement(g, p, level = 1, build = []) {
  const v = Object.values(g.vertices).find((v) => !v.town && v.cells.length === 3);
  v.town = { owner: p.id, level, build };
  return v.town;
}

module.exports = { low, high, game, play, pass, settlement };
