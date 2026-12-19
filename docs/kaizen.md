# Kaizen FamilyFit

Petites passes, une branche à la fois. Pas de merge vers `main`. Les coachs, dont Moussa et Élias, et le verre restent.

## 2026-11-23

Branche `cursor/a-plus-plus-7ac6` (PR 9), binaire TestFlight iOS 21 / TV 7.

### 1. Focus téléviseur lisible à trois mètres

Avant : anneau doré `#F6C453`, échelle 1,08, fond de surface ou verre transparent. Le crayon se confondait avec le verre or.

Après : au `onFocus`, fond crème `#F4EBD9`, encre `#0E2A22`, bord cuivre 3 pt `#C8875A`, échelle 1,05, ombre. `onBlur` rend le verre. « Réduire les animations » garde la crème et le cuivre, sans l’échelle.

Fichiers : `src/lib/tvFocus.ts`, `src/components/tv/focus.tsx`.

Tests : `scripts/test-polish.mjs` (échelle, bord), `scripts/test-verre.mjs`, `scripts/test-workout-engine.mjs`.

### 2. Aucune rangée vide dans le guide de focus

Avant : une liste à zéro élément laissait un conteneur dans `TVFocusGuideView`. `profileGrid` pour 0 carte renvoie une hauteur 0.

Après : `TvRail` ne monte rien si `focusRail` est vide. Les rangées du salon, des zones, du choix de coach et des séances passent par là. Un contrôle focusable garde `minHeight` 72 après le style appelant.

Fichiers : `src/lib/tvFocus.ts`, `src/components/tv/focus.tsx`, `src/components/tv/LivingHome.tsx`, `src/components/moves/CoachPicker.tsx`, `src/app/moves/index.tsx`, `src/app/moves/[part].tsx`, `src/app/moves/seance.tsx`.

Tests : `focusRail([null])` est vide, `shouldMountFocusRail(0)` est faux (`scripts/test-polish.mjs`).

### 3. Textes de démo et diagnostic hors de la release

Avant : sans clés Supabase, l’écran Connexion affichait « Mode démo » et le code simulé. Sept appuis ouvraient Diagnostic, y compris sur un binaire de release.

Après : `showDevSurfaces` n’est vrai qu’en développement. TestFlight ne montre ni le code simulé, ni le bandeau « Mode démo », ni l’entrée Diagnostic. Le geste secret ne navigue plus. En développement, le code simulé et Diagnostic restent.

Fichiers : `src/lib/releaseSurface.ts`, `src/lib/diagnosticAccess.ts`, `src/app/auth.tsx`, `src/app/config.tsx`, `src/app/(tabs)/family.tsx`, `src/app/(tabs)/index.tsx`.

Tests : `showDevSurfaces(false)` est faux (`scripts/test-polish.mjs`).

### Intensité

Les séances progressives sont déjà échauffement → montée → intense → retour (`src/lib/progression.ts`). Le programme filmé est déjà warmup → main → cooldown (`src/lib/training/engine.ts`). Rien à réordonner cette semaine.

## 2026-12-04

Branche `cursor/a-plus-plus-7ac6` (PR 9). Pas de build, pas de soumission, pas de merge vers `main`.

### 1. Plus d’écran « configuration manquante » au premier lancement

Avant : sans clés Supabase, sans session et sans famille, `routeAfterReady` renvoyait `trial`. Les onglets affichaient alors un chargement plein écran (`dest === 'trial'`), avant même la famille d’exemple. L’appel réseau sans clés disait « Supabase n’est pas configuré ».

Après : le premier lancement ouvre l’accueil. Les données restent sur l’appareil, l’ensemencement d’essai ne change pas de clés. `blocksOnMissingConfig` est faux. Le message d’appel dit que les séances restent sur l’appareil.

Fichiers : `src/lib/gate.ts`, `src/app/(tabs)/_layout.tsx`, `src/lib/supabase.ts`.

Tests : `scripts/test-kaizen-2026-12-04.mjs`, et le contrôle de route dans `scripts/test-gate.mjs`.

### 2. Preuve de synchro entre deux appareils

Avant : aucun scénario ne montrait un enregistrement partir d’un appareil et arriver sur l’autre.

Après : `src/lib/deviceSync.ts` tient deux mémoires (`phone`, `tv`) et un bus. La livraison est une file : tant qu’elle n’est pas vidée, la télé ne voit rien ; au `flush`, elle a le même enregistrement. Une note ajoutée sur la télé revient au téléphone sans effacer un champ inconnu (`cityFuture`). Une révision plus ancienne ne remplace pas le disque. Aucune clé `@familyfit/` , aucun appel réseau, aucun projet Supabase.

Fichiers : `src/lib/deviceSync.ts`, `scripts/test-kaizen-2026-12-04.mjs`.

Tests : `runDeviceSyncProof()`.

Limite : ce n’est pas deux téléphones physiques, ni le projet hébergé. C’est la preuve du protocole en mémoire.

### 3. Balayage scripté du focus TV

Avant : les jetons du focus étaient testés, pas un parcours de télécommande.

Après : `sweepTvFocus` part du bouton préféré et applique droite, bas, gauche. Le salon d’essai va de Commencer à Famille, Réglages, Moussa, Lina, Mobilité, Jambes. Le nœud `rail-vide` (`mount: false`) n’est jamais le focus. La plaque du focus reste crème `#F4EBD9`, encre `#0E2A22`, cuivre `#C8875A`, 3 pt, échelle 1,05.

Fichiers : `src/lib/tvFocus.ts`, `scripts/test-kaizen-2026-12-04.mjs`.

Tests : le chemin `commencer>famille>reglages>moussa>lina>mobilite>jambes`.

## 2026-12-19

Branche `cursor/week1-security-hardening-b61a`, depuis `cursor/a-plus-plus-7ac6` (PR 9). Pas de merge vers `main`, pas de déploiement.

### 1. L’export JSON ne porte plus la session

L’instantané retire la clé `session`, les jetons d’accès et de rafraîchissement, et les secrets. Le brut d’une clé illisible est masqué de la même façon.

### 2. Séances filmées et salon : `guidedAllowed`

Un mineur sans accord parental ne lance plus la séance filmée, ni sur le téléphone ni sur Apple TV. Le journal enregistre le coach réellement choisi.

### 3. Historique fitness et Santé

Un JSON fitness illisible ou sans `logs` est mis de côté, jamais remplacé par un historique vide. La restauration sauvegarde d’abord l’état actuel. Le texte Santé dit si HealthKit est vraiment disponible.
