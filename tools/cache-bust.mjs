// Clears visitors' cache after an update: stamps a new ?v= on every CSS and JS
// reference of the site in every page: the root .html files and lp/index.html.
// Usage, from the project folder:  node tools/cache-bust.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const d = new Date();
const pad = (n) => String(n).padStart(2, '0');
const version = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}`;

const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'))
  .concat(fs.existsSync(path.join(root, 'lp', 'index.html')) ? ['lp/index.html'] : []);

let total = 0;
for (const name of pages) {
  const file = path.join(root, name);
  const html = fs.readFileSync(file, 'utf8');
  const next = html.replace(/((?:\/lp)?\/?assets\/(?:css|js)\/[\w.-]+\.(?:css|js))(\?v=[\w.-]+)?/g, `$1?v=${version}`);
  const count = (next.match(/\?v=/g) || []).length;
  if (next !== html) fs.writeFileSync(file, next);
  total += count;
  console.log(`${name}: ${count} references`);
}
console.log(`Cache version ${version} applied to ${total} references.`);
console.log('Upload the changed pages together with the changed CSS/JS files.');
