// Bundle the local scripts, styles, illustrations and licensed fonts for offline play.
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file));
const text = (file) => read(file.split('?')[0]).toString('utf8');
const embed = (match, ext) => {
  const type = ext === 'svg' ? 'image/svg+xml' : 'font/woff2';
  return 'data:' + type + ';base64,' + read(match.replace(/^\.\.\//, '')).toString('base64');
};

// Background threads of the computer players need the rules and the AI without the page around them.
const engine = [],
  scripts = [];
const html = text('index.html')
  .replace(/<link rel="stylesheet" href="(.+?)"\s*\/?>/g, (_, file) => '<style>' + text(file) + '</style>')
  .replace(/<script defer src="(.+?)"><\/script>/g, (_, file) => {
    (/^src\/(game|ai)\//.test(file) ? engine : scripts).push(text(file));
    return '';
  });
const licenses = ['Cinzel', 'SourceSans'].map((font) => text('assets/fonts/' + font + '-LICENSE.txt'));
const bundle = html
  .replace(
    '</body>',
    () => `
  <script type="text/plain" id="font-licenses">${licenses.join('\n')}</script>
  <script id="engine">${engine.join('\n')}</script>
  <script>${scripts.join('\n')}</script>
</body>`,
  )
  .replace(/(?:\.\.\/)?assets\/[\w/-]+\.(svg|woff2)/g, embed);

process.stdout.write(bundle);
