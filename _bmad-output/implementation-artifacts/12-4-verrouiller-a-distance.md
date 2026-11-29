---
baseline_commit: b33ade3d7cc64e9c8ea98df7a3229e79dddb5b32
---

# Story 12.4 (optionnelle): Verrouiller la voiture à distance — jamais la déverrouiller

Status: review

<!-- Contextualisée le 2026-11-29 (create-story), sur demande de Florian (« passe à la story suivante
     pour tesla »), juste après 12.3 (commit b33ade3). Dernière story de l'epic 12. -->

## Story

As a Florian,
I want verrouiller la voiture depuis la cuisine si je vois qu'elle ne l'est pas,
so that je n'ai pas à redescendre au parking.

## Contexte & valeur

12.1 lit l'état du verrou (`lock.parking_tesla_verrou`) : l'alerte « Non verrouillée » sur la carte d'accueil, la ligne « Verrou » de la carte État de `/tesla`. 12.2 et 12.3 ont posé le flux de commande vers la voiture : `useOptimisticControl` + un `ControlModel` Tesla, délai `TESLA_COMMAND_TIMEOUT_MS`, « Réveil de la voiture… », « Voiture injoignable », commande bloquée pendant l'attente (D4 de 12.3).

12.4 ajoute **un seul geste : « Verrouiller »**. Le geste inverse est exclu (FR-T5) : un enfant sur l'écran mural ne doit jamais pouvoir ouvrir la voiture. L'exclusion doit être **impossible par construction** (niveau 1 de l'échelle des contrôles), pas seulement « pas de bouton » : le type du modèle n'admet que la cible `locked`, et un test parcourt le code pour prouver qu'aucun appel de déverrouillage n'existe.

## Contrat d'interface HA ↔ app

| Rôle | entity_id | Service | Notes |
|---|---|---|---|
| Verrou | `lock.parking_tesla_verrou` | `lock.lock` **seulement** | déjà mappé (12.1) ; états `locked`, `unlocked`, `locking`, `unlocking`, `jammed`, `open` |

`lock.unlock` et `lock.open` : **jamais** appelés. `lock.parking_tesla_verrou_du_cable_de_recharge` : toujours non mappé (FR-T5).

## Acceptance Criteria

1. **Modèle verrou-seulement, impossible par construction (FR-T5, AD-5).** `teslaLockModel: ControlModel<"lock", "locked">` dans `control-model.ts` : la seule cible possible est `"locked"` (le type refuse toute autre valeur à la compilation), `apply` appelle **uniquement** `entity.service.lock()`, `isTransitional` reconnaît `locking`, délai `TESLA_COMMAND_TIMEOUT_MS`. Un test vérifie que `apply` n'appelle ni `unlock` ni `open`.

2. **Aucun chemin vers le déverrouillage (preuve exécutable).** Un test de garde lit les sources de `src/` (hors tests) et échoue si l'une contient un appel `unlock(` / `.open(` sur une entité `lock`, ou le service `"unlock"` (moule des gardes de format de `mapping.test.ts`). Un `rg` en Validation le confirme.

3. **Où (décision D1).** Sur `/tesla`, carte État : quand `lock.parking_tesla_verrou` est `unlocked` (ou `open`), un bouton **« Verrouiller »** de 52 px apparaît sous la ligne « Verrou » ; à `locked`, **aucun geste** n'est proposé (AC de l'epic) ; à `locking`, le bouton est remplacé par « Verrouillage… » ; `jammed` → « Verrou bloqué » en mots, aucun geste. La carte d'accueil **ne change pas** : son alerte « Non verrouillée » (dans le titre depuis 12.2) mène déjà à `/tesla` d'un toucher ; la colonne n'a que 8 px de marge.

4. **Même flux que 12.2 / 12.3.** Retour optimiste au toucher (« Verrouillée »), « Réveil de la voiture… » tant que la voiture dort, « Voiture injoignable » après le délai ; bouton bloqué pendant l'attente (D4) ; aucune commande hors ligne (AD-6).

