// Spell schools, tower requirements, costs and effects.
const GameMagic = (() => {
  'use strict';
  const { affinities, pay, credit } = typeof module === 'undefined' ? GameEconomy : require('./economy.js');
  const { check, sum, goods } = typeof module === 'undefined' ? GameRules : require('./rules.js');
  const { maxTower } = typeof module === 'undefined' ? GameBuildings : require('./buildings.js');
  const { casualties, strongestFirst, unitName } =
    typeof module === 'undefined' ? GameArmy : require('./army.js');
  const { award } = typeof module === 'undefined' ? GameScoring : require('./scoring.js');
  const { fieldTypes } = typeof module === 'undefined' ? GameMap : require('./map.js');

  const requiredTower = {
    red: [0, 1, 2, 2, 3],
    green: [0, 1, 2, 2, 3],
    blue: [0, 1, 1, 2, 3],
    white: [0, 1, 2, 3, 3],
    dark: [0, 1, 2, 2, 3],
  };

  // Foreign schools outside the circle and neighboring master spells cannot be unlocked.
  function spellTower(p, key, index) {
    const rank = requiredTower[key]?.[index];
    const affinity = affinities(p).indexOf(key);
    if (affinity < 0 || !Number.isInteger(rank) || (affinity > 0 && rank === 3)) return Infinity;
    return affinity === 0 ? rank : rank + 1;
  }

  const spells = {
    red: [
      ['Blitzschlag', 2, 'Entferne 1 Einheit.', 'enemy'],
      ['Feuerball', 4, 'Entferne 2 Einheiten.', 'enemy'],
      ['Flammenschwert', 5, '+80 Kampfkraft bis Rundenende.'],
      ['Feuersturm', 7, 'Entferne 4 Einheiten.', 'enemy'],
      ['Meteor', 10, 'Halbiere die Armee und vernichte bis zu 5 Stein.', 'enemy'],
    ],
    green: [
      ['Fruchtbarkeit', 2, '+1 Nahrung.'],
      ['Waldwachstum', 3, '+1 Holz.'],
      ['Wolfsrudel', 4, '+3 Milizen.'],
      ['Wurzeln', 5, 'Verhindere Bewegung und Angriffe bis Rundenende.', 'enemy'],
      ['Lebensbaum', 8, '+1 Ruhm, +3 Erfahrung.'],
    ],
    blue: [
      ['Verwandlung', 2, '+1 Erz.'],
      ['Windlauf', 3, '+4 Bewegung bis Rundenende.'],
      ['Magische Barriere', 4, 'Schütze dich bis Rundenende vor fremden Zaubern.'],
      ['Gedankenkontrolle', 6, 'Übernimm die stärkste Einheit.', 'enemy'],
      ['Zeitfalte', 9, '+1 je erschlossener Grundware mit weniger als 3 im Vorrat.'],
    ],
    white: [
      ['Heilung', 2, 'Löse Wurzeln und Flüche. Erhalte 1 Miliz.'],
      ['Segnung', 3, '+3 Erfahrung.'],
      ['Heiliges Schild', 4, '+100 Verteidigung bis Rundenende.'],
      ['Paladine', 8, '+1 Ritter.'],
      ['Göttliches Licht', 10, '+2 Ruhm.'],
    ],
    dark: [
      ['Fluch', 2, '−40 Kampfkraft bis Rundenende.', 'enemy'],
      ['Seelendieb', 3, 'Stiehl bis zu 1 Gold.', 'enemy'],
      ['Tote erwecken', 5, '+2 Milizen.'],
      ['Hungersnot', 6, 'Vernichte bis zu 10 Nahrung.', 'enemy'],
      ['Armee der Toten', 9, '+3 Bogenschützen.'],
    ],
  };

  const spellCost = (p, key, i) => ({
    [key]: Math.max(
      1,
      spells[key][i][1] - Number(p.tech.magic === 3) - Number(p.race === 4 && key === 'dark'),
    ),
  });

  function cast(g, p, { key, index, enemy }) {
    const spell = spells[key]?.[index];
    check(spell);
    const needed = spellTower(p, key, index);
    check(Number.isFinite(needed), 'Diese Zauberschule oder Zauberstufe ist deinem Volk verschlossen.');
    check(maxTower(g, p) >= needed, 'Benötigt Magierturm Stufe ' + needed + '.');
    const other = g.players[enemy];
    if (spell[3]) {
      check(other && other !== p && !other.effects.barrier, 'Ziel nicht verfügbar.');
      if (key === 'blue') check(sum(other.army) > 0, 'Keine Einheit vorhanden.');
    }
    pay(p, spellCost(p, key, index));
    let result = spell[2];
    const hit = (n) => {
      result = casualties(other, n) + ' Einh. verloren.';
    };
    const target = spell[3] ? other : p;
    const castInfo = { caster: p.id, key, index };
    const applyEffect = (effect, amount = true) => {
      target.effects[effect] = amount === true ? true : target.effects[effect] + amount;
      target.activeSpells.push({ ...castInfo, effect });
    };
    const effects = {
      red: [
        () => hit(1),
        () => hit(2),
        () => applyEffect('boost', 80),
        () => hit(4),
        () => {
          hit(Math.ceil(sum(other.army) / 2));
          other.bag.stone = Math.max(0, other.bag.stone - 5);
          result += ' Bis zu 5 Stein zerstört.';
        },
      ],
      green: [
        () => credit(p, spell[0], 'food'),
        () => credit(p, spell[0], 'wood'),
        () => (p.army[0] += 3),
        () => applyEffect('roots'),
        () => {
          award(p, 'Lebensbaum', 1);
          p.xp += 3;
        },
      ],
      blue: [
        () => credit(p, spell[0], 'ore'),
        () => applyEffect('speed', 4),
        () => applyEffect('barrier'),
        () => {
          const i = strongestFirst.find((j) => other.army[j]);
          other.army[i]--;
          p.army[i]++;
          result = unitName(p, i) + ' übernommen.';
        },
        () => {
          for (const resource of fieldTypes(g, p)) {
            if (resource in goods && p.bag[resource] < 3) credit(p, spell[0], resource);
          }
        },
      ],
      white: [
        () => {
          p.effects.curse = 0;
          p.effects.roots = false;
          p.activeSpells = p.activeSpells.filter((s) => !['roots', 'curse'].includes(s.effect));
          p.army[0]++;
        },
        () => (p.xp += 3),
        () => applyEffect('shield', 100),
        () => (p.army[2] += 1),
        () => award(p, 'Göttliches Licht', 2),
      ],
      dark: [
        () => applyEffect('curse', 40),
        () => {
          const n = Math.min(1, other.bag.gold);
          other.bag.gold -= n;
          credit(p, spell[0] + ' · ' + other.name, 'gold', n);
          result = n + ' Gold gestohlen.';
        },
        () => (p.army[0] += 2),
        () => {
          const n = Math.min(other.bag.food, 10);
          other.bag.food -= n;
          result = n + ' Nahrung zerstört.';
        },
        () => (p.army[1] += 3),
      ],
    };
    const prior = target.activeSpells.length;
    effects[key][index]();
    if (spell[3] && target.activeSpells.length === prior) target.hits.push({ ...castInfo, result });
    return spell[0] + (spell[3] ? ' gegen ' + other.name : '') + ' · ' + result;
  }

  return { cast, spells, requiredTower, spellTower, spellCost };
})();
if (typeof module !== 'undefined') module.exports = GameMagic;
