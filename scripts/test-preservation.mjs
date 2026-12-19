// Fondation de conservation : fixture v0, déconnexion, quarantaine, version future.
import ts from 'typescript';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const src = readFileSync(new URL('../src/lib/preservation.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const f = join(mkdtempSync(join(tmpdir(), 'preserve-')), 'preservation.mjs');
writeFileSync(f, js);
const m = await import(f);

const fixture = JSON.parse(readFileSync(new URL('./fixtures/legacy-disk-v0.json', import.meta.url), 'utf8'));
const res = [...m.runPreservationSelfTests(), ...m.runWriteFailureTests(), ...m.auditFixture(fixture), ...m.runHardeningSelfTests()];
for (const r of res) console.log(r.ok ? '✓' : '✗', r.name);

const data = readFileSync(new URL('../src/lib/data.tsx', import.meta.url), 'utf8');
const storage = readFileSync(new URL('../src/lib/storage.ts', import.meta.url), 'utf8');
const signOutFn = data.slice(data.indexOf('const signOut = () => {'), data.indexOf('const resetCorrupt'));
const resetFn = data.slice(data.indexOf('const resetCorrupt'), data.indexOf('const wipe'));
const checks = [
  ['déconnexion sans setFamily', !/setFamily|clearAll|emptyContent|wipe\(/.test(signOutFn)],
  ['déconnexion sans effacement de clé', !signOutFn.includes('multiRemove') && signOutFn.includes('setSession')],
  ['réinitialisation : quarantaine avant remplacement', resetFn.indexOf('rememberUnreadable') !== -1 && resetFn.indexOf('rememberUnreadable') < resetFn.indexOf('replaceUnreadableKey')],
  ['lecture illisible copie en quarantaine', storage.includes("rememberUnreadable(key, result.raw, 'corrupt')")],
  ['saveJSON bloque si la version n’autorise pas l’écriture', (() => {
    const body = storage.slice(storage.indexOf('async function writeNow'), storage.indexOf('export async function saveJSON'));
    const guard = body.indexOf('if (!canPersist(key)) return');
    const schema = body.indexOf('if (writesAreBlocked())');
    const setItem = body.indexOf('AsyncStorage.setItem');
    const reported = body.indexOf('WRITE_FAILURE_MESSAGE');
    const refused = body.indexOf('WRITE_REFUSED_MESSAGE');
    const emptyCatch = /catch\s*\{\s*\}/.test(body);
    return guard !== -1 && schema !== -1 && setItem !== -1 && reported !== -1 && refused !== -1 && guard < schema && schema < refused && refused < setItem && !emptyCatch;
  })()],
  ['retrait de membre : le texte dit l’effet réel, sans cascade', (() => {
    const member = readFileSync(new URL('../src/app/member/[id].tsx', import.meta.url), 'utf8');
    const handler = member.slice(member.indexOf('title="Retirer de la famille"'), member.indexOf("', 'Retirer')"));
    return handler.includes('Les séances, les activités et le reste de l’historique restent')
      && !handler.includes('données personnelles seront supprimées')
      && !handler.includes('setSessions')
      && !handler.includes('setActivities')
      && handler.includes('setMembers')
      && handler.includes('memberIds');
  })()],
  ['mise à jour partielle garde les champs inconnus', storage.includes('retainUnknown(prev, v)')],
  ['version de schéma inchangée', m.STORAGE_SCHEMA_VERSION === 1],
  ['clés historiques toujours lues', ['session', 'prefs', 'family', 'members', 'invitations', 'events', 'rituals', 'sessions', 'goals', 'activities', 'lists', 'remoteError'].every((k) => m.DATA_KEYS.includes(k))],
  ['clé fitness ajoutée sans retirer les autres', m.DATA_KEYS.includes('fitness') && m.DATA_KEYS.length === 13],
  ['un journal de séance ne retire pas l’historique', (() => {
    const disk = { ...fixture, fitness: { logs: [{ id: 'wo_1' }], vendorField: 'keep' } };
    const plan = m.planMigration(disk.schemaMeta ?? null, Object.keys(disk));
    const signed = m.diskAfterSignOut(disk);
    return plan.rewritePayloads === false && plan.keysUntouched.includes('fitness') && plan.keysUntouched.includes('events') && plan.keysUntouched.includes('imports') && signed.fitness === disk.fitness && signed.events === disk.events && signed.family === disk.family;
  })()],
  ['effacement confirmé relâche la porte de version', data.includes('releaseSchemaGateAfterErase()')],
  ['l’export visible porte le condensé', readFileSync(new URL('../src/app/(tabs)/family.tsx', import.meta.url), 'utf8').includes('exportSnapshot')],
];
for (const [name, ok] of checks) {
  console.log(ok ? '✓' : '✗', name);
  res.push({ name, ok });
}

if (res.some((r) => !r.ok)) process.exit(1);
console.log('Conservation OK');
