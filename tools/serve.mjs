// Local preview server that mimics the .htaccess rules: clean URLs (no .html),
// /lp/ folder, old Hostinger pages redirected, private folders hidden, custom 404.
// Usage, from the project folder:  node tools/serve.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2]) || 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.vcf': 'text/vcard; charset=utf-8', '.glb': 'model/gltf-binary',
};

const OLD_PAGES = {
  about: '/#about', gallery: '/#work', reviews: '/#reviews', contact: '/#contact', locations: '/#contact',
  services: '/#services', 'interior-painting': '/#services', 'exterior-painting': '/#services', 'cabinet-painting': '/#services',
  'commercial-painting': '/#services', 'pressure-washing': '/#services', 'drywall-repair': '/#services', 'deck-and-fence-painting': '/#services',
};
const PRIVATE = /^\/(\.|Logos|tools|docs|node_modules|images\/_originais)(\/|$)|\.(md|log|bak|sql|sh|ini|env|lock|psd|ai|zip)$/i;

const isFile = (p) => fs.existsSync(p) && fs.statSync(p).isFile();
const isDir = (p) => fs.existsSync(p) && fs.statSync(p).isDirectory();

function send(res, status, file, extra = {}) {
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', ...extra });
  fs.createReadStream(file).pipe(res);
}
const redirect = (res, to) => { res.writeHead(301, { Location: to }); res.end(); };
const notFound = (res) => send(res, 404, path.join(root, '404.html'));

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);
  const qs = url.search;
  const target = path.join(root, p);
  if (!target.startsWith(root) || PRIVATE.test(p)) return notFound(res);

  const slug = p.replace(/^\/|\/$/g, '').toLowerCase();
  if (OLD_PAGES[slug]) return redirect(res, OLD_PAGES[slug]);

  // /index.html and /index -> folder; /page.html -> /page
  if (/(^|\/)index(\.html)?$/.test(p)) return redirect(res, p.replace(/index(\.html)?$/, '') + qs);
  if (p.endsWith('.html')) return redirect(res, p.slice(0, -5) + qs);

  if (isDir(target)) {
    if (!p.endsWith('/')) return redirect(res, p + '/' + qs);
    const index = path.join(target, 'index.html');
    return isFile(index) ? send(res, 200, index) : notFound(res);
  }
  // /page/ -> /page
  if (p.length > 1 && p.endsWith('/')) return redirect(res, p.slice(0, -1) + qs);
  if (isFile(target)) return send(res, 200, target);
  if (isFile(target + '.html')) return send(res, 200, target + '.html');
  return notFound(res);
}).listen(port, '127.0.0.1', () => {
  console.log(`Family Art Painting running at http://localhost:${port}/`);
  console.log(`  LP: http://localhost:${port}/lp/   Card: http://localhost:${port}/redirect`);
});
