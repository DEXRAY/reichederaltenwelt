// Short rules behind a book symbol, next to the place where they matter.
'use strict';

function createHints(ui) {
  const { W, icon, symbols } = ui;
  const texts = {
    duel: () => [
      'Duellwert',
      'Die Siegchancen gelten für den jetzigen Standort beider Helden. Konter, Geländeboni und aktive Zauber sind eingerechnet.',
    ],
    hero: () => [
      'Heldenaktion',
      'Pro Runde hast du eine Heldenaktion. Helle Felder kannst du betreten, orange Ziele angreifen. Eine Hauptstadt belagerst du von einem ihrer drei Felder aus.',
    ],
    ruin: () => ['Abenteuer', 'Der Angriff verbraucht deine Heldenaktion. Bei Sieg betrittst du das Feld.'],
    battle: ({ pip, guards }) => [
      'Kampf',
      `Beide Seiten addieren ${pip} × W6. Gleichstände gehen an die Verteidigung. Eine Schicksalswende begrenzt die Siegchance beider Seiten auf 95 %. Die schwächsten Einheiten fallen zuerst.` +
        (guards
          ? ` ${guards === 1 ? 'Jeder Angriff kostet die Ruine mindestens 1 Wächter.' : `Dein Held zermürbt Wächter für mindestens ${guards} Punkte je Angriff. Ritter und Kampfmagier zählen 2, andere 1.`} Nach jeder Runde ohne Angriff kehrt 1 gefallener Wächter zurück.`
          : ''),
    ],
    front: () => [
      'Front und Reserve',
      `An der Front ist Platz für ${W.frontSize} Einheiten. Die stärksten stehen automatisch dort und zählen mit allen Boni. Jede weitere bringt +${W.reservePower}. Die schwächsten fallen zuerst.`,
    ],
    counter: () => [
      'Konter',
      `Ein Ritter schwächt 1 Bogenschützen um ${W.units[1].weakness} oder 1 Miliz um ${W.units[0].weakness}, ein Bogenschütze 1 Miliz um ${W.units[0].weakness}. Jede Einheit an der Front kontert höchstens einmal und wird höchstens einmal gekontert.`,
    ],
    tiers: () => [
      'Ausbau',
      'Nach jedem Ausbau brauchst du mindestens so viele Dörfer wie Städte und so viele Städte wie Metropolen.',
    ],
    supply: () => [
      'Unterhalt',
      `${W.freeSupply} Einheiten versorgt dein Reich umsonst. Jede weitere angefangene Dreiergruppe kostet am Rundenende einen Rohstoff, je zur Hälfte Gold und Nahrung. Ritter und Kampfmagier zählen doppelt.`,
    ],
    tower: () => [
      'Magierturm',
      symbols(
        `Turm I baust du im Gebäudemenü, höhere Stufen in der Siedlungsverwaltung. Stufe II benötigt eine Stadt und zwei eigene Siedlungen, III eine Metropole und drei. Schattenelfen genügt je eine Siedlungsstufe weniger. Der erste Turm III bringt ${W.worth('Magierturm III')} Ruhm.`,
      ),
    ],
  };
  let count = 0;
  const note = (title, text) => {
    const id = 'rule-' + ++count;
    return `<button type="button" class="rule-mark" popovertarget="${id}" aria-label="Regel · ${title}">${icon('book')}</button><span class="rule-text" id="${id}" popover><strong>${title}</strong>${text}</span>`;
  };
  const rule = (key, facts) => note(...texts[key](facts));

  const markOf = (box) => document.querySelector(`[popovertarget="${box.id}"]`);
  const openBox = () => document.querySelector('.rule-text:popover-open');
  // Below the symbol, or above it where the window ends.
  function position(box) {
    const mark = markOf(box).getBoundingClientRect();
    const { width, height } = box.getBoundingClientRect();
    const gap = 8;
    const left = Math.min(mark.left - gap, innerWidth - width - gap);
    const below = mark.bottom + gap;
    const top = below + height + gap > innerHeight ? mark.top - height - gap : below;
    box.style.left = Math.max(gap, left) + 'px';
    box.style.top = Math.max(gap, top) + 'px';
  }
  // Toggle events do not bubble.
  document.addEventListener(
    'toggle',
    (e) => {
      if (!e.target.matches?.('.rule-text')) return;
      if (e.newState === 'open') position(e.target);
      else e.target.style.left = '';
    },
    true,
  );
  // A mouse only needs to rest on the symbol. A click then keeps the text open.
  let hovered = null;
  document.addEventListener('pointerover', (e) => {
    const mark = e.pointerType === 'mouse' && e.target.closest('.rule-mark');
    if (!mark || openBox()) return;
    hovered = mark;
    mark.popoverTargetElement.showPopover();
  });
  document.addEventListener('pointerout', (e) => {
    if (!hovered || hovered.contains(e.relatedTarget)) return;
    if (hovered.isConnected) hovered.popoverTargetElement.hidePopover();
    hovered = null;
  });
  document.addEventListener('click', (e) => {
    if (!hovered?.contains(e.target)) return;
    e.preventDefault();
    hovered = null;
  });
  document.addEventListener('scroll', () => openBox()?.hidePopover(), true);

  return { note, rule, openRule: openBox };
}
