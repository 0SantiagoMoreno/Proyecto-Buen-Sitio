// Comprobaciones sin dependencias:  node tests/validar.mjs [--write]
// 1) tour-data.js es el espejo de tour.json (--write lo regenera; solo se edita el JSON).
// 2) Toda ruta local citada en HTML, CSS, JS y datos existe.
// 3) Escenas, zonas y puntos de salto apuntan a identificadores que existen.
// 4) Cada anuncio de ejemplo usa una ciudad del catálogo de lugares y cae dentro de Colombia.
// 5) Guardas de seguridad: CSP, sin handlers inline ni secretos, enlaces externos y robots.txt.
// Sale con código 1 y lista los fallos; un archivo ausente o un JSON roto detiene el proceso.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const read = p => readFileSync(join(root, p), 'utf8');
const errors = [];

const data = JSON.parse(read('showroom/data/tour.json'));
const mirror = '/* Espejo JS de data/tour.json para compatibilidad con file://, localhost y GitHub Pages */\n'
  + `window.__SHOWROOM_DATA__ = ${JSON.stringify(data, null, 2)};\n`;
const same = a => a.replace(/\r\n/g, '\n').trimEnd();
if (process.argv.includes('--write')) writeFileSync(join(root, 'showroom/data/tour-data.js'), mirror.replace(/\n/g, '\r\n'));
if (same(read('showroom/data/tour-data.js')) !== same(mirror)) errors.push('tour-data.js no coincide con tour.json (usa --write)');

for (const [key, project] of Object.entries(data.projects)) {
  const ids = (project.scenes || []).map(s => s.id);
  if (project.id !== key) errors.push(`${key}: id distinto a su clave`);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach(id => errors.push(`${key}: escena repetida ${id}`));
  project.plan?.zones.filter(z => !ids.includes(z.id)).forEach(z => errors.push(`${key}: zona sin escena ${z.id}`));
  (project.scenes || []).forEach(s => (s.hotspots || [])
    .filter(h => h.target && h.target !== '__plan__' && !ids.includes(h.target))
    .forEach(h => errors.push(`${key}/${s.id}: salto a escena inexistente ${h.target}`)));
}

const walk = dir => readdirSync(join(root, dir)).flatMap(name => {
  const path = join(dir, name);
  return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
});
// Las rutas "./…" de datos y JavaScript se resuelven desde la página que los carga
const sources = [
  { files: ['index.html', ...walk('src'), ...walk('marketplace')], base: '.' },
  { files: ['showroom/index.html', 'showroom/data/tour.json', ...walk('showroom/js'), ...walk('showroom/styles')], base: 'showroom' }
];
let checked = 0;
for (const { files, base } of sources) {
  for (const file of files) {
    for (const [, path] of read(file).matchAll(/["'(](\.{1,2}\/[\w./-]+\.(?:webp|png|jpe?g|mp4|js|css|html))(?=[?"')])/g)) {
      checked++;
      if (!existsSync(join(root, base, path))) errors.push(`${relative('.', file)}: no existe ${path}`);
    }
    if (file.endsWith('.js')) execFileSync(process.execPath, ['--check', join(root, file)], { stdio: 'inherit' });
  }
}

const { listingPlaces, demoListings } = new Function(`${read('marketplace/demo-listings.js')}; return { listingPlaces, demoListings };`)();
for (const x of demoListings) {
  if (!listingPlaces[x.city] || !x.sector) errors.push(`anuncio ${x.id}: ciudad o sector sin registrar`);
  if (!(x.lat > -4.3 && x.lat < 13.5 && x.lng > -82 && x.lng < -66)) errors.push(`anuncio ${x.id}: coordenadas fuera de Colombia`);
}

// 5) Guardas permanentes de seguridad, CSP, enlaces externos, animaciones y SEO
for (const htmlFile of ['index.html', 'showroom/index.html']) {
  const html = read(htmlFile);
  if (/\bon(?:click|load|error|change|submit)\s*=/i.test(html)) {
    errors.push(`${htmlFile}: contiene handlers inline prohibidos (onclick/onload/...)`);
  }
  const cspMatch = html.match(/<meta\s+http-equiv=["']Content-Security-Policy["']\s+content=(?:"([^"]+)"|'([^']+)')/i);
  if (!cspMatch) {
    errors.push(`${htmlFile}: falta <meta http-equiv="Content-Security-Policy">`);
  } else {
    const csp = cspMatch[1] || cspMatch[2];
    if (/frame-ancestors/i.test(csp)) errors.push(`${htmlFile}: frame-ancestors no es válido dentro de <meta> CSP`);
    const scriptSrc = csp.match(/script-src\s+([^;]+)/i);
    if (!scriptSrc || /'unsafe-inline'|'unsafe-eval'/i.test(scriptSrc[1])) {
      errors.push(`${htmlFile}: script-src debe evitar 'unsafe-inline' y 'unsafe-eval'`);
    }
  }
  if (!/<meta\s+name=["']referrer["']/i.test(html)) {
    errors.push(`${htmlFile}: falta <meta name="referrer">`);
  }
  for (const [tag] of html.matchAll(/<a\b[^>]*target=["']_blank["'][^>]*>/gi)) {
    const rel = tag.match(/rel=["']([^"']+)["']/i);
    if (!rel || !/\bnoopener\b/i.test(rel[1]) || !/\bnoreferrer\b/i.test(rel[1])) {
      errors.push(`${htmlFile}: enlace target="_blank" sin rel="noopener noreferrer"`);
    }
  }
}

for (const jsFile of walk('marketplace').filter(f => f.endsWith('.js'))) {
  if (/\bon(?:click|load|error|change|submit)\s*=/i.test(read(jsFile))) {
    errors.push(`${jsFile}: contiene handlers inline prohibidos`);
  }
}

const allCheckedFiles = ['index.html', 'showroom/index.html', ...walk('src'), ...walk('marketplace'), ...walk('showroom/js'), ...walk('showroom/styles')];
const secretPatterns = [
  /ghp_[A-Za-z0-9]{30,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /AIza[0-9A-Za-z_-]{35}/,
  /sk-[A-Za-z0-9]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/
];
for (const file of allCheckedFiles) {
  const txt = read(file);
  if (/\btransition-all\b/.test(txt)) errors.push(`${file}: contiene transition-all prohibido`);
  for (const re of secretPatterns) {
    if (re.test(txt)) errors.push(`${file}: posible secreto detectado (${re.source})`);
  }
}

if (!existsSync(join(root, 'robots.txt'))) {
  errors.push('robots.txt no existe');
} else {
  const robots = read('robots.txt');
  if (!/^Sitemap:\s*https:\/\//m.test(robots)) errors.push('robots.txt: falta directiva Sitemap');
  if (!/^Disallow:\s*\/docs\//m.test(robots)) errors.push('robots.txt: falta Disallow: /docs/');
}

console.log(errors.length ? errors.join('\n') : `OK: ${checked} rutas, ${Object.keys(data.projects).length} proyectos`);
process.exitCode = errors.length ? 1 : 0;
