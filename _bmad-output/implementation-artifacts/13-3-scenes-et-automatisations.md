---
baseline_commit: 525da3d1021a3c5e5042da214b2a042f5b7fbd00
---

# Story 13.3: Scènes & automatisations — colonne centrale et accueil à 3 colonnes

Status: review

<!-- Contextualisée le 2026-11-29 (create-story), à la demande de Florian (« je veux passer sur le
     layout 3 colonnes »), juste après 12.4 (commit 525da3d). Florian a choisi le 2026-11-29 de
     rédiger la story SANS la liste réelle : la liste vit dans une config, vide jusqu'à la Task 0.
     Absorbe la story 3.1. 13.2 et 13.6 sont encore en review : leur code est sur master et sert
     de base aux mesures. -->

## Story

As a Florian,
I want les scènes et les automatisations de la maison au centre de l'accueil,
so that je prépare la maison d'un geste (« Bonne nuit ») et que je vois, ou suspends, ce qui tourne tout seul.

## Contexte & valeur

L'accueil est en 2 colonnes depuis la 13.1 : Ambiance (312 px) et une colonne droite (Tesla, Extérieur, Maison). La décision D1 de la 13.1 réservait le passage à 3 colonnes (`312px · 1fr · 292px`, table `HOME_COLUMNS`) au jour où la colonne centrale aurait du contenu. Ce contenu, ce sont les scènes et les automatisations (UX-DR11, UX-DR36, FR-H2, FR-H3).

**La liste réelle n'est pas connue** (Task 0, hors repo). Florian a tranché le 2026-11-29 :

- le code lit les scènes et les automatisations dans une **config** (`src/entities/mapping.ts`) ;
- la config est **vide** à la livraison : aucun identifiant supposé n'est écrit dans le code (règle de l'epic 13, leçons 9.1 et 11.1) ;
- config vide → cartes masquées → **colonne centrale absente → accueil toujours à 2 colonnes**. Remplir la config fait passer l'accueil à 3 colonnes, sans autre changement de code.

Conséquence : tant que Florian n'a pas rempli la config, **il ne verra pas les 3 colonnes à l'écran**. Les 3 colonnes ne sont prouvées que par les tests, avec une config de test.

**Le vrai risque de la story, c'est la colonne droite.** À 292 px, elle ne peut pas garder son contenu actuel :

| Mesure WebKit (2026-11-29, `HomeByDomain.layout.test.tsx`, colonne droite à ~650 px) | Valeur |
|---|---|
| Marge sous la colonne droite (pire cas) | **8 px** |
| Carte Tesla | 211 px de haut |
| Rangée clim de la carte Tesla, largeur minimale | **362 px** au repos, **397 px** avec « Réveil de la voiture… » (12.2) |
| Carte Extérieur | 136,5 px de haut |
| Tuiles Maison (3 colonnes) | 199 px de large chacune |
| Marge sous la colonne gauche | 65 px |

À 292 px de large, la rangée clim Tesla déborde de 70 à 105 px, et les trois tuiles Maison n'ont plus que ~84 px de large chacune (292 − 2×16 de padding − 2×10 d'écart). Le 3 colonnes **exige** donc de recomposer la colonne droite : c'est la décision D1, à ratifier.

Largeurs : scène 976 px utiles (1024 − 2×24) ; 976 − 312 − 2×14 = **636 px** pour centre + droite ; avec la droite à 292 px, **le centre fait 344 px**.

## Contrat d'interface HA ↔ app

