// Builds every kind of map from seven dials and a number, and turns both into a short code.
const Atlas = ((Rules, Tiles) => {
  'use strict';
  const { rng, shuffle, sum, check } = Rules;
  const { distance, guarded, terrainCounts } = Tiles;

  // The code writes down the dials in this order. All of them together fit into six characters.
  const dials = {
    size: { min: 37, max: 169, step: 6 },
    wild: { min: 0, max: 100, step: 5 },
    regions: { min: 1, max: 7, step: 1 },
    width: { min: 1, max: 4, step: 1 },
    sealed: { min: 0, max: 100, step: 5 },
    mines: { min: 0, max: 100, step: 5 },
    lands: { min: 0, max: 100, step: 5 },
  };
  const standard = { size: 91, wild: 0, regions: 1, width: 2, sealed: 0, mines: 0, lands: 50 };
  const dial = (values) => Object.fromEntries(Object.keys(dials).map((key, i) => [key, values[i]]));
  const examples = [
    { name: 'Standardkarte', note: 'Ein volles Sechseck, alles frei gemischt', options: standard },
    {
      name: 'Landenge',
      note: 'Zwei Hälften mit einem einzigen schmalen Übergang',
      options: dial([91, 35, 2, 1, 0, 25, 65]),
    },
    {
      name: 'Drei Reiche',
      note: 'Drei Länder mit wenigen Durchgängen',
      options: dial([91, 15, 3, 2, 30, 40, 80]),
    },
    {
      name: 'Bewachte Minen',
      note: 'Jede Goldmine liegt hinter einer Ruine',
      options: dial([91, 30, 1, 2, 0, 100, 60]),
    },
    {
      name: 'Versiegelte Täler',
      note: 'Ruinen versperren alle Durchgänge',
      options: dial([109, 30, 5, 1, 100, 50, 75]),
    },
    {
      name: 'Inselreich',
      note: 'Sieben kleine Länder mit Landbrücken',
      options: dial([127, 75, 7, 1, 35, 40, 55]),
    },
    {
      name: 'Zerklüftet',
      note: 'Eine wilde Küste mit Seen und Engstellen',
      options: dial([91, 100, 1, 2, 0, 30, 70]),
    },
    {
      name: 'Großer Krieg',
      note: 'Breite Übergänge und weite Landschaften',
      options: dial([151, 40, 4, 4, 25, 30, 90]),
    },
  ];

  // Every region needs room for towns of its own.
  const maxRegions = (size) => Math.min(7, Math.floor(size / 13) + 1);
  // Dials without any effect take the standard value, so equal maps share one code.
  function settle(options) {
    const o = { ...options, regions: Math.min(options.regions, maxRegions(options.size)) };
    if (o.regions === 1) Object.assign(o, { width: standard.width, sealed: standard.sealed });
    return o;
  }
  const same = (a, b) => Object.keys(dials).every((key) => a[key] === b[key]);

  // Letters that look like a digit are left out and read as that digit.
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const codeLength = 6,
    lastNumber = 9999;
  // Only multiples of seven are codes, which exposes most typing errors.
  const spacing = 7;
  function encode(options) {
    const o = settle(options);
    let value = 0;
    for (const [key, { min, max, step }] of Object.entries(dials)) {
      const i = (o[key] - min) / step;
      check(Number.isInteger(i) && i >= 0 && o[key] <= max, 'Ungültige Karteneinstellung.');
      value = value * ((max - min) / step + 1) + i;
    }
    value *= spacing;
    let code = '';
    for (let i = 0; i < codeLength; i++) {
      code = alphabet[value % 32] + code;
      value = Math.floor(value / 32);
    }
    return code;
  }
  // A code alone stands for a kind of map. With a number it is one particular map.
  const label = (options, number) => encode(options) + '-' + number;
  function parse(text) {
    const message = 'Diesen Kartencode gibt es nicht. Bitte prüfe die Eingabe.';
    const clean = String(text).toUpperCase().replace(/\s/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    const [, code, digits] = clean.match(/^([0-9A-Z]{6})(?:-?(\d{1,4}))?$/) || [];
    check(code && [...code].every((c) => alphabet.includes(c)) && digits !== '0', message);
    let value = [...code].reduce((n, c) => n * 32 + alphabet.indexOf(c), 0) / spacing;
    check(Number.isInteger(value), message);
    const options = {};
    for (const [key, { min, max, step }] of Object.entries(dials).reverse()) {
      const count = (max - min) / step + 1;
      options[key] = min + (value % count) * step;
      value = Math.floor(value / count);
    }
    const number = digits === undefined ? null : Number(digits);
    check(!value && number !== 0 && encode(options) === code, message);
    return { options, number };
  }
  const randomNumber = (random = Math.random) => 1 + Math.floor(random() * lastNumber);
  const example = (options) => examples.find((e) => same(e.options, settle(options)));
  const title = (id) => example(parse(id).options)?.name ?? 'Eigene Karte';

  // Everybody who opens the game within the same quarter of an hour sees the same map.
  const quarter = 15 * 60 * 1000;
  function daily(now = Date.now()) {
    const random = rng(Math.floor(now / quarter));
    return label(examples[Math.floor(random() * examples.length)].options, randomNumber(random));
  }

  const directions = [
    [2, 0],
    [1, 3],
    [-1, 3],
    [-2, 0],
    [-1, -3],
    [1, -3],
  ];
  const place = ({ x, y }) => x + ',' + y;
  // Straight distance in tiles, where distance() counts steps.
  const span = (a, b) => Math.hypot((a.x - b.x) / 2, (a.y - b.y) / 3.464);

  // A sheet of water tiles in rings around the center. near keeps the order of the directions.
  const sheets = {};
  function sheet(radius) {
    if (sheets[radius]) return sheets[radius];
    const center = { x: 0, y: 0 };
    const tiles = Tiles.hexes(radius).map((tile, i) => ({
      ...tile,
      i,
      ring: distance(tile, center),
      turn: (Math.atan2(tile.y / 3.464, tile.x / 2) / (2 * Math.PI) + 1.25) % 1,
    }));
    const at = new Map(tiles.map((t) => [place(t), t.i]));
    for (const t of tiles)
      t.near = directions
        .map(([dx, dy]) => at.get(place({ x: t.x + dx, y: t.y + dy })))
        .filter((i) => i !== undefined);
    return (sheets[radius] = tiles);
  }
  // A smooth random field of hills and hollows between -1 and 1.
  function hills(tiles, random) {
    const bumps = Array.from({ length: Math.ceil(tiles.length / 9) }, () => ({
      ...tiles[Math.floor(random() * tiles.length)],
      height: random() * 2 - 1,
    }));
    const raw = tiles.map((t) => sum(bumps.map((b) => b.height * Math.exp(-((span(t, b) / 1.9) ** 2)))));
    const top = Math.max(...raw.map(Math.abs));
    return raw.map((h) => h / top);
  }

  // Every region grows from its seed until the land is used up. Regions never touch, water parts them.
  function grow(tiles, seeds, land, wild, noise, grain) {
    const owner = new Int8Array(tiles.length).fill(-1);
    const realm = tiles.map((t) => {
      const gaps = seeds.map((s, k) => span(t, s) + wild * 1.6 * noise[(t.i + k * 37) % tiles.length]);
      return gaps.indexOf(Math.min(...gaps));
    });
    const size = seeds.map(() => 0),
      open = new Map();
    const cost = (t, k) => {
      const touching = t.near.filter((n) => owner[n] === k).length;
      const coast =
        span(t, seeds[k]) * 0.75 +
        t.ring * 0.25 +
        noise[t.i] * 3.2 +
        grain[t.i] * 1.6 +
        Math.max(0, touching - 2) * 1.5 +
        (size[k] / land) * seeds.length * 1.2;
      return (1 - wild) * (t.ring + t.turn * 0.9) + wild * coast;
    };
    const settleTile = (t, k) => {
      owner[t.i] = k;
      size[k]++;
      open.delete(t.i);
      for (const n of t.near) if (owner[n] < 0 && realm[n] === k) open.set(n, k);
    };
    seeds.forEach((seed, k) => {
      realm[seed.i] = k;
      settleTile(seed, k);
    });
    for (let left = land - seeds.length; left > 0; left--) {
      let best,
        lowest = Infinity;
      for (const [i, k] of open) {
        if (tiles[i].near.some((n) => owner[n] >= 0 && owner[n] !== k)) {
          open.delete(i);
          continue;
        }
        const c = cost(tiles[i], k);
        if (c < lowest) {
          lowest = c;
          best = [tiles[i], k];
        }
      }
      if (!best) break;
      settleTile(...best);
    }
    return owner;
  }

  // The shortest way across the water between two regions, clear of any third one, widened by parallel lanes.
  function bridge(tiles, owner, a, b, width, random, used) {
    const borders = (t, k) => t.near.some((n) => owner[n] === k);
    const free = (t) =>
      owner[t.i] < 0 && t.near.every((n) => owner[n] < 0 || owner[n] === a || owner[n] === b);
    const queue = tiles.filter((t) => free(t) && borders(t, a)),
      from = new Map(queue.map((t) => [t.i, null])),
      length = new Map(queue.map((t) => [t.i, 1]));
    const ends = [];
    let shortest = 5;
    for (const t of queue) {
      const steps = length.get(t.i);
      if (steps > shortest) break;
      if (borders(t, b)) {
        shortest = steps;
        ends.push(t);
        continue;
      }
      for (const n of t.near) {
        if (from.has(n) || !free(tiles[n])) continue;
        from.set(n, t);
        length.set(n, steps + 1);
        queue.push(tiles[n]);
      }
    }
    if (!ends.length) return null;
    // Stay away from other passages, so each of them is a place of its own.
    const room = (t) =>
      Math.min(6, ...used.map((u) => distance(u, t))) +
      Math.min(3, t.near.filter((n) => ends.includes(tiles[n])).length) +
      random();
    const way = [];
    for (let t = ends.map((end) => [end, room(end)]).reduce((p, q) => (q[1] > p[1] ? q : p))[0]; t;)
      t = from.get(way[way.push(t) - 1].i);
    const lanes = [...way],
      gap = (t) => Math.min(...way.map((w) => span(w, t)));
    for (let lane = 1; lane < width; lane++) {
      const beside = tiles.filter(
        (t) =>
          free(t) &&
          !lanes.includes(t) &&
          t.near.some((n) => lanes.includes(tiles[n])) &&
          (borders(t, a) || borders(t, b)),
      );
      lanes.push(...beside.sort((p, q) => gap(p) - gap(q)).slice(0, way.length));
    }
    // The gate is the row of tiles on a's shore. Nobody crosses without entering it.
    return { a, b, tiles: lanes, gate: lanes.filter((t) => borders(t, a)), length: shortest };
  }
  // The shortest crossings keep the realm in one piece. Wide settings add further ones.
  function connect(tiles, owner, count, width, random) {
    const pairs = [];
    for (let a = 0; a < count; a++)
      for (let b = a + 1; b < count; b++) {
        const found = bridge(tiles, owner, a, b, 1, () => 0, []);
        if (found) pairs.push({ a, b, length: found.length + random() * 0.5 });
      }
    pairs.sort((p, q) => p.length - q.length);
    const merge = (groups, { a, b }) => {
      const old = groups[b];
      groups.forEach((group, i) => {
        if (group === old) groups[i] = groups[a];
      });
    };
    const planned = Array.from({ length: count }, (_, i) => i);
    const tree = [],
      others = [];
    for (const pair of pairs) {
      (planned[pair.a] === planned[pair.b] ? others : tree).push(pair);
      merge(planned, pair);
    }
    const extra = Math.round((others.length * (width - 1)) / 3) || Number(count >= 4);
    const passages = [],
      joined = Array.from({ length: count }, (_, i) => i),
      now = owner.slice();
    for (const { a, b } of [...tree, ...others.slice(0, extra)]) {
      const used = passages.flatMap((p) => p.tiles);
      const made = bridge(tiles, now, a, b, width, random, used);
      if (!made) continue;
      passages.push(made);
      merge(joined, made);
      // A passage counts as a region of its own, so that later ones keep off.
      for (const t of made.tiles) now[t.i] = count + passages.length;
    }
    return { passages, whole: new Set(joined).size === 1 };
  }
  // A guarded mine lies at the tip of a headland. The only way in leads over the ruin in front of it.
  function headlands(tiles, owner, passages, count, random) {
    const taken = new Set(passages.flatMap((p) => p.tiles.map((t) => t.i))),
      land = new Set([...taken, ...tiles.filter((t) => owner[t.i] >= 0).map((t) => t.i)]);
    const order = shuffle([...tiles], random),
      pockets = [];
    while (pockets.length < count) {
      let best,
        top = -Infinity;
      for (const guard of order) {
        if (land.has(guard.i)) continue;
        const shore = guard.near.filter((n) => land.has(n));
        if (!shore.length || shore.length > 3 || shore.some((n) => taken.has(n))) continue;
        for (const n of guard.near) {
          const mine = tiles[n];
          if (land.has(n) || mine.near.length < 6 || mine.near.some((i) => land.has(i))) continue;
          const score = 2 * Math.min(7, ...pockets.map((p) => distance(p.mine, mine))) - 0.7 * mine.ring;
          if (score > top) {
            top = score;
            best = { guard, mine };
          }
        }
      }
      if (!best) break;
      pockets.push(best);
      for (const t of [best.guard, best.mine]) {
        land.add(t.i);
        taken.add(t.i);
      }
    }
    return pockets;
  }

  const mineCount = (size) => Math.round((terrainCounts.gold * size) / 91);
  function layout({ size, wild: percent, regions, width, mines }, random) {
    const wild = percent / 100;
    const radius = Math.sqrt(size / 3) + 0.9 + regions * 0.16 + wild * 1.2;
    const tiles = sheet(Math.ceil(radius + 2.5 + wild * 2));
    const noise = hills(tiles, random),
      grain = tiles.map(() => random() * 2 - 1);
    // From five regions on, one of them lies in the middle and the others surround it.
    const middle = Number(regions >= 5 || regions === 1);
    const turn = (random() * 2 - 1) * wild * Math.PI - (regions === 2 ? 0 : Math.PI / 2);
    const seeds = Array.from({ length: regions }, (_, i) => {
      const angle =
        turn + ((i - middle) * 2 * Math.PI) / (regions - middle || 1) + (random() - 0.5) * wild * 0.9;
      const reach =
        i < middle
          ? 0
          : radius * (middle ? 0.72 : 0.6) * (1 + (random() - 0.5) * wild * 0.4) * (1 + wild * 0.15);
      const spot = { x: Math.cos(angle) * reach * 2, y: Math.sin(angle) * reach * 3.464 };
      return tiles.reduce((p, q) => (span(q, spot) < span(p, spot) ? q : p));
    });
    const wanted = Math.round((mineCount(size) * mines) / 100);
    // Passages and headlands use land as well. Grow less or more until the total fits.
    const draws = Array.from({ length: 400 }, random);
    let best,
      reserve = (regions - 1) * width + wanted * 2;
    for (let round = 0; round < 6; round++) {
      let i = 0;
      const again = () => draws[i++ % draws.length];
      const owner = grow(tiles, seeds, Math.max(regions * 3, size - reserve), wild, noise, grain);
      const { passages, whole } = connect(tiles, owner, regions, width, again);
      const pockets = headlands(tiles, owner, passages, wanted, again);
      const land = [
        ...tiles.filter((t) => owner[t.i] >= 0),
        ...passages.flatMap((p) => p.tiles),
        ...pockets.flatMap((p) => [p.guard, p.mine]),
      ];
      const miss = Math.abs(land.length - size),
        lacking = wanted - pockets.length;
      if (!best || lacking < best.lacking || (lacking === best.lacking && miss < best.miss))
        best = { land, passages, pockets, whole, miss, lacking };
      if (!miss && !lacking) break;
      reserve += land.length - size;
    }
    return best;
  }

  // Swap tiles until like attracts like, or repels it. In the middle of the dial the shuffle stays as it is.
  function mingle(cells, free, lands, random) {
    const pull = (lands - 50) / 50;
    if (!pull || free.length < 2) return;
    const like = (c, type, other) =>
      c.near.filter((i) => cells[i].type === type && i !== other.id).length * (type === 'gold' ? 0.5 : 1);
    const steps = Math.round(Math.abs(pull) * 130 * free.length),
      force = Math.sign(pull) * Math.min(1, Math.abs(pull) * 1.5);
    for (let step = 0; step < steps; step++) {
      const a = free[Math.floor(random() * free.length)],
        b = free[Math.floor(random() * free.length)];
      if (a.type === b.type) continue;
      const gain = like(a, b.type, b) + like(b, a.type, a) - like(a, a.type, b) - like(b, b.type, a);
      const heat = 1.1 * (1 - step / steps) + 0.05;
      if (random() < Math.exp((gain * force) / heat)) [a.type, b.type] = [b.type, a.type];
    }
  }
  // Guarded mines get good numbers, and on all other fields 6 and 8 keep apart where possible.
  function number(cells, prizes, random) {
    const producing = cells.filter((c) => !guarded(c)),
      numbers = Tiles.rolls(producing.length, random);
    for (const c of prizes)
      c.roll = numbers.splice(
        numbers.findIndex((n) => [5, 6, 8, 9].includes(n)),
        1,
      )[0];
    const others = producing.filter((c) => !c.roll);
    others.forEach((c, i) => (c.roll = numbers[i]));
    const hot = (c) => c.roll === 6 || c.roll === 8,
      clashes = (c) => (hot(c) ? c.near.filter((i) => hot(cells[i])).length : 0);
    for (let step = 0; step < 6 * others.length; step++) {
      const a = others[Math.floor(random() * others.length)],
        b = others[Math.floor(random() * others.length)];
      const before = clashes(a);
      if (!before || hot(b)) continue;
      [a.roll, b.roll] = [b.roll, a.roll];
      if (clashes(b) > before) [a.roll, b.roll] = [b.roll, a.roll];
    }
  }
  function fill({ cells }, { size: planned, lands }, gates, pockets, random) {
    const size = cells.length,
      share = (type) => (terrainCounts[type] * size) / 91;
    const at = new Map(cells.map((c) => [place(c), c]));
    // A guard is harmless if the open tiles around it still hang together.
    const harmless = (c) => {
      const open = directions.map(([dx, dy]) => {
        const next = at.get(place({ x: c.x + dx, y: c.y + dy }));
        return !!next && !guarded(next);
      });
      return open.every(Boolean) || open.filter((v, i) => v && !open[(i + 5) % 6]).length === 1;
    };
    for (const { guard, mine } of pockets) {
      guard.type = 'ruin';
      mine.type = 'gold';
    }
    for (const c of gates) c.type = 'ruin';
    const middle = { x: sum(cells.map((c) => c.x)) / size, y: sum(cells.map((c) => c.y)) / size };
    const lairs = cells.filter((c) => !c.type && harmless(c));
    if (lairs.length) lairs.reduce((p, q) => (span(q, middle) < span(p, middle) ? q : p)).type = 'dragon';
    // Gates and mines may use up all ruins. Some more keep the early game interesting.
    const ruins = () => cells.filter((c) => c.type === 'ruin');
    const wanted = Math.max(Math.round(share('ruin')), ruins().length + Math.ceil(share('ruin') / 3));
    for (const crowded of [false, true])
      for (const c of shuffle([...cells], random)) {
        if (ruins().length >= wanted) break;
        if (c.type || !harmless(c) || (!crowded && c.near.some((i) => guarded(cells[i])))) continue;
        c.type = 'ruin';
      }
    const free = cells.filter((c) => !c.type);
    // The guarded mines were counted for the planned size, which the board may miss by a few tiles.
    const deck = Array(Math.min(free.length, mineCount(planned) - pockets.length)).fill('gold');
    const common = ['wood', 'stone', 'food', 'ore', 'mana'],
      rest = free.length - deck.length,
      total = sum(common.map((type) => terrainCounts[type]));
    const exact = common.map((type) => ({ type, n: (rest * terrainCounts[type]) / total }));
    for (const { type, n } of exact) deck.push(...Array(Math.floor(n)).fill(type));
    exact.sort((a, b) => (b.n % 1) - (a.n % 1));
    for (const { type } of exact) if (deck.length < free.length) deck.push(type);
    shuffle(deck, random);
    free.forEach((c, i) => (c.type = deck[i]));
    mingle(cells, free, lands, random);
    number(
      cells,
      pockets.map((p) => p.mine),
      random,
    );
    // The strongest guards stand before the mines, then at the gates.
    const guards = pockets.map((p) => p.guard),
      posts = new Set([...guards, ...gates]);
    const queue = [guards, gates, ruins().filter((c) => !posts.has(c))].flatMap((list) =>
      shuffle([...list], random),
    );
    for (const rank of [4, 3, 2]) {
      const count = Math.round((queue.length * Tiles.expeditions[rank].count) / terrainCounts.ruin);
      queue.filter((c) => !c.rank).forEach((c, i) => i < count && (c.rank = rank));
    }
    for (const c of queue) c.rank ??= 1;
    Tiles.spreadThemes(queue, random);
  }

  // Groups of tiles a hero can walk through without a fight, the largest first.
  function areas(cells) {
    const seen = new Set(),
      groups = [];
    for (const c of cells) {
      if (seen.has(c.id) || guarded(c)) continue;
      const group = [c.id];
      seen.add(c.id);
      for (const i of group)
        for (const n of cells[i].near)
          if (!seen.has(n) && !guarded(cells[n])) {
            seen.add(n);
            group.push(n);
          }
      groups.push(group);
    }
    return groups.sort((a, b) => b.length - a.length);
  }

  // The tiles depend only on the code and its number, never on the number of players. Besides the board,
  // the result names the passages between the regions and the guarded mines by their tiles.
  function create(id, seats) {
    const { options, number: seed } = parse(id);
    check(seed, 'Dem Kartencode fehlt die Nummer.');
    if (same(options, standard)) {
      const board = Tiles.map(seats, rng(seed));
      return { board, passages: [], pockets: [], areas: areas(board.cells) };
    }
    let best;
    // Some wild shapes cannot be connected or leave no coast for the guarded mines. Try another one,
    // and after a while settle for fewer guarded mines or else an easier task.
    for (let attempt = 0; attempt < 40; attempt++) {
      if (best?.fits && attempt % 6 === 0) break;
      const ease = Math.floor(attempt / 6),
        random = rng(seed + attempt * 100003);
      const plan = layout(
        {
          ...options,
          width: Math.max(1, options.width - ease),
          regions: Math.max(1, options.regions - Math.max(0, ease - 3)),
        },
        random,
      );
      const fits = plan.whole && plan.miss <= 2;
      if (!best?.fits || (fits && plan.lacking < best.plan.lacking)) best = { plan, random, fits };
      if (fits && !plan.lacking) break;
    }
    const { plan, random } = best;
    plan.land.sort((a, b) => a.y - b.y || a.x - b.x);
    const board = Tiles.grid(plan.land, seats),
      cellOf = new Map(plan.land.map((t, i) => [t.i, board.cells[i]]));
    const cell = (t) => cellOf.get(t.i);
    const passages = plan.passages.map((p) => ({ tiles: p.tiles.map(cell), gate: p.gate.map(cell) })),
      pockets = plan.pockets.map(({ guard, mine }) => ({ guard: cell(guard), mine: cell(mine) }));
    // Narrow passages are the first to be closed.
    const closed = [...passages]
      .sort((a, b) => a.gate.length - b.gate.length)
      .slice(0, Math.round((passages.length * options.sealed) / 100));
    fill(
      board,
      options,
      closed.flatMap((p) => p.gate),
      pockets,
      random,
    );
    return {
      board,
      passages: passages.map((p) => ({ tiles: p.tiles.map((c) => c.id), closed: closed.includes(p) })),
      pockets: pockets.map(({ guard, mine }) => ({ guard: guard.id, mine: mine.id })),
      areas: areas(board.cells),
    };
  }

  return {
    dials,
    examples,
    maxRegions,
    lastNumber,
    encode,
    label,
    parse,
    example,
    title,
    randomNumber,
    daily,
    create,
  };
})(
  typeof module === 'undefined' ? GameRules : require('./rules.js'),
  typeof module === 'undefined' ? GameMap : require('./map.js'),
);
if (typeof module !== 'undefined') module.exports = Atlas;
