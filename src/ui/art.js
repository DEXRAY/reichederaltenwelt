// Original line drawings. All sprites share one SVG definition sheet.
const Art = (() => {
  const colors = ['#d23d35', '#317bdc', '#318d55', '#a15cc8', '#e38124', '#3fd0d8'];
  const glyphs = {
    users:
      'M8 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M1 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M16 4a3.6 3.6 0 0 1 0 7m2 3q5 1 5 7',
    book: 'M12 6Q8 3 2 4v15q5-1 10 2 5-3 10-2V4q-6-1-10 2v15M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
    swords:
      'M3 2l4 1 13 14-3 3L3 6zM14 21l7-7m-2 5 3 3M10 14l-4 5-2-2 4-5m6-4 4-5 4-1-1 5-5 4M3 14l7 7M5 19l-3 3',
    shuffle: 'M2 6h3c6 0 7 12 13 12h4m-4-4 4 4-4 4M2 18h3q2 0 4-3M15 8q1-2 4-2h3m-4-4 4 4-4 4',
    arrow: 'M3 12h17m-7-7 7 7-7 7',
    down: 'M5 9l7 7 7-7',
    back: 'M21 12H4m7-7-7 7 7 7',
    close: 'M5 5l14 14m0-14L5 19',
    edit: 'M15 5l4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z',
    full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    menu: 'M3 6h18M3 12h18M3 18h18',
    log: 'M19 18V6a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v2h5M5 3q2 1 2 4v11a3 3 0 0 0 3 3h10q2 0 2-4H12q0 4-2 4M10 8h6m-6 4h5',
    crown: 'M5 16 2 5l6 5 4-7 4 7 6-5-3 11zM5 20h14',
    shield: 'M12 2Q7 5 3 5q0 14 9 17 9-3 9-17-4 0-9-3zM12 6v12m-5-8h10',
    move: 'M2 22 17 7m-4 14 8-18L3 11l8 2z',
    build: 'M14 3h5l3 3-4 4-2-2-3 3-4-4zM10 4 5 3 2 6l5 1 6 6 3-3M9 10 2 19l3 3 8-10',
    magic: 'M12 1q1 10 8 11-7 1-8 11-1-10-9-11 8-1 9-11zM20 2v5m-2-2h4M4 17v5m-2-3h4',
    trade: 'M3 8h18l-5-5M21 16H3l5 5',
    pass: 'M4 5v14l11-7zM20 5v14',
    check: 'M3 13l6 6L21 5',
    road: 'M7 22Q-3 13 14 10q8-1 1-8M16 22Q4 16 18 13q10-2 0-11',
    town: 'M3 21V4h3v3h3V4h6v3h3V4h3v17H3M9 21v-6a3 3 0 0 1 6 0v6',
    home: 'M2 11 12 2l10 9M5 9v12h14V9M10 21v-7h4v7',
    plus: 'M12 4v16M4 12h16',
    minus: 'M4 12h16',
    target: 'M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16M12 1v6m0 10v6M1 12h6m10 0h6',
  };
  const icon = (key) =>
    `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[key]}"/></svg>`;
  const use = (id, x = 0, y = 0, scale = 1) =>
    `<use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/>`;
  const monster = (theme) =>
    `<svg class="monster" viewBox="-25 -25 50 50" aria-hidden="true">${use('monster-' + theme)}</svg>`;
  const emblems = [
    'M0-15l3 4 6 1-2 3 3 4 4 1-3 4H5l-1 3 5 4-9 6-1-6-8 3 2-6-7 1 4-6-5-1 6-6-4-1 8-2zM2-6l3 2-1-2z',
    'M0-11l4 5 12-6-3 7-8 4 9-2-4 6-6 1 5 5-6-1-3 7-3-7-6 1 5-5-6-1-4-6 9 2-8-4-3-7 12 6z',
    'M0-15L5-4l8-5-3 10-7 4 1 8-4 3-4-3 1-8-7-4-3-10 8 5z',
    'M0-15l5 10 10 3L6 3 0 14-6 3l-9-5 10-3zM0-6l-3 5 3 6 3-6z',
    'M0-15l13 7-2 9-3-5-5 7v9h-6V3l-5-7-3 5-2-9z',
    'M0-16l3 7 8-3-3 8 7 4-7 3 3 8-8-3-3 7-3-7-8 3 3-8-7-3 7-4-3-8 8 3z',
  ];
  const shield = 'M-22-20Q-11-20 0-25Q11-20 22-20L20 3Q19 16 0 26Q-19 16-20 3Z';
  const shieldFace = (emblem) => `<path d="M0-22Q10-18 20-18L18 3Q16 15 0 23" fill="#260d19" opacity=".23"/>
    <path d="${emblems[emblem]}" fill-rule="evenodd" fill="#fff2c3" stroke="#744127" stroke-width=".6"/>`;
  function crest(i, emblem = i) {
    return `<svg class="crest" viewBox="-25 -27 50 56" aria-hidden="true" style="color:${colors[i]}">
    <path d="${shield}" fill="currentColor" stroke="url(#metal)" stroke-width="3"/>
    ${shieldFace(emblem)}</svg>`;
  }
  // A hero carries the coat of arms chosen by the player, so color is never the only clue.
  function hero(emblem, active) {
    const edge = (width, color) =>
      `<path d="${shield}" fill="${color}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;
    return `${active ? '<circle r="33" fill="#fff6a8" opacity=".55"/>' : ''}
      <path d="M-24-27 21 23M24-27-21 23" stroke="#241c1c" stroke-width="9" stroke-linecap="round"/>
      <path d="M-24-27 21 23M24-27-21 23" stroke="#f4f1e4" stroke-width="4.5" stroke-linecap="round"/>
      ${active ? edge(15, '#241c1c') + edge(10.5, '#ffe14d') : edge(10, '#241c1c') + edge(6, '#fff3cd')}
      <path d="${shield}" fill="currentColor" stroke="#241c1c" stroke-width="1.5"/>${shieldFace(emblem)}`;
  }
  const gems = {
    mana: '#88faf5',
    red: '#f0673a',
    green: '#56d884',
    blue: '#46b7f9',
    white: '#fcf1ce',
    dark: '#ab7ae6',
  };
  const goods = {
    wood: '<path fill="#9d5931" d="M1 13 14 3l5 3-2 5-11 9zM8 17l11-9 4 3-1 5-11 7z"/><path fill="#f3bf74" d="M1 13l5 1 2 4-2 2-4-2zM8 17l5 1 1 4-3 1-3-3z"/>',
    stone:
      '<path fill="#b4bfc4" d="M1 15 6 7l7-1 3 6 4 1 3 6-6 3L4 20z"/><path fill="#6c818e" d="m3 16 7 1 6-5-3 7-7 1zm10 3 7-6 2 6-5 2z"/>',
    food: '<path d="M3 23 19 6" stroke="#e9b64c" stroke-width="2"/><path fill="#ffc952" d="M6 19Q1 15 3 9q6 3 4 8Q11 12 16 17q-4 4-10 2M11 14Q6 10 8 4q6 3 4 8Q16 7 21 12q-4 4-10 2M14 10Q12 2 22 1q-1 8-8 9"/>',
    ore: '<path fill="#7397ba" d="M1 16 6 6l10-4 4 6 3 8-9 6-9-2z"/><path fill="#374b72" d="m7 6 2 8-4 6 9 2-2-8 5-9 3 4-1 7-5 6-2-9z"/>',
    gold: '<ellipse fill="#c98619" cx="12" cy="14" rx="10" ry="9"/><circle fill="#ffd152" cx="12" cy="11" r="9.5"/><path d="m12 4 5 7-5 6-5-6z" fill="#d8841d"/>',
  };
  function item(key) {
    return `<svg class="item" viewBox="0 0 24 24" stroke="#372528" stroke-linejoin="round" stroke-width="1" aria-hidden="true">${goods[key] || `<path d="M12 1 21 10 12 23 3 10Z" fill="${gems[key]}"/><path fill="#fff" opacity=".6" stroke="none" d="m12 2-2 9-6-1z"/><path fill="#14152c" opacity=".35" stroke="none" d="m12 22 3-12 5 .5z"/>`}</svg>`;
  }
  const palette = {
    food: ['#ffe08a', '#dfa038'],
    wood: ['#9cc871', '#449268'],
    stone: ['#c0ce87', '#7fa269'],
    ore: ['#bfced1', '#6f929e'],
    gold: ['#efd080', '#c19050'],
    ruin: ['#dbd17c', '#90ae61'],
    mana: ['#80dfe0', '#5370b5'],
    dragon: ['#bf8362', '#724751'],
  };
  const tree = (x, y, s) => use('fir', x, y, s);
  const rock = (x, y, s) => use('rock', x, y, s);
  const stroke = 'stroke="#283d3a" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
  const hex = 'M0-57.735 50-28.8675V28.8675L0 57.735-50 28.8675V-28.8675Z';
  const sprites = `
    <linearGradient id="metal" x2="0" y2="1"><stop stop-color="#ffec99"/><stop offset=".5" stop-color="#cf9139"/><stop offset="1" stop-color="#f0c66f"/></linearGradient>
    <path id="hex" d="${hex}"/>
    <clipPath id="crop"><use href="#hex"/></clipPath>
    <g id="fir" ${stroke}>
      <ellipse cx="1" cy="2" rx="13" ry="3" fill="#173f36" stroke="none" opacity=".38"/>
      <path d="M-2-10h4V3h-4z" fill="#a86832"/>
      <path fill="#196047" d="M0-40-8-23l3-1-7 12 5-2L-15-3q15 6 30 0L7-14l5 2-7-12 3 1z"/>
      <path fill="#449550" stroke="none" d="M0-38-6-24l6-3-10 13 9-3-11 13 9-2 2 3 4-9-4-1 3-9-3 1z"/>
      <path fill="#bad065" stroke="none" d="M-1-36-6-25l4-3zm-4 15-5 7 5-3zm-2 11-5 6 7-4z"/>
    </g>
    <g id="rock" ${stroke}>
      <path fill="#778384" d="M-19-4-13-18-3-24 11-22 20-8 16 0-4 3z"/>
      <path fill="#c1c3ac" d="M-19-4-13-18-3-24 11-22 5-14-6-11-4 3z"/>
      <path d="M5-14 16 0M-6-11l-7-7" fill="none"/>
      <path d="M-13-18-3-24l14 2-9 4z" fill="#fcf1cf" stroke="none"/>
    </g>
    <g id="peak" ${stroke}>
      <path fill="#647b8d" d="M-33 0-23-15-9-43 0-56 12-31 31-4 20 1-7 4z"/>
      <path fill="#a9b5b5" d="M-33 0-23-15-9-43 0-56-1-35-9-21-6-15-19 1z"/>
      <path fill="#475e70" stroke="none" d="M10-26 28-4 20-7 15-5zM0-31 11-7 2-15-5-12z"/>
      <path fill="#fff8e4" d="M-18-24-9-43 0-56 12-31l5 7-11-6-2 7-7-9-7 10-1-6z"/>
      <path d="M-24-6-14-21m4 18 6-7M3-6l4 5" fill="none"/>
    </g>
    <g id="pillar" ${stroke}>
      <path fill="#f3d9a1" d="M-9-2v-5h3v-21h-2v-5H8v5H6v21h3v5z"/>
      <path fill="#a88057" stroke="none" d="M1-32h6v3H5v22H2v-18l-7-2H1z"/>
      <path d="M-6-7H6M-6-28H6m-11 8 6 2-3 6" fill="none"/>
    </g>
    <g id="crystal" ${stroke}>
      <path fill="#3ba5ec" d="M-10-8-8-33 0-46 9-29 7 0z"/>
      <path fill="#a7ffff" d="M-10-8-8-33 0-46 2-27-1-4z"/>
      <path fill="#eaffff" d="M-8-33 0-46 2-27z"/>
    </g>
    <g id="wood" ${stroke}>
      ${tree(-15, -12, 0.72) + tree(7, -14, 0.72) + tree(25, -5, 0.8) + tree(-29, 3, 0.84) + tree(-5, 3, 0.98) + tree(14, 8, 0.86) + tree(-19, 18, 0.8) + tree(29, 17, 0.74) + tree(3, 23, 0.78)}
    </g>
    <g id="stone" ${stroke}>
      <path fill="#90aa62" stroke="#688552" d="M-50 0q25-31 49-20 27-27 56 13l-2 15-99 11z"/>
      <path fill="#cdd785" stroke="none" d="M-50-1q29-32 56-13Q-18-20-50 9M1-19q21-24 47 5Q17-33 0-10"/>
      ${tree(-23, 3, 0.78) + tree(29, 1, 0.6) + rock(0, 6, 1.2) + rock(20, 14, 0.91) + rock(-21, 15, 0.8) + rock(-4, 20, 0.55)}
    </g>
    <g id="ore">
      ${use('peak', 18, 8, 0.9) + use('peak', -18, 11, 0.83) + use('peak', 0, 17, 1.15) + tree(-28, 18, 0.61) + tree(27, 17, 0.51) + rock(12, 21, 0.36)}
    </g>
    <g id="food" stroke="#975c22" stroke-width="1.4" stroke-linejoin="round">
      <path fill="#f0b739" d="M-52-16Q-13-17 52 19V41L-30 52-56 29Z"/>
      <path d="M-52-9Q-25-10 45 29M-52-1Q-23 0 29 35M-52 8Q-23 13 14 41M-52 18Q-22 27-1 46M-10-10q27-11 62-9M5-4q21-9 52-7M22 4q17-7 33-6" fill="none" stroke="#ffd971" stroke-width="5"/>
      <path fill="#92a04e" d="M-51-17Q-30-28-9-14Q31-37 52-20L8-14l-20 4z"/>
      <path fill="#e6c690" d="M-14 12-10-19H7L12 12Z"/>
      <path fill="#99603a" d="M4-15H7L12 12H4zM-5 12V6q3-5 6 0v6z"/>
      <path fill="#b84427" d="M-16-15-3-31 12-15z"/>
      <g transform="translate(-2 -11) rotate(-32)" stroke="#62391f">
        <path fill="#fff4c4" d="M0 0V-26H7V-6H0M0 0V26H-7V6H0M0 0H26V7H6V0M0 0H-26V-7H-6V0"/>
        <circle r="3" fill="#653b24"/>
      </g>
    </g>
    <g id="gold" ${stroke}>
      ${rock(-19, 0, 1.1) + rock(4, -6, 1.42) + rock(23, 4, 0.93)}
      <path fill="#3d3131" d="M-15 10V-13L-8-20H6L15-12V10z"/>
      <path fill="#91522b" d="M-20 11v-24h-3v-8h46v8h-3v24h-6v-24h-28v24z"/>
      <path d="M-7 4-17 25M7 4 17 25M-11 11h22M-15 19h30" fill="none" stroke-width="3.5"/>
      <path fill="#ffcf31" d="M11 16l3-9 8-2 3-7 9 3 4 11-10 5-3 5zM-37 12l5-8 10-2 4 8-5 7z"/>
      <path d="M15 9l7-3 4 6m1-12 5 2m-65 8 5-5" fill="none" stroke="#fff9a6" stroke-width="3"/>
    </g>
    <g id="monster-undead" stroke="#291c3a" stroke-width="2.5" stroke-linejoin="round">
      <path fill="#f3e5bd" d="M-11 9Q-19 8-18-4Q-17-20 0-20T18-4Q19 8 11 9L9 18H-9Z"/>
      <path fill="#b9a5bd" stroke="none" d="M0-18Q15-12 9 2L5 16H8L10 8Q18 7 17-5Q15-18 0-18"/>
      <path fill="#291c3a" d="M-13-5L-4-2Q-4 5-10 3Z M13-5L4-2Q4 5 10 3Z M0 4L-2 8H2Z"/>
      <path d="M-4 13V18M4 13V18"/>
    </g>
    <g id="monster-goblins" stroke="#172c25" stroke-width="2.4" stroke-linejoin="round">
      <path fill="#87c63e" d="M-14-8Q-12-19 0-19T14-8L24-14 17 2 12 4 9 14 0 19-9 14-12 4-17 2-24-14Z"/>
      <path fill="#598935" stroke="none" d="M0-17Q12-14 7 2L0 6V17L8 13 13-6Q10-17 0-17"/>
      <path fill="#ffda50" d="M-12-7L-3-3Q-7 4-12-7M12-7L3-3Q7 4 12-7"/>
      <path fill="#fff4cc" d="M-9 4L-4 9H4L9 4 6 13H-6Z"/>
    </g>
    <g id="monster-bandits" stroke="#311e27" stroke-width="2.4" stroke-linejoin="round">
      <path fill="#a92631" d="M-20 12Q-15-16 0-21Q15-16 20 12L9 18H-9Z"/>
      <path fill="#321e29" d="M-14 2Q-11-8 0-11Q11-8 14 2L8 11H-8Z"/>
      <path fill="#ffda88" stroke="none" d="M-11-4L-2-1-8 2Z M11-4L2-1 8 2Z"/>
      <path fill="#e24f32" d="M-13 6L0 3 13 6 8 15 0 21-8 15Z"/>
      <path fill="none" stroke="#ffac55" stroke-width="2" d="M-14-3Q-8-15 0-18"/>
    </g>
    <g id="ruin" ${stroke}>
      <path fill="#bdad7b" d="M-32 8h63v6l6 5-59 2-13-5z"/>
      ${use('pillar', -18, 11, 1.23) + use('pillar', 1, 11, 1) + use('pillar', 21, 11, 0.48)}
      <path fill="#e6d5aa" d="M-32-29v-7l18-6 23 9-3 5-17-1-5 5z"/>
      <path d="M-29-34l13-4 16 6-11-1-2 7m-11 1 2 10" fill="none" stroke="#6b8440" stroke-width="3"/>
      ${rock(26, 18, 0.45) + rock(-22, 19, 0.43)}
    </g>
    <g id="mana">
      <ellipse cy="10" rx="41" ry="13" fill="#217aaa" stroke="#c1ffff" stroke-width="2"/>
      <g transform="translate(0 10) rotate(-35)">${use('crystal', -10, 3, 0.87)}</g>
      <g transform="translate(2 10) rotate(34)">${use('crystal', 9, -4, 0.92)}</g>
      ${use('crystal', -2, 11, 1.18) + use('crystal', 10, 16, 0.6)}
    </g>
    <g id="dragon" stroke="#402633" stroke-width="2" stroke-linejoin="round">
      <path fill="#dd5332" d="M-2 12Q-10-26-44-35q12 17 2 38 15-13 22 9L0 23 24 9Q30-6 43 4q-11-24 3-39Q16-30-2 12"/>
      <path fill="#7e2730" d="M-35-26-20 1l-14-7zm11 8 15 23-7-4zM36-27 22 1l12-7zm-11 8L9 5l8-5z"/>
      <path fill="#f7be57" d="M-10-21-20-43-4-31 2-46 6-30 21-39 9-15Z"/>
      <path fill="#d3472d" d="M-8 28Q10 1-10 0L-23-2-16-15-8-19-9-27 2-23 13-28 9-16Q28 9 12 24Z"/>
      <path fill="#f7be57" d="M-7 27Q4 1-9 0 14-4 7 23z"/>
      <path d="M-9-13l9-2-4 6z" fill="#fff896"/>
    </g>`;
  function definitions() {
    const ground = Object.entries(palette)
      .map(
        ([id, [light, shade]]) => `
      <linearGradient id="land-${id}" x1=".2" y1="0" x2=".7" y2="1">
        <stop stop-color="${light}"/><stop offset="1" stop-color="${shade}"/>
      </linearGradient>
      <g id="tile-${id}" clip-path="url(#crop)">
        <use href="#hex" fill="url(#land-${id})"/>
        <path d="M-50 13Q-7-10 50 9V49H-50" fill="#404935" opacity=".1"/>
        ${id === 'dragon' ? '' : use(id, 0, 1, 0.95)}
      </g>`,
      )
      .join('');
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${sprites}${ground}
      <g id="tuft" fill="none" stroke="#30462b" stroke-width="1.7" opacity=".52">
        <path d="M-4-4-1 0 0-7M2-1l3-4"/>
      </g>
      <g id="no-yield"><circle r="7.5" fill="#fff3e6"/><circle r="6.3" fill="#ca2c1a"/>
        <path d="M-3.6 0H3.6" stroke="#fff" stroke-width="2.8"/></g>
      <g id="rating-strong" stroke="#14251c" stroke-width="2"><circle r="10" fill="#7fe0a4"/>
        <path d="M-5 3 0-3 5 3" fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>
      <g id="rating-even" stroke="#2c2413" stroke-width="2"><rect x="-9" y="-9" width="18" height="18" rx="4" fill="#ffd978"/>
        <path d="M-4.5-3h9M-4.5 3h9" stroke-width="3" stroke-linecap="round"/></g>
      <g id="rating-weak" stroke="#3a0d0a" stroke-width="2"><path d="M0-11.5 11.5 0 0 11.5-11.5 0Z" fill="#ff8d74" stroke-linejoin="round"/>
        <path d="M0-5.5V1M0 5v.1" stroke-width="3.2" stroke-linecap="round"/></g>
      <path id="house-edge" d="M-27 0-16-15H-4L2-5 12-14 24 1V12H-24V0Z"/>
      <g id="house" stroke="#362421" stroke-width="2" stroke-linejoin="round">
        <path fill="#f3cb92" d="M4 12V-1l8-9 8 9v13Z"/>
        <path fill="currentColor" d="M-1 1 12-14 25 1H19L12-6.5 5 1Z"/>
        <path fill="#ffedbc" d="M-23 12V-2H5V12Z"/>
        <path fill="currentColor" d="M-28-1-19-16H1L10-1Z"/>
        <path fill="#553126" stroke="none" d="M-11.5 12V4h5v8ZM-19 3h4.5v4.5H-19ZM-3.5 3H1v4.5h-4.5ZM9.8 3h4.4v5H9.8Z"/>
      </g>
      <path id="city-edge" d="M-28 13V-11H-12L0-25 12-11H28V13Z"/>
      <g id="city" stroke="#362421" stroke-width="2" stroke-linejoin="round">
        <path fill="#ffedbc" d="M-10 4V-9H10V4Z"/>
        <path fill="currentColor" d="M-15-7 0-25 15-7Z"/>
        <path fill="#d5d8d2" d="M-17 13V2H17V13Z"/>
        <path fill="#f0efe2" d="M-29 13V-13h5v4h4v-4h5V13ZM15 13V-13h5v4h4v-4h5V13Z"/>
        <path fill="currentColor" d="M-29-4h14v6h-14zM15-4h14v6H15z"/>
        <path fill="#452926" d="M-5 13V9A5 5 0 0 1 5 9v4Z"/>
        <path fill="#553126" stroke="none" d="M-2.3-5h4.6V.5h-4.6Z"/>
      </g>
      <path id="keep-edge" d="M-32 15V-4L-23-22-13-6 0-28 13-6 23-22 32-4V15Z"/>
      <g id="keep" stroke="#362421" stroke-width="2" stroke-linejoin="round">
        <path fill="#fff0c8" d="M-10 15V-12H10V15Z"/>
        <path fill="currentColor" d="M-15-10 0-28 15-10Z"/>
        <path fill="#f0d09a" d="M-31 15V-5h15V15ZM16 15V-5h15V15Z"/>
        <path fill="currentColor" d="M-36-4-23.5-22-11-4ZM11-4 23.5-22 36-4Z"/>
        <path fill="#fff0c8" d="M-18 15V3h6v3h6V3H6v3h6V3h6V15Z"/>
        <path fill="#553126" stroke="none" d="M-2.3-7h4.6v6h-4.6ZM-26 1h4.5v6H-26ZM21.5 1H26v6h-4.5Z"/>
        <path fill="#452926" stroke="#ffcf52" d="M-5.5 15V11A5.5 5.5 0 0 1 5.5 11V15Z"/>
        <circle cy="-28" r="2.8" fill="#ffcf52" stroke-width="1.5"/>
      </g>
      <g id="capital-flag" stroke="#362421" stroke-width="2" stroke-linejoin="round">
        <path d="M0 0V-22" stroke-width="3.2"/>
        <path fill="currentColor" d="M0-22Q7-25 14-22T28-22L23-13.5 28-5Q21-2 14-5T0-5Z"/>
        <path fill="#ffd753" stroke-width="1.2" d="M6-8 4.5-17.5 9-14 12.5-19.5 16-14 20.5-17.5 19-8Z"/>
      </g>
    </defs></svg>`;
  }
  const pos = (v) => [v.x * 50, v.y * 28.86751346];
  function interactive(act, value, title, body, attrs = '') {
    return `<g class="hit" role="button" aria-label="${title}" tabindex="0" data-do="${act}" data-key="${value}" ${attrs}><title>${title}</title>${body}</g>`;
  }
  function marker(x, y, scale = 1) {
    return `<g transform="translate(${x} ${y}) scale(${scale})"><circle r="14" stroke="#57321b" stroke-width="3" fill="#ffec89"/>
      <path d="M-7 0H7M0-7V7" stroke="#593823" stroke-width="4" stroke-linecap="round"/></g>`;
  }
  // The outline shows settlement size. Gold edge, gold number and a crown flag mark a capital.
  // The disc stays dark, as light discs are dice rolls.
  const settlementSprites = [null, 'house', 'city', 'keep'];
  // Each flag stands on a roof or tower, clear of the building and its number.
  const flagSpots = [null, [-9, -15], [22, -12], [23, -20]];
  function settlement(town, x, y, color) {
    const id = settlementSprites[town.level];
    const edge = (width, fill) =>
      `<use href="#${id}-edge" fill="${fill}" stroke="${fill}" stroke-width="${width}" stroke-linejoin="round"/>`;
    return `<g transform="translate(${x} ${y})" style="color:${color}">
      ${town.capital ? edge(12, '#362421') + edge(8.5, '#ffc933') : edge(7, '#fff3cd')}
      ${use(id)}
      ${town.capital ? use('capital-flag', ...flagSpots[town.level]) : ''}
      <g transform="translate(26 14)">
        <circle r="11.7" fill="#241923"/>
        <circle r="10" fill="#162435" stroke="${town.capital ? '#ffc933' : '#ffe596'}" stroke-width="1.8"/>
        <text y="5.8" fill="${town.capital ? '#ffd753' : '#fff9de'}" font-size="17" font-weight="800" text-anchor="middle">${town.level}</text>
      </g>
    </g>`;
  }
  function board(g, mode = '', draft = null) {
    const colorOf = (id) => colors[g.players?.[id]?.color ?? id];
    const game = !!g.players,
      p = game && g.players[g.active];
    const fields = game && !g.setup && World.productiveFields(g, p);
    const moves = game && !g.setup ? World.reach(g, p) : [];
    const planning = mode === 'road' || mode === 'village';
    // The reach of the rival given as draft, once their hero can act again.
    const danger = mode === 'range' ? World.reach(g, { ...g.players[draft], used: [] }) : [];
    const targets =
      mode === 'startSite'
        ? World.startSites(g)
        : mode === 'startRoad'
          ? World.startRoads(g, draft)
          : mode === 'road'
            ? World.roads(g, p)
            : mode === 'village'
              ? World.sites(g, p)
              : mode === 'move'
                ? World.sieges(g, p)
                : [];
    // Corner 3 is directly below the roll. Reserve space for its roof and for a hero on this tile.
    const raisedLabel = (c) =>
      (c.roll || c.rank) &&
      (g.vertices[c.points[3]].town ||
        draft === c.points[3] ||
        (mode === 'village' && targets.includes(c.points[3])));
    const coast = g.cells.map((c) => use('hex', ...pos(c))).join('');
    const land = g.cells
      .map((c) => {
        const [x, y] = pos(c),
          site = World.encounter(c),
          label = site?.title || World.terrain[c.type];
        const available = mode === 'move' && moves.includes(c.id);
        const texture = Array.from({ length: 13 }, (_, i) => {
          const dx = ((c.id * 7 + 27 * i) % 83) - 41,
            dy = ((c.id * 37 + i * 51) % 73) - 36;
          return Math.abs(dx) < 32 && dy > -23 && dy < 18
            ? ''
            : i % 4 === 0
              ? use('tuft', dx, dy, 0.7)
              : `<ellipse cx="${dx}" cy="${dy}" rx="${2 + (i % 3)}" ry="1.5" opacity=".34" fill="${i % 2 ? '#fffbd2' : '#394524'}"/>`;
        }).join('');
        const labelY = raisedLabel(c) ? 14 : 31;
        const blocked = fields && fields.has(c.id) && World.fieldBlocker(g, p, c.id);
        const number =
          game && c.roll
            ? `<circle cy="${labelY}" r="13" fill="#fff0c1" stroke="${blocked ? '#ca2c1a' : '#5d4834'}" stroke-width="${blocked ? 4 : 2}"/><text y="${labelY + 7}" text-anchor="middle" fill="${[6, 8].includes(c.roll) ? '#ad331d' : '#292325'}" font-size="20" font-weight="800">${c.roll}</text>${blocked ? use('no-yield', 13, labelY - 13) : ''}`
            : '';
        const body = `
        <use href="#tile-${c.type}"/>${site?.rank === 'dragon' ? use('dragon', 0, 1, 0.95) : ''}${texture}
        <use href="#hex" fill="none" stroke="#493c2d" stroke-width="3" opacity=".73"/>
        <use href="#hex" fill="none" stroke="#f8dda0" stroke-width="1.65" transform="scale(.966)" opacity=".72"/>
        ${number}
        ${site?.theme ? use('monster-' + site.theme, 8, -9, 1.2) : ''}
        ${c.rank ? `<rect x="-16" y="${labelY - 13}" width="32" height="25" rx="6" stroke="#ffe3a2" stroke-width="2" fill="#45304c"/><text y="${labelY + 6}" text-anchor="middle" fill="#fff1bc" font-weight="800" font-size="19">${c.rank === 4 ? 'IV' : 'I'.repeat(c.rank)}</text>` : ''}
        ${available ? '<use href="#hex" transform="scale(.93)" fill="none" stroke="#fff491" stroke-width="5"/>' : ''}
        ${danger.includes(c.id) ? '<use href="#hex" class="danger-zone" transform="scale(.93)"/>' : ''}
        ${mode === 'move' && !available && p.pos !== c.id ? '<use href="#hex" fill="#0b182c" opacity=".55"/>' : ''}
        <use href="#hex" class="glow" fill="transparent" data-target="cell-${c.id}"/>`;
        const content =
          game && !g.setup && (!mode || available)
            ? interactive(
                'cell',
                c.id,
                label + (c.roll ? ' · ' + c.roll : '') + (blocked ? ' · Ertrag blockiert' : ''),
                body,
              )
            : body;
        return `<g transform="translate(${x} ${y})">${content}</g>`;
      })
      .join('');
    const markers = [];
    const lines = Object.entries(g.roads)
      .map(([k, r]) => {
        const path = 'M' + r.ends.map((end) => pos(g.vertices[end]).join(' ')).join('L');
        const line = (w, col) =>
          `<path d="${path}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
        if (r.owner !== undefined) return line(10, '#361e1c') + line(6, colorOf(r.owner));
        if (!targets.includes(k)) return '';
        const [a, b] = r.ends.map((end) => pos(g.vertices[end]));
        // Next to a settlement the marker is smaller and further out, so both stay visible.
        const settled = r.ends.findIndex((end) => end === draft || g.vertices[end].town);
        const middle = [0.5, 0.82, 0.18][settled + 1];
        markers.push(
          interactive(
            'pick',
            k,
            mode === 'startRoad' ? 'Startstraße setzen' : 'Straße bauen',
            marker(
              a[0] + (b[0] - a[0]) * middle,
              a[1] + (b[1] - a[1]) * middle,
              settled < 0 ? 1 : 0.8,
            ) +
              line(28, 'transparent'),
          ),
        );
        return line(14, '#5b3e1b') + line(9, '#ffe475');
      })
      .join('');
    // Marked corners come last, above the flags of neighboring capitals.
    const villages = Object.entries(g.vertices)
      .sort(([, a], [, b]) => !a.town - !b.town)
      .map(([k, v]) => {
        const [x, y] = pos(v),
          town = v.town;
        if (!town) {
          if (mode === 'startSite' && targets.includes(k)) {
            const names = v.cells
              .map((i) => World.terrain[g.cells[i].type] + (g.cells[i].roll ? ' ' + g.cells[i].roll : ''))
              .join(', ');
            return interactive(
              'pick',
              k,
              'Startdorf · ' + names,
              `<circle cx="${x}" cy="${y}" r="23" fill="transparent"/><circle class="start-dot" cx="${x}" cy="${y}" r="7" stroke="#43281a" stroke-width="2.5" fill="#ffdb72"/>`,
            );
          }
          if (draft === k)
            return `<g transform="translate(${x} ${y})" style="color:${colorOf(p.id)}" pointer-events="none"><circle r="24" fill="#ffed6c" stroke="#fff4c2" stroke-width="2"/>${use('house', 1, 2, 0.75)}</g>`;
          if (mode !== 'village') return '';
          if (targets.includes(k)) return interactive('pick', k, 'Dorf gründen', marker(x, y));
          if (!v.roads.some((edge) => g.roads[edge].owner === p.id)) return '';
          const reason = World.villageProblem(g, k, p);
          return `<g class="blocked-site" transform="translate(${x} ${y})" role="img" aria-label="${reason}">
            <title>${reason}</title><circle r="12" fill="#4a2020" stroke="#f8a495" stroke-width="2.5"/>
            <path d="M-5-5L5 5M-5 5L5-5" fill="none" stroke="#ffd9c6" stroke-width="3.5" stroke-linecap="round"/></g>`;
        }
        const body = settlement(town, x, y, colorOf(town.control ?? town.owner));
        const label =
          World.tier[town.level] + (town.capital ? ' · Hauptstadt' : '') + ' · ' + World.townName(g, k);
        const siegeFrame = (attrs) =>
          `<rect x="${x - 41}" y="${y - 34}" width="82" height="60" rx="9" ${attrs}/>`;
        // A hero in front of a hostile capital attacks it as directly as a tile.
        if (mode === 'move' && targets.includes(k))
          return interactive(
            'siege',
            k,
            'Hauptstadt belagern · ' + World.townName(g, k),
            siegeFrame('fill="#ff742b80" stroke="#ff592f" stroke-width="4"') +
              body +
              siegeFrame(`class="siege-frame" data-target="siege-${k}" fill="none" pointer-events="none"`),
          );
        return !game || g.setup || mode ? body : interactive('town', k, label, body);
      })
      .join('');
    const heroes =
      game && !g.setup && !planning
        ? g.players
            .map((o) => {
              const cell = g.cells[o.pos];
              const [x, y] = pos(cell);
              // Above a raised label the hero moves up instead of shrinking.
              return `<g class="hero" transform="translate(${x} ${y - (raisedLabel(cell) ? 26 : 9)}) scale(.8)" style="color:${colorOf(o.id)}" pointer-events="none">
        ${hero(o.emblem, o === p)}${o === p ? '' : use('rating-' + World.duel(g, p, o).rating, 23, -21, 1.15)}</g>`;
            })
            .join('')
        : '';
    // Leave room for the coast. The ratio lets every shape of map fit the height of its frame.
    const [xs, ys] = [0, 1].map((axis) => g.cells.map((c) => pos(c)[axis]));
    const left = Math.min(...xs) - 80,
      top = Math.min(...ys) - 87,
      width = Math.max(...xs) + 80 - left,
      height = Math.max(...ys) + 99 - top;
    const frame = [left, top, width, height].map(Math.round).join(' ');
    return `<svg class="map" viewBox="${frame}" style="--ratio:${(width / height).toFixed(3)}" aria-label="Weltkarte mit ${g.cells.length} Feldern">
      <g stroke-linejoin="round" fill="#36899b">
        <g transform="translate(0 10)" stroke="#d7f6d5" opacity=".28" stroke-width="32">${coast}</g>
        <g transform="translate(0 10)" stroke="#69c3be" stroke-width="23">${coast}</g>
        <g transform="translate(0 10)" stroke="#c7ead6" stroke-width="15">${coast}</g>
        <g transform="translate(0 10)" stroke="#533d29" stroke-width="9">${coast}</g>
        <g transform="translate(0 6)" stroke="#b58548" stroke-width="8">${coast}</g>
        <g stroke="#ffe3a2" stroke-width="7">${coast}</g>
      </g>
      ${land}
      ${planning ? `<g fill="#061625" opacity=".34" pointer-events="none">${coast}</g>` : ''}
      ${lines + villages + markers.join('')}
      ${heroes}</svg>`;
  }
  // The whole map in small with one marked place, to recognize a settlement at a glance.
  function minimap(g, key, owner) {
    const tile = (c) => `M${c.x} ${c.y - 2}l1 1v2l-1 1-1-1v-2z`;
    const [xs, ys] = ['x', 'y'].map((axis) => g.cells.map((c) => c[axis]));
    const box = [Math.min(...xs) - 1, Math.min(...ys) - 2];
    box.push(Math.max(...xs) + 1 - box[0], Math.max(...ys) + 2 - box[1]);
    const { x, y } = g.vertices[key];
    // Tile coordinates are half a width by a quarter height, so the picture is stretched by 1.732.
    return `<svg class="minimap" viewBox="${box.join(' ')}" style="--ratio:${((box[2] * 1.732) / box[3]).toFixed(3)};color:${colors[owner.color]}" preserveAspectRatio="none" aria-hidden="true">
      <path d="${g.cells.map(tile).join('')}" fill="#5e8f7c" stroke="#12303d" stroke-width=".22"/>
      <ellipse cx="${x}" cy="${y}" rx="1.7" ry="2.94" fill="currentColor" stroke="#fff3cd" stroke-width=".6"/></svg>`;
  }
  const spot = (place) => pos(place);
  const compass = `<svg viewBox="-100 -100 200 200" class="compass">
    <g fill="none" stroke="currentColor">
      <circle r="62"/><circle r="55"/><circle r="58" stroke-width="4" stroke-dasharray="1 4"/>
      <circle r="38"/><circle r="36"/>
      ${Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45}) scale(${i % 2 ? 0.63 : 1})"><path d="M-10-10 0-78 10-10 0 0Z" fill="#113847"/><path d="M0-78 10-10 0 0Z" fill="currentColor"/></g>`).join('')}
      <circle r="9" fill="#0f3947"/><circle r="5" fill="currentColor"/>
    </g><g fill="currentColor" font-family="Cinzel,serif" text-anchor="middle" font-weight="600" font-size="15">
      <text y="-82">N</text><text x="88" y="6">O</text><text y="93">S</text><text x="-88" y="6">W</text>
    </g></svg>`;
  const ship = `<svg class="ship" viewBox="0 0 130 134">
    <g fill="none" stroke="#9cd0cc" stroke-width="2"><path d="M3 109q23 10 99 4m-83 6q28 4 43 2m12-1h12M7 95H1m119-9h9"/></g>
    <g stroke="#182f39" stroke-width="2.8" stroke-linejoin="round">
      <path d="M13 85q63 13 103-8l-21 27-66 3Z" fill="#8f512c"/>
      <path d="M13 85q63 13 103-8l-6 7q-25 13-90 9z" fill="#f3b257"/>
      <path d="M58 93V7M92 88V36m-65 54V41M57 15l60 60M58 17 10 82" fill="none"/>
      <path d="M59 10q-11-8-30 0l11 3-8 5q12-6 27 0Z" fill="#cd4b33"/>
      <path d="M27 42q-10 17-17 33l20 5zM92 37q12 11 19 34L88 81Q99 61 92 37M38 26q23 7 36-2 12 12 11 25-28 9-51 1 6-7 4-24M33 53q31 6 50 0 6 9 2 27-25 13-58 1 10-11 6-28" fill="#f7e4ba"/>
      <path d="M31 79q27 7 52-3M37 47q23 6 45-1" stroke="#b69669" fill="none"/>
    </g></svg>`;
  return { board, minimap, spot, colors, crest, item, icon, monster, definitions, ship, compass };
})();
