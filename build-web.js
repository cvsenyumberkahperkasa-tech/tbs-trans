// Membuat dist/index.html (satu file) dari src/*.html untuk GitHub Pages.
// Pemakaian: node build-web.js   (opsional: API_URL=https://script.google.com/macros/s/xxx/exec)
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, 'src'), out = path.join(__dirname, 'dist');
let html = fs.readFileSync(path.join(src, 'Index.html'), 'utf8')
  .replace(/<\?!= include\('(\w+)'\); \?>/g, (_, n) => fs.readFileSync(path.join(src, n + '.html'), 'utf8'));
const cfg = process.env.API_URL
  ? `window.TBS_API_URL = ${JSON.stringify(process.env.API_URL)};`
  : fs.readFileSync(path.join(__dirname, 'web/config.js'), 'utf8');
const shim = fs.readFileSync(path.join(__dirname, 'web/shim.js'), 'utf8');
html = html.replace('<base target="_top">', '')
  .replace('<title>TBS TRANS</title>', '<title>TBS TRANS</title>\n  <link rel="manifest" href="manifest.json">')
  .replace('<div id="app">', `<script>${cfg}</script><script>${shim}</script>\n  <div id="app">`);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ name: 'TBS TRANS', short_name: 'TBS TRANS', start_url: './', display: 'standalone', background_color: '#512DA8', theme_color: '#512DA8', icons: [] }));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('OK -> dist/index.html (' + Math.round(html.length / 1024) + ' KB)');
