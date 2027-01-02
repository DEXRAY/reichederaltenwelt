// Realm report (Botenbericht): income, current conditions and events of the last two rounds.
'use strict';

function createDispatch(view, ui) {
  const {
    W,
    amount,
    btn,
    name,
    icon,
    item,
    terms,
    upkeepAmounts,
    starvingText,
    resourceName,
    modal,
    esc,
    muted,
    threats,
  } = ui;
  const units = (n) => n + (n === 1 ? ' Einheit' : ' Einheiten');
  const line = (tone, symbol, text, extra = '') => ({
    tone,
    html: `<li class="${tone}">${symbol}<span>${text}${extra}</span></li>`,
  });
  const list = (lines) => `<ul class="report-list">${lines.map(({ html }) => html).join('')}</ul>`;
  const gains = (items) =>
    Object.entries(items)
      .filter(([, n]) => n > 0)
      .map(([k, n]) => amount(k, '+' + n))
      .join(' ');

  function incomeTotal(p) {
    const totals = {};
    const lost = {};
    for (const { items } of p.gains) {
      for (const [k, n] of Object.entries(items)) totals[k] = (totals[k] || 0) + n;
    }
    for (const hit of p.blockedHits) {
      const { type } = view.game.cells[hit.id];
      lost[type] = (lost[type] || 0) + hit.lost;
    }
    const missed = Object.entries(lost).map(([type, n]) => n + ' ' + resourceName(type));
    return `<p class="receipts"><strong>Ertrag</strong> ${gains(totals) || 'Keiner'}
      ${missed.length ? `<span class="bad">${missed.join(', ')} entgangen</span>` : ''}</p>`;
  }
  function incomeSources(p) {
    const rows = p.gains
      .filter(({ items }) => gains(items))
      .map(({ source, items }) => `<li><span>${esc(source)}</span><b>${gains(items)}</b></li>`);
    const blocked = p.blockedHits.map(({ id, blocker, lost }) => {
      const c = view.game.cells[id];
      return `<li class="bad"><span>${W.terrain[c.type]} · Wurf ${c.roll} · blockiert durch ${name(view.game.players[blocker])}</span><b>${lost} ${resourceName(c.type)} entgangen</b></li>`;
    });
    return `<ul class="sources">${[...rows, ...blocked].join('')}</ul>`;
  }

  // Everything that holds right now: capitals, dominion, spells and morale.
  // The side panel already shows the troops and their upkeep, so only the detailed report repeats them.
  function conditions(p, detailed = false) {
    const until = (text) => (detailed ? text : text.replace(/ bis Rundenende/, '').replace(/\.$/, ''));
    const g = view.game;
    const lines = [];
    for (const owner of g.players) {
      const holder = g.players[g.vertices[owner.home].town.control];
      if (holder === owner) continue;
      if (owner === p)
        lines.unshift(line('bad', icon('town'), `Deine Hauptstadt ist besetzt von ${name(holder)}`));
      else if (holder === p)
        lines.push(line('good', icon('town'), `Du hältst die Hauptstadt von ${name(owner)}`));
      else lines.push(line('', icon('town'), `${name(holder)} hält die Hauptstadt von ${name(owner)}`));
    }
    for (const o of g.players) {
      const held = W.control(g, o).length;
      if (g.players.length < 2 || held <= g.players.length / 2) continue;
      lines.push(
        line(
          o === p ? 'good' : 'bad',
          icon('crown'),
          `${o === p ? 'Du kontrollierst' : name(o) + ' kontrolliert'} ${held} von ${g.players.length} Hauptstädten · +${W.dominionGain(g.players.length)} Herrschaft am Rundenende`,
        ),
      );
    }
    for (const { alarm, text } of threats(p)) lines.push(line(alarm ? 'bad' : '', icon('swords'), text));
    for (const spell of W.spellEffects(p)) {
      const caster = spell.caster === p.id ? '' : ' · von ' + name(g.players[spell.caster]);
      lines.push(
        line(
          spell.negative ? 'bad' : 'good',
          icon('magic'),
          spell.name + caster + ' · ' + until(spell.detail),
        ),
      );
    }
    const last = p.lastBattle;
    if (last && (last.ours.some(Boolean) || last.theirs))
      lines.push(
        line(
          '',
          icon('swords'),
          'Verwertbare Verluste bis zu deinem Zugende in Runde ' +
            last.until +
            ' · eigene ' +
            W.armyText(last.ours, p) +
            ' · Gegenseite ' +
            last.theirs,
        ),
      );
    if (p.moralePenalty)
      lines.push(
        line('bad', icon('down'), until(W.moraleText(p.moralePenalty) + ' für alle Truppen bis Rundenende')),
      );
    const { gold, missingGold, missingFood, penalty } = W.upkeepStatus(p);
    if (detailed && missingGold)
      lines.push(
        line(
          'bad',
          item('gold'),
          `Fehlender Sold ${missingGold} von ${gold} Gold · Nächste Runde ${W.moraleText(penalty)}`,
        ),
      );
    if (detailed && missingFood)
      lines.push(
        line(
          'bad',
          item('food'),
          `Es ${missingFood === 1 ? 'fehlt' : 'fehlen'} ${missingFood} Nahrung · Am Rundenende ${starvingText(p)}`,
        ),
      );
    if (detailed)
      lines.push(
        line(
          '',
          icon('shield'),
          `${units(W.size(p))} · Unterhalt ${upkeepAmounts(p)}<br>${W.armyText(p.army, p)}`,
        ),
      );
    return lines;
  }

  const townOwner = (entry) => view.game.vertices[entry.town].town.owner;
  // Conquered capitals concern every realm, other events only those involved.
  const concerns = (p, entry) =>
    entry.from === p.id || entry.to === p.id || (entry.town && (entry.won || townOwner(entry) === p.id));
  const isNew = (p, entry) => entry.id > p.dispatchSeen && entry.from !== p.id;
  const events = (p) => view.game.dispatches.filter((entry) => concerns(p, entry)).reverse();

  function battleText(p, entry) {
    const { players } = view.game;
    const mine = entry.from === p.id;
    const attacker = mine ? 'Du' : name(players[entry.from]);
    if (entry.town) {
      const owner = townOwner(entry);
      const town =
        owner === entry.from
          ? mine
            ? 'deine Hauptstadt'
            : 'die eigene Hauptstadt'
          : owner === p.id
            ? 'deine Hauptstadt'
            : 'die Hauptstadt von ' + name(players[owner]);
      const again = owner === entry.from ? ' zurück' : '';
      if (entry.won) return `${attacker} ${mine ? 'eroberst' : 'erobert'} ${town}${again}`;
      return `${attacker} ${mine ? 'belagerst' : 'belagert'} ${town} · ${mine ? 'gescheitert' : 'abgewehrt'}`;
    }
    if (mine) {
      const foe = entry.to == null ? esc(entry.target) : name(players[entry.to]);
      return entry.won ? `Du besiegst ${foe}` : `Dein Angriff auf ${foe} scheitert`;
    }
    return entry.won ? `${attacker} besiegt dich` : `${attacker} greift dich an · abgewehrt`;
  }
  function battleLine(p, entry, detailed) {
    const side = entry.from === p.id ? 0 : entry.to === p.id ? 1 : -1;
    const success = side < 0 ? null : side === 0 ? entry.won : !entry.won;
    const tone = success === null ? (townOwner(entry) === p.id ? 'bad' : '') : success ? 'good' : 'bad';
    let extra = '';
    if (detailed) {
      const labels =
        side < 0 ? ['Verluste Angriff', 'Verluste Verteidigung'] : ['Deine Verluste', 'Verluste Gegenseite'];
      const [ours, theirs] = side === 1 ? [1, 0] : [0, 1];
      extra = `<small>${entry.power[ours]} gegen ${entry.power[theirs]} · ${labels[0]} ${entry.fallen[ours]} · ${labels[1]} ${entry.fallen[theirs]}${side >= 0 && entry.xp[side] ? ` · +${entry.xp[side]} EP` : ''}</small>`;
      if (entry.magic.length) extra += '<small>' + esc(entry.magic.join(' · ')) + '</small>';
    } else if (side >= 0 && entry.losses[side]) extra = ` · ${units(entry.losses[side])} verloren`;
    return [tone, icon('swords'), battleText(p, entry), extra];
  }
  function eventLine(p, entry, detailed) {
    const { players } = view.game;
    const fresh = isNew(p, entry) ? ' <b class="new">Neu</b>' : '';
    let parts;
    if (entry.type === 'battle') parts = battleLine(p, entry, detailed);
    else if (entry.type === 'hunger') parts = ['bad', item('food'), `Hunger · ${entry.lost} verloren`];
    else {
      const title = W.spells[entry.key][entry.index][0];
      const mine = entry.from === p.id;
      const text = entry.follow
        ? title
        : !mine
          ? `${title} von ${name(players[entry.from])}`
          : entry.to === p.id
            ? `Du wirkst ${title}`
            : `Du wirkst ${title} gegen ${name(players[entry.to])}`;
      // Own lasting spells already appear with their effect among the conditions.
      const result = !entry.follow && mine && !detailed ? '' : ' · ' + esc(entry.result);
      parts = [mine ? 'good' : 'bad', icon('magic'), text + result];
    }
    const [tone, symbol, text, extra = ''] = parts;
    return line(tone, symbol, text, detailed ? fresh + extra : extra + fresh);
  }
  function eventRounds(p) {
    const all = events(p);
    const { round } = view.game;
    return [round, round - 1]
      .filter((r) => r > 0)
      .map((r) => {
        const entries = all.filter((entry) => entry.round === r);
        const title = r === round ? 'Diese Runde' : 'Letzte Runde';
        return `<div class="${r === round ? 'now' : 'before'}"><strong>${title}</strong>
        ${entries.length ? list(entries.map((entry) => eventLine(p, entry, true))) : muted('Keine Kämpfe oder Zauber.')}</div>`;
      })
      .join('');
  }

  // The side panel has room for the most urgent lines. The button leads to everything else.
  const shown = 4;
  function card(p) {
    const fresh = events(p).filter((entry) => isNew(p, entry));
    const now = conditions(p);
    const lines = [...now, ...fresh.map((entry) => eventLine(p, entry, false))];
    lines.sort((a, b) => (b.tone === 'bad') - (a.tone === 'bad'));
    const alarm = threats(p).some((threat) => threat.alarm);
    return `<section class="dispatch">
      ${btn('dispatch', `${icon('log')}<span>Botenbericht</span>${alarm ? '<b class="new alarm">Gefahr</b>' : ''}${fresh.length ? `<b class="new">${fresh.length} neu</b>` : ''}`)}
      <div class="supply">${incomeTotal(p)}<p>Unterhalt ${upkeepAmounts(p)}</p></div>
      ${lines.length ? list(lines.slice(0, shown)) : ''}
      ${lines.length > shown ? muted(`Alle ${lines.length} Meldungen im Bericht`) : ''}
    </section>`;
  }
  function details() {
    const p = ui.player();
    modal(
      'Botenbericht · Runde ' + view.game.round,
      `<div class="report">${incomeTotal(p)}${incomeSources(p)}
        <h3>Lage</h3>${list(conditions(p, true))}
        <h3>Ereignisse</h3>${eventRounds(p)}
        ${p.dominion ? muted(`Herrschaftspunkte ${p.dominion} · ${terms.Ruhm} ${W.scores(view.game)[p.id].total} · Ziel ${view.game.target}`) : ''}
        ${btn('history', icon('log') + 'Chronik')}</div>`,
      true,
    );
    view.refreshDialog = details;
  }

  return { card, details };
}
