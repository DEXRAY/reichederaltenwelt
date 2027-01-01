// Target selection, map highlighting and combat previews.
'use strict';

function createHeroPanel(view, ui) {
  const {
    W,
    player,
    btn,
    terms,
    icon,
    powerSplit,
    lineup,
    muted,
    app,
    row,
    name,
    stack,
    partList,
    command,
    amount,
    item,
    resourceName,
    manaNote,
    used,
    townRow,
    modal,
    duelBox,
    defenseLine,
  } = ui;

  const decimal = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
  const odds = (chance) => `<strong class="odds">Siegchance ${decimal.format(100 * chance)} %</strong>`;
  const expected = (outcome, side) => outcome?.[side] ?? '–';
  function targetInfo(other, { chance, victory, defeat, attack, defense }) {
    const enemyHero = other.effects ? ' gegen ' + W.signed(defense.hero) : '';
    return `${odds(chance)}<br>Kampfkraft ${attack.total} gegen ${defense.total} · <span class="hero-power">Held ${W.signed(attack.hero)}${enemyHero}</span><br>Ø eigene Verluste · bei&nbsp;Sieg&nbsp;${expected(victory, 'ours')} · bei&nbsp;Niederlage&nbsp;${expected(defeat, 'ours')}${other.effects ? '<br>' + defenseLine(other) : ''}`;
  }
  function heroPanel() {
    const p = player();
    return `<div class="hero-panel">
      <div class="hero-heading"><strong>${W.races[p.race].hero} · Stufe ${W.level(p)}</strong>${btn('cancel', 'Zurück')}</div>
      <p class="stat">${terms.Kampfkraft} ${W.strength(p)} · ${icon('move')} ${W.speed(p)} · ${p.ap} AP</p>
      <p>${powerSplit(p)}</p>
      <p>${W.armyText(p.army, p)}</p>
      ${muted('Wähle ein helles Feld oder ein Angriffsziel. Pro Runde hast du eine Heldenaktion.')}
      <h3>${icon('swords')} Angriffsziele</h3>
      ${attackTargets()}
    </div>`;
  }
  function markTarget(event) {
    const target = event.target.closest('.hero-panel .row');
    if (!target) return;
    const button = target.querySelector('button');
    const { do: act, key } = button.dataset;
    const place = act === 'range' ? 'cell-' + view.game.players[key].pos : act + '-' + key;
    const marker = app.querySelector(`.map [data-target="${place}"]`);
    marker?.classList.toggle('highlight', event.type === 'mouseover' || event.type === 'focusin');
  }
  for (const event of ['mouseover', 'mouseout', 'focusin', 'focusout'])
    app.addEventListener(event, markTarget);
  function attackTargets() {
    const p = player();
    const range = W.reach(view.game, p);
    const sieges = W.sieges(view.game, p);
    const targets = [];
    const distant = [];
    function addTarget(title, other, button, key) {
      const forecast = W.forecast(view.game, p, other, key);
      targets.push({ chance: forecast.chance, html: row(title, targetInfo(other, forecast), button) });
    }
    for (const i of range) {
      const site = W.encounter(view.game.cells[i]);
      if (!site || view.game.players.some((o) => o !== p && o.pos === i)) continue;
      addTarget(
        (site.theme ? Art.monster(site.theme) : '') + site.title + ' · +' + site.fame + ' ' + terms.Ruhm,
        site,
        btn('cell', 'Angreifen', i),
      );
    }
    for (const key of sieges) {
      const t = view.game.vertices[key].town;
      addTarget(
        W.townName(view.game, key) + ' · Hauptstadt von ' + name(view.game.players[t.owner]),
        view.game.players[t.control],
        btn('siege', 'Belagern', key),
        key,
      );
    }
    for (const o of view.game.players) {
      if (o === p) continue;
      const title = name(o) + ' · ' + W.size(o) + ' Einh. · Stärke ' + W.strength(o);
      const reachable = range.includes(o.pos);
      const button = btn('cell', 'Angreifen', o.pos, '', !reachable);
      if (reachable) addTarget(title, o, button);
      else {
        const { attack } = W.duel(view.game, p, o);
        distant.push(
          row(
            title,
            `${odds(attack)}<br>${powerSplit(o)}<br>${defenseLine(o)}<br>Außer Reichweite`,
            btn('range', 'Reichweite zeigen', o.id),
          ),
        );
      }
    }
    targets.sort((a, b) => b.chance - a.chance);
    const rows = targets.map((target) => target.html).concat(distant);
    return `
      ${rows.length ? stack(rows.join('')) : muted('Kein Abenteuer in Reichweite. Ziehe näher an eine Ruine oder den Drachenhort heran.')}
      ${sieges.length || view.game.players.length === 1 ? '' : muted('Ziehe auf eines der drei Felder einer fremd kontrollierten Hauptstadt, um sie zu belagern.')}`;
  }
  function battlePreview({ chance, victory, defeat }) {
    const line = (label, result) =>
      `<tr><th scope="row">${label}</th>${result ? `<td>${expected(result, 'ours')}</td><td>${expected(result, 'theirs')}</td>` : '<td colspan="2">Nicht möglich</td>'}</tr>`;
    return `<section class="forecast">
      ${odds(chance)}
      <meter min="0" max="1" value="${chance}" aria-label="Siegchance"></meter>
      <table>
        <thead><tr><th>Ø Verluste</th><th>Dein Heer</th><th>Gegner</th></tr></thead>
        <tbody>${line('Bei Sieg', victory)}${line('Bei Niederlage', defeat)}</tbody>
      </table>
    </section>`;
  }
  function roster(side) {
    if (!side.theme) return W.armyText(side.army, side);
    return (
      side.army
        .map((n, i) => (n ? `${n} × ${W.unitName(side, i)} (${W.units[i].name})` : ''))
        .filter(Boolean)
        .join(', ') || 'keine'
    );
  }
  // The hero line names each source, so it is clear what the hero adds without troops.
  function formationInfo(label, p, side) {
    const parts = p.effects ? W.heroParts(p) : [];
    if (side.vsMonsters) parts.push(['gegen Monster', W.monsterBonus.hero]);
    const drain = side.parts.find(([name, n]) => name === 'Seelenraub' && n > 0);
    if (drain) parts.push(drain);
    const hero = p.effects
      ? `<br><span class="hero-power">${W.races[p.race].hero} ${W.signed(side.hero)}</span> · ${partList(parts)}`
      : '';
    const weakened = side.countered
      ? `<br><span class="short">Gekontert · ${W.armyText(side.weakened, p)} · −${side.countered} Kampfkraft</span>`
      : '';
    return row(label + ' · ' + W.size(p) + ' Einh.', roster(p) + lineup(p) + hero + weakened);
  }
  // Both columns list fixed numbers that add up to the strength before the dice.
  function powerTable(attack, defense, opponent) {
    const sides = [attack, defense].map((side) => new Map(side.parts));
    const labels = new Set(['Held', 'Front', ...sides.flatMap((side) => [...side.keys()])]);
    const line = (label) =>
      `<tr${label === 'Held' ? ' class="hero-power"' : ''}><th scope="row">${label}</th>${sides
        .map((side) => `<td>${side.has(label) ? W.signed(side.get(label)) : '–'}</td>`)
        .join('')}</tr>`;
    return `<table class="power-table">
      <thead><tr><th>Kampfkraft</th><th>Dein Heer</th><th>${opponent}</th></tr></thead>
      <tbody>${[...labels].map(line).join('')}</tbody>
      <tfoot><tr><th scope="row">Gesamt vor dem Würfeln</th><td>${attack.total}</td><td>${defense.total}</td></tr></tfoot>
    </table>`;
  }
  function attritionText(p) {
    const points = W.attrition(p);
    return points === 1
      ? 'Jeder Angriff kostet mindestens 1 Wächter.'
      : `Dein Held zermürbt je Angriff Wächter für mindestens ${points} Punkte. Ritter und Kampfmagier zählen 2.`;
  }
  function battle(p, other, key, siteId) {
    const npc = siteId !== undefined;
    const prediction = W.forecast(view.game, p, other, key);
    const { attack, defense, pip } = prediction;
    const cmd = key ? { type: 'siege', key } : { type: 'move', index: npc ? siteId : other.pos };
    return (
      battlePreview(prediction) +
      (defense.arrows.fired
        ? muted(
            'Brandpfeile · ' +
              (defense.arrows.lost.some(Boolean)
                ? (npc ? 'Für diesen Kampf vertrieben · ' : 'Vor dem Würfeln gefallen · ') +
                  W.armyText(defense.arrows.lost, other)
                : 'Gnadenlicht verhindert alle Treffer.'),
          )
        : '') +
      (attack.glory ? muted(attack.glory + ' · +1 Ruhm bei Sieg.') : '') +
      (p.effects.peace ? '<p class="short">Der Angriff bricht den Königsfrieden.</p>' : '') +
      (p.effects.shield ? muted('Gnadenlicht · eigene Schutzpunkte ' + p.effects.shield.points) : '') +
      (other.effects?.shield
        ? muted('Gnadenlicht · gegnerische Schutzpunkte ' + other.effects.shield.points)
        : '') +
      powerTable(attack, defense, npc ? other.kind : name(other)) +
      command(cmd, 'Angreifen · 1 AP') +
      stack(
        formationInfo('Dein Heer', p, attack) +
          formationInfo(npc ? other.kind : name(other), { ...other, army: defense.army }, defense),
      ) +
      muted(
        `Beide Seiten addieren ${pip} × W6. Gleichstände gehen an die Verteidigung. Eine Schicksalswende begrenzt die Siegchance beider Seiten auf 95 %. Die schwächsten Einheiten fallen zuerst.` +
          (npc
            ? other.rank === 'dragon'
              ? ' Der Drache fällt nur bei deinem Sieg.'
              : ` ${attritionText(p)} Bei deinem Sieg fällt die gesamte Besatzung. Nach jeder Runde ohne Angriff kehrt 1 gefallener Wächter zurück.`
            : key
              ? ' Bei Sieg übernimmst du die Hauptstadt.'
              : ' Bei Sieg bekommst du 2 Gold und besetzt das Feld.'),
      )
    );
  }
  function cell(id) {
    const p = player(),
      c = view.game.cells[id],
      site = W.encounter(c);
    const other = view.game.players.find((o) => o.pos === id);
    const can = W.reach(view.game, p).includes(id);
    const production = c.roll && W.productiveFields(view.game, p).get(id);
    const blocker = c.roll && W.fieldBlocker(view.game, p, id);
    const fieldInfo = blocker
      ? `<p class="short">${name(blocker)} blockiert dieses Feld. Dein Ertrag · 0 je Treffer. Gebäude produzieren weiter.</p>`
      : (production
          ? `<p class="stat">Dein Ertrag · ${amount(c.type, '+' + production)} je Treffer</p>`
          : '') + (other === p ? muted('Dein Held blockiert Feldtreffer für alle anderen Reiche.') : '');
    const details = site
      ? `<p class="gold">Beute · ${site.fame} ${terms.Ruhm} · ${site.xp + W.tavernBonus(view.game, p)} EP · ${site.gold} ${terms.Gold}</p>` +
        muted(
          'Der Angriff verbraucht deine Heldenaktion. Bei Sieg betrittst du das Feld.' +
            (site.rolls
              ? ' Die Ruine wird zum Rohstofffeld mit Trefferzahl ' +
                site.rolls.join(' oder ') +
                '.' +
                (W.plunder(p, site) ? ' Orks erbeuten davon sofort ' + W.plunder(p, site) + ' Waren.' : '')
              : ' Der Drache verschwindet, der Hort bleibt leer.'),
        )
      : c.roll
        ? `<p class="stat">${item(c.type)} ${resourceName(c.type)} · Produktion bei ${c.roll}</p>${fieldInfo}${c.type === 'mana' ? muted(manaNote(p)) : ''}`
        : muted('Abenteuer bereits abgeschlossen.');
    let body;
    if (other && other !== p && can) body = battle(p, other) + muted(defenseLine(other));
    else if (can && site) body = battle(p, site, null, id);
    else if (other)
      body =
        row(
          name(other),
          W.races[other.race].hero + ' · Stärke ' + W.strength(other) + '<br>' + powerSplit(other),
          btn('profile', 'Details', other.id),
        ) +
        (other === p ? '' : duelBox(other)) +
        (other === p
          ? btn('move', 'Held ziehen', '', 'primary', used('move'))
          : muted(used('attack') ? 'Heldenaktion bereits genutzt.' : 'Außer Reichweite.'));
    else if (can)
      body =
        (c.roll ? muted('Beim Betreten erhältst du ' + W.moveYield + ' ' + resourceName(c.type) + '.') : '') +
        command({ type: 'move', index: id }, 'Hierhin ziehen · 1 AP');
    else
      body = muted(
        used(site ? 'attack' : 'move')
          ? 'Heldenaktion bereits genutzt.'
          : 'Außer Reichweite. ' +
              W.speed(p) +
              ' Bewegung pro Aktion, Gebirge kosten für Nichtzwerge 2 Schritte.',
      );
    const sites = c.points
      .filter((k) => view.game.vertices[k].town)
      .map(townRow)
      .join('');
    const place = site?.theme ? Art.monster(site.theme) + site.title : site?.title || W.terrain[c.type];
    const guards = site && !can ? row(site.kind, roster(site)) : '';
    // A hero on the tile matters more than its harvest, so they come first.
    modal(
      other ? (other === p ? 'Dein Held' : 'Held von ' + name(other)) : place,
      (other ? body + `<h3>${place}</h3>` + details : details + guards + body) + (sites ? stack(sites) : ''),
      !!site || !!other,
    );
  }

  return { battle, heroPanel, cell };
}
