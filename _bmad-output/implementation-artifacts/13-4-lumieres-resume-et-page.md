---
baseline_commit: a1ed828418f3d09eea2bb6c8710a4c826e0d9871
---

# Story 13.4: Lumières — tuile de résumé et page `/lumieres`

Status: review

<!-- Contextualisée le 2026-11-30 (create-story), juste après 13.3 (commits a265c82 + a1ed828).
     Florian a choisi le 2026-11-30 de faire la story « avec le Bureau seul » : comme la 13.3,
     tout se construit depuis une config qui grandira quand il ajoutera ses `light.*` (Task 0).
     Reprend la partie « master » de la 2.3, jamais construite (bloquée tant qu'il n'y avait
     qu'une lumière). D1 à D4 ratifiées par Florian le 2026-11-30. -->

## Story

As a Florian ou un enfant,
I want éteindre toute la maison d'un toucher depuis l'accueil, et régler chaque lumière sur une page dédiée,
so that le geste le plus fréquent (« tout éteindre ») reste à un toucher et le détail à deux.

## Contexte & valeur

Aujourd'hui, l'accueil montre **la** lumière mappée (`light.bureau_elgato`, « Bureau ») dans la carte Maison de la colonne droite :

- en 2 colonnes, la tuile complète `LightTile` (en-tête qui bascule, 5 paliers d'intensité, 3 préréglages de température) ;
- en 3 colonnes (13.3, D1), une `CompactTile` qui bascule d'un toucher. Les réglages ont quitté l'accueil en attendant `/lumieres` : écart accepté par Florian le 2026-11-29.

La 13.4 remplace ces deux formes par une **tuile de résumé** (UX-DR35 : « N allumées » + **un** bouton « Tout éteindre », le reste de la tuile ouvre la page), et crée la page `/lumieres` qui porte allumer/éteindre, paliers et teintes, par étage.

**Une seule lumière existe dans HA.** La 2.3 avait renoncé au master « Toutes les lumières » pour cette raison (« un master sur une seule lumière = UX factice »). Florian a tranché le 2026-11-30 : on construit quand même, depuis la config. Avec le Bureau seul, « Tout éteindre » éteint le Bureau et la page montre une carte. Ajouter des lumières dans la config fait grandir la tuile et la page sans autre code.

**La place manque sur l'accueil** : c'est la décision D1.

| Mesure WebKit (TD-9, 2026-11-29) | Valeur |
|---|---|
| Marge sous la colonne gauche (Ambiance), 2 et 3 colonnes | **65 px** |
| Marge sous la colonne droite, 3 colonnes | **5 px** (Maison 193,5 px pour ~184 px de contenu) |
| Marge sous la colonne droite, 2 colonnes | 8 px |
| Tuile de résumé de la maquette v3 (titre + compte + bouton 44 px, padding 8) | ~110 px de haut estimés |

La maquette v3 place la tuile **sous la carte Ambiance, dans la colonne gauche**, à côté d'une future tuile Volets (13.5), chacune à ~151 px de large (`mock-accueil-v3-et-details.html:148, 168-171`, décision 9 du delta UX, D2 de la 13.1). Il y manque ~60 px (65 px de marge pour ~110 px de tuile + 14 px d'écart). La colonne droite n'a que 5 px : la tuile ne peut y entrer qu'**à la place** de la tuile actuelle, à hauteur égale (TD-9 le note déjà).

## Contrat d'interface HA ↔ app

| Geste | Service appelé | Lu dans l'état HA |
|---|---|---|
| Tout éteindre (tuile, en-tête de page) | `light.turn_off` sur les lumières **allumées** de la config | `state` de chaque `light.*` configurée |
| Éteindre l'étage (D3) | `light.turn_off` sur les lumières allumées de l'étage | idem |
| Annuler (toast) | `light.turn_on` sur les lumières que l'action a éteintes | — |
| Grand bouton d'une carte | `light.turn_on` / `light.turn_off` (`lightModel`, jamais `toggle`) | `state` |
| Paliers, teintes | `light.turn_on` + `brightness_pct` / `color_temp_kelvin` (`useLight`, inchangé) | `brightness`, `color_temp_kelvin`, `min/max_color_temp_kelvin`, `supported_color_modes` |

- `light.toggle` : jamais pour une action groupée. Une cible explicite (`on` / `off`) seule converge de façon déterministe (2.3).
- L'annulation rallume, sans repasser l'intensité : HA rallume une lampe à sa dernière intensité. C'est suffisant pour une annulation de 7 s.
- Aucune scène HA, aucun `scene.create` pour cette annulation. La photo reste côté client, éphémère (~7 s), et se rejoue par la couche pending (2.3, Dev Notes « Undo »). C'est différent de la 13.3, où une scène touche des entités que l'app ne connaît pas.

## Acceptance Criteria

1. **Config des lumières.** Chaque lumière de `LIGHTS` (`mapping.ts`) porte en plus `floor` (`"rdc" | "etage1"`) et `kid` (cible 56 px). Le Bureau reste la seule entrée, au RDC, `kid: false`. Aucun id inventé. Un test vérifie que chaque lumière a un étage et que ses ids sont bien formés (garde existante). Le `room: "salon"` de convenance du Bureau ne sert plus au placement : l'étage vient de `floor` (D2).
2. **Tuile de résumé sur l'accueil** (UX-DR35, D1 ratifiée : maquette), **dans la colonne gauche, sous la carte Ambiance**, en 2 comme en 3 colonnes. La `LightTile` (2 colonnes) et la `CompactTile` lumière (3 colonnes) quittent la carte Maison :
   - la rangée sous l'Ambiance est une grille de 2 colonnes (Lumières, puis Volets en 13.5). Tant que la tuile Volets n'existe pas, la tuile Lumières prend **toute la largeur** (312 px), sous une forme en ligne : « Lumières › » et le compte à gauche, « Tout éteindre » à droite (décision dérivée, voir D1) ;
   - accent ambre du domaine, icône ampoule au trait, « Lumières › » ;
   - le compte en mots, calculé sur l'état **affiché** (pending compris) : « 1 allumée », « 2 allumées », « Tout est éteint » (D4) ;
   - **un** bouton « Tout éteindre » d'au moins **48 px** de haut (plancher `target-min`, la maquette dit 44) ;
   - le reste de la tuile ouvre `/lumieres` (un seul bouton de navigation, nom VoiceOver « Lumières : 1 allumée. Ouvrir la page ») ;
   - rien d'allumé : bouton désactivé, toujours visible (pas de saut de mise en page) ;
   - socket perdu ou toutes les lumières `unavailable` : tuile en pointillés, « Hors ligne », bouton désactivé, la page reste ouvrable (AD-6) ;
   - aucune lumière configurée : pas de tuile (cas théorique, le Bureau existe).
3. **Tout éteindre** (FR-H4, NFR6, AD-5, AD-11) :
   - photo de l'état **confirmé** de chaque lumière avant l'action ;
   - pour chaque lumière allumée : intention `off` écrite dans le pending store (`lightModel.timeoutMs`), puis **un** appel `light.turn_off` dont la cible est la liste de ces lumières ;
   - l'affichage passe tout de suite (tuile et cartes de la page) ;
   - toast « Lumières éteintes · Annuler » via `offerUndo`, même avec une seule lumière ;
   - Annuler : intention `on` + `light.turn_on` pour chaque lumière que l'action a éteinte, et seulement celles-là ;
   - la closure d'annulation résout la connexion **au moment du toucher** (pas d'objet `useEntity` capturé : le toast vit au-dessus de la porte de connexion, piège n° 2 de la 2.3) ;
   - une lumière qui ne converge pas dans le délai revient à son état confirmé et sa carte affiche « Échec » (comportement de `useOptimisticControl` sur une intention partagée).
