// Version is authored once in the rules. Refresh the generated fields before publishing.
const fs = require('node:fs');
const path = require('node:path');
const { version } = require('../src/game/rules.js');

function stamp(html, date) {
  const utc = date.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const release = /<meta name="release" content="[^"]*">/;
  if (!release.test(html)) throw new Error('Das Veröffentlichungsdatum in index.html fehlt.');
  return html
    .replace(release, `<meta name="release" content="${utc}">`)
    .replace(
      /(\b(?:src|href)="(?:src|styles|vendor)\/[\w./-]+\.(?:css|js))(?:\?v=[^"]*)?"/g,
      `$1?v=${version}"`,
    );
}

if (require.main === module) {
  const index = path.join(__dirname, '..', 'index.html');
  fs.writeFileSync(index, stamp(fs.readFileSync(index, 'utf8'), new Date()));
  console.log(`index.html für Version ${version} aktualisiert.`);
}

module.exports = { stamp };
