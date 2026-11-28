---
baseline_commit: 24c8c414cdaea6b3d9d7245617fc20d64a06f5f5
---

# Story 13.1: Squelette de l'accueil par domaine

Status: done

<!-- Contextualisée le 2026-11-27 (create-story), après approbation de
     sprint-change-proposal-2026-11-27.md. Tracer bullet de l'epic 13. -->

## Story

As a Florian,
I want l'accueil organisé par domaine,
so that chaque nouvel appareil a une place sans casser l'écran.

## Contexte & valeur

L'accueil actuel range les tuiles en **deux rangées par étage** (TD-8, `src/pages/Home.tsx`). Il ne peut plus rien accueillir : la rangée RDC passerait à 6 colonnes d'environ 155 px avec la Tesla et les caméras, et il ne reste que 179 px sous la dernière rangée (UX-DR25 ancienne version). Florian a retenu la **direction B « par domaine »** le 2026-11-26 (maquettes : `planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/`).

13.1 est la **tracer bullet** de l'epic 13. Elle pose le gabarit en colonnes **avec les contenus existants seulement**, sans rien ajouter de neuf :

- pas de tendance ni de couleur d'écart (13.2) ;
- pas de scènes (13.3) ;
- pas de tuiles de résumé Lumières ni Volets avec leur page (13.4, 13.5) ;
- pas de carte Tesla (reprise de 12.1) ni de carte Extérieur (reprise de 4.2).

Elle fait trois autres choses :

- elle **déplace l'arrosage** de la barre vers la carte « Maison » (décision du 2026-11-27) ;
- elle **paie TD-9** en posant le premier test qui mesure réellement la hauteur, dans un vrai moteur de rendu ;
- elle **clôt TD-8**.

Chaque story suivante ajoute une carte dans ce gabarit.

## Acceptance Criteria

1. **Gabarit en colonnes (UX-DR11, décision D1).**
   - L'accueil configuré rend, sous la barre, une grille de **colonnes par domaine**.
   - **Tant que la colonne centrale n'a aucun contenu** (13.3 non livrée), la grille a **2 colonnes**, `312px minmax(0,1fr)` : gauche = Ambiance, droite = Maison.
   - Quand une story ajoute la colonne centrale, la grille passe à `312px minmax(0,1fr) 292px`.
   - Le gabarit est choisi par une **table de classes littérales** indexée par le nombre de colonnes présentes, sur le modèle de `GRID_COLS` (`src/pages/home-grid.ts`). On ne construit jamais une classe Tailwind par interpolation.
   - Un test vérifie la table.
2. **Colonne gauche « Ambiance ».**
   - Une carte de section titrée « Ambiance » (icône thermomètre + libellé, UX-DR37).
   - Elle contient la `ClimateTile` **existante**, inchangée, puis **4 lignes de pièce** dans l'ordre Parents, Gaspard, Nathan, Salon : d'abord l'étage, comme la maquette v3, Salon en dernier.
