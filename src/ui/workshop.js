// Choosing a map: examples, seven dials, the map code and a picture of the result.
'use strict';

function createWorkshop(ui) {
  const { W, app, dialog, btn, modal, icon, esc } = ui;

  const percent = (n) => n + ' %';
  const labels = {
    size: { name: 'Gesamtgröße', ends: ['37 Felder', '169 Felder'], show: (n) => n + ' Felder' },
    wild: { name: 'Form', ends: ['Sechseck', 'wild zerklüftet'], show: percent },
    regions: { name: 'Teilbereiche', ends: ['eine Landmasse', 'sieben Länder'], show: String },
    width: {
      name: 'Breite der Durchgänge',
      ends: ['schmal, kaum Umwege', 'breit, viele Wege'],
      show: (n) => n + (n === 1 ? ' Feld' : ' Felder'),
    },
    sealed: { name: 'Versperrte Durchgänge', ends: ['alle offen', 'Ruinen in allen'], show: percent },
    mines: { name: 'Bewachte Minen', ends: ['frei zugänglich', 'alle hinter Ruinen'], show: percent },
    lands: { name: 'Landschaften', ends: ['bunt verstreut', 'große Gebiete'], show: percent },
  };
  const keys = Object.keys(Atlas.dials);

  // The lobbies redraw often, the map behind them rarely changes.
  let known = {};
  function picture(id) {
    if (known.id !== id) {
      const title = Atlas.title(id);
      known = {
        id,
        html: `<figure class="world-map">${Art.board(Atlas.create(id, 1).board)}
          <figcaption><strong>${title}</strong> · Kartencode <span class="map-code">${esc(id)}</span></figcaption></figure>`,
      };
    }
    return known.html;
  }

  // Flat tiles are enough to recognize the shape of an example.
  const colors = {
    wood: '#3f8b4c',
    stone: '#9fae73',
    food: '#f0bd4c',
    ore: '#8b9ba6',
    gold: '#d08a2c',
    mana: '#4cb4e6',
    ruin: '#5a3c5f',
    dragon: '#c33a2b',
  };
  let silhouettes;
  function silhouette({ options }) {
    const { cells } = Atlas.create(Atlas.label(options, 1), 1).board;
    const [xs, ys] = ['x', 'y'].map((axis) => cells.map((c) => c[axis]));
    const box = [Math.min(...xs) - 1, Math.min(...ys) - 2];
    box.push(Math.max(...xs) + 1 - box[0], Math.max(...ys) + 2 - box[1]);
    // Tile coordinates are half a width by a quarter height, so the picture is stretched by 1.732.
    return `<svg viewBox="${box.join(' ')}" style="aspect-ratio:${(box[2] * 1.732) / box[3]}" preserveAspectRatio="none" aria-hidden="true">${cells
      .map(
        (c) =>
          `<path d="M${c.x} ${c.y - 2}l1 1v2l-1 1-1-1v-2z" fill="${colors[c.type]}" stroke="#091d2a" stroke-width=".13"/>`,
      )
      .join('')}</svg>`;
  }

  let options, number, map, marked;
  const chosen = () => Atlas.label(options, number);
  const field = (id) => dialog.querySelector('#' + id);

  function open(id) {
    ({ options, number } = Atlas.parse(id));
    marked = false;
    silhouettes ??= Atlas.examples.map(silhouette);
    modal(
      'Karte ändern',
      `<div class="workshop">
        <div class="map-examples" role="group" aria-label="Beispielkarten">${Atlas.examples
          .map((e, i) => `<button type="button" data-example="${i}">${silhouettes[i]}${e.name}</button>`)
          .join('')}</div>
        <div class="map-preview">
          <div id="map-board" inert></div>
          <p id="map-facts" aria-live="polite"></p>
        </div>
        <div class="map-settings">
          <p class="muted" id="map-note"></p>
          <div class="map-dials">${keys
            .map((key) => {
              const { min, max, step } = Atlas.dials[key];
              return `<div class="map-dial"><label for="map-${key}">${labels[key].name}</label><output id="map-${key}-value" for="map-${key}"></output>
                <input type="range" id="map-${key}" data-dial="${key}" min="${min}" max="${max}" step="${step}">
                <small id="map-${key}-ends"></small></div>`;
            })
            .join('')}</div>
          <button type="button" id="map-next">${icon('shuffle')} Neu mischen</button>
          <label class="map-marks"><input type="checkbox" id="map-marks">
            <span>Besonderheiten markieren<small>Gold: offener Durchgang · Rot: versperrt · Weiß: bewachte Mine</small></span></label>
          <label class="map-code-entry">Kartencode
            <input id="map-code" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="map-code-info"></label>
          <small id="map-code-info" aria-live="polite"></small>
          <button type="button" id="map-copy">Kartencode kopieren</button>
          ${btn('apply-map', icon('check') + 'Karte übernehmen', '', 'primary')}
        </div>
      </div>`,
    );
    const root = dialog.querySelector('.workshop');
    root.oninput = (e) => {
      const { dial } = e.target.dataset;
      if (dial) {
        options = { ...options, [dial]: Number(e.target.value) };
        update();
      }
      if (e.target.id === 'map-code') enterCode(e.target.value);
      if (e.target.id === 'map-marks') {
        marked = e.target.checked;
        draw();
      }
    };
    root.onclick = (e) => {
      const button = e.target.closest('button');
      if (button?.dataset.example) {
        options = { ...Atlas.examples[button.dataset.example].options };
        update();
      }
      if (button?.id === 'map-next') {
        number = Atlas.randomNumber();
        update();
      }
      if (button?.id === 'map-copy') copyCode();
    };
    // Leaving the field shows the complete code of the map again.
    field('map-code').onchange = update;
    update();
  }

  const codeInfo = 'Der Code enthält alle Regler. Die Zahl dahinter bestimmt die genaue Verteilung.';
  // A code without a number only sets the dials and keeps the number of the map.
  function enterCode(text) {
    try {
      const entered = Atlas.parse(text);
      options = entered.options;
      number = entered.number ?? number;
      update(text);
    } catch (error) {
      field('map-code-info').textContent = error.message;
      dialog.querySelector('[data-do=apply-map]').disabled = true;
    }
  }
  async function copyCode() {
    const input = field('map-code');
    try {
      await navigator.clipboard.writeText(chosen());
      field('map-code-info').textContent = 'Kopiert.';
    } catch {
      input.focus();
      input.select();
      field('map-code-info').textContent = 'Der Code ist markiert und kann kopiert werden.';
    }
  }

  function update(typed) {
    const most = Atlas.maxRegions(options.size),
      single = Math.min(options.regions, most) === 1;
    for (const key of keys) {
      const { min, max } = Atlas.dials[key],
        { ends, show } = labels[key];
      const capped = key === 'regions' && options.regions > most;
      const input = field('map-' + key);
      input.value = options[key];
      input.style.setProperty('--at', (100 * (options[key] - min)) / (max - min) + '%');
      field(`map-${key}-value`).textContent = capped ? most : show(options[key]);
      const hint = capped
        ? `Auf ${options.size} Felder passen höchstens ${most}.`
        : single && (key === 'width' || key === 'sealed')
          ? 'Wirkt erst ab 2 Teilbereichen.'
          : '';
      field(`map-${key}-ends`).innerHTML = hint
        ? `<span class="gold">${hint}</span>`
        : ends.map((end) => `<span>${end}</span>`).join('');
    }
    const example = Atlas.example(options);
    for (const button of dialog.querySelectorAll('[data-example]'))
      button.setAttribute('aria-pressed', Atlas.examples[button.dataset.example] === example);
    field('map-note').textContent = example?.note ?? 'Eigene Mischung';
    if (typeof typed !== 'string') field('map-code').value = chosen();
    field('map-code-info').textContent = codeInfo;
    dialog.querySelector('[data-do=apply-map]').disabled = false;
    // Dragging a dial sends many events per frame, the last one counts.
    if (!map?.waiting) requestAnimationFrame(draw);
    map = { ...map, waiting: true };
  }
  function draw() {
    if (!dialog.querySelector('#map-board')) return void (map = null);
    if (map?.id !== chosen()) map = { id: chosen(), ...Atlas.create(chosen(), 1) };
    map.waiting = false;
    const { board, passages, pockets, areas } = map;
    // A board in its founding phase shows the numbers, but offers no actions.
    field('map-board').innerHTML = Art.board({ ...board, players: [{ id: 0 }], active: 0, setup: {} });
    if (marked) {
      const outline = (id, color) => {
        const { x, y } = board.cells[id];
        const ring = (stroke, width) =>
          `<use href="#hex" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
        return `<g class="map-mark" transform="translate(${x * 50} ${y * 28.8675}) scale(.9)">${ring('#1a1014', 13)}${ring(color, 7)}</g>`;
      };
      dialog
        .querySelector('.map')
        .insertAdjacentHTML(
          'beforeend',
          passages
            .flatMap((p) => p.tiles.map((id) => outline(id, p.closed ? '#ff5a3c' : '#ffdf5e')))
            .join('') + pockets.map((p) => outline(p.mine, '#fff')).join(''),
        );
    }
    const count = (type) => board.cells.filter((c) => c.type === type).length,
      closed = passages.filter((p) => p.closed).length,
      lands = areas.filter((area) => area.length > 2).length;
    const facts = [
      [board.cells.length, 'Felder'],
      [count('ruin'), 'Ruinen'],
      [`${pockets.length} von ${count('gold')}`, 'Minen bewacht'],
    ];
    if (passages.length)
      facts.push([
        passages.length,
        (passages.length === 1 ? 'Durchgang' : 'Durchgänge') + (closed ? `, ${closed} versperrt` : ''),
      ]);
    if (lands > 1) facts.push([lands, 'durch Ruinen getrennte Gebiete']);
    field('map-facts').innerHTML = facts.map(([n, text]) => `<span><b>${n}</b> ${text}</span>`).join(' ');
  }

  // The preview is a second large map, which should not stay behind in the closed dialog.
  dialog.addEventListener('close', () => !dialog.open && dialog.querySelector('.workshop')?.remove());

  return { picture, open, chosen };
}
