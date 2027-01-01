// How dangerous the rival heroes are: duel odds, ratings and warnings.
'use strict';

function createDuel(view, ui) {
  const { W, player, name, btn, icon, muted } = ui;
  const percent = (chance) => Math.round(100 * chance) + '&nbsp;%';
  const ratings = {
    strong: 'Du bist überlegen',
    even: 'Ausgeglichen',
    weak: 'Gefährlicher Gegner',
  };
  const badge = (rating) =>
    `<svg class="rating" viewBox="-12 -12 24 24" role="img" aria-label="${ratings[rating]}"><title>${ratings[rating]}</title><use href="#rating-${rating}"/></svg>`;

  const meter = (label, chance) =>
    `<div><span>${label}</span><meter min="0" max="1" value="${chance}" aria-label="Siegchance · ${label}"></meter><b>${percent(chance)}</b></div>`;
  // Both directions of a fight with another realm, for its profile and its tile.
  function duelBox(other) {
    const { attack, defense, rating } = W.duel(view.game, player(), other);
    return `<section class="duel ${rating}">
      <strong>${badge(rating)}${ratings[rating]}</strong>
      ${meter('Du greifst an', attack)}${meter(name(other) + ' greift an', defense)}
      ${muted('Siegchancen am jetzigen Standort mit Kontern, Boni und aktiven Zaubern')}
      ${btn('range', icon('move') + 'Reichweite zeigen', other.id)}
    </section>`;
  }
  function duelCell(other) {
    // Heroes only enter the map with their capitals.
    if (other === player() || view.game.setup) return '–';
    const { attack, defense, rating } = W.duel(view.game, player(), other);
    return `<span class="duel-cell ${rating}">${badge(rating)}${Math.round(100 * attack)} / ${percent(defense)}</span>`;
  }
  const defenseLine = (other) =>
    `Gegenangriff · ${name(other)} gewinnt zu ${percent(W.duel(view.game, player(), other).defense)}`;

  // From an even fight on, a threat is worth an alarm. Hopeless attacks are not worth a line.
  const serious = 0.5,
    hopeless = 0.1;
  const threats = (p) =>
    W.threats(view.game, p)
      .flatMap(({ from, hero, siege, march }) => {
        const rival = name(view.game.players[from]);
        return [
          [hero, `${rival} erreicht deinen Helden`],
          [siege, `${rival} kann deine Hauptstadt belagern`],
          [march, `${rival} kann vor deine Hauptstadt ziehen`],
        ];
      })
      .filter(([chance]) => chance > hopeless)
      .sort(([a], [b]) => b - a)
      .map(([chance, text]) => ({
        alarm: chance >= serious,
        text: `${text} · Siegchance ${percent(chance)}`,
      }));

  return { duelBox, duelCell, defenseLine, threats };
}