| Rôle | Domaine | Service(s) appelé(s) | Lu dans l'état HA |
|---|---|---|---|
| Scène | `scene.*` | `scene.turn_on` ; `scene.create` (photo de l'état avant, pour l'annulation, D2) | `attributes.entity_id` (entités que la scène touche), `attributes.friendly_name` en secours |
| Script lancé comme une scène | `script.*` | `script.turn_on` | `state` (`on` pendant l'exécution) |
| Automatisation | `automation.*` | `automation.turn_off` (Suspendre), `automation.turn_on` (Réactiver) | `state` (`on` / `off`), `attributes.last_triggered` |

- **Aucun identifiant réel n'est connu.** La Task 0 de Florian les fournit ; la config reste vide d'ici là.
- **HA n'expose pas la « prochaine exécution » d'une automatisation.** Une entité `automation.*` ne porte que `last_triggered`, `current`, `mode`, `id`. Le moteur de déclencheurs n'est pas lisible par l'app. Il ne faut pas reconstruire un horaire côté client à partir de la config de l'automatisation, ce serait de la logique d'automatisation dans le client (AD-4). L'affichage fait l'objet de la décision D3.
- `automation.trigger` : **jamais** appelé (exécuter une automatisation sans ses conditions n'est pas un geste de kiosque).
- `scene.apply`, `scene.reload`, `script.turn_off`, `automation.reload` : jamais appelés.

## Acceptance Criteria

1. **Config, vide par défaut.** `mapping.ts` exporte `scenesConfig()` et `automationsConfig()` (forme en Dev Notes). Les deux listes sont **vides** à la livraison, sans aucun identifiant inventé. Chaque id configuré :
   - est validé par `assertWellFormedAuxIds` (ajouté à `AUX_ENTITY_IDS`) ;
   - appartient au bon domaine : `scene.` ou `script.` pour une scène, `automation.` pour une automatisation. Un test le vérifie, et un mauvais domaine lève une erreur au démarrage en dev, comme les autres gardes.
2. **Bascule 2 ↔ 3 colonnes.** `HomeByDomain` choisit la colonne centrale **d'après la config, pas d'après l'état HA** (la config est statique, donc pas de saut de mise en page à la connexion) :
   - au moins une scène ou une automatisation configurée → `HOME_COLUMNS[3]`, colonne centrale présente ;
   - aucune → `HOME_COLUMNS[2]`, rendu **identique à aujourd'hui** au pixel près. Les tests existants de `HomeByDomain` et de son test de mise en page passent sans modification.
3. **Carte « Scènes ».** Colonne centrale, en haut. Grille de 2 colonnes, boutons de **76 px** de haut minimum, icône au trait + nom en langage naturel (UX-DR36, UX-DR15). Au plus **6 scènes** sur l'accueil (2×3), dans l'ordre de la config. Les suivantes ne sont visibles que sur la page. Carte absente si aucune scène n'est configurée.
4. **Déclencher une scène** (FR-H2, AD-4) :
   - un toucher appelle `scene.turn_on` (ou `script.turn_on`) ; aucune logique de scène côté client ;
   - retour immédiat sur le bouton : état « Lancement… » puis « Lancée » pendant ~2 s, en mots et pas seulement en couleur (UX-DR14) ;
   - annulation selon D2 : toast « Bonne nuit lancée · Annuler » via `offerUndo` (Story 2.2) ;
   - double toucher pendant « Lancement… » : ignoré (un seul appel) ;
   - HA déconnecté ou entité `unavailable` / absente : bouton désactivé, avec « Indisponible » en mots.
5. **Carte « Automatisations ».** Colonne centrale, sous les scènes, prend le reste de la hauteur (`flex-1`). Chaque ligne : icône + nom + ligne secondaire (D3) + pastille **« Active » / « Suspendue »** d'au moins 44 px de haut, état en mots (UX-DR36). Au plus **N** lignes sur l'accueil, N mesuré pour tenir sans scroll (attendu : 3). En-tête « Tout voir › » qui ouvre `/automatisations`, toujours présent quand la carte l'est. Carte absente si aucune automatisation n'est configurée.
6. **Suspendre / réactiver** (FR-H3, AD-5, AD-11) :
   - la pastille appelle `automation.turn_off` / `turn_on` via `useOptimisticControl` et un nouveau `automationModel` (`control-model.ts`) ;
   - l'état passe tout de suite (optimiste), revient en arrière et affiche « Échec » si HA ne confirme pas dans le délai ;
   - pas de toast d'annulation : retoucher la pastille annule (D4) ;
   - HA déconnecté ou entité `unavailable` / absente : pastille désactivée, avec « Indisponible ».
7. **Page `/automatisations`** (UX-DR36, maquette « Page Scènes & automatisations ») :
   - `PageHeader` « Scènes & automatisations », retour à l'accueil ;
   - à gauche, **toutes** les automatisations : nom, phrase de description (config), ligne secondaire (D3), pastille Active / Suspendue (même composant et même modèle que l'accueil) ;
   - à droite, toutes les scènes, chacune avec ce qu'elle fait (phrase de la config), et touchables comme sur l'accueil ;
   - note fixe : « Suspendre une automatisation coupe ses déclenchements jusqu'à réactivation. Les créer et les modifier se fait dans Home Assistant. » ;
   - tient dans 1024×748 sans scroll avec la config de test la plus longue (mesuré en WebKit). Si la liste réelle dépasse, la page fait défiler **la carte**, jamais la page (règle des pages déjà livrées, à vérifier dans `AgendaDetail`).
   - Route absente du routeur si les deux listes sont vides.
8. **Colonne droite à 292 px** (D1) : en 3 colonnes, la colonne droite tient sans débordement, dans tous les états déjà couverts par le test de mise en page (Tesla en ligne, en charge, « Réveil de la voiture… », « Voiture injoignable », hors ligne, socket perdu ; Extérieur ; Maison). Aucun texte ne déborde de sa tuile (mesure par `Range`, pas `scrollWidth`). En 2 colonnes, rien ne change (AC 2).
9. **Hauteur de l'accueil en 3 colonnes.** Avec la config de test maximale (6 scènes aux noms les plus longs, N automatisations aux noms et lignes secondaires les plus longs, états les plus larges : « Lancement… », « Suspendue », « Indisponible »), les trois colonnes tiennent dans 1024×748 sans scroll, sans couper aucun contenu. Les marges de chaque colonne sont journalisées et consignées dans TD-9.
10. **Squelette de connexion (paie TD-12).** `ConnectingZones` imite le gabarit **réel**, 2 ou 3 colonnes selon la même règle que l'AC 2 (décidée par la config), avec des blocs aux hauteurs mesurées des cartes actuelles : Tesla, Extérieur, Maison dans sa nouvelle forme, scènes et automatisations. TD-12 passe à ✅.
11. **VoiceOver.** Chaque bouton de scène a un nom accessible « Lancer la scène Bonne nuit », avec son état s'il y en a un. Chaque pastille a un nom accessible « Mode vacances : suspendue. Réactiver » (ou « active. Suspendre »). La prise de résultat passe par un `role="status"` stable, présent dès le rendu, comme en 12.4.
12. **Docs.**
    - `docs/home-assistant.md` : nouvelle section « Scènes & automatisations » qui décrit comment remplir la config (Task 0), les services appelés, ce qui n'est jamais appelé, et l'absence de « prochaine exécution » dans HA.
    - `epics.md` : FR-H3 et UX-DR36 amendés selon D3 ; la story 13.3 ne dit plus « Bloquée par Task 0 », mais « livrée vide, Task 0 pour la remplir ».
    - `DESIGN.md` : la colonne droite à 292 px (D1).
    - `TECH_DEBT.md` : TD-9 (marges) et TD-12 (soldée).

## Tasks / Subtasks

- [ ] **Task 0 — Florian, hors repo (ne bloque pas le dev, bloque l'affichage réel)**
  - [ ] 0.1 Choisir les scènes (≤ 6 pour l'accueil, dans l'ordre voulu) et les automatisations à afficher. Relever leurs `entity_id` dans HA (Outils de développement → États, filtres `scene.`, `script.`, `automation.`).
  - [ ] 0.2 Pour chacune : un nom court en langage naturel, une icône parmi celles du code, une phrase « ce qu'elle fait ».
  - [ ] 0.3 Vérifier que chaque scène expose bien `attributes.entity_id` (nécessaire à l'annulation, D2). Une scène créée par une intégration, par exemple Hue, peut ne pas l'exposer : dans ce cas, pas d'annulation pour cette scène.
  - [ ] 0.4 Lancer une scène depuis le kiosque, puis « Annuler » : la maison revient-elle dans son état d'avant ? Chronométrer le temps de réponse.
  - [ ] 0.5 Sur l'iPad : l'accueil passe à 3 colonnes, rien ne déborde.

- [x] **Task 1 — Mesurer avant de recomposer (AC 8, 9, D1)**
  - [x] 1.1 Dans `HomeByDomain.layout.test.tsx`, ajouter une variante 3 colonnes avec une config de test injectée (mock de `scenesConfig` / `automationsConfig`). Journaliser les largeurs naturelles et les hauteurs de la colonne droite à 292 px, **avant** toute recomposition : confirmer ou infirmer les débordements annoncés (Tesla 362 à 397 px, tuiles Maison ~84 px).
  - [x] 1.2 Mesurer le centre à 344 px : hauteur de la carte Scènes (2×3 × 76 px + écarts + en-tête), puis le nombre N d'automatisations qui tiennent dessous.
  - [x] 1.3 Consigner les chiffres dans le Debug Log. **Si D1 ratifiée ne tient pas**, s'arrêter et revenir vers Florian avec les mesures (pas d'improvisation de mise en page).

- [x] **Task 2 — Config et gardes (AC 1)**
  - [x] 2.1 `mapping.ts` : types `SceneRef`, `AutomationRef`, listes `SCENES` et `AUTOMATIONS` **vides**, fonctions `scenesConfig()` et `automationsConfig()`, docstring qui renvoie à la Task 0 et à `docs/home-assistant.md`.
  - [x] 2.2 Ajouter leurs ids à `AUX_ENTITY_IDS` ; garde de domaine (`scene.` | `script.` pour une scène, `automation.` pour une automatisation).
  - [x] 2.3 Tests dans `mapping.test.ts` : listes vides par défaut ; garde de domaine rouge sur un `light.x` mis en scène ; ids malformés refusés.

- [x] **Task 3 — Modèles et hooks (AC 4, 6)**
  - [x] 3.1 `automationModel: ControlModel<"automation", "on" | "off">` dans `control-model.ts`. Délai : celui des domaines locaux (5 s), car une automatisation change d'état aussitôt dans HA. Tests de convergence et d'`apply`.
  - [x] 3.2 `useScene(ref)` (nouveau, `src/widgets/useScene.ts`) : état `idle | sending | done | unavailable`, un seul envoi à la fois, retour à `idle` ~2 s après `done` (minuteur nettoyé au démontage), annulation selon D2. La photo `scene.create` doit être **terminée avant** `scene.turn_on`. Voir le piège « ordre des appels » en Dev Notes.
  - [x] 3.3 Tests du hook : ordre des appels (photo, puis lancement), double toucher ignoré, `offerUndo` appelé avec le bon libellé, l'annulation appelle `scene.turn_on` sur la photo, script sans annulation, indisponible.

- [x] **Task 4 — Composants de la colonne centrale (AC 3, 5, 11)**
  - [x] 4.1 `SceneButton`, `ScenesCard` (`src/widgets/`) : grille 2 colonnes, ≤ 6, 76 px minimum.
  - [x] 4.2 `AutomationRow` (pastille comprise, partagée avec la page), `AutomationsCard` : ≤ N lignes, « Tout voir › » vers `/automatisations`.
  - [x] 4.3 Icônes au trait : réutiliser `SectionIcons.tsx` et les icônes existantes. Ajouter seulement celles qui manquent (soleil, lune, assiette, film, porte, maison, avion, étoile pour l'en-tête Scènes), en `currentColor`, jamais d'emoji (décision 7 du delta UX).
  - [x] 4.4 Tests : rendu, noms accessibles, états en mots, cartes absentes quand la config est vide.

- [x] **Task 5 — Accueil 3 colonnes et colonne droite (AC 2, 8, 9, D1)**
  - [x] 5.1 `HomeByDomain` : colonne centrale conditionnelle (config), `HOME_COLUMNS[2|3]`. Mettre à jour la docstring, qui dit aujourd'hui « ABSENT until 13.3 ».
  - [x] 5.2 Recomposer la colonne droite selon D1 ratifiée, **seulement en 3 colonnes** : la variante 2 colonnes reste identique (AC 2).
  - [x] 5.3 Test de mise en page : variante 3 colonnes dans tous les états Tesla, Extérieur et Maison déjà couverts, plus la config de test maximale. La variante 2 colonnes existante reste verte sans modification.

- [x] **Task 6 — Page `/automatisations` (AC 7)**
  - [x] 6.1 `src/pages/AutomationsDetail.tsx`, route `/automatisations` dans `App.tsx`, montée seulement si une liste n'est pas vide.
  - [x] 6.2 Tests unitaires, plus un test de mise en page WebKit (`AutomationsDetail.layout.test.tsx`) avec la config de test la plus longue.

- [x] **Task 7 — Squelette de connexion (AC 10)**
  - [x] 7.1 `ConnectingZones` : 2 ou 3 colonnes selon la config, avec des blocs aux hauteurs mesurées des cartes actuelles. Test qui vérifie le nombre de colonnes dans chaque cas.

- [x] **Task 8 — Docs et validation (AC 12)**
  - [x] 8.1 Docs listées en AC 12.
  - [x] 8.2 `npx prettier --check .`, `npm run typecheck`, `npm run lint`, `npm test`, `npx vitest run -c vitest.layout.config.ts --reporter=verbose`, `VITE_HA_TOKEN= npm run build`. Tous en exit 0, sorties consignées.
  - [x] 8.3 Mutations : casser exprès la bascule 2/3 colonnes, l'ordre photo puis lancement, le blocage du double toucher, l'inversion de la pastille et le plafond de 6 scènes. Chaque mutation doit faire échouer au moins un test.
  - [x] 8.4 Revue en contexte frais.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser

- **`HOME_COLUMNS`** (`src/pages/home-columns.ts`) : les deux gabarits existent déjà en classes littérales. Ne pas construire de classe à l'exécution : Tailwind ne génère pas les classes qu'il ne voit pas.
- **`SectionCard`** (`src/ui/SectionCard.tsx`) : en-tête, icône, `className`, plus `wrap` et `footer` (ajoutés en 12.1). L'en-tête « Automatisations · Tout voir › » peut passer par `wrap`, comme la carte Tesla le fait pour sa navigation.
- **`useOptimisticControl` + `ControlModel`** (`src/hakit/useOptimisticControl.ts`, `src/state/control-model.ts`) : il faut seulement un `automationModel`. Le hook gère pending (AD-11, une intention par entité), délai, échec et `returnNullIfNotFound`.
- **`offerUndo` / `buildUndo`** (`src/state/undo.ts`) et `UndoToast` : la docstring cite déjà « a scene apply » et « scenes 3.1 ». Exemples d'appel : `TurtleTile.tsx`, `BinTile.tsx`, `PlantTile.tsx`.
- **`useService(domain)`** de `@hakit/core` : déjà utilisé (`VacuumTile.tsx`, `useTeslaControls.ts`). `scene.create` est typé avec `scene_id`, `entities` et `snapshot_entities` (`node_modules/@hakit/core/dist/types/types/supported-services.d.ts`).
- **`PageHeader`** (`src/ui/PageHeader.tsx`) pour la page. Gabarit de page à 2 cartes : `TeslaDetail.tsx` et `CamerasDetail.tsx`.
- **Harnais de mise en page** : `src/test/kiosk-frame.tsx`, `src/test/kiosk-measure.ts`, et le patron de `HomeByDomain.layout.test.tsx` (marges par colonne, largeurs naturelles par `Range`).

### Forme de la config (proposition, à garder simple)

```ts
export type SceneIcon = "sun" | "moon" | "plate" | "film" | "door" | "home" | "star";
export interface SceneRef {
  readonly entityId: string;      // scene.* | script.*
  readonly label: string;         // « Bonne nuit » — langage naturel (UX-DR15)
  readonly icon: SceneIcon;
  readonly description: string;   // « Volets fermés · lumières éteintes · clim nuit » (page)
}
export interface AutomationRef {
  readonly entityId: string;      // automation.*
  readonly label: string;
  readonly icon: SceneIcon | "snow" | "camera" | "plane";
  readonly description: string;   // la phrase de la page
}
```

Les libellés viennent de la config, pas de `friendly_name`, car les noms HA sont souvent techniques. `friendly_name` ne sert qu'en secours si `label` est vide.

### Pièges identifiés

- **Ordre des appels pour l'annulation (D2).** Sans `returnResponse`, un service `@hakit` renvoie `void`, sans promesse. Et HA traite les messages WebSocket en parallèle. Envoyer `scene.create` puis `scene.turn_on` à la suite peut donc photographier l'état **après** la scène, et l'annulation ne ferait rien. Il faut **attendre** la fin de `scene.create` avant de lancer la scène. Piste : `useHass().helpers.callService` ou `connection.sendMessagePromise({ type: "call_service", … })`, qui renvoient une promesse résolue au résultat. À vérifier dans `@hakit/core` 6.0.2 avant d'écrire, et un test doit prouver l'ordre. `returnResponse: true` sur `scene.create` échoue côté HA, car ce service ne renvoie pas de réponse.
- **Photo de scène** : `scene_id` fixe et unique au kiosque, par exemple `kiosque_avant_scene`. `snapshot_entities` = `attributes.entity_id` de la scène lancée. La scène créée est temporaire et disparaît au redémarrage de HA : c'est voulu. Le type `@hakit` dit `string`, mais HA accepte une liste. Si `attributes.entity_id` est absent ou vide, pas d'annulation, et le toast dit seulement « Bonne nuit lancée ».
- **Scripts** : on ne peut pas photographier un script, il n'a pas de liste d'entités. Pas d'annulation, le retour visuel reste.
- **`automation.turn_off` arrête aussi les exécutions en cours** (`stop_actions: true` par défaut dans HA). Pour « Suspendre », c'est acceptable et c'est ce qu'attend un parent. Le noter dans la doc HA.
- **Aucune scène ni automatisation dans `ENTITIES`** : comme les caméras et la Tesla (AD-19c), elles restent hors de la liste générique, pour qu'aucun widget ne les ramasse par domaine.
- **`no-unlock.test.ts`** lit toutes les sources : ne pas écrire d'accès calculé `service[...]`, ni `.open`, ni le mot `unlock`, même dans du code sans rapport. Choisir le service par un `if`, pas par `entity.service[...]`.
- **Le 2 colonnes doit rester identique** : les tests de mise en page existants sont la preuve. Les modifier pour les faire passer serait une corruption de test (T0.3).
- **Mesures** : rectangles et `Range`, jamais `scrollHeight` / `scrollWidth`. Le `-mr-2` de la batterie de `TileHeader` déborde de 8 px exprès.
- **Classes Tailwind littérales uniquement**, y compris pour les variantes de la colonne droite.

### Conformité architecture

- **AD-4** : l'app appelle des services HA, rien de plus. La photo pour l'annulation est un service HA (`scene.create`), pas un état gardé côté client. Aucun horaire n'est calculé côté client (D3).
- **AD-5 / AD-11** : la pastille passe par la couche pending, une intention par entité. Une scène n'a pas d'état cible stable à faire converger, donc pas de `ControlModel` pour elle : son état d'envoi reste local au hook (AD-1, éphémère).
- **AD-7** : ids seulement dans `src/entities/`.
- **AD-6 / NFR4** : déconnecté, les boutons sont désactivés avec un état en mots, jamais d'écran blanc.
- **NFR6** : annulation des actions à fort impact (une scène), via le seul point d'entrée `offerUndo`.

### Décisions ratifiées par Florian (2026-11-29)

Réponse de Florian : « D1 - on suit la maquette | D2 - Ok | D3 - Pas de prochaine exécution | D4 - ok ».

**D1 — Colonne droite à 292 px : on suit la maquette v3** (en 3 colonnes seulement) :
- Tesla : la rangée clim passe sur deux lignes. D'abord − / consigne / +, puis le bouton « Lancer la clim à N° » sur toute la largeur.
- Maison : grille de 2 colonnes, tuiles **compactes** (nom + état, toucher → page), sans les boutons de l'aspirateur sur l'accueil. Ses commandes restent sur `/aspirateur`.
- Si la mesure de la Task 1 montre que la hauteur ne tient pas : retour vers Florian avec les chiffres.

**D2 — Annuler une scène : photo HA** (`scene.create` + `snapshot_entities`), **attendue** avant de lancer la scène. « Annuler » relance cette photo. Pas d'annulation pour un script ni pour une scène sans `attributes.entity_id`.

**D3 — Pas de « prochaine exécution ».** La ligne secondaire d'une automatisation est seulement « Dernière : … », tirée de `last_triggered` (« Jamais déclenchée » si absent). Pas de champ `schedule` dans la config, aucun horaire calculé (AD-4). FR-H3 et UX-DR36 sont amendés : « prochaine exécution » → « dernière exécution ». *Lecture de « Pas de prochaine exécution » = option 2 de la proposition ; à corriger si Florian voulait aucune ligne secondaire du tout.*

**D4 — Pas de toast d'annulation pour une suspension** : retoucher la pastille la réactive, l'état est écrit en mots.

### Project Structure Notes

- Nouveaux fichiers : `src/widgets/useScene.ts`, `SceneButton.tsx`, `ScenesCard.tsx`, `AutomationRow.tsx`, `AutomationsCard.tsx` (avec leurs tests), `src/pages/AutomationsDetail.tsx` (+ `.test.tsx`, `.layout.test.tsx`).
- Modifiés : `src/entities/mapping.ts` (+ test), `src/state/control-model.ts` (+ test), `src/pages/HomeByDomain.tsx` (+ tests), `src/widgets/TeslaCard.tsx` et les tuiles Maison selon D1, `src/App.tsx` (route + `ConnectingZones`), `src/ui/SectionIcons.tsx` (icônes manquantes), docs listées en AC 12.
- Nommage : cohérent avec `TeslaDetail` / `CamerasDetail` (pages) et `*Card` / `*Tile` (widgets).

### References

- `_bmad-output/planning-artifacts/epics.md` : Epic 13 (l. ~1241), Story 13.3, Story 3.1 (absorbée), FR-H2, FR-H3, UX-DR11, UX-DR36.
- `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/UX-DELTA-ACCUEIL-B.md` : décisions 7 et 9, section « Ouvert ».
- `…/inputs/mock-accueil-v3-et-details.html` : accueil v3 (colonne centrale, Tesla à 292 px), « Page Scènes & automatisations ».
- `_bmad-output/planning-artifacts/architecture/architecture-home-dashboard-2026-07-12/ARCHITECTURE-SPINE.md` : AD-4, AD-5, AD-11.
- `_bmad-output/implementation-artifacts/13-1-squelette-accueil-par-domaine.md` : D1 (2 colonnes tant que le centre est vide), `HOME_COLUMNS`.
- `_bmad-output/implementation-artifacts/12-2-preconditionner-la-voiture.md` : largeurs de la rangée clim (397 px).
- `_bmad-output/implementation-artifacts/12-1-tesla-coup-d-oeil-lecture.md` : largeurs naturelles de la carte Tesla.
- `TECH_DEBT.md` : TD-9, TD-12.

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), Claude Code, 2026-11-29.

### Debug Log References

**Task 1 — mesures WebKit avant recomposition** (config de test 6 scènes / 3 automatisations, colonne droite à 292 px, contenu actuel) :

- colonnes 312 / 344 / 292 px ; carte Tesla 224,5 px avec la rangée clim écrasée (« Dedans -12.5° » réduit à 0 px de large) ; Extérieur 132 ; Maison 249,5 (tuiles pleines à 124 px, « Aspirateur » et « Bureau » écrasés à 0 px) ; colonne droite +4 px de trop ;
- carte Scènes 312 px (2×3 boutons de 76 px) ; « Volets au coucher du soleil » coupé (180 px dans 157 px).
- Conclusion : D1 (maquette v3) estimée tenable à ~8 px → recomposition faite, puis remesure.

**Après recomposition (D1)** : Tesla 280,5 px, Extérieur 132, Maison 193,5 pour ~184 px de contenu. Marges finales : Ambiance 65 px, centre 11 px (« Lancement… » partout ; 35 px au repos), droite 5 px (18 px socket perdue). N = 3 automatisations confirmé (une 4ᵉ demande ~72 px).

**Défauts trouvés par les tests 3 colonnes, corrigés** :

- en-tête Tesla trop large de 10 px (« Portière ouverte +2 » + « Endormie · depuis HH:MM ») → « Endormie » sans l'heure en étroit, pastille hors ligne compacte ;
- « Démarrage de la charge » / « Branchée · pas de courant » : +23 px de haut → libellés courts en étroit (« Démarrage », « Sans courant », « Chargée », largeurs WebKit 161 / 176 / 113 px mesurées) ; « 499 km » encore coupé de 4 px à côté de « Sans courant » + prise → prise retirée pour cet état seulement ;
- noms d'automatisation de 22 caractères coupés derrière « Indisponible » (158 px dans 150) → limite 20 ;
- page : 6 scènes avec phrase dépassaient de 2 px, et l'état allongeait chaque scène → l'état remplace la phrase pendant qu'il s'affiche, écart de 8 px ; lignes d'une liste trop longue qui se tassaient → `shrink-0`.

**Mutations (Task 8.3)** : 17/17 tuées (dont 2 ajoutées après la revue : annulation de la photo précédente, garde de la route). Unitaires : bascule 2/3 ignorée ; centre décidé par les seules scènes ; lancement sans attendre la photo ; double toucher non bloqué ; pastille inversée ; 7 scènes ; 4 automatisations ; garde de longueur coupée ; garde de domaine coupée ; annulation offerte sans photo ; Tesla non rétrécie en 3 colonnes ; état clim étroit tronqué. WebKit : tuiles Maison non compactes (6 échecs), clim étroite sur une ligne (6 échecs), libellés de charge courts coupés (2 échecs).

**Revue en contexte frais (Task 8.4, 2026-11-29)** — aucun P0 / P1 ; verdict PASS pour les 12 AC. Traité :

- **P2-1 corrigé** : une seule scène photo est partagée par tous les lancements, alors que les toasts d'annulation coexistent. Un ancien « Annuler » aurait donc remis la photo d'un lancement plus récent. Désormais, une nouvelle photo retire aussitôt l'offre précédente. Test ajouté, mutation tuée.
- P3-1 : `snapshotIds` en `useMemo`, `eslint-disable` retiré.
- P3-3 : test d'une scène jamais activée (`unknown`) restée disponible.
- P3-5 : `App.routes.test.tsx` vérifie la route absente ou montée selon la config.
- P3-6 et P3-7 : la doc de la Task 0 dit de retirer le test « ships EMPTY », et que la limite compte des caractères, pas une largeur.
- P3-8 vérifié : une mauvaise entrée dans `SCENES` fait échouer toute suite qui importe la config (« wrong domain »).
- P3-4 : la lumière compacte s'allume ou s'éteint, alors que D1 disait « toucher → page ». Faute de `/lumieres` (13.4), cet écart est remonté à Florian.

### Completion Notes List

- **Config vide, comme décidé** : `SCENES` et `AUTOMATIONS` sont vides ; l'accueil reste au pixel près en 2 colonnes (les 9 tests de mise en page 2 colonnes passent sans changement d'assertion ; seuls deux sélecteurs de colonne sont devenus « la dernière colonne », avec un paramètre `cols = 2` par défaut). Les 3 colonnes ne sont visibles qu'après la Task 0.
- **Garde de config** (`assertScenesConfig`, au démarrage en dev et sous `npm test`) : domaine (`scene.` / `script.` ; `automation.`) **et longueur des noms** (scène ≤ 20, automatisation ≤ 20), longueurs mesurées dans WebKit. Contrôle descendu au niveau « script qui refuse » plutôt qu'une consigne dans la doc.
- **D2** : `scene.create` puis `scene.turn_on` via `connection.sendMessagePromise` (les services `@hakit` renvoient `void`) ; le lancement attend la photo. Photo ratée → la scène se lance quand même, sans toast d'annulation. Script ou scène sans `attributes.entity_id` → pas d'annulation. Pas de toast sans annulation possible (le bouton dit « Lancée »).
- **D3** : seulement « Dernière : 08:05 / hier 23:41 / 12 nov. » ou « Jamais déclenchée ». J'ai lu « Pas de prochaine exécution » comme l'option 2 ; à corriger si Florian ne voulait aucune ligne secondaire.
- **D1, écarts assumés par rapport à la maquette** : la batterie de l'aspirateur n'est pas sur la tuile compacte (pas la place à 124 px ; elle reste sur `/aspirateur`) ; la lumière compacte s'allume / s'éteint d'un toucher, faute de page `/lumieres` (13.4) : **en 3 colonnes, l'intensité et la température ne sont plus sur l'accueil** jusqu'à la 13.4.
- **Constat hors périmètre** (non corrigé, Rule 6) : dans la colonne Ambiance, « Gaspard » est tronqué (57 px de texte dans 52 px) quand sa pastille batterie est affichée en direct. Présent aussi en 2 colonnes (même largeur de 312 px) ; le test de largeur des lignes de pièce ne vérifie pas les textes en `truncate`. À proposer comme suite à la 13.2.
- **Non vérifié** : iPad réel (iPadOS 16.6, SF Pro) — Task 0.5 ; comportement réel de `scene.create` + annulation sur la maison (Task 0.4) ; scènes d'intégration sans `entity_id`.

### File List

- Nouveaux : `src/App.routes.test.tsx`, `src/widgets/useScene.ts` (+ `.test.tsx`), `src/widgets/SceneButton.tsx`, `src/widgets/ScenesCard.tsx`, `src/widgets/AutomationRow.tsx`, `src/widgets/AutomationsCard.tsx`, `src/widgets/CentreColumn.test.tsx`, `src/widgets/centre-column.ts`, `src/widgets/automation-format.ts` (+ `.test.ts`), `src/ui/CompactTile.tsx`, `src/ui/ConnectingZones.tsx` (+ `.test.tsx`), `src/pages/AutomationsDetail.tsx` (+ `.test.tsx`, `.layout.test.tsx`).
- Modifiés : `src/entities/mapping.ts` (+ test), `src/state/control-model.ts` (+ test), `src/pages/HomeByDomain.tsx` (+ `.test.tsx`, `.layout.test.tsx`), `src/widgets/TeslaCard.tsx` (+ test), `src/widgets/tesla-format.ts` (+ test), `src/widgets/VacuumTile.tsx` (+ test), `src/widgets/LightTile.tsx` (+ test), `src/ui/SectionIcons.tsx`, `src/App.tsx`.
- Docs : `docs/home-assistant.md`, `_bmad-output/planning-artifacts/epics.md`, `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md`, `TECH_DEBT.md`, `_bmad-output/implementation-artifacts/sprint-status.yaml`.

## Change Log

- 2026-11-29 — Story contextualisée (create-story). Livrée avec une config vide, sur décision de Florian ; D1 à D4 à ratifier.
- 2026-11-29 — D1 à D4 ratifiées par Florian (maquette v3 ; photo HA ; « Dernière : … » seulement ; pas de toast pour une suspension).
- 2026-11-29 — dev-story : config, modèles, colonne centrale, accueil 3 colonnes (D1), page `/automatisations`, squelette (TD-12 soldée), docs ; mutations 15/15.
- 2026-11-29 — revue en contexte frais : P2-1 (photo partagée) corrigé, P3 traités ; statut review.
- 2026-11-29 — Florian valide l'interprétation de D3, la tuile lumière qui bascule et la correction du bug préexistant : dans Ambiance, le nom de la pièce était coupé à côté de la batterie (« Gaspard » 57 px dans 52 px ; « Parents » coupé aussi à 100 %). La batterie passe en 3e ligne de `RoomRow`, à côté de l'humidité. Le test WebKit vérifie désormais que le nom est entier, avec des batteries à 100 %.
