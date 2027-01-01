// Shared controls, resource icons, player labels and turn availability.
'use strict';

function createComponents(view) {
  const W = World;
  const { icon, item } = Art;
  const app = document.querySelector('#app'),
    dialog = document.querySelector('#dialog');

  const bonusInfo = `Je +2 Ruhm ab ${W.rankMinimum.roads} zusammenhängenden Straßen, ${W.rankMinimum.xp} Helden-EP oder ${W.rankMinimum.power} Truppenstärke ohne Boni.`;
  const towerName = (level) => 'Magierturm ' + ['–', 'I', 'II', 'III'][level];

  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const name = (p) => esc(p.name);
  const computerLabel = (p) => (p.computer ? ' · KI ' + W.difficulties[p.computer] : '');
  const levels = (selected, prefix = '') =>
    Object.entries(W.difficulties)
      .map(
        ([key, title]) =>
          `<option value="${key}" ${selected === key ? 'selected' : ''}>${prefix}${title}</option>`,
      )
      .join('');
  const defaultName = (i, seat) => (seat.computer ? W.computerName(seat, i) : 'Spieler ' + (i + 1));

  const player = () => view.game.players[view.game.active];
  const btn = (act, body, key = '', cls = '', disabled = false, title = '') =>
    `<button type="button" class="${cls}" data-do="${act}" data-key="${key}" ${disabled || blocked(act) ? 'disabled' : ''} ${title ? `title="${title}" aria-label="${title}"` : ''}>${body}</button>`;
  const tool = (act, id, title, show = false) =>
    btn(act, icon(id) + (show ? `<span>${title}</span>` : ''), '', 'tool', false, title);
  const corners = '<i class="corner"></i>'.repeat(4);
  const line = '<i class="flourish"></i>';

  // Each browser keeps its own perspective, local preferences and unfinished lobby edits.
  // Game state is a projection of the last acknowledged snapshot, including on the host.
  function blocked(action) {
    if (view.game?.setup && ['pick', 'place'].includes(action))
      return !!view.net && (view.net.state.id !== view.game.active || !!view.net.data.pending);
    if (
      !view.net ||
      !view.game ||
      ![
        'pass',
        'trade',
        'road',
        'build',
        'building',
        'tower',
        'village',
        'upgrade',
        'attack',
        'move',
        'recruit',
        'spell',
        'dismiss',
        'aim',
        'siege',
        'research',
        'pick',
      ].includes(action)
    )
      return false;
    return player().done || !player().ap;
  }

  function notice(text) {
    const box = document.querySelector('#notice');
    clearTimeout(view.noticeTimer);
    const header = view.net && app.querySelector('.play-header');
    box.style.top = header ? header.offsetHeight + 8 + 'px' : '';
    box.textContent = text;
    box.classList.add('visible');
    view.noticeTimer = setTimeout(() => box.classList.remove('visible'), 3500);
  }
  function modal(title, html, wide = false) {
    view.refreshDialog = null;
    dialog.className = wide ? 'panel wide' : 'panel';
    dialog.innerHTML = `${corners}<header><h2 id="modal-heading">${title}</h2>${tool('close', 'close', 'Schließen')}</header>
      <div class="contents">${html}</div>`;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.contents').scrollTop = 0;
  }

  const resourceName = (key) => (key === 'mana' ? 'Mana' : W.goods[key] || W.schools[key] + 'mana');
  const term = (label, svg) =>
    `<span class="term" role="img" aria-label="${label}" title="${label}" tabindex="0">${svg}</span>`;
  const resourceIcon = (k) => term(resourceName(k), item(k));
  const terms = {
    ...Object.fromEntries(Object.keys(W.resources).map((k) => [resourceName(k), resourceIcon(k)])),
    Mana: resourceIcon('mana'),
    Ruhm: term('Ruhm', icon('crown')),
    Bewegung: term('Bewegung', icon('move')),
    Kampfkraft: term(
      'Kampfkraft',
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 2l-1 6-10 10-5-5L16 3zM4 10l10 10-2 2-4-4-5 5-2-2 5-5-4-4z"/></svg>',
    ),
    ...Object.fromEntries(
      ['house', 'city', 'keep'].map((sprite, i) => {
        const label = W.tier[i + 1];
        return [
          label,
          term(
            label,
            `<svg class="place-icon" viewBox="-36 -33 72 56"><use href="#${sprite}" transform="${i === 2 ? 'translate(0 16) scale(.83)' : 'scale(1.3)'}"/></svg>`,
          ),
        ];
      }),
    ),
  };
  // Only game-authored descriptions, never player names or HTML.
  const symbols = (text) =>
    text.replace(/[a-zäöüß]+/gi, (word) => (Object.hasOwn(terms, word) ? terms[word] : word));
  const manaNote = (p) =>
    W.affinities(p)
      .map((k, i) => `<span class="mana-share">${resourceIcon(k)} ${W.manaShares[i]} %</span>`)
      .join(' · ');
  const bonusLine = (race) =>
    Object.entries(W.startBonus(race))
      .map(([k, n]) => `<span>+${n} ${resourceIcon(k)}</span>`)
      .join(' ');
  const raceInfo = (race) =>
    `<span class="race-start">Start ${bonusLine(race)}</span>${symbols(race.bonus)}<br>Zauberschulen · ${W.schoolsFor(
      race.mana,
    )
      .map((k) => term(W.schools[k], item(k)))
      .join(' · ')}`;

  const crest = (id) => {
    const seat = view.game?.players[id] ?? view.net?.state?.roster?.[id] ?? view.seats[id];
    return Art.crest(seat.color, seat.emblem);
  };

  const amount = (key, n, excess) =>
    `<span class="amount${excess ? ' excess' : ''}" title="${resourceName(key)}${excess ? ' · ' + excess + ' über dem Lagerlimit nach Versorgung' : ''}" aria-label="${n} ${resourceName(key)}">${item(key)}${n}</span>`;
  const cost = (items, bag = player().bag) =>
    Object.entries(items)
      .filter(([, n]) => n)
      .map(([k, n]) => `<span class="${bag[k] < n ? 'short' : ''}">${amount(k, n)}</span>`)
      .join(' ');
  const command = (cmd, body, disabled = false, cls = 'primary') =>
    btn(
      'cmd',
      body,
      esc(JSON.stringify(view.net ? { ...cmd, intent: Room.intent(view.game, cmd) } : cmd)),
      cls,
      disabled || blocked(cmd.type) || used(W.actionType(view.game, cmd)),
    );
  const stack = (html) => `<div class="stack">${html}</div>`;
  const row = (heading, detail, action = '') =>
    `<div class="row"><div><strong>${heading}</strong><small>${detail}</small></div>${action}</div>`;
  const muted = (text) => `<p class="muted">${text}</p>`;
  const balance = (resources = W.resources) =>
    `<div class="balance">${Object.keys(resources)
      .map((k) => amount(k, player().bag[k]))
      .join('')}</div>`;

  const buffs = (p) =>
    W.spellEffects(p)
      .filter((e) => !e.negative)
      .map((e) =>
        e.phase === 'immune'
          ? 'Immun gegen Gestrüpp'
          : e.bonus
            ? e.name + ' +' + e.bonus
            : e.points
              ? e.name + ' · ' + e.points
              : e.name,
      );
  const debuffs = (p) =>
    [
      p.moralePenalty && W.moraleText(p.moralePenalty),
      ...W.spellEffects(p)
        .filter((e) => e.negative)
        .map((e) => e.detail),
    ].filter(Boolean);

  const used = (type) => W.actionUsed(player(), type);

  function upkeepAmounts(p) {
    const { gold, food } = W.upkeep(p);
    return amount('gold', gold) + ' ' + amount('food', food);
  }
  function payWarning(p) {
    const { missingGold, gold, penalty } = W.upkeepStatus(p);
    return missingGold
      ? `<p class="short">Fehlender Sold ${missingGold} von ${gold} Gold · Nächste Runde ${W.moraleText(penalty)}</p>`
      : '';
  }
  const starvingText = (p) => {
    const lost = W.starving(p);
    return `${lost.reduce((a, b) => a + b) === 1 ? 'verhungert' : 'verhungern'} ${W.armyText(lost, p).replaceAll(' × ', '&nbsp;×&nbsp;')}`;
  };
  // Stock against demand, and exactly who pays for the difference.
  function foodWarning(p) {
    if (!W.shortage(p)) return '';
    const { food } = W.upkeepStatus(p);
    return `<p class="hunger" role="alert" title="Am Rundenende ${food} Nahrung nötig, ${p.bag.food} vorhanden. Die schwächsten Einheiten verhungern zuerst.">
      <span class="ration" aria-label="${p.bag.food} von ${food} Nahrung">${item('food')}${p.bag.food}<small>/${food}</small></span>
      <span>Am Rundenende <b>${starvingText(p)}</b></span></p>`;
  }

  function activeMagic(p) {
    const lines = W.spellEffects(p).map((e) => {
      const caster = e.caster === p.id ? '' : ' · von ' + name(view.game.players[e.caster]);
      const drop =
        p === player() && e.dismissible && !view.game.win
          ? ' ' + command({ type: 'dismiss', slot: e.slot }, 'Ablegen · 0 AP', false, '')
          : '';
      return e.name + caster + ' · ' + e.detail + drop;
    });
    return lines.join('<br>') || 'Keine';
  }

  const heroXp = (p) => {
    const next = W.levelXp[W.level(p)];
    return next ? `${p.xp}/${next} EP` : `${p.xp} EP · Höchststufe`;
  };
  const partList = (parts) => parts.map(([label, n]) => label + ' ' + W.signed(n)).join(' · ');
  const powerSplit = (p) =>
    `<span class="hero-power">Held ${W.signed(W.heroPower(p))}</span> · Truppen ${W.signed(W.strength(p) - W.heroPower(p))}`;

  // Small armies fit into the front completely, so the places only matter beyond that.
  const lineup = (p) =>
    p.effects && W.reserve(p)
      ? `<br>Front ${W.frontSize}/${W.frontSize} · Reserve ${W.reserve(p)}, je +${W.reservePower}`
      : '';

  const townTitle = (key) => {
    const t = view.game.vertices[key].town;
    return terms[W.tier[t.level]] + ' ' + W.townName(view.game, key) + (t.capital ? ' · Hauptstadt' : '');
  };
  const locate = (key) =>
    btn(
      'locate',
      Art.minimap(view.game, key, view.game.players[view.game.vertices[key].town.owner]),
      key,
      'locate',
      false,
      W.townName(view.game, key) + ' auf der Karte zeigen',
    );
  function townRow(k) {
    const t = view.game.vertices[k].town;
    const fields = view.game.vertices[k].cells.map((i) => W.terrain[view.game.cells[i].type]).join(' · ');
    return row(
      townTitle(k) + (W.towerLevel(t) ? ' · ' + towerName(W.towerLevel(t)) : ''),
      name(view.game.players[t.owner]) + ' · ' + slots(t) + '<br>' + fields,
      btn('town', t.owner === view.game.active ? 'Verwalten' : 'Details', k),
    );
  }
  function slots(t) {
    const total = W.buildingSlots[t.level];
    const free = total - t.build.length;
    return `<strong class="slots ${free ? 'gold' : 'muted'}">${free} von ${total} ${total === 1 ? 'Bauplatz' : 'Bauplätzen'} frei</strong>`;
  }

  return {
    line,
    W,
    btn,
    icon,
    esc,
    app,
    tool,
    corners,
    bonusInfo,
    name,
    levels,
    raceInfo,
    dialog,
    modal,
    terms,
    crest,
    computerLabel,
    notice,
    stack,
    row,
    muted,
    player,
    amount,
    upkeepAmounts,
    resourceName,
    item,
    buffs,
    debuffs,
    payWarning,
    activeMagic,
    symbols,
    bonusLine,
    powerSplit,
    lineup,
    heroXp,
    partList,
    used,
    cost,
    balance,
    command,
    resourceIcon,
    towerName,
    manaNote,
    townRow,
    townTitle,
    locate,
    slots,
    foodWarning,
    starvingText,
    defaultName,
    blocked,
  };
}
