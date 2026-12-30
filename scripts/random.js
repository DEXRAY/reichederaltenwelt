// Reproducible random numbers for fixed scenarios in tests and balance analysis.
'use strict';

function rng(seed) {
  let x = seed | 0;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let y = Math.imul(x ^ (x >>> 15), 1 | x);
    y ^= y + Math.imul(y ^ (y >>> 7), 61 | y);
    return ((y ^ (y >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = { rng };
