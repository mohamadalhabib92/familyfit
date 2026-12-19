// Kaizen 2026-12-04 : accueil local, synchro deux appareils, balayage focus TV.
import ts from 'typescript';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
let failed = 0;
const ok = (name, pass) => {
  console.log(pass ? '✓' : '✗', name);
  if (!pass) failed += 1;
};

const opts = { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } };
const dir = mkdtempSync(join(tmpdir(), 'kaizen-'));
function load(rel, name) {
  writeFileSync(join(dir, name), ts.transpileModule(read(rel), opts).outputText);
  return import(join(dir, name));
}

const gate = await load('src/lib/gate.ts', 'gate.mjs');
const first = { supabaseConfigured: false, hasSession: false, hasFamily: false, onboarded: false, trialDeclined: false };
ok('premier lancement : accueil, pas un mur de configuration', gate.routeAfterReady(first) === 'app' && gate.blocksOnMissingConfig(first) === false);
ok('les onglets ne gardent plus l’écran d’essai bloquant', !read('src/app/(tabs)/_layout.tsx').includes("dest === 'trial'"));
ok('l’appel sans clés ne dit plus que Supabase manque', !read('src/lib/supabase.ts').includes('n’est pas configuré'));

const sync = await load('src/lib/deviceSync.ts', 'sync.mjs');
for (const row of sync.runDeviceSyncProof()) ok(row.name, row.ok);

const focus = await load('src/lib/tvFocus.ts', 'focus.mjs');
const salon = [
  { id: 'commencer', row: 0, col: 0, preferred: true },
  { id: 'famille', row: 0, col: 1 },
  { id: 'reglages', row: 1, col: 1 },
  { id: 'lina', row: 2, col: 0 },
  { id: 'moussa', row: 2, col: 1 },
  { id: 'mobilite', row: 3, col: 0 },
  { id: 'jambes', row: 3, col: 1 },
  { id: 'rail-vide', row: 4, col: 0, mount: false },
];
const path = focus.sweepTvFocus(salon, ['right', 'down', 'down', 'left', 'down', 'right']);
ok('le balayage part du bouton préféré', path[0] === 'commencer');
ok(
  'le balayage suit droite, bas, bas, gauche, bas, droite',
  path.join('>') === 'commencer>famille>reglages>moussa>lina>mobilite>jambes',
);
ok('un rail non monté n’est jamais le focus', !path.includes('rail-vide'));
const plate = focus.focusPlate(true, false);
ok('le focus du balayage est crème, encre sombre, cuivre, échelle 1,05', plate.background === '#F4EBD9' && plate.ink === '#0E2A22' && plate.border === '#C8875A' && plate.borderWidth === 3 && plate.scale === 1.05);
ok('réduire les animations garde la plaque et retire l’échelle', focus.focusPlate(true, true).scale === 1 && focus.focusPlate(true, true).background === '#F4EBD9');
ok('hors focus, le verre reste', focus.focusPlate(false, false).background === 'verre');

if (failed) {
  console.log(failed, 'échec(s)');
  process.exit(1);
}
console.log('Kaizen 2026-12-04 OK');
