// Shared definitions and action limits. The release script reads the version here.
const GameRules = (() => {
  'use strict';

  const version = '1.65';
  const difficulties = {
    easy: 'Leicht',
    medium: 'Mittel',
    hard: 'Schwer',
    expert: 'Sehr schwer',
    extreme: 'Extrem',
  };
  const target = 24;
  // With up to three realms a single conquest already is a majority, so it counts less.
  const dominionGain = (seats) => (seats <= 3 ? 1 : 2);

  const goods = { wood: 'Holz', stone: 'Stein', food: 'Nahrung', ore: 'Erz', gold: 'Gold' };
  const schools = { red: 'Feuer', green: 'Natur', blue: 'Arkan', white: 'Licht', dark: 'Schatten' };
  const resources = { ...goods, ...schools };
  const terrain = {
    wood: 'Wald',
    stone: 'Hügelland',
    food: 'Kornfeld',
    ore: 'Gebirge',
    gold: 'Goldmine',
    mana: 'Manaquelle',
    ruin: 'Ruinen',
    dragon: 'Drachenhort',
  };
  // Computer players are called by a rank for their difficulty and one of six names of their realm.
  const races = [
    {
      name: 'Menschen',
      mage: 'Sonnenmagier',
      hero: 'Alrik',
      role: 'Krieger',
      ranks: ['Knappe', 'Vogt', 'Graf', 'Herzog', 'Kaiser'],
      names: ['Konrad', 'Falk', 'Otto', 'Bertram', 'Veit', 'Ulrich'],
      mana: 'white',
      power: 10,
      bonus:
        '+10 Kampfkraft. +1 Ruhm für die 1., 2. und 3. Stadt oder Metropole. Bis zu 3 Ruhm durch Königsfrieden.',
    },
    {
      name: 'Elfen',
      mage: 'Dornensänger',
      hero: 'Liora',
      role: 'Druidin',
      ranks: ['Botin', 'Späherin', 'Hüterin', 'Fürstin', 'Königin'],
      names: ['Elara', 'Faye', 'Ilwen', 'Sylva', 'Naia', 'Tamsin'],
      mana: 'green',
      power: 0,
      bonus:
        '+1 Bewegung. +1 Ruhm bei 3, 5 und 7 erschlossenen Wäldern und Manaquellen, für den ersten Erntemond und die ersten 2 Wilden Jagden.',
    },
    {
      name: 'Zwerge',
      mage: 'Runenschmied',
      hero: 'Borin',
      role: 'Runenmeister',
      ranks: ['Lehrling', 'Schmied', 'Meister', 'Than', 'König'],
      names: ['Hadrik', 'Torek', 'Dolgrim', 'Orlin', 'Brom', 'Grimbar'],
      mana: 'blue',
      power: 10,
      bonus:
        '+10 Kampfkraft. Gebirge kosten 1 Schritt. Mit Gebirge +1 Erz in geraden Runden. +1 Ruhm je Forschungsabschluss, für die erste Spiegelschmiede und die ersten 2 Zeitfalten.',
    },
    {
      name: 'Orks',
      mage: 'Glutschamane',
      hero: 'Urga',
      role: 'Schamanin',
      ranks: ['Welpe', 'Räuber', 'Berserker', 'Häuptling', 'Kriegsherr'],
      names: ['Krull', 'Gorz', 'Mokk', 'Zarg', 'Ruk', 'Brakka'],
      mana: 'red',
      power: 10,
      bonus:
        '+10 Kampfkraft und +1 Miliz je Rekrutierung. Jede besiegte Ruine bringt 2 Waren ihres neuen Feldes. +1 Ruhm für den 1., 2. und 4. Sieg über eine Ruine oder ein Reich sowie für den ersten Sieg mit Brandpfeilen, Flammensprung und Drachenbanner.',
    },
    {
      name: 'Schattenelfen',
      mage: 'Nachtweber',
      hero: 'Nerys',
      role: 'Schattenweberin',
      ranks: ['Dienerin', 'Spionin', 'Hexe', 'Herrin', 'Kaiserin'],
      names: ['Vexa', 'Zira', 'Morwen', 'Syra', 'Ilvra', 'Nyx'],
      mana: 'dark',
      power: 0,
      bonus:
        'Hauptstadt startet mit Magierturm. Schattenzauber kosten 1 Mana weniger, mindestens 1. Turm II schon im Dorf, Turm III schon in der Stadt. +1 Ruhm für den ersten Knochenruf, Grabzehnt und Seelenraub, die ersten 2 Pakte der Nacht und den ersten Turm III.',
    },
  ];
  const computerName = ({ race, computer }, i) => {
    const { ranks, names } = races[race];
    return ranks[Object.keys(difficulties).indexOf(computer)] + ' ' + names[i % names.length];
  };
  const startingStock = {
    wood: 1,
    stone: 1,
    food: 1,
    ore: 1,
    gold: 1,
    red: 0,
    blue: 0,
    white: 0,
    green: 0,
    dark: 0,
  };

  const trainingBonus = 5;

  const branches = { economy: 'Wirtschaft', war: 'Militär', magic: 'Magie' };
  const tech = {
    economy: [
      ['Handelsgilden', '+1 Gold in geraden Runden mit mindestens einem Feldtreffer'],
      ['Forstwirtschaft', '+1 Holz bzw. Stein je Runde mit passendem Feldtreffer'],
      ['Bankwesen', '+1 Gold jede dritte Runde'],
    ],
    war: [
      ['Berufssoldaten', `+${trainingBonus} Kampfkraft je Einheit`],
      ['Logistik', 'Unterhalt um ein Drittel gesenkt, aufgerundet'],
      ['Belagerung', '+60 im Angriff auf Hauptstädte'],
    ],
    magic: [
      ['Manaspeicher', '+1 Mana je Runde mit Treffer auf einer Manaquelle'],
      ['Portale', '+2 Bewegung'],
      ['Meisterzauber', 'Zauber kosten 1 Mana weniger'],
    ],
  };

  const buildingSlots = [0, 1, 2, 4];
  const fieldYield = [0, 1, 2, 2];
  const tier = ['', 'Dorf', 'Stadt', 'Metropole'];
  const roadCost = { wood: 1, stone: 1 };
  const costs = [
    null,
    { wood: 2, stone: 1, food: 2 },
    { stone: 3, wood: 2, food: 2 },
    { stone: 4, wood: 4, gold: 3 },
  ];

  const signed = (n) => (n < 0 ? '−' + -n : '+' + n);
  function sum(list) {
    let total = 0;
    for (const n of list) total += n;
    return total;
  }
  const die = (random) => 1 + Math.floor(random() * 6);
  function shuffle(list, random) {
    for (let i = list.length - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      [list[k], list[i]] = [list[i], list[k]];
    }
    return list;
  }
  function check(valid, error = 'Aktion nicht möglich.') {
    if (!valid) throw new Error(error);
  }

  const turnDefaults = () => ({
    ap: 2,
    done: false,
    used: [],
    gains: [],
    blockedHits: [],
    maxAp: 2,
  });

  // The same seed always gives the same numbers. Maps with a number and all evaluations rely on it.
  function rng(seed) {
    let x = seed | 0;
    return () => {
      x = (x + 0x6d2b79f5) | 0;
      let y = Math.imul(x ^ (x >>> 15), 1 | x);
      y ^= y + Math.imul(y ^ (y >>> 7), 61 | y);
      return ((y ^ (y >>> 14)) >>> 0) / 4294967296;
    };
  }

  const price = (p, branch) => ({ gold: 2 + p.tech[branch], ore: p.tech[branch] });

  // The turn log keeps the whole game in order of execution.
  function log(g, text) {
    g.history.push({ round: g.round, text });
  }

  // Structured events for the realm report. The counter lets each seat mark what it has already seen.
  function dispatch(g, entry) {
    g.dispatches.push({ id: ++g.dispatchCount, round: g.round, ...entry });
  }

  // Keep the specific action in the turn log, but spend the shared action for the round.
  function actionGroup(type) {
    if (['move', 'attack', 'siege'].includes(type)) return 'move';
    if (['village', 'upgrade', 'building', 'tower'].includes(type)) return 'build';
    return type;
  }
  const repeatable = (p, type) => !!p.effects.rune?.groups.includes(actionGroup(type));
  // Trading and recruiting are free once per turn. Every repetition takes an action point.
  const actionAP = (p, type) => (['trade', 'recruit'].includes(type) && !repeatable(p, type) ? 0 : 1);
  function actionUsed(p, type) {
    if (repeatable(p, type)) return false;
    const group = actionGroup(type);
    return p.used.some((previous) => actionGroup(previous) === group);
  }

  return {
    rng,
    shuffle,
    sum,
    check,
    goods,
    fieldYield,
    actionUsed,
    actionAP,
    actionGroup,
    repeatable,
    races,
    costs,
    tier,
    terrain,
    trainingBonus,
    startingStock,
    resources,
    log,
    dispatch,
    turnDefaults,
    die,
    branches,
    signed,
    target,
    difficulties,
    computerName,
    version,
    dominionGain,
    roadCost,
    buildingSlots,
    tech,
    price,
    schools,
  };
})();
if (typeof module !== 'undefined') module.exports = GameRules;
