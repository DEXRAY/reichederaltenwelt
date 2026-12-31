// Turn log (Chronik): every round in order of execution, on screen and as plain text for the clipboard.
'use strict';

function createChronicle(view, ui) {
  const { W, btn, icon, esc, modal, dialog, computerLabel } = ui;

  // The log is stored in order of execution, so each round is one consecutive block.
  function rounds() {
    const blocks = [];
    for (const { round, text } of view.game.history) {
      if (blocks.at(-1)?.round !== round) blocks.push({ round, texts: [] });
      blocks.at(-1).texts.push(text);
    }
    return blocks;
  }

  // Names the version, realms and score, so the text can be understood outside the game.
  function plainText() {
    const g = view.game;
    const scores = W.scores(g);
    const realms = g.players.map(
      (p) =>
        `- ${p.name} · ${W.races[p.race].name}${computerLabel(p)} · ${scores[p.id].total} Ruhm` +
        (p.dominion ? ` · ${p.dominion} Herrschaftspunkte` : ''),
    );
    return [
      `Reiche der Alten Welt · Version ${W.version} · Chronik bis Runde ${g.round} · Ziel ${g.target} Ruhm`,
      ...(g.win ? [`${g.win.reason} · ${g.players[g.win.id].name}`] : []),
      ...realms,
      ...rounds().flatMap(({ round, texts }) => ['', 'Runde ' + round, ...texts.map((text) => '- ' + text)]),
    ].join('\n');
  }

  function show() {
    const list = rounds()
      .map(
        ({ round, texts }) =>
          `<section><h3>Runde ${round}</h3><ol>${texts.map((text) => `<li>${esc(text)}</li>`).join('')}</ol></section>`,
      )
      .join('');
    modal(
      'Chronik',
      `<div class="chronicle">${list}</div>
      <footer class="chronicle-copy">${btn('copy-history', icon('log') + 'Chronik kopieren')}</footer>`,
      true,
    );
    // The latest entries are at the end.
    const area = dialog.querySelector('.contents');
    area.scrollTop = area.scrollHeight;
    view.refreshDialog = show;
  }

  // Embedded views and plain HTTP have no clipboard API. Select the text there and copy it directly.
  async function copy() {
    const text = plainText();
    const footer = dialog.querySelector('.chronicle-copy');
    let copied = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      footer.querySelector('textarea')?.remove();
      footer.insertAdjacentHTML('afterbegin', '<textarea readonly aria-label="Chronik als Text"></textarea>');
      const field = footer.querySelector('textarea');
      field.value = text;
      field.select();
      copied = document.execCommand('copy');
      if (copied) field.remove();
    }
    footer.querySelector('button').innerHTML = copied
      ? icon('check') + 'Kopiert'
      : 'Text ist markiert, bitte selbst kopieren';
  }

  return { show, copy };
}
