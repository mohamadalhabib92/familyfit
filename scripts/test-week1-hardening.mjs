// Semaine 1 : export sans jetons, guidedAllowed, quarantaine fitness, restauration.
import ts from 'typescript';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

function load(rel, name) {
  const js = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const file = join(mkdtempSync(join(tmpdir(), 'week1-')), name);
  writeFileSync(file, js);
  return import(file);
}

const preservation = await load('src/lib/preservation.ts', 'preservation.mjs');
const workout = await load('src/lib/workoutEngine.ts', 'workout.mjs');
const health = await load('src/lib/healthStatus.ts', 'health.mjs');

const res = [...preservation.runHardeningSelfTests()];
for (const r of res) console.log(r.ok ? '✓' : '✗', r.name);

const checks = [];
const ok = (name, pass) => {
  checks.push({ name, ok: pass });
  console.log(pass ? '✓' : '✗', name);
};

const storage = read('src/lib/storage.ts');
const family = read('src/app/(tabs)/family.tsx');
const seancePlay = read('src/app/moves/seance-play.tsx');
const tv = read('src/app/tv.tsx');
const train = read('src/app/(tabs)/train.tsx');
const practice = read('src/components/PracticeBlocks.tsx');
const seance = read('src/app/moves/seance.tsx');
const recovery = read('src/components/StorageRecovery.tsx');

ok('exportAll saute la clé session', storage.includes("if (name === 'session') continue") && storage.includes('stripSecretsFromExport'));
ok('export visible ne promet plus une session dans le fichier', family.includes('Session et jetons'));
ok('récupération brute masque les jetons', recovery.includes('redactCorruptRaw'));

ok('séance filmée appelle filmedSessionAllowed', seancePlay.includes('filmedSessionAllowed(me)') && seancePlay.includes('guidedAllowed') === false);
ok('séance filmée journalise le coach réel', seancePlay.includes('journalCoachId(session.coachId, fitness.coachId)') && !seancePlay.includes("coachId: 'lina'"));
ok('salon TV bloque sans guidedAllowed', tv.includes('filmedSessionAllowed(me)') && tv.includes("copy('tv.emptyTitle')"));
ok('salon TV journalise le coach du plan', tv.includes('journalCoachId(plan.coach, fitness.coachId)') && !tv.includes("coachId: 'lina'"));
ok('accueil et enfants respectent filmedSessionAllowed', practice.includes('filmedSessionAllowed(me)') && practice.includes("copy('train.blocked')"));
ok('constructeur de séance respecte filmedSessionAllowed', seance.includes('filmedSessionAllowed(me)'));
ok('Bouger ne lance plus une séance filmée hors garde', train.includes('filmedSessionAllowed(me)'));
ok('repli coach illustré vient du catalogue configuré', train.includes('COACH_IDS.includes(fitness.coachId)') && !train.includes("fitness.coachId || 'lina'"));

ok('lecture fitness illisible = corrupt', storage.includes("key === 'fitness' && !isReadableFitness(value)"));
ok('écriture fitness refuse une forme sans logs', storage.includes("key === 'fitness' && !isReadableFitness(value)"));
ok('fitness corrompu mis en quarantaine comme les autres clés', storage.includes("rememberUnreadable(key, result.raw, 'corrupt')"));
ok('restauration écrit restoreBackup avant les contenus', (() => {
  const body = storage.slice(storage.indexOf('export async function restoreFromJson'), storage.indexOf('async function exportAllUnredacted'));
  const backup = body.indexOf('RESTORE_BACKUP_KEY');
  const writeNext = body.indexOf('diskAfterRestore');
  return backup !== -1 && writeNext !== -1 && backup < writeNext && body.includes('plan.backup');
})());
ok('écran Famille restaure après confirmation', family.includes('restoreSnapshot') && family.includes('Restaurer après sauvegarde'));

ok('mineur sans accord : filmedSessionAllowed faux', workout.filmedSessionAllowed({ isMinor: true }) === false);
ok('mineur autorisé : filmedSessionAllowed vrai', workout.filmedSessionAllowed({ isMinor: true, guidedWorkouts: true }) === true);
ok('coach filmé conservé dans le journal', workout.journalCoachId('coach-papa-garcon', 'noor') === 'coach-papa-garcon');

ok('HealthKit absent : statut honnête unavailable', health.honestHealthStatus('granted', false) === 'unavailable' && health.healthStatusCopyKey('unavailable') === 'train.healthUnavailable');
ok('HealthKit présent et accordé : granted', health.honestHealthStatus('granted', true) === 'granted' && health.healthStatusCopyKey('granted') === 'train.healthGranted');
ok('HealthKit présent sans demande : pas encore interrogé', health.honestHealthStatus('unknown', true) === 'unknown' && health.healthStatusCopyKey('unknown') === 'train.healthNotWired');
ok('textes santé disent HealthKit non connecté', read('src/lib/i18n.ts').includes('HealthKit n’est pas connecté') && train.includes('healthNativeAvailable()'));

const failed = [...res, ...checks].filter((row) => !row.ok);
if (failed.length) {
  console.log(failed.length, 'échec(s)');
  process.exit(1);
}
console.log('Semaine 1 OK');
