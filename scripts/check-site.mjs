// Vérifie que l’export Pages contient la PWA, le site vitrine et les pages légales,
// et que chaque lien relatif pointe vers un fichier réellement généré.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');

const required = [
  'index.html',
  'privacy/index.html',
  'support/index.html',
  'terms/index.html',
  'en/privacy/index.html',
  'en/support/index.html',
  'en/terms/index.html',
  'site/index.html',
  'site/en/index.html',
  'site/site.css',
  'site/img/icon-192.png',
  'site/img/coach-homme.jpg',
  'icons/icon-192.png',
  'manifest.json',
];

const fail = [];
const ok = (msg) => console.log('ok  ', msg);
const bad = (msg) => {
  fail.push(msg);
  console.error('FAIL', msg);
};

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html introuvable — lancez d’abord `npm run build:web`.');
  process.exit(1);
}

for (const file of required) {
  if (!existsSync(join(dist, file))) bad(`manquant : ${file}`);
  else ok(file);
}

const pwa = readFileSync(join(dist, 'index.html'), 'utf8');
if (!pwa.includes('/familyfit/manifest.json')) bad('PWA : manifeste /familyfit/ absent');
else ok('PWA toujours à la racine exportée, base /familyfit');

const htmlFiles = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith('.html') || name.endsWith('.css')) htmlFiles.push(p);
  }
})(dist);

const attrRe = /\s(?:href|src)=["']([^"']+)["']/gi;
const trackingRe = /google-analytics|googletagmanager|gtag\(|facebook\.net|hotjar|segment\.com|mixpanel|plausible\.io/i;

function resolveTarget(fromFile, raw) {
  if (!raw || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:')) return null;
  if (/^https?:\/\//i.test(raw) || raw.startsWith('//')) return { external: raw };
  const [pathPart, hash] = raw.split('#');
  const clean = pathPart.split('?')[0];
  if (!clean) return { localHash: hash, file: fromFile };
  let abs;
  if (clean.startsWith('/familyfit/')) abs = join(dist, clean.slice('/familyfit/'.length));
  else if (clean.startsWith('/')) abs = join(dist, clean.slice(1));
  else abs = normalize(join(dirname(fromFile), clean));
  return { abs, hash, raw };
}

function fileFor(abs) {
  if (existsSync(abs) && statSync(abs).isFile()) return abs;
  if (existsSync(abs) && statSync(abs).isDirectory()) {
    const idx = join(abs, 'index.html');
    if (existsSync(idx)) return idx;
  }
  if (existsSync(abs + '.html')) return abs + '.html';
  const idx = join(abs, 'index.html');
  if (existsSync(idx)) return idx;
  return null;
}

let checked = 0;
for (const file of htmlFiles) {
  const text = readFileSync(file, 'utf8');
  const rel = relative(dist, file);
  if (trackingRe.test(text)) bad(`traceur possible dans ${rel}`);
  if (rel.startsWith('site/') || rel.includes('privacy/') || rel.includes('support/') || rel.includes('terms/')) {
    if (!/<html lang="(fr|en)">/.test(text) && rel.endsWith('.html')) bad(`lang manquant : ${rel}`);
  }
  let m;
  attrRe.lastIndex = 0;
  while ((m = attrRe.exec(text))) {
    const raw = m[1];
    const resolved = resolveTarget(file, raw);
    if (!resolved) continue;
    if (resolved.external) continue;
    if (resolved.localHash) {
      if (resolved.localHash && !text.includes(`id="${resolved.localHash}"`)) bad(`${rel} : ancre #${resolved.localHash} absente`);
      continue;
    }
    checked += 1;
    const target = fileFor(resolved.abs);
    if (!target) {
      bad(`${rel} → ${raw} (fichier introuvable)`);
      continue;
    }
    if (resolved.hash) {
      const dest = readFileSync(target, 'utf8');
      if (!dest.includes(`id="${resolved.hash}"`)) bad(`${rel} → ${raw} (ancre absente)`);
    }
  }
}

const siteFr = readFileSync(join(dist, 'site/index.html'), 'utf8');
const siteEn = readFileSync(join(dist, 'site/en/index.html'), 'utf8');
if (!siteFr.includes('Bientôt disponible') || !siteFr.includes('App Store') || !siteFr.includes('Google Play')) {
  bad('site FR : mention « Bientôt disponible » absente');
} else ok('site FR : apps mobiles bientôt disponibles');
if (!siteEn.includes('Coming soon on the App Store and Google Play')) bad('site EN : mention Coming soon absente');
else ok('site EN : coming soon');
if (!siteFr.includes('href="../"')) bad('site FR : CTA vers l’app web absent');
else ok('site FR : CTA application web');
if (/apps\.apple\.com|play\.google\.com/.test(siteFr + siteEn)) bad('lien store non vérifié présent');
else ok('aucun lien App Store / Google Play inventé');

if (fail.length) {
  console.error(`\n${fail.length} problème(s), ${checked} liens relatifs contrôlés.`);
  process.exit(1);
}
console.log(`\nSite Pages OK : ${required.length} fichiers requis, ${checked} liens relatifs, 0 lien cassé.`);