3. **Ligne de pièce compacte (`RoomRow`, sous-ensemble de UX-DR34 sans la couleur d'écart ni les flèches, qui relèvent de 13.2).**
   - Le nom et l'icône lit / canapé (glyphe existant de `RoomIcon`, selon `room.kind`).
   - La température en valeur héros (`text-numeric-lg`, tabular-nums), **couleur neutre**.
   - Une pastille CO₂ colorée par les classes **existantes** (`co2ColorClass`, seuils 1000/2000).
   - L'humidité.
   - Pour le Salon seulement : les dB, lus si `roomSensors` porte une mesure `noise`.
   - La `BatteryPill` existante du capteur (`roomBattery`).
   - Toute la ligne est **un seul bouton**, au moins 48 px, qui ouvre `/room/:id` (comportement actuel conservé).
   - Obsolescence identique à `RoomSensorCard` : la pièce passe hors ligne si **une** de ses mesures température / CO₂ / humidité est stale. On affiche alors la dernière valeur, la `OfflinePill` et une bordure dashed. **Jamais de blanc.** Avant la première donnée, `Skeleton`.
   - La **courbe 24 h quitte l'accueil** (décision 1 du delta). Elle reste dans le détail de pièce.
4. **Colonne droite « Maison » (décision D2).**
   - Une carte de section titrée « Maison ».
   - Elle contient une grille de 2 colonnes : `VacuumTile` (existante, boutons compris), `CoursesTile` (existante), la ou les `LightTile` des lumières mappées (aujourd'hui seulement le Bureau, existante et inchangée), puis `PlantTile`.
   - La lumière reste une `LightTile` complète **jusqu'à 13.4** : une tuile de résumé sans page `/lumieres` n'aurait pas de cible au toucher.
5. **Arrosage sorti de la barre (FR-6, UX-DR22 amendés).**
   - `<PlantTile />` est **retiré** de `TopBarSlots` dans `App.tsx`. La barre a **5 puces** : météo, électricité, tortues, poubelles, agenda.
   - `PlantTile` est rendue dans la carte Maison, avec un **libellé visible** « Arrosage » à côté de l'icône (UX-DR37 : icône + libellé).
   - Le remplissage reste le seul porteur de l'état : pas de texte « fait / à faire » visible (UX-DR22).
   - Comportement **inchangé** : `counter.increment`, garde anti-double-toucher, undo de 5 s, `disabled` une fois plein, atténuée quand stale.
   - Ses tests existants restent verts.
6. **Rien ne disparaît, rien ne s'invente.**
   - Toutes les surfaces atteignables aujourd'hui depuis l'accueil le restent : `/room/:id` ×4, `/climatisation`, `/aspirateur`, `/courses`, et les pages de la barre.
   - **Aucun** placeholder : aucune carte « Scènes », « Tesla », « Extérieur » ou « Volets » vide, ni de texte « bientôt ».
   - `UnconfiguredFallback` reste inchangé : Courses seule, quand HA n'est pas configuré.
7. **Squelette de connexion aligné.** `ConnectingZones` (`App.tsx`) imite le **nouveau** gabarit : 2 colonnes, avec des blocs `Skeleton` aux hauteurs approximatives des cartes. Le passage de la connexion à l'affichage connecté ne provoque donc pas de saut de mise en page. Le squelette actuel, `md:grid-cols-4` avec 4 + 2 blocs, est déjà faux et doit être remplacé.
8. **Test de hauteur dans un vrai moteur de rendu (paie TD-9, UX-DR25).**
   - Un test exécuté en **mode navigateur de vitest, moteur WebKit** (décision D3) rend l'accueil configuré.
   - Les modules `@hakit/core` et de données sont mockés pour montrer le **contenu maximal connu** :
     - les 4 pièces hors ligne, ce qui donne les lignes les plus hautes ;
     - la clim en marche ;
     - l'aspirateur `cleaning` ;
     - les courses non vides ;
     - la lumière allumée avec ses rangées de paliers et de températures ;
     - l'arrosage à faire.
   - Le rendu se fait dans un cadre de **1024×748** qui reproduit `KioskShell` : `p-6`, la `TopBar`, `gap-grid-gap`.
   - Le test vérifie, **par mesure de rectangles** (`getBoundingClientRect` du bas du dernier descendant de chaque colonne comparé au bas de la colonne) et **pas** par `scrollHeight`, que chaque colonne tient dans son cadre.
   - Il vérifie aussi que le bas de la grille ne dépasse pas 748 − 24.
9. **Le test de hauteur mord.**
   - Une mutation qui ajoute **deux** lignes de pièce (5ᵉ et 6ᵉ), ou qui augmente de 200 px une tuile de la colonne gauche, doit faire échouer le test. Une 5ᵉ ligne seule tient (74 px pour 113 px de marge) : c'est une marge voulue *(amendé le 2026-11-27, décision Florian)*.
   - Le résultat de la mutation est consigné au Debug Log.
10. **Accessibilité et cibles.**
    - Cibles d'au moins 48 px partout, au moins 56 px pour les tuiles existantes qui l'ont déjà.
    - État jamais porté par la couleur seule (UX-DR14).
    - Icônes SVG inline au trait (`currentColor`) avec libellé (UX-DR37) : on réutilise les glyphes existants (`RoomIcon`, `ClimateIcon`, `VacuumIcon`…) et on n'ajoute **aucune dépendance d'icônes**.
11. **TD-8 clos, TD-9 mis à jour.**
    - `TECH_DEBT.md` : TD-8 passe en « ✅ soldée (13.1) ».
    - TD-9 passe en « ✅ test posé (13.1) », avec le nom du test et la commande. La note d'instrument et le rappel « preuve iPad toujours due » sont conservés.
12. **Preuve iPad (TD-9, mémoire « nommer l'instrument »).** Florian valide sur l'appareil :
    - l'accueil en 2 colonnes, sans scroll ;
    - les 4 lignes de pièce lisibles ;
    - la carte Maison complète ;
    - la barre à 5 puces ;
    - le toucher sur une ligne de pièce, qui ouvre bien la pièce.
    Le résultat va au Debug Log. **Le test WebKit de Playwright ne remplace pas l'iPad** : moteur desktop, polices différentes, WebKit iPadOS 16.6.

## Tasks / Subtasks

- [x] **Task 1 — Rendre l'accueil configuré testable (AC : 1, 8)**
  - [x] 1.1 Extraire `HomeContent` de `Home.tsx` vers un composant **exporté**, `HomeByDomain` dans `src/pages/HomeByDomain.tsx`. Il n'est rendu que sous le provider, comme aujourd'hui. `Home.tsx` garde `Home`, `UnconfiguredFallback` et `CommitTag`.
  - [x] 1.2 Supprimer de `Home.tsx` ce qui ne sert plus : la boucle `FLOOR_ORDER`, `GRID_COLS[tiles.length]`, et la consigne lue pour la ligne rouge des courbes.
  - [x] 1.3 Vérifier les usages restants avant toute suppression : `rg "GRID_COLS|FLOOR_ORDER|FLOOR_LABEL|roomsOnFloor|TEMPERATURE_THRESHOLD_C|RoomSensorCard|TileTempChart" src`. **Ne supprimer que ce qui n'a plus aucun usage.** `RoomSensorCard` et `TileTempChart` ne seront plus importés par l'accueil : si plus rien ne les importe, les supprimer avec leurs tests. C'est du code mort créé par cette story, donc dans son périmètre. Sinon, les laisser.
- [x] **Task 2 — Gabarit en colonnes (AC : 1)**
  - [x] 2.1 `src/pages/home-columns.ts` : `HOME_COLUMNS: Record<number, string | undefined>`, avec `2 → "grid-cols-[312px_minmax(0,1fr)]"` et `3 → "grid-cols-[312px_minmax(0,1fr)_292px]"`. Docstring qui explique le pourquoi des classes littérales : le compilateur Tailwind ne voit pas les classes construites, comme le documente déjà `home-grid.ts`.
  - [x] 2.2 `home-columns.test.ts` : 2 et 3 sont mappés à des classes littérales.
  - [x] 2.3 Chaque colonne : `flex min-h-0 flex-col gap-grid-gap`. **Pas** d'`overflow-hidden` par colonne : un débordement doit se voir et être mesuré, pas être rogné en silence. Le stage garde son `overflow-hidden` (invariant « jamais de scroll »).
- [x] **Task 3 — `RoomRow` (AC : 3)**
  - [x] 3.1 `src/widgets/RoomRow.tsx` : lit les mesures par `roomSensors(room)` et `useEntityValue` (même logique que `RoomSensorCard.tsx:43-72` : ordre des hooks stable, offline si une mesure est stale). Réutiliser `formatSensorValue`, `co2ColorClass`, `RoomIcon`, `Co2Icon`, `DropletIcon`, `NoiseIcon`, `BatteryPill`, `OfflinePill` et `Skeleton`. **Ne rien dupliquer** (DRY : si la logique de lecture est copiée, l'extraire dans un hook partagé `useRoomReadings` utilisé par les deux).
  - [x] 3.2 Hauteurs fixes par ligne entre les états chargement, hors ligne et en direct, sans saut de mise en page (même principe que le commentaire « CLS » de `RoomSensorCard`).
  - [x] 3.3 `RoomRow.test.tsx` (moule `RoomSensorCard.test.tsx`, `vi.mock("@hakit/core")`) : valeurs formatées ; classe CO₂ ok, warn, alert ; dB seulement pour le Salon ; hors ligne si le CO₂ seul est stale ; skeleton ; toucher → `/room/gaspard` ; un seul bouton.
- [x] **Task 4 — Cartes de section et composition (AC : 2, 4, 6)**
  - [x] 4.1 Réutiliser `SectionCard` (`src/ui/SectionCard.tsx`). Vérifié le 2026-11-27 : son API est `{ title, children?, className? }`, **sans icône**, et **aucun fichier ne l'importe** aujourd'hui. Lui ajouter une prop optionnelle `icon?: ReactNode`, rendue avant le titre (UX-DR37). Pas d'usage existant à casser.
  - [x] 4.2 `HomeByDomain` :
    - colonne gauche = `SectionCard` « Ambiance », avec `ClimateTile` si `climate()` est défini, puis les 4 `RoomRow` ;
    - colonne droite = `SectionCard` « Maison », grille de 2 colonnes : `VacuumTile` si `vacuum()` est défini, `CoursesTile`, chaque `LightTile` de `lights()`, `PlantTile` ;
    - colonne centrale : absente, donc `HOME_COLUMNS[2]`.
  - [x] 4.3 Docstring de `HomeByDomain` : direction B, référence à UX-DR11, liste des colonnes et de ce qui viendra (13.2 à 13.5, 12.1, 4.2), et pourquoi aucun placeholder.
- [x] **Task 5 — Arrosage dans Maison (AC : 5)**
  - [x] 5.1 `App.tsx` : retirer `<PlantTile />` de `TopBarSlots` et mettre à jour le commentaire « 6th element » (la barre a maintenant 5 puces).
  - [x] 5.2 `PlantTile` : ajouter le libellé visible « Arrosage » (icône + texte). Garder l'`aria-label` existant, qui donne l'état. Adapter la taille au gabarit des tuiles voisines (`rounded-md`, `min-h-[56px]` conservé). **Ne pas toucher** à la logique d'écriture.
  - [x] 5.3 `PlantTile.test.tsx` reste vert. Ajouter une assertion sur le libellé visible.
  - [x] 5.4 Docstring de `PlantTile` : « tile in the TOP BAR » → « tile in the home Maison card (SCP 2026-11-27) ».
- [x] **Task 6 — Squelette de connexion (AC : 7)**
  - [x] 6.1 `ConnectingZones` : 2 colonnes `HOME_COLUMNS[2]`. À gauche, un bloc de carte avec 5 blocs (clim + 4 pièces) ; à droite, une carte avec une grille 2×2. Hauteurs **approchées**, mesurées sur le rendu réel au moment du dev.
- [x] **Task 7 — Harnais navigateur + test de hauteur (AC : 8, 9) — décision D3**
  - [x] 7.1 Dépendances dev : `@vitest/browser-playwright@4.1.10` (version **égale** à `vitest` 4.1.10 : vérifié sur npm le 2026-11-27, peer `vitest: 4.1.10`, `playwright: *`) et `playwright`. Moteur : `webkit` seulement.
  - [x] 7.2 `vitest.layout.config.ts`, séparé de `vitest.config.ts` (qui reste jsdom, `css: false`). Il contient :
    - `browser.enabled: true`, provider playwright, instance `webkit`, viewport 1024×748 ;
    - `css: true` et le plugin `@tailwindcss/vite`. Sans eux, les utilitaires n'existent pas et la mesure ne vaut rien ;
    - `include: ["src/**/*.layout.test.tsx"]` ;
    - les mêmes `define` (`__APP_COMMIT__`), `env` (TZ `Europe/Paris`) et `server.deps.inline` que la config jsdom.
    Le test importe `src/index.css`.
  - [x] 7.3 `src/pages/HomeByDomain.layout.test.tsx` :
    - `vi.mock("@hakit/core")` et les mocks nécessaires (NutriClaude pour Courses : réutiliser les mocks de `CoursesTile.test.tsx`), qui renvoient le **contenu maximal** de l'AC 8 ;
    - rendu dans un cadre de 1024×748 qui reproduit `KioskShell` : `TopBar` + `HomeByDomain` dans `relative flex h-full w-full max-w-[1024px] flex-col gap-grid-gap overflow-hidden p-6` ;
    - mesure de chaque colonne : `max(bottom des descendants) <= column.bottom` et `grid.bottom <= 748 - 24` ;
    - messages d'échec qui donnent les px de dépassement par colonne.
  - [x] 7.4 Script `"test:layout": "vitest run --config vitest.layout.config.ts"`. Ajouter `npx playwright install --with-deps webkit` puis `npm run test:layout` dans `.github/workflows/ci.yml` **et** `deploy.yml`, avant le build. Ne **pas** l'ajouter au pre-commit, pour son coût (décision D4). Le rappeler dans la doc de dev.
  - [x] 7.5 Mutations (AC 9 amendée) : 5ᵉ + 6ᵉ lignes de pièce, puis `ClimateTile` + 200 px. Les deux doivent faire échouer le test. Les annuler et noter le résultat.
- [x] **Task 8 — Tests unitaires de l'accueil (AC : 1, 2, 4, 6)**
  - [x] 8.1 `HomeByDomain.test.tsx` (jsdom, mocks `@hakit/core` + entités) :
    - 2 colonnes → classe `HOME_COLUMNS[2]` ;
    - titres « Ambiance » et « Maison » ;
    - ordre des 4 pièces ;
    - `ClimateTile`, `VacuumTile`, `CoursesTile`, `LightTile` et `PlantTile` présentes ;
    - **aucun** texte « Scènes », « Tesla », « Extérieur », « Volets ».
  - [x] 8.2 `Home.test.tsx` existant : reste vert (cas non configuré).
  - [x] 8.3 Test de `App` ou de `TopBarSlots` : la barre ne contient plus `PlantTile`. Par exemple, aucun bouton « Arrosage » dans la barre quand l'application est montée configurée, si un test d'`App` le permet ; sinon, assertion sur la liste des enfants dans `App.tsx` via un test ciblé.
- [x] **Task 9 — Docs et dette (AC : 11)**
  - [x] 9.1 `TECH_DEBT.md` : TD-8 soldée, TD-9 mise à jour (test, commande, CI), voir AC 11.
  - [x] 9.2 `README.md`, section `## Commands` : `npm run test:layout`, l'installation locale de WebKit (`npx playwright install webkit`), ce que le test prouve et ce qu'il ne prouve pas.
- [x] **Task 10 — Validation**
  - [x] 10.1 `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:layout`, `npm run build` : exit codes et nombre de tests au Debug Log.
  - [x] 10.2 `rg -n "PlantTile" src/App.tsx` → vide.
  - [x] 10.3 `rg -n "grid-cols-\\$\\{|grid-cols-\\[\\$" src` → vide (aucune classe construite).
  - [x] 10.4 Mutations ciblées, avec au moins un test rouge à chaque fois :
    - remettre `PlantTile` dans la barre ;
    - inverser l'ordre des pièces ;
    - retirer la garde « une mesure stale → hors ligne » de `RoomRow` ;
    - les deux mutations de hauteur de 7.5.
  - [x] 10.5 **Revue en contexte frais** avant review (mémoire « nommer l'instrument », forme auto-revue).
  - [x] 10.6 Preuve iPad (AC 12) par Florian : validée le 2026-11-27 (« C'est bon »).

### Review Findings

_Code review 2026-11-27 (bmad-code-review : relecture à l'aveugle, cas limites, critères d'acceptation ; diff 24c8c41..558aa62). AC 1 à 12 PASS selon l'auditeur, aucun P0/P1._

- [x] [Review][Decision] Tampon compact sans heure — si aucune mesure périmée n'a d'heure, le tampon affichait « Hors ligne » (~70 px au lieu de ~40 px) ; non mesuré. **Résolu (Florian, 2026-11-28, option 1)** : le tampon affiche « — », la phrase complète reste en sr-only. Mesuré : dB du Salon jamais vu, autres valeurs en direct → 36,9 px de marge ; avec « Hors ligne » le test de largeur échoue (mutation).
- [x] [Review][Patch] Heure du tampon prise sur la température même quand c'est une autre mesure qui est stale [src/widgets/RoomRow.tsx:115]
- [x] [Review][Patch] dB du Salon stale affiché comme en direct : `noise.isStale` absent de la garde hors ligne (AD-6) [src/widgets/RoomRow.tsx:53]
- [x] [Review][Patch] Tests perdus avec `RoomSensorCard` : « connecté mais indisponible dès le départ → hors ligne, pas de squelette », glyphe par type de pièce, pas de batterie pour le Salon [src/widgets/RoomRow.test.tsx]
- [x] [Review][Patch] Mock du test de hauteur : les batteries (`sensor.interieur_*_batterie`) passent indisponibles, donc la ligne 1 est mesurée sans `BatteryPill` [src/pages/HomeByDomain.layout.test.tsx:58]
- [x] [Review][Patch] Contenu maximal : mesurer aussi l'état « socket perdue » (toutes les tuiles en variante stale), pas seulement les pièces [src/pages/HomeByDomain.layout.test.tsx]
- [x] [Review][Patch] `TZ` dans `test.env` n'atteint pas WebKit en mode navigateur : commentaire faux [vitest.layout.config.ts:44] — corrigé en épinglant le fuseau sur le contexte Playwright (`contextOptions.timezoneId`), vérifié par un test
- [x] [Review][Patch] TD-9 garde des paragraphes périmés (`GRID_COLS`, garde manuelle `scrollHeight` dans Chrome, remboursement « à venir ») [TECH_DEBT.md:225]
- [x] [Review][Patch] `vitest` en `^4.1.10` alors que `@vitest/browser-playwright` est épinglé exact à 4.1.10 [package.json:55]
- [x] [Review][Defer] Débordement de texte dans une boîte de hauteur fixe non mesuré (seuls les rectangles d'éléments le sont) [src/pages/HomeByDomain.layout.test.tsx:169] — différé, amélioration de l'instrument (TD-9)
- [x] [Review][Defer] Marge de largeur mince (10,6 px) ; CO₂ ≥ 10000 ppm ou dB ≥ 100 non tronqués [src/widgets/RoomRow.tsx:105] — différé, valeurs hors plage réelle ; à revoir si l'iPad montre un chevauchement
- [x] [Review][Defer] `ConnectingZones` codé en dur (1 lumière, aspirateur présent) et jamais mesuré [src/App.tsx:45] — différé, déclencheur 13.4 (tuile résumé lumières)
- [x] [Review][Defer] Code mort `FLOOR_ORDER`, `FLOOR_LABEL`, `roomsOnFloor`, `Room.floor` + commentaire périmé de `LIGHTS` [src/entities/rooms.ts:25] — différé, tâche de nettoyage distincte (Rule 6)
- [x] [Review][Defer] WebKit réinstallé sans cache en CI et au déploiement, gate rejouée au déploiement [.github/workflows/ci.yml:23] — différé, coût de CI seulement

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

| Besoin | Existant | Où |
|---|---|---|
| Lecture + obsolescence d'une mesure | `useEntityValue` | `src/hakit/useEntityValue.ts` |
| Mesures d'une pièce, batterie | `roomSensors`, `roomBattery`, `ROOMS`, `getRoom` | `src/entities/mapping.ts:230-251`, `rooms.ts` |
| Formatage, couleur CO₂ | `formatSensorValue`, `co2ColorClass` | `src/widgets/room-sensor-format.ts` |
| Glyphes pièce / CO₂ / goutte / bruit | `RoomIcon`, `Co2Icon`, `DropletIcon`, `NoiseIcon` | `src/widgets/WeatherIcon.tsx` (importés par `RoomSensorCard`) |
| Pastilles | `BatteryPill`, `OfflinePill` | `src/ui/` |
| En-tête de tuile | `TileHeader` | `src/ui/TileHeader.tsx` |
| Carte de section | `SectionCard` | `src/ui/SectionCard.tsx` |
| Classes littérales indexées par un compte | `GRID_COLS` (modèle) | `src/pages/home-grid.ts` |
| Tuiles existantes | `ClimateTile`, `VacuumTile`, `CoursesTile`, `LightTile`, `PlantTile` | `src/widgets/` |
| Mock `@hakit/core` | `vi.mock("@hakit/core", …)` | `src/ui/BatteryPill.test.tsx:7`, `src/widgets/*Tile.test.tsx` |

### État actuel des fichiers modifiés (lu le 2026-11-27)

- **`src/pages/Home.tsx`** :
  - `Home` → `HomeContent` quand HA est configuré, sinon `UnconfiguredFallback`, avec `CommitTag` dans les deux cas.
  - `HomeContent` boucle sur `FLOOR_ORDER` et construit une liste de tuiles par étage : étage = Clim + 3 chambres ; RDC = Salon + Aspirateur + Courses + lumières.
  - Il lit la consigne de la clim (`attributes.temperature`) pour la ligne de référence des courbes.
  - **À préserver** : la garde `isConfigured`, `CommitTag` et `UnconfiguredFallback`.
- **`src/App.tsx`** :
  - `KioskShell` (stage 1024 × `h-full`, `p-6`, `gap-grid-gap`, `overflow-hidden`), `TopBar` au-dessus du provider (TD-1).
  - `TopBarSlots` sous le provider avec 6 enfants, dont `PlantTile`.
  - `ConnectingZones` est un squelette désaligné (`md:grid-cols-4`, 4 + 2 blocs).
  - **À préserver** : `HashRouter` (servi sous `/local/`), toutes les routes, `UndoToast`, et le TD-1 (barre au-dessus de la porte de connexion).
- **`src/widgets/PlantTile.tsx`** :
  - Bouton `min-h-[56px]` `rounded-lg`, icône seule, remplissage bas→haut (`bg-security-ok/25`), `aria-label` porteur de l'état.
  - Logique `counter.increment` + garde `pending` + `offerUndo(5000)`.
  - **À préserver** : toute la logique, le `disabled` à plein, l'opacité stale.
- **`src/widgets/RoomSensorCard.tsx`** : carte de pièce actuelle, avec la courbe `TileTempChart` (24 h, `useHistory`). C'est la référence de la logique hors ligne de `RoomRow`.

### Pièges identifiés

1. **WebKit et `scrollHeight`** : sur ce moteur, un `flex-col` avec `overflow:hidden` **ne remonte pas** le débordement de ses descendants dans `scrollHeight` (TD-9, DIAG `0c75dfa` : « ovf 0 » sur l'iPad pour 56 px réels de dépassement). Le test **doit** mesurer des rectangles.
2. **CSS dans le test navigateur** : la config jsdom a `css: false`. Sans Tailwind compilé, toutes les hauteurs sont fausses et le test passe à vide, ce qui est le pire résultat. La config de layout active le CSS et le plugin Tailwind, et le test importe `index.css`. Il faut prouver que le CSS est appliqué : par exemple, vérifier qu'une ligne de pièce a une hauteur supérieure à 0 et que `gap-grid-gap` vaut 14 px calculés.
3. **Polices** : WebKit de Playwright sur Linux n'a pas SF Pro, donc les métriques diffèrent de l'iPad. Le test est un **garde-fou**, pas une preuve. Garder une marge et ne pas « ajuster au pixel » sur le résultat CI.
4. **Classes Tailwind construites** : `grid-cols-[312px_…]` doit apparaître **littéralement** dans le source (piège déjà documenté dans `home-grid.ts`).
5. **`inset` et ancien WebKit** : la mémoire projet note que l'usage d'`inset-0` est à éviter par prudence (cause réelle non établie). Ne pas en introduire de nouveaux ; garder `top-0 right-0 bottom-0 left-0` comme dans le reste du code.
6. **`ConnectingZones` hors provider** : il ne doit utiliser **aucun** hook HA (commentaire existant).
7. **Ordre des hooks** : `RoomRow` appelle `useEntityValue` pour chaque mesure dans un ordre stable, sans condition, comme `RoomSensorCard`. Le Salon a une mesure `noise` de plus : appeler le hook avec `"unknown"` pour les autres pièces, comme le fait le code actuel.
8. **Branche `feat/11-1-tuile-temps-de-trajet`** (non mergée) : elle ajoute une tuile « Temps de trajet ». Son placement dans la direction B est un point ouvert de la SCP, § 4.9. Ne rien faire ici, mais **ne pas** coder 13.1 de façon à empêcher une 6ᵉ puce ou une carte de plus.

### Conformité architecture

- **AD-2** : aucune nouvelle connexion, `@hakit` seulement.
- **AD-6** : obsolescence par entité, jamais de blanc.
- **AD-7** : aucun `entity_id` hors `mapping.ts`.
- **AD-10** (amendé) : navigation d'un niveau, pages inchangées.
- **TD-1** : la barre reste au-dessus de la porte de connexion.
- **UX-DR11, 22, 25, 37** (amendés le 2026-11-27).
- **NFR2** : cibles d'au moins 48 px.

### Décisions (ratifiées par Florian le 2026-11-27)

- **D1 — 2 colonnes tant que la colonne centrale est vide**, plutôt qu'un 3 colonnes avec un trou. Un centre vide pendant que 13.3 attend sa Task 0 HA (peut-être des semaines) laisserait un trou de 350 px au milieu du kiosque. La table `HOME_COLUMNS` rend le passage à 3 colonnes trivial. *Alternative* : 3 colonnes tout de suite, centre vide.
- **D2 — La lumière du Bureau reste une `LightTile` complète, dans la carte Maison**, et non une tuile de résumé sous l'Ambiance comme le dit l'AC d'`epics.md`. Deux raisons :
  - une tuile de résumé ouvre `/lumieres`, qui n'existe qu'en 13.4 ;
  - `LightTile`, avec ses rangées de paliers, ne tient pas sous l'Ambiance dans 630 px : environ 520 px pour la carte Ambiance, plus 14, plus environ 170 px.
  La 13.4 la remplacera par le résumé, sous l'Ambiance. Le conflit avec `epics.md` Story 13.1 est résolu : l'AC d'epics a été amendée dans le même commit que la story.
- **D3 — Harnais = mode navigateur de vitest + Playwright WebKit**, plutôt qu'un test Playwright e2e sur l'application servie. Le mode navigateur garde `vi.mock`, donc on peut **rendre l'accueil configuré avec des mocks** ; un e2e demanderait un faux serveur HA. WebKit est le moteur le plus proche du kiosque.
- **D4 — `test:layout` en CI et au déploiement, pas en pre-commit**, à cause du coût (lancement de WebKit). Le déploiement échoue donc sur un débordement, ce qui est le point du TD-9.

### Project Structure Notes

| Fichier | Statut |
|---|---|
| `src/pages/HomeByDomain.tsx` (+ `.test.tsx`, `.layout.test.tsx`) | NEW |
| `src/pages/home-columns.ts` (+ `.test.ts`) | NEW |
| `src/widgets/RoomRow.tsx` (+ `.test.tsx`) | NEW |
| `src/pages/Home.tsx` | UPDATE — délègue à `HomeByDomain` |
| `src/App.tsx` | UPDATE — `PlantTile` hors de la barre, `ConnectingZones` |
| `src/widgets/PlantTile.tsx` (+ test) | UPDATE — libellé visible, docstring |
| `src/ui/SectionCard.tsx` | UPDATE — prop `icon` optionnelle |
| `src/widgets/RoomSensorCard.tsx`, `TileTempChart.tsx` (+ tests) | DELETE **si** plus aucun usage (Task 1.3) |
| `src/pages/home-grid.ts` (+ test) | DELETE **si** plus aucun usage |
| `vitest.layout.config.ts` | NEW |
| `package.json` / `package-lock.json` | UPDATE — `@vitest/browser-playwright@4.1.10`, `playwright`, script `test:layout` |
| `.github/workflows/ci.yml`, `deploy.yml` | UPDATE — install WebKit + `test:layout` |
| `TECH_DEBT.md`, `README.md` | UPDATE |

### Ce qui reste en place (ne pas casser)

- Les pages profondes et leurs routes, `UndoToast`, `CommitTag`, `UnconfiguredFallback`.
- Les 5 autres puces de la barre, et la logique d'écriture de `PlantTile`.
- `climate()`, `vacuum()`, `lights()` et `roomSensors()` : inchangés.

### References

- [Source: _bmad-output/planning-artifacts/sprint-change-proposal-2026-11-27.md — §§ 1-5]
- [Source: _bmad-output/planning-artifacts/epics.md — Epic 13 / Story 13.1, UX-DR11, UX-DR22, UX-DR25, UX-DR34, UX-DR37, FR-6, FR9]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-accueil-v3-et-details.html — accueil v3]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/UX-DELTA-ACCUEIL-B.md — décisions 1, 6, 7, 9]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md — Layout & Spacing (amendé), Components]
- [Source: TECH_DEBT.md — TD-8, TD-9 (note d'instrument WebKit)]
- [Source: src/pages/Home.tsx, src/App.tsx, src/widgets/PlantTile.tsx, src/widgets/RoomSensorCard.tsx, src/pages/home-grid.ts, vitest.config.ts, .husky/pre-commit, .github/workflows/ci.yml, deploy.yml]
- [Source: npm registry, 2026-11-27 — `@vitest/browser-playwright@4.1.10` (peer `vitest: 4.1.10`, `playwright: *`)]
- [Source: mémoire projet — target-device-and-layout, name-the-instrument-before-claiming-verified, check-master-divergence-before-planning]

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (`claude-opus-5-5`), dev-story, 2026-11-27.

### Debug Log References

**Validation (Task 10.1), 2026-11-27, sur macOS :**

| Commande | Exit | Résultat |
|---|---|---|
| `npm run typecheck` | 0 | — |
| `npm run lint` | 0 | oxlint, aucun diagnostic |
| `npm test` | 0 | 58 fichiers, 571 tests |
| `npm run test:layout` | 0 | 1 fichier, 1 test (WebKit 27.2, playwright webkit v2388) |
| `VITE_HA_TOKEN= npm run build` | 0 | precache 9 entrées. Sans la variable vide, le garde AD-8 refuse le build local, parce que la machine de dev a un token dans `.env.local` (fichier non lu). C'est le comportement voulu ; la CI construit sans token. |

**Grep (10.2, 10.3) :**
- `rg -n "PlantTile" src/App.tsx` : vide (rc 1).
- `rg 'grid-cols-\$\{|grid-cols-\[\$' src` : une seule occurrence, dans la docstring de `home-columns.ts` qui décrit justement le piège. Aucune classe construite dans le code.

**Mesures WebKit (Playwright desktop, 1024×748, contenu maximal) :**
- Ambiance : contenu à 611 px pour un bas de colonne à 724, donc **113 px de marge**.
- Maison : contenu à 502 px, donc **222 px de marge**.
- Bas de la grille : 724 = 748 − 24.
- Hauteurs réelles : clim 162 px, titre de carte 18 px (+ 12 de marge), ligne de pièce 64 px, aspirateur 129 px, courses 143 px, lumière 196 px, arrosage 56 px. Elles servent au squelette `ConnectingZones` (6.1).

**Mutations (7.5, 10.4), toutes annulées, sources vérifiées identiques par `cmp` :**

| Mutation | Résultat |
|---|---|
| `ClimateTile` + 200 px | test de hauteur ROUGE : « column 0 overflows: +87px OVER » |
| 5ᵉ ligne de pièce | test de hauteur **VERT**. La 5ᵉ ligne (74 px) tient dans les 113 px de marge. Premier essai rouge, mais pour une mauvaise raison (assertion « exactement 4 pastilles ») : assertion corrigée en « ≥ 4 », puis vert. Voir la note AC 9. |
| 5ᵉ + 6ᵉ lignes de pièce | test de hauteur ROUGE : « +35px OVER » |
| `PlantTile` remis dans la barre | `App.topbar.test.tsx` ROUGE |
| Ordre des pièces inversé | `HomeByDomain.test.tsx` ROUGE (1 sur 5) |
| Garde hors ligne réduite à la température | `RoomRow.test.tsx` ROUGE : « goes offline when ONLY the CO₂ is stale » |

**Incident pendant le dev (consigné par transparence) :** `src/App.test.tsx` existait, suivi par git, et je l'ai écrasé avec `Write` sans l'avoir lu (règle « regarder avant d'écraser » enfreinte). Je l'ai détecté au message « updated » de l'outil et l'ai restauré à l'identique par `git checkout -- src/App.test.tsx`. Le nouveau test vit dans `src/App.topbar.test.tsx`. Ses mocks de module (`isConfigured: true`, widgets stubés) auraient cassé les deux tests existants, qui exigent l'app non configurée. Aucune perte : `git status` ne montre aucune modification de `App.test.tsx`.

**Revue en contexte frais (10.5)**, faite par un sous-agent en lecture seule à partir des AC et du diff : AC 1 à 8, 10 et 11 PASS ; AC 9 FAIL à la lettre (écart déjà consigné) ; aucun P0 ni P1. Ce que j'en ai fait :

- **F1 (P2), corrigé.** L'assertion « bas de la grille ≤ 724 » ne pouvait jamais échouer : la grille est `flex-1` dans un stage de hauteur fixe. Elle est remplacée par le bas réel du contenu de la page : tous les descendants du stage, et le contenu des cartes plus leur padding. Après correction : test vert, et mutation +200 px toujours rouge.
- **F4 (P3), corrigé.** Titre du squelette porté à 18 + 2 + 10 = 30 px (égal au vrai titre), plus `shadow-card backdrop-blur-glass` sur les cartes du squelette.
- **F2 (P2), tranché par Florian le 2026-11-27 : valeurs atténuées.** Voir « Reprise F2 » ci-dessous.
- **F3 (P3), non corrigé.** Si seul le CO₂ est stale, la pastille affiche l'heure de la température, qui est encore fraîche. Le défaut existait déjà dans `RoomSensorCard`.
- **F5 (P3), non vérifié.** La marge de 113 px a été mesurée sous macOS, pas sur le runner Linux. La CI le dira au premier push.
- **F6 (P3), hors périmètre.** `FLOOR_ORDER`, `FLOOR_LABEL` et `roomsOnFloor` ne servent plus que dans les tests, et la docstring de `rooms.ts` est périmée : à traiter dans une tâche de nettoyage séparée.

**Reprise F2 (2026-11-27), valeurs atténuées hors ligne.**

- `RoomRow` hors ligne garde CO₂, humidité et dB, en `text-text-muted`, et le CO₂ perd sa couleur de qualité d'air (comme l'ancienne carte). En bout de ligne 2 : `OfflinePill compact`, un tampon sans contour (icône + « HH:MM »), avec la phrase complète « Hors ligne · dernière donnée HH:MM » en `sr-only`.
- Espacement entre valeurs `gap-3` → `gap-2` dans tous les états, pour que les valeurs ne bougent pas au passage hors ligne.
- **Défaut trouvé en route :** sans `whitespace-nowrap`, les valeurs du Salon se compressaient et leur texte passait à la ligne sous la pastille. La première mesure donnait une marge de 0,0 px, qui ne prouvait rien. Avec `whitespace-nowrap` et la pastille encadrée, le Salon débordait de 12 px. Version finale : **10,6 px de marge** sur le Salon (WebKit macOS), tampon de 55 px.
- **Test de hauteur étendu à la largeur :** pour chaque ligne de pièce, aucun descendant au-delà du bord intérieur droit, et aucune valeur sous la pastille. Mutation « pastille longue à la place de la compacte » : **ROUGE** (« Parents: values run 61px under the offline pill »), puis annulée (`cmp`).
- Nouveau test unitaire « socket perdue » : valeurs présentes, CO₂ sans classe de couleur, heure visible, phrase complète en `sr-only`. Mutation « couleur CO₂ gardée hors ligne » : **ROUGE**, puis annulée (`cmp`).
- Limite connue : humidité à 100 % **et** dB à 3 chiffres ensemble dépasseraient d'environ 3 px. Cas improbable, non traité.
- Validation après reprise : typecheck 0, lint 0, `npm test` 0 (58 fichiers, 571 tests), `test:layout` 0, `VITE_HA_TOKEN= npm run build` 0.

**AC 12 (preuve iPad) :** validée par Florian sur l'iPad le 2026-11-27, après le déploiement de 558aa62.

### Completion Notes List

- Contexte complet créé par create-story le 2026-11-27 : guide développeur prêt.
- **Gabarit (AC 1).**
  - `HomeByDomain` rend une grille `HOME_COLUMNS[2]`, avec `grid-rows-[minmax(0,1fr)]`. La rangée vaut exactement la hauteur disponible, donc un débordement dépasse la colonne et se mesure.
  - Les colonnes sont `flex min-h-0 flex-col`, sans `overflow-hidden`. Les `SectionCard` sont en `flex-1` et remplissent leur colonne.
- **`RoomRow` (AC 3).**
  - Bouton unique de 64 px.
  - Ligne 1 : glyphe, nom, batterie, puis température héros neutre.
  - Ligne 2 : CO₂ coloré par `co2ColorClass`, humidité, dB pour le Salon seulement.
  - Hors ligne si l'une des mesures température, CO₂ ou humidité est stale. Toutes les dernières valeurs restent affichées, atténuées (CO₂ sans couleur), suivies d'un tampon compact « HH:MM » (`OfflinePill compact`), et la bordure passe en dashed (décision Florian, F2). Avant la première donnée : `Skeleton`.
  - Pas de hook `useRoomReadings` : `RoomSensorCard` est supprimée, donc il n'y a plus de logique en double à factoriser (DRY satisfait sans extraction).
- **Code mort supprimé (Task 1.3).** `RoomSensorCard`, `TileTempChart` (+ tests) et `home-grid.ts` (+ test) : plus aucun import. Restent en place `FLOOR_ORDER`, `FLOOR_LABEL` et `roomsOnFloor` (`rooms.ts`), encore testés dans `mapping.test.ts` et antérieurs à la story, ainsi que `TEMPERATURE_THRESHOLD_C`, encore utilisée par `TEMP_REFERENCE_LINES` (docstring corrigée).
- **`SectionCard`.** Nouvelle prop `icon`. Icônes `ThermometerIcon` et `HouseIcon` dans `src/ui/SectionIcons.tsx`, en SVG inline au trait, sans dépendance.
- **`PlantTile` (AC 5).**
  - Libellé visible « Arrosage » (`aria-hidden`, puisque l'`aria-label` porte déjà le nom et l'état).
  - Style de tuile : `rounded-md`, `border-tile-border`, `bg-tile-fill`, `min-h-[56px]`. Icône ramenée de 32 à 24 px.
  - Logique d'écriture intacte : les 6 tests existants restent verts, plus 1 nouveau.
- **Barre (AC 5).** 5 puces, couvertes par `App.topbar.test.tsx`, qui monte `App` configurée avec les widgets stubés.
- **Harnais (AC 8).**
  - `@vitest/browser-playwright@4.1.10`, épinglé exact parce que son peer `vitest` est exact, et `playwright@^1.65.1`.
  - `vitest.layout.config.ts` : WebKit, viewport 1024×748, `css: true`, `@tailwindcss/vite`.
  - La config jsdom exclut `*.layout.test.tsx`.
  - Le test vérifie que le CSS est réellement appliqué (`rowGap` = 14 px, ligne de pièce = 64 px) avant de mesurer.
  - Les pièces passent d'abord en direct puis indisponibles, pour obtenir la pastille avec horodatage, l'état le plus large.
- **AC 9 amendée (décision Florian, 2026-11-27).** Une 5ᵉ ligne de pièce **tient** (74 px pour 113 px de marge) ; c'est gardé comme marge. Le test mord sur un vrai débordement : +200 px sur une tuile, ou 2 lignes de plus. Le test n'a pas été durci pour coller à l'ancienne lettre de l'AC.
- **CI / déploiement (AC 8, D4).** `npx playwright install --with-deps webkit` puis `npm run test:layout`, ajoutés à `ci.yml` et à `deploy.yml`, avant le build. Pas de pre-commit.
- **Docs (AC 11).** TD-8 soldée, TD-9 « test posé » avec la marge mesurée et le rappel de la preuve iPad. `README.md`, section `## Commands`, documente `test:layout`.

### File List

- `.github/workflows/ci.yml` (M)
- `.github/workflows/deploy.yml` (M)
- `README.md` (M)
- `TECH_DEBT.md` (M)
- `package.json` (M), `package-lock.json` (M)
- `vitest.config.ts` (M)
- `vitest.layout.config.ts` (A)
- `src/App.tsx` (M)
- `src/App.topbar.test.tsx` (A)
- `src/config.ts` (M, docstring)
- `src/pages/Home.tsx` (M)
- `src/pages/HomeByDomain.tsx` (A)
- `src/pages/HomeByDomain.test.tsx` (A)
- `src/pages/HomeByDomain.layout.test.tsx` (A)
- `src/pages/home-columns.ts` (A)
- `src/pages/home-columns.test.ts` (A)
- `src/pages/home-grid.ts` (D), `src/pages/home-grid.test.ts` (D)
- `src/pages/RoomDetail.tsx` (M, commentaire)
- `src/ui/OfflinePill.tsx` (M, variante `compact`)
- `src/ui/SectionCard.tsx` (M)
- `src/ui/SectionIcons.tsx` (A)
- `src/ui/TileHeader.tsx` (M, commentaire)
- `src/widgets/PlantTile.tsx` (M), `src/widgets/PlantTile.test.tsx` (M)
- `src/widgets/RoomRow.tsx` (A), `src/widgets/RoomRow.test.tsx` (A)
- `src/widgets/RoomSensorCard.tsx` (D), `src/widgets/RoomSensorCard.test.tsx` (D)
- `src/widgets/TileTempChart.tsx` (D), `src/widgets/TileTempChart.test.tsx` (D)
- `_bmad-output/implementation-artifacts/13-1-squelette-accueil-par-domaine.md` (M), `sprint-status.yaml` (M), `deferred-work.md` (M, revue de code)

## Change Log

- 2026-11-27 — D1 à D4 ratifiées par Florian ; AC 13.1 d'`epics.md` alignée (D1/D2).
- 2026-11-27 — Story créée (create-story) après la SCP du 2026-11-27 : 13-1 de backlog à ready-for-dev, epic-13 de backlog à in-progress.
- 2026-11-27 — Implémentation (dev-story). Décisions Florian : AC 9 amendée (une 5ᵉ ligne de pièce tient), F2 tranché (valeurs atténuées hors ligne, tampon compact). Test WebKit étendu à la largeur des lignes de pièce. Reste : preuve iPad (10.6 / AC 12).
- 2026-11-27 — Preuve iPad validée par Florian ; story en review.
- 2026-11-28 — Code review : D1 tranchée (tampon sans heure → « — »), 8 patchs appliqués (heure de la mesure périmée la plus ancienne, dB dans la garde hors ligne, tests de `RoomSensorCard` repris, batteries et socket perdue mesurées, fuseau épinglé sur WebKit, TD-9 nettoyée, `vitest` épinglé), 5 points différés dans `deferred-work.md`. Story en done.
- 2026-11-28 — Note : la 13.2 (décision D1, Florian) passe les lignes de pièce à 76 px ; la 5ᵉ ligne de pièce de l'AC 9 amendée ne tient plus (marge Ambiance 65 px, TD-9).