4. **Page `/lumieres`** (UX-DR35, maquette v3 « Page Lumières ») :
   - `PageHeader` « Lumières » avec retour à l'accueil, le compte « N allumées » et un bouton « Tout éteindre » (même action que la tuile, même toast) ;
   - une rangée par étage, **RDC puis Étage** (ordre de la maquette), libellé « Rez-de-chaussée » / « Étage » ; grille de **4 colonnes** ;
   - **seules les lumières configurées** ont une carte ; un étage sans lumière n'a pas de rangée (D2). Avec la config livrée : une rangée RDC, une carte Bureau ;
   - carte : nom ; état en mots à droite (« Allumée · 75 % », « Allumée », « Éteinte », « Échec », « Hors ligne ») ; **grand bouton** « Éteindre » / « Allumer » de **56 px** minimum (64 px pour une lumière `kid`) ; allumée : fond ambre et halo (`.lamp-on` de la maquette) ;
   - paliers d'intensité **seulement si** `supported_color_modes` le permet ; teintes « Chaude / Neutre / Froide » **seulement si** `color_temp` est supporté ; boutons de 48 px (56 px pour une lumière `kid`) ; désactivés et atténués quand la lumière est éteinte ;
   - lumière `unavailable` : carte en pointillés, « Hors ligne », aucun contrôle actif ;
   - note de bas de page fixe : « Les paliers et les teintes n'apparaissent que si la lampe les supporte. » ;
   - tient dans 1024×748 sans scroll (mesure WebKit) avec la config de test maximale (7 lumières, 4 au RDC et 3 à l'étage, toutes réglables, deux `kid`) ;
   - route toujours montée (il y a au moins une lumière).
5. **Commande d'étage** (D3) : sur un étage qui a **au moins 2 lumières**, la 4ᵉ case de sa rangée est « Tout l'étage » avec un bouton « Éteindre l'étage » (même mécanique que l'AC 3, toast « Étage éteint · Annuler »). Un étage qui a déjà 4 lumières ne reçoit pas de 5ᵉ case : le test de mise en page doit le prouver, ou la règle est revue avec Florian. Pas de « Veilleuse 10 % ».
6. **Accueil sans régression de hauteur** (AC de la 13.3, TD-9). L'Ambiance cède la hauteur qu'il faut à la tuile (D1), par les seuls leviers listés en Task 1, sans retirer d'information d'une ligne de pièce. La carte Maison passe à 2 tuiles (aspirateur, arrosage) en grille de 2 colonnes, en 2 comme en 3 colonnes. En 2 et en 3 colonnes, dans tous les états déjà couverts par `HomeByDomain.layout.test.tsx` (Tesla, pièces hors ligne, socket perdu…), les colonnes tiennent, aucun texte n'est coupé (mesure par `Range`). Les marges sont journalisées et consignées dans TD-9. Les assertions existantes ne changent pas. Seuls les sélecteurs qui désignent la tuile lumière peuvent changer, et la raison est notée.
7. **Squelette de connexion** : `ConnectingZones` montre le bloc de la tuile de résumé à la place de celui de la lumière (fin de l'élément différé « codé en dur à 1 lumière », `deferred-work.md:85`).
8. **VoiceOver** : le bouton « Tout éteindre » a pour nom « Éteindre toutes les lumières » ; chaque grand bouton de carte a pour nom « Éteindre Bureau » / « Allumer Bureau » ; le résultat d'une action groupée est annoncé par un `role="status"` stable, présent dès le rendu (patron de la 12.4 et de la 13.3).
9. **Docs** :
   - `docs/home-assistant.md` : section « Lumières (Story 13.4) » : comment ajouter une lumière (id, nom, étage, `kid`), services appelés et jamais appelés, rallumage sans intensité à l'annulation ;
   - `epics.md` : story 13.4 « livrée avec le Bureau seul, Task 0 pour compléter », FR-H4 et UX-DR35 amendés selon D1 à D4 ;
   - `DESIGN.md` : tuile de résumé sous l'Ambiance, forme en ligne tant qu'elle est seule, Maison à 2 tuiles (D1) ;
   - `TECH_DEBT.md` : TD-9 (marges, leviers utilisés) ; la tuile Volets de la 13.5 devra trouver ~45 px de plus (D1).

## Tasks / Subtasks

- [ ] **Task 0 — Florian, hors repo (ne bloque pas le dev)**
  - [ ] 0.1 Relever les `light.*` réelles de chaque pièce (HA → Outils de développement → États, filtre `light.`), avec pour chacune son étage et ses `supported_color_modes`.
  - [ ] 0.2 Les ajouter à `LIGHTS` (`src/entities/mapping.ts`) : nom court, `floor`, `kid` pour Gaspard et Nathan. La marche à suivre est dans `docs/home-assistant.md`.
  - [ ] 0.3 Sur l'iPad : « Tout éteindre » puis « Annuler » rallume bien ce qui était allumé, et seulement cela. Chronométrer le retour.

- [x] **Task 1 — Mesurer avant de placer (AC 2, 6, D1)**
  - [x] 1.1 Dans `HomeByDomain.layout.test.tsx`, rendre la tuile de résumé sous l'Ambiance, en 2 et en 3 colonnes, avec son contenu le plus large (« 7 allumées », socket perdu, pièces hors ligne). Journaliser la hauteur de la tuile et les marges de chaque colonne.
  - [x] 1.2 Leviers autorisés pour faire de la place, **dans cet ordre**, en s'arrêtant au premier qui suffit : (1) la forme en ligne pleine largeur de la tuile (une rangée de ~64 px) ; (2) l'écart entre la carte Ambiance et la tuile (`gap-tile-gap` au lieu de `gap-grid-gap`) ; (3) la hauteur des lignes de pièce, de 76 à 72 px (le contenu fait 64 px : 22 + 22 + 16 + 2 × 2 d'écart). Chaque levier utilisé est noté dans le Debug Log avec la marge obtenue.
  - [x] 1.3 **Si ces trois leviers ne suffisent pas** : s'arrêter et revenir vers Florian avec les chiffres, sans improviser de mise en page (règle de la 13.3).

- [x] **Task 2 — Config (AC 1)**
  - [x] 2.1 `EntityEntry` (ou un type `LightRef` dédié, voir Dev Notes) : `floor`, `kid` pour les lumières. Le Bureau : `floor: "rdc"`, `kid: false`.
  - [x] 2.2 Helpers `lightsOnFloor(floor)` et l'ordre d'affichage des étages de la page (`["rdc", "etage1"]`, l'inverse de `FLOOR_ORDER` de l'accueil : le nommer pour éviter la confusion).
  - [x] 2.3 Tests dans `mapping.test.ts`.

- [x] **Task 3 — Action groupée (AC 3, 5)**
  - [x] 3.1 `useLightsGroup(entries)` (nouveau, `src/widgets/useLightsGroup.ts`) : lit l'état affiché de chaque lumière (état confirmé via `useHass((s) => s.entities)`, recouvert par l'intention du pending store), expose `{ litCount, allStale, turnOff() }`.
  - [x] 3.2 `turnOff()` : photo → intentions `off` dans le pending store → un `call_service light.turn_off` avec `target.entity_id` = liste → `offerUndo` dont la closure fait `setPending(id, "on")` + `light.turn_on` sur la liste, en lisant la connexion **au moment du toucher** (`useHass.getState()` ou équivalent, vérifié dans `@hakit/core` 6.0.2).
  - [x] 3.3 Tests du hook : seules les lumières allumées sont visées, une seule commande, intentions posées avant l'appel, libellé du toast, l'annulation ne rallume que les lumières éteintes par l'action, lumière `unavailable` ignorée, rien à faire si tout est éteint, socket perdu → aucun appel.

- [x] **Task 4 — Tuile de résumé (AC 2, 8)**
  - [x] 4.1 `LightsSummaryTile` (`src/widgets/`), dans la forme retenue en D1.
  - [x] 4.2 `HomeByDomain` : la tuile sous l'Ambiance, dans une rangée en grille de 2 colonnes prête pour la 13.5 ; `LightTile` et la `CompactTile` lumière quittent Maison, qui passe à une grille de 2 colonnes (aspirateur, arrosage). Mettre à jour la docstring, qui annonce aujourd'hui « 13.4 brings the summary tile + `/lumieres` ».
  - [x] 4.3 Tests unitaires : compte en mots (0, 1, N), bouton désactivé à 0, hors ligne, navigation, noms accessibles. Mettre à jour `HomeByDomain.test.tsx` (aujourd'hui « every mapped light » en tuiles).

- [x] **Task 5 — Page `/lumieres` (AC 4, 5, 8)**
  - [x] 5.1 `LightCard` (`src/widgets/`), sur `useLight` : grand bouton, paliers et teintes selon les capacités, variante `kid`.
  - [x] 5.2 `src/pages/LightsDetail.tsx`, route `/lumieres` dans `App.tsx`.
  - [x] 5.3 Tests unitaires, plus `LightsDetail.layout.test.tsx` (WebKit) avec la config de test maximale de l'AC 4.
  - [x] 5.4 Décider du sort de `LightTile` : s'il n'a plus aucun appelant, le supprimer avec ses tests propres (sa forme `compact` comprise), et garder les tests de comportement utiles en les portant sur `LightCard`.

- [x] **Task 6 — Squelette (AC 7)** : `ConnectingZones` et son test.

- [x] **Task 7 — Docs et validation (AC 9)**
  - [x] 7.1 Docs listées en AC 9.
  - [x] 7.2 `npx prettier --check .`, `npm run typecheck`, `npm run lint`, `npm test`, `npx vitest run -c vitest.layout.config.ts --reporter=verbose`, `VITE_HA_TOKEN= npm run build`. Tous en exit 0, sorties consignées.
  - [x] 7.3 Mutations : viser aussi les lumières éteintes, oublier l'intention pending, rallumer à l'annulation une lumière qui était déjà éteinte, afficher les paliers sur une lampe `onoff`, retirer la variante `kid`, montrer la case d'étage avec une seule lumière. Chaque mutation doit faire échouer au moins un test.
  - [x] 7.4 Revue en contexte frais.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser

- **`useLight(entry)`** (`src/widgets/useLight.ts`) : on/off par `useOptimisticControl` + `lightModel`, intensité et température par `useOptimisticAttr` (anti-rebond 400 ms), capacités lues dans `supported_color_modes`, préréglages chaude / neutre / froide bornés par `min/max_color_temp_kelvin`. La `LightCard` s'appuie dessus, sans nouvelle logique de commande.
- **`lightModel`** (`src/state/control-model.ts`) : `timeoutMs: 5000`, pas d'état de transition, `turnOn` / `turnOff` (jamais `toggle`).
- **Couche pending** (`src/state/pending.ts`) : `usePendingStore.getState().setPending(id, target, timeoutMs)` en dehors de React. `useOptimisticControl` lit **toute** intention de son entité, pas seulement les siennes : une carte affiche donc tout de suite l'intention posée par « Tout éteindre », et c'est son minuteur qui pose « Échec » si HA ne suit pas. C'est ce qui règle l'élément différé n° 1 de la 2.3 (`failed` divergent) sans nouveau code : à vérifier par un test.
- **`offerUndo` / `buildUndo`** (`src/state/undo.ts`) : `buildUndo(snapshots, reapply)` existe depuis la 2.2 et n'a encore aucun appelant en production. C'est l'occasion prévue. `EntitySnapshot = { entityId, priorState }`.
- **Appel de service sur une liste** : la 13.3 passe par `connection.sendMessagePromise({ type: "call_service", domain, service, target })` (`src/widgets/useScene.ts`). Même voie ici, avec `target: { entity_id: [...] }`. Pas besoin d'attendre le résultat pour l'optimiste, mais attraper le rejet (`console.warn`, comme `useScene`).
- **`SectionCard`**, **`PageHeader`**, **`CompactTile`** (`src/ui/`), et le gabarit de page de `AutomationsDetail.tsx` (grille, note fixe, garde de config).
- **Harnais de mise en page** : `src/test/kiosk-frame.tsx`, `src/test/kiosk-measure.ts`, le patron de `HomeByDomain.layout.test.tsx` et son helper `cutText` (`Range`, jamais `scrollWidth`).

### Forme de la config (proposition)

Deux voies, au choix du dev, à justifier dans le Debug Log :

- ajouter `floor?` et `kid?` à `EntityEntry`, renseignés pour les lumières, plus un test qui l'exige pour toute entrée `domain: "light"` ;
- ou sortir les lumières de `ENTITIES` vers un `LightRef { entityId, label, floor, kid }` dédié, comme `SceneRef` en 13.3.

Contrainte : `RoomId` ne connaît que 4 pièces (salon, parents, gaspard, nathan). Le Bureau, la cuisine et la salle à manger n'y sont pas. **Ne pas étendre `RoomId`** : tout ce qui itère sur les pièces (Ambiance, capteurs, batteries) recevrait des pièces sans capteur.

### Pièges identifiés

- **Lire N états dans un hook** : on ne peut pas appeler `useEntity` dans une boucle si la liste peut changer. Elle est statique (config), mais `useHass((s) => s.entities)` plus une sélection stable est plus sûr. Attention aux re-rendus : chaque mise à jour d'entité HA rend un nouvel objet `entities`. Sélectionner seulement les états des lumières configurées, sous une forme comparable (chaîne `id:état` jointe, ou `useShallow`).
- **Le compte doit inclure l'intention en cours**, sinon la tuile dit encore « 1 allumée » pendant les ~300 ms d'attente de HA après « Tout éteindre ».
- **La closure d'annulation** est appelée par `UndoToast`, monté **au-dessus** de la porte de connexion : ne pas capturer `connection` au moment de l'offre. La lire au moment du toucher, et ne rien faire si le socket est perdu (le toast disparaîtra).
- **Paliers** (D4) : 4 paliers, 25 / 50 / 75 / 100 % (la 2.4 en avait 5, 20…100). `BRIGHTNESS_STEPS` est l'unique source, à modifier là ; mettre à jour les tests qui citent 20 ou 40 %.
- **Taille des enfants** : la maquette met 64 px au grand bouton et 56 px aux paliers des cartes Gaspard / Nathan, mais laisse les teintes à 48 px. Appliquer 56 px aux teintes aussi : NFR2 vaut pour tout contrôle d'une carte enfant.
- **`no-unlock.test.ts`** lit toutes les sources : pas de `.open`, pas d'accès calculé `service[...]`.
- **Classes Tailwind littérales uniquement** (variante `kid` comprise).
- **Le 2 colonnes et le 3 colonnes de la 13.3 restent la référence** : modifier une assertion de mise en page existante pour la faire passer serait une corruption de test (T0.3).

### Conformité architecture

- **AD-4** : l'app appelle `light.turn_on` / `light.turn_off`, rien d'autre. Pas de groupe HA créé, pas de scène.
- **AD-5 / AD-11** : chaque lumière garde **une** intention dans la couche pending, quel que soit le widget qui l'a posée (tuile, en-tête, carte, annulation).
- **AD-6** : socket perdu ou lumière `unavailable` → contrôle désactivé, état en mots, jamais d'écran blanc.
- **AD-7** : ids seulement dans `src/entities/`.
- **NFR2** : 56 px minimum pour Gaspard et Nathan. **NFR6** : annulation de l'action groupée, par `offerUndo` seulement.

### Décisions ratifiées par Florian (2026-11-30)

Réponse de Florian : « D1 - Suivre la maquette | D2 - OUi | D3 - Ok | D4 - 4 paliers ».

**D1 — La tuile suit la maquette : colonne gauche, sous l'Ambiance.** Mesure de départ : 65 px de marge, pour une tuile verticale de ~110 px + 14 px d'écart. Décisions dérivées pour que la maquette tienne :

- la rangée sous l'Ambiance est une grille de 2 colonnes, Lumières puis Volets (13.5) ;
- **tant que Volets n'existe pas, Lumières prend toute la largeur, en ligne** (~64 px) : c'est la même tuile, étalée sur la place libre, plutôt qu'une demi-tuile à côté d'un trou ;
- l'Ambiance cède le reste par les leviers de la Task 1.2, dans l'ordre ; au-delà, retour vers Florian avec les chiffres ;
- la carte Maison perd la lumière (comme dans la maquette, qui n'y montre que l'aspirateur) et passe à 2 tuiles.

À noter pour la 13.5 : quand la tuile Volets arrivera, les deux tuiles passeront à ~151 px de large chacune, sous la forme verticale de la maquette (~110 px). Il faudra alors trouver ~45 px de plus. Ce sera la décision de place de la 13.5, consignée dans TD-9.

**D2 — La page ne montre que les lumières configurées**, groupées par étage (RDC puis Étage), sans case vide. Avec le Bureau seul : une rangée, une carte.

**D3 — « Éteindre l'étage »** seulement sur un étage qui a au moins 2 lumières, dans la 4ᵉ case de sa rangée. Pas de « Veilleuse 10 % ». Pas d'autre commande « toute la maison » que « Tout éteindre » dans l'en-tête de la page.

**D4 — Paliers et compte.** Florian a répondu « 4 paliers » : la page suit la maquette, **25 / 50 / 75 / 100 %** (`BRIGHTNESS_STEPS`, qui passe de 5 à 4 valeurs). Le reste de la proposition D4 n'a pas été contesté et s'applique : « 1 allumée », « N allumées », « Tout est éteint » ; bouton visible et désactivé à 0 ; toast « Lumières éteintes · Annuler » même avec une seule lumière ; l'annulation ne rallume que ce que l'action a éteint. _Lecture de la réponse à confirmer si Florian voulait autre chose pour le compte ou l'annulation._

### Project Structure Notes

- Nouveaux : `src/widgets/useLightsGroup.ts`, `LightsSummaryTile.tsx`, `LightCard.tsx` (+ tests), `src/pages/LightsDetail.tsx` (+ `.test.tsx`, `.layout.test.tsx`).
- Modifiés : `src/entities/mapping.ts` (+ test), `src/widgets/useLight.ts` (`BRIGHTNESS_STEPS`), `src/pages/HomeByDomain.tsx` (+ tests, dont la mise en page), `src/widgets/RoomRow.tsx` si le levier 3 de la Task 1.2 sert, `src/ui/ConnectingZones.tsx` (+ test), `src/App.tsx` (route), docs de l'AC 9.
- Probablement supprimés : `src/widgets/LightTile.tsx` et `LightTile.test.tsx`, s'ils n'ont plus d'appelant (Task 5.4).
- Nommage cohérent avec `AutomationsDetail` / `TeslaDetail` (pages) et `*Card` / `*Tile` (widgets).

### Intelligence des stories précédentes

- **13.3** : config livrée vide puis remplie par Florian ; garde de config qui fait échouer les tests et le dev ; `role="status"` stable ; mesures en `Range` ; listes qui défilent dans leur carte, jamais la page ; le harnais WebKit a trouvé 4 défauts invisibles en jsdom (textes coupés, lignes qui se tassent). Mutations 17/17.
- **Correctif a1ed828** : un nom coupé à côté d'une pastille ne se voit qu'avec le contenu le plus large (batterie à 100 %). Mesurer la tuile avec « 7 allumées » et les noms les plus longs.
- **2.3** : la commande de groupe et ses deux pièges (`failed` divergent, closure périmée), écrits pour ce moment-ci.
- **Git** : `a265c82` (13.3) et `a1ed828` (fix Ambiance) sont les derniers commits. Commits en Conventional Commits français, avec un corps qui donne le pourquoi et le quoi.

### References

- `_bmad-output/planning-artifacts/epics.md` : FR-H4 (l. 598), UX-DR35 (l. 649), UX-DR11 (l. 78), Epic 13 D1/D2 (l. 1257), Story 13.4 (l. 1297), Stories 2.3 / 2.4 (l. 261-286).
- `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/UX-DELTA-ACCUEIL-B.md` : décision 9 (l. 26), liste des 7 pièces supposée (l. 25), capacités matérielles ouvertes (l. 33).
- `…/inputs/mock-accueil-v3-et-details.html` : tuiles de résumé sous l'Ambiance (l. 148, 168-171), page Lumières (l. 216-238).
- `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md` : target-min-kid 56 px (l. 94), tuile de résumé (l. 238), colonne de 292 px (l. 185), Maison (l. 212).
- `_bmad-output/implementation-artifacts/2-3-eclairage-allumer-eteindre-piece-groupe.md` : commande de groupe, undo, éléments différés.
- `_bmad-output/implementation-artifacts/13-1-squelette-accueil-par-domaine.md` : D2 (la lumière dans Maison « jusqu'à 13.4 »).
- `_bmad-output/implementation-artifacts/13-3-scenes-et-automatisations.md` : D1 (colonne droite à 292 px), mesures, `useScene` (appel de service par `sendMessagePromise`).
- `_bmad-output/implementation-artifacts/deferred-work.md:85` : squelette codé en dur à 1 lumière.
- `TECH_DEBT.md` : TD-9 (marges 2026-11-29 : gauche 65 px, centre 11 px, droite 5 px).
- `_bmad-output/planning-artifacts/architecture/architecture-home-dashboard-2026-07-12/ARCHITECTURE-SPINE.md` : AD-4, AD-5, AD-6, AD-7, AD-11.

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (`claude-opus-5-5`), Claude Code.

### Debug Log References

- **Ordre des tâches** : la mesure de la Task 1 demande une vraie tuile ; Tasks 2 → 4 faites d'abord (config, hook, tuile), puis la mesure avant de toucher à l'Ambiance. Aucun levier appliqué avant la mesure.
- **Config (Task 2)** : voie « champs optionnels `floor` / `kid` sur `EntityEntry` + test qui les exige pour toute lumière ». Plus simple qu'un `LightRef` séparé : `lights()`, `useLight` et le mapping existant restent inchangés.
- **Mesure WebKit (Task 1)**, accueil, contenu maximal (« 7 allumées », socket perdu, pièces hors ligne) :
  - le harnais ne voyait pas le problème : `contentBottom` ne mesurait que la dernière carte de la colonne, et la carte Ambiance `flex-1 min-h-0` pouvait rétrécir sous la tuile. Ajout d'un contrôle « chaque carte contient son contenu ». Résultat : **15 px de débordement** de l'Ambiance sous la tuile ;
  - levier 1 (tuile en ligne pleine largeur, **66 px**) : nécessaire mais pas suffisant (−15 px) ;
  - levier 2 (écart Ambiance → tuile à 10 px) : −11 px ;
  - levier 3 (lignes de pièce à 72 px) : **+5 px** dans la carte Ambiance, 2 et 3 colonnes (89,5 px socket perdue). Colonne droite : 75 px (2 colonnes), 71 px (3 colonnes), centre 11 px inchangé.
  - Mutation : levier 2 retiré, les tests passent encore (1 px de marge). Le levier 3 seul suffit au sens strict ; le levier 2 est gardé comme marge, les polices de l'iPad diffèrent du WebKit desktop. Écart à la consigne « s'arrêter au premier qui suffit » : signalé à Florian.
- **`/lumieres`** (7 lumières allumées à 100 %, réglables, deux enfants) : 11 px sous les rangées ; cartes de 237 px ; rangée RDC 219 px, Étage 243 px.
- **Bombe à retardement trouvée** : la date `last_triggered` figée au 2026-11-28 dans deux tests de mise en page de la 13.3 affichait « 28 nov. » à partir du 2026-11-30 (texte attendu « hier 23:41 »). Remplacée par « hier 23:41 » calculé.
- **Gates finales** (2026-11-30) : `npx prettier --check .` exit 0 ; `npx tsc -b --noEmit` exit 0 ; `npm run lint` exit 0 ; `npm test` 969/969 (80 fichiers) exit 0 ; `npx vitest run -c vitest.layout.config.ts` 36/36 (7 fichiers) exit 0 ; `VITE_HA_TOKEN= npm run build` exit 0.
- **Mutations** (Task 7.3) : 9/10 tuées — viser les lumières éteintes, oublier l'intention, rallumer à l'annulation tout le groupe, paliers sur une lampe `onoff`, sans variante enfant, case d'étage avec une seule lumière, compte sans l'intention, bouton actif à 0, lignes de pièce à 76 px. Survivante expliquée : l'écart de 14 px (levier 2, voir plus haut).
- **Revue en contexte frais** (Task 7.4) : 1 P1, 3 P2, P3 — tous traités :
  - P1 : sur l'accueil, aucune carte montée → les intentions du groupe n'étaient jamais effacées (une lumière rallumée au mur restait comptée éteinte, et la page aurait affiché « Échec » à l'ouverture). `useLightsGroup` efface ses intentions confirmées, ignore les expirées et se re-rend à l'expiration. 2 tests.
  - P2 : « Échec » d'une intention posée par un autre widget ne s'effaçait jamais à l'écho tardif (`useOptimisticControl` : `lastTarget` restait nul). Corrigé + test.
  - P2 : la page n'avait pas de `role="status"` ; ajouté, stable. P2 : bouton d'en-tête à 44 px → 48 px.
  - P3 : « Éteindre l'étage » porte un nom VoiceOver par étage (« Éteindre le rez-de-chaussée » / « Éteindre l'étage »).

### Completion Notes List

- Ultimate context engine analysis completed - comprehensive developer guide created.
- Tuile de résumé sous l'Ambiance, en ligne pleine largeur (66 px), compte en mots, « Tout éteindre » 48 px avec annulation, ouvre `/lumieres` ; la lumière quitte Maison (2 tuiles).
- `useLightsGroup` : une commande `light.turn_off` sur les lumières allumées, intentions dans la couche pending, annulation qui ne rallume que ce qu'elle a éteint, connexion lue au toucher ; intentions effacées à la confirmation ou à l'expiration.
- Page `/lumieres` : lumières configurées par étage (RDC puis Étage), `LightCard` (grand bouton 56/64 px, 4 paliers, teintes « Chaude / Neutre / Froide », 48/56 px), « Tout l'étage » sur un étage de 2 ou 3 lumières, statut VoiceOver stable.
- `LightTile` renommé en `LightCard` et réécrit (historique git conservé) ; sa forme compacte disparaît.
- **À trancher par Florian** :
  - AC 6 dit « les assertions existantes ne changent pas » alors que la Task 1.2 autorise le levier 3 : la hauteur de ligne de pièce attendue passe de 76 à 72 px dans le test de mise en page, et Maison de « ≥ 3 tuiles » à 2. Changements voulus, mais contradictoires avec la lettre de l'AC 6.
  - Toast d'étage au RDC : « Rez-de-chaussée éteint » (l'AC 5 ne cite qu'« Étage éteint »).
  - L'annulation photographie l'état **affiché** (intention comprise), pas seulement l'état confirmé : une lumière en cours d'allumage est éteinte puis rallumée par l'annulation.
- Non vérifié : l'iPad réel (Task 0.3) et l'annulation sur la vraie maison.

### File List

- `src/entities/mapping.ts`, `src/entities/mapping.test.ts`
- `src/hakit/useOptimisticControl.ts`
- `src/widgets/useLightsGroup.ts`, `src/widgets/useLightsGroup.test.tsx` (nouveaux)
- `src/widgets/LightsSummaryTile.tsx`, `src/widgets/LightsSummaryTile.test.tsx` (nouveaux)
- `src/widgets/light-format.ts`, `src/widgets/light-format.test.ts` (nouveaux)
- `src/widgets/LightCard.tsx`, `src/widgets/LightCard.test.tsx` (renommés depuis `LightTile.*`, réécrits)
- `src/widgets/useLight.ts`, `src/widgets/RoomRow.tsx`, `src/widgets/ClimateTile.tsx` (commentaire)
- `src/pages/LightsDetail.tsx`, `src/pages/LightsDetail.test.tsx`, `src/pages/LightsDetail.layout.test.tsx` (nouveaux)
- `src/pages/HomeByDomain.tsx`, `src/pages/HomeByDomain.test.tsx`, `src/pages/HomeByDomain.layout.test.tsx`, `src/pages/AutomationsDetail.layout.test.tsx`
- `src/ui/ConnectingZones.tsx`, `src/ui/ConnectingZones.test.tsx`, `src/ui/SectionIcons.tsx`
- `src/App.tsx`, `src/App.routes.test.tsx`
- Docs : `docs/home-assistant.md`, `_bmad-output/planning-artifacts/epics.md`, `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md`, `TECH_DEBT.md`, `_bmad-output/implementation-artifacts/deferred-work.md`, `_bmad-output/implementation-artifacts/sprint-status.yaml`

## Change Log

- 2026-11-30 — Story contextualisée (create-story). Livrée avec le Bureau seul, sur décision de Florian ; D1 à D4 à ratifier.
- 2026-11-30 — D1 à D4 ratifiées par Florian (maquette : tuile sous l'Ambiance ; lumières configurées seulement ; « Éteindre l'étage » dès 2 lumières, sans veilleuse ; 4 paliers).
- 2026-11-30 — dev-story : config, action groupée, tuile de résumé sous l'Ambiance (leviers 1 à 3), page `/lumieres`, squelette, docs ; mutations 9/10 (survivante expliquée).
- 2026-11-30 — revue en contexte frais : P1 (intentions jamais effacées sur l'accueil) et 3 P2 corrigés, P3 traités ; statut review.