5. **Portière ouverte (décision D2).** Si une portière est ouverte, le bouton reste proposé mais la ligne « Une portière est ouverte : la voiture peut refuser » s'affiche au-dessus (Nielsen 9). Comportement réel de la voiture à relever en Task 0.2.

6. **Pas d'undo toast** (il n'existe pas de geste inverse, par construction).

7. **La page tient sans scroll (UX-DR25, TD-9).** `TeslaDetail.layout.test.tsx` : carte État avec bouton + avertissement + statut le plus long ; pas de scroll, cartes entières. Marges consignées.

8. **Preuve sur l'iPad et sur la voiture (TD-9).** Florian valide : voiture déverrouillée → « Verrouiller » → verrouillée (avec réveil si elle dort) ; verrouillée → aucun bouton.

## Tasks / Subtasks

- [ ] **Task 0 — Observer le verrou sur la voiture (Florian + dev, hors repo) (AC : 3, 5)**
  - [ ] 0.1 États réellement pris par `lock.parking_tesla_verrou` (et `locking` existe-t-il, combien de temps ?).
  - [ ] 0.2 `lock.lock` avec une portière ouverte : la voiture verrouille-t-elle, refuse-t-elle, l'état HA revient-il à `unlocked` ? (Confirme D2.)
  - [ ] 0.3 `lock.lock` sur voiture endormie : délai jusqu'à l'écho (couvert par `TESLA_COMMAND_TIMEOUT_MS` ?).
- [x] **Task 1 — Modèle + garde (AC : 1, 2)**
  - [x] 1.1 `teslaLockModel` (+ tests : seule cible `locked`, `apply` = `lock()`, `locking` transitionnel, délai).
  - [x] 1.2 `src/state/no-unlock.test.ts` (ou dans `control-model.test.ts`) : lecture des sources via `import.meta.glob("../**/*.{ts,tsx}", { query: "?raw" })` en excluant les tests ; aucune occurrence de `.unlock(`, `unlock:` comme service, ni `"lock.unlock"` / `"lock.open"`.
- [x] **Task 2 — Hook (AC : 3, 4, 5)**
  - [x] 2.1 `useTeslaControls` : `lock` (`state`, `canLock` = `unlocked` ‖ `open`, `run()`, statut, `disabled`, `doorOpen`).
  - [x] 2.2 Libellé pur dans `tesla-format.ts` si nécessaire (`lockGesture(state)`).
  - [x] 2.3 Tests : `unlocked` → geste ; `locked` → aucun ; `locking` → « Verrouillage… » ; `jammed` → aucun ; réveil / injoignable ; bloqué pendant l'attente ; rien hors ligne.
- [x] **Task 3 — Carte État de `/tesla` (AC : 3, 5, 7)**
  - [x] 3.1 Bouton « Verrouiller » sous « Verrou », avertissement portière, statut (`role="status"`).
  - [x] 3.2 `TeslaDetail.test.tsx` : le test « État reste en lecture » est remplacé par « État : seul geste = Verrouiller, et seulement si déverrouillée » (changement d'exigence) ; `locked` → aucun bouton dans État.
  - [x] 3.3 `TeslaDetail.layout.test.tsx` : état le plus haut de l'AC 7.
- [ ] **Task 4 — Doc et validation**
  - [x] 4.1 `docs/home-assistant.md` (section Tesla) : verrouiller seulement, pourquoi, et la garde.
  - [x] 4.2 `DESIGN.md` : carte État.
  - [x] 4.3 `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:layout`, `VITE_HA_TOKEN= npm run build` ; typecheck ponctuel des tests touchés.
  - [x] 4.4 `rg -n "unlock|\.open\(" src --glob '!*.test.*'` → aucun appel (seulement des commentaires qui disent pourquoi).
  - [x] 4.5 Mutations : `apply` appelle `unlock()` → la garde et le test du modèle rougissent ; bouton proposé à `locked` ; commande proposée hors ligne ; non bloquée pendant l'attente.
  - [x] 4.6 Revue en contexte frais avant review.
  - [ ] 4.7 Preuve iPad + voiture (AC 8) par Florian.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser

- `useOptimisticControl`, `teslaSwitchModel` / `teslaNumberModel` (moule), `commandStatus`, `useTeslaControls` (règle « bloqué pendant l'attente »), `CommandLabel` et le bouton de 52 px de la carte Recharge (`TeslaDetail.tsx`), `useTesla().doors` pour l'avertissement.
- Gardes de format existantes : `assertWellFormedAuxIds`, test FR-T5 (`mapping.test.ts`).

### Pièges identifiés

1. **`lock` a d'autres services** (`unlock`, `open`) : le type `ControlModel<"lock", "locked">` et la garde de l'AC 2 rendent leur appel impossible ou détecté — c'est le cœur de la story.
2. **`locking` est transitionnel** : sans `isTransitional`, une voiture lente à se verrouiller tomberait en « Voiture injoignable ».
3. **`open`** (porte ouverte côté serrure) : proposer « Verrouiller », mais l'avertissement de l'AC 5 s'applique.
4. Mock `@hakit/core` sensible à l'id, `entity.service` en `Proxy` ; `VITE_HA_TOKEN= npm run build`.

### Conformité architecture

AD-4, AD-5, AD-6, AD-19b ; **FR-T5** (le cœur) ; NFR2 ; UX-DR14, UX-DR25, UX-DR33.

### Décisions ratifiées par Florian le 2026-11-29 (D1 /tesla seulement, D2 bouton + avertissement, D3 oui)

- **D1 — Où proposer « Verrouiller ».** Défaut : **`/tesla` seulement**, carte État ; l'alerte « Non verrouillée » de l'accueil y mène déjà. Alternative : un bouton sur la carte d'accueil, qui exige de retirer autre chose (8 px de marge).
- **D2 — Portière ouverte.** Défaut : bouton proposé + avertissement « la voiture peut refuser ». Alternative : ne pas proposer le geste tant qu'une portière est ouverte.
- **D3 — Faire la story ?** Elle est **optionnelle** dans l'epic. Défaut : oui (un geste, réversible côté voiture, sans danger).

### References

- [Source: _bmad-output/planning-artifacts/epics.md — FR-T5 (l. 594), Story 12.4]
- [Source: src/state/control-model.ts ; src/widgets/useTeslaControls.ts ; src/pages/TeslaDetail.tsx ; src/entities/mapping.ts / mapping.test.ts]
- [Source: _bmad-output/implementation-artifacts/12-3-regler-la-recharge.md — flux de commande, D4]

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), dev-story du 2026-11-29.

### Debug Log References

**Validation finale (après corrections de la revue), toutes exit 0 :** `npx prettier --check .` ; `npm run typecheck` ; `npm run lint` ; `npm test` → 70 fichiers, **850 tests** (815 avant la story) ; `npx vitest run -c vitest.layout.config.ts` → **22 tests** WebKit ; `VITE_HA_TOKEN= npm run build`.

**Mesures WebKit :** `/tesla` — carte État de **445 px** au plus haut (avertissement + « Voiture injoignable » + bouton, après expiration), 416 px avant le toucher ; carte Recharge 500 px ; page à **102 px** de marge. Accueil inchangé.

**Mutations (fichier restauré, `cmp`), toutes rouges :** M1 `apply` appelle `unlock()` → la garde **et** le test du modèle ; M2 geste proposé à `locked` → 4 ; M3 geste hors ligne → 1 ; M4 non bloqué pendant l'attente → 1 ; M5 un `callService("lock", "unlock")` caché dans une page → la garde. Type élargi à `ControlModel<"lock", string>` → `npm run typecheck` échoue (`@ts-expect-error` devenu inutile). Après la revue : R1 bouton qui disparaît pendant l'attente → 1 ; R2 état confirmé au lieu de l'optimiste → 1 ; R3 une poignée `useService("lock")` → la garde.

**Revue en contexte frais (4.6)** — sous-agent chargé de chercher un chemin de déverrouillage. **Aucun chemin trouvé** dans le code. Constats traités :

- **P1-1** : la garde ne reconnaissait que deux formes d'appel ; une sonde a montré 11 contournements réalistes (`useService("lock").open()`, déstructuration, `?.open()`, `["unlock"]`, chaîne construite, objet de requête, modèle générique, `.call`, saut de ligne, `//` dans une chaîne…). Réécrite pour interdire les **jetons** (`unlock`, `.open`, `["open"]`, `useService("lock")`, accès calculé à un service, « un » construit) ; la garde teste maintenant son propre détecteur contre ces 11 cas et 5 cas légitimes.
- **P1-2** : « impossible par construction » était surestimé (l'entité HA expose toujours `unlock` / `open`). Formulation corrigée dans `control-model.ts` et `docs/home-assistant.md` : modèle restreint + **détection** par test, pas une impossibilité absolue.
- **AC 4** : la ligne « Verrou » affichait l'état confirmé après le toucher → affiche l'état optimiste (« Verrouillée »).
- **AC 7** : l'état le plus haut (après expiration) n'était pas mesuré → mesuré (445 px).
- P2-1 : le contrôle de type vivait dans un test non vérifié par `npm run typecheck` → `control-model.type-check.ts` (vérifié, prouvé par mutation) ; la garde vérifie aussi la présence des `.tsx` et l'exclusion des tests. P2-2 : le bouton disparaissait au toucher → reste monté, désactivé, avec une région live stable. P2-5 : avertissement aussi quand le verrou est à `open`.
- Non traités, signalés : P2-3 (si la voiture refuse de verrouiller, portière ouverte, l'utilisateur lit « Voiture injoignable » alors qu'elle a répondu — à trancher après la Task 0.2) ; P2-4 (un `locking` sans fin resterait en attente indéfiniment — à mesurer en Task 0.1).

### Completion Notes List

- Contexte complet créé par create-story le 2026-11-29 : guide développeur prêt. Décisions D1-D3 à ratifier ; Task 0 due.
- **Implémenté (dev-story 2026-11-29)** : `teslaLockModel` (seule cible « locked », `lock()` seul) ; contrôle de type `control-model.type-check.ts` ; garde `no-unlock.test.ts` (jetons interdits, détecteur testé) ; `lockGesture` ; geste `lock` dans `useTeslaControls` ; bouton « Verrouiller » dans la carte État de `/tesla`, avertissement portière / verrou ouvert ; doc et `DESIGN.md`.
- **Task 0 non faite** (Florian) : états réels du verrou, comportement avec une portière ouverte, délai sur voiture endormie.

### File List

- `src/state/control-model.ts`, `control-model.test.ts` (modifiés) — `teslaLockModel`
- `src/state/control-model.type-check.ts` (nouveau) — contrôle de type vérifié par `npm run typecheck`
- `src/state/no-unlock.test.ts` (nouveau) — garde FR-T5
- `src/widgets/tesla-format.ts`, `tesla-format.test.ts` (modifiés) — `lockGesture`
- `src/widgets/useTeslaControls.ts`, `useTeslaControls.test.tsx` (modifiés) — geste `lock`
- `src/pages/TeslaDetail.tsx`, `TeslaDetail.test.tsx`, `TeslaDetail.layout.test.tsx` (modifiés) — carte État
- `docs/home-assistant.md`, `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md` (modifiés)
- `_bmad-output/implementation-artifacts/sprint-status.yaml`, ce fichier

## Change Log

- 2026-11-29 — **dev-story** : « Verrouiller » sur `/tesla`, garde contre tout déverrouillage, tests unitaires et WebKit, doc ; revue en contexte frais : aucun chemin de déverrouillage, 2 P1 (garde trop étroite, garantie surestimée) et 5 points corrigés. Statut review ; Task 0 et preuve iPad + voiture dues.

- 2026-11-29 — D1 à D3 ratifiés par Florian (option 1 partout).

- 2026-11-29 — Story créée (create-story) : 12-4 de backlog à ready-for-dev. Décisions D1 (où), D2 (portière ouverte), D3 (faire la story optionnelle) à ratifier.
