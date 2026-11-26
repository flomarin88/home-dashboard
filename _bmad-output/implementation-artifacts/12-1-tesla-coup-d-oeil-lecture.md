# Story 12.1: Tesla en un coup d'œil (tuile + page, lecture)

Status: ready-for-dev

<!-- Contextualisée le 2026-10-03 (create-story), sur demande directe de Florian.
     Propositions UX (heuristiques Nielsen/Krug + Hook Model) validées en séance. -->

## Story

As a Florian,
I want voir sur l'accueil si la Tesla est branchée et combien elle a de batterie,
so that je n'ouvre plus l'appli Tesla juste pour vérifier que j'ai pensé à la brancher.

## Contexte & valeur

La Tesla Model 3 du foyer est garée sur **le parking privé, avec sa borne** (courant max 16 A, `zone.home`). Florian a connecté l'intégration **Tesla Fleet** à HA : 52 entités, appareil « Tesla », zone « Parking », **commandes vérifiées** (clé virtuelle appairée). TeslaMate (`tesla.florianmarin.me`) existe mais **n'est pas exposé dans HA** → hors périmètre.

Les questions que la tuile doit trancher sans ouvrir d'appli (déclencheur interne, Hook Model) :
- le soir : **« ai-je pensé à brancher ? »** → état de recharge en mots ;
- le matin : **« combien j'ai ? »** → niveau + autonomie ;
- à tout moment : **« elle est bien fermée ? »** → alerte seulement si anormal.

Pas de récompense variable fabriquée : c'est une tuile utilitaire. La seule variation légitime est l'information elle-même (profil « Facilitateur » de la Manipulation Matrix).

12.1 est la **tracer bullet** de l'epic 12 : config dédiée (AD-19c), lecture « endormie ≠ obsolète » (AD-19a), tuile en 5ᵉ colonne (UX-DR32), page `/tesla` (UX-DR33). **Aucun geste** : les commandes arrivent en 12.2 (préconditionnement), 12.3 (recharge), 12.4 (verrouiller, optionnelle).

## Contrat d'interface HA ↔ app

Relevé par Florian le 2026-10-03 (Outils de développement → États, filtre `parking_tesla`). États observés entre parenthèses.

### Mappé en 12.1 (lecture)

| Rôle | entity_id | Notes |
|---|---|---|
| **Héros — niveau** | `sensor.parking_tesla_niveau_de_batterie` | `%`, (`70`). **Décide seul de l'obsolescence de la surface** |
| Autonomie | `sensor.parking_tesla_autonomie_de_batterie` | `km`, (`346.68488448`) → **arrondir à l'entier** |
| État de recharge | `sensor.parking_tesla_en_charge` | enum : `starting, charging, stopped, complete, disconnected, no_power` (`disconnected`) |
| Fin de charge | `sensor.parking_tesla_temps_avant_la_charge_complete` | `timestamp`, **`unavailable` hors charge** → « — », jamais « Hors ligne » |
| Limite | `number.parking_tesla_limite_de_recharge` | `%`, min 50 / max 100 (`80`) — **affichage seul** en 12.1 |
| Puissance | `sensor.parking_tesla_puissance_du_chargeur` | `kW` (`0`) |
| Vitesse de charge | `sensor.parking_tesla_vitesse_de_charge` | `km/h` (`0.0`) |
| Énergie ajoutée | `sensor.parking_tesla_energie_de_charge_ajoutee` | `kWh`, `state_class: total` (`27.04`) — énergie de la **dernière** session |
| Câble | `binary_sensor.parking_tesla_cable_de_charge` | `connectivity`, on = branché (`off`) |
| **En ligne / endormie** | `binary_sensor.parking_tesla_statut` | `connectivity` (`on`). Pilote AD-19a |
| Temp. intérieure | `sensor.parking_tesla_temperature_interieure` | `°C` (`24.9`) |
| Temp. extérieure | `sensor.parking_tesla_temperature_exterieure` | `°C` (`21.0`) |
| Climatisation | `climate.parking_tesla_climatisation` | `off` ; attrs `temperature: 21`, `current_temperature: 25`, `preset_mode` (`off, keep, dog, camp`) — **lecture seule en 12.1** |
| Dégivrage | `switch.parking_tesla_degivrage` | (`off`) |
| Siège avant gauche | `select.parking_tesla_chauffage_du_siege_avant_gauche` | `off, low, medium, high` |
| Siège avant droit | `select.parking_tesla_siege_chauffant_avant_droit` | `off, low, medium, high` |
| Volant | `select.parking_tesla_volant_chauffant` | `off, low, high` |
| Verrou | `lock.parking_tesla_verrou` | (`locked`) |
| Sentinelle | `switch.parking_tesla_mode_sentinelle` | (`on`) |
| Portières ×4 | `binary_sensor.parking_tesla_portiere_{avant,arriere}_{conducteur,passager}` | `door`, on = ouverte |
| Vitres ×4 | `binary_sensor.parking_tesla_vitre_{avant,arriere}_{conducteur,passager}` | `window`, on = ouverte |
| Coffre | `cover.parking_tesla_coffre` | (`closed`) |
| Coffre avant | `cover.parking_tesla_coffre_avant` | (`closed`) |
| Trappe de charge | `cover.parking_tesla_trappe_de_charge` | (`closed`) |
| Emplacement | `device_tracker.parking_tesla_emplacement` | (`home`) → « À la maison » / « Hors de la maison ». **Ne jamais afficher lat/long** |

### Volontairement NON mappé (FR-T5 — impossible par construction)

`button.parking_tesla_klaxonner`, `…_appel_de_phares`, `…_faire_peter`, `…_homelink`, `…_conduite_sans_cle`, `media_player.parking_tesla_lecteur_multimedia`, `update.parking_tesla_mise_a_jour`, `device_tracker.parking_tesla_destination`, `sensor.parking_tesla_distance_jusqu_a_l_arrivee`, `sensor.parking_tesla_temps_pour_arriver`, `binary_sensor.parking_tesla_utilisateur_present`, `cover.parking_tesla_vitres` (commande des vitres), `lock.parking_tesla_verrou_du_cable_de_recharge`, `sensor.parking_tesla_tension_du_chargeur` (`1` V débranché = bruit), `sensor.parking_tesla_courant_du_chargeur`.
**Réservés aux stories suivantes, pas mappés en 12.1** : `button.parking_tesla_reveiller` (12.2), `switch.parking_tesla_recharge` et l'écriture de `number.…_limite_de_recharge` / `number.parking_tesla_courant_de_recharge` (12.3), les `switch.…_climatisation_automatique_du_siege_*` et `switch.…_chauffage_automatique_du_volant` (12.2, si jugés utiles).

## Acceptance Criteria

1. **Config dédiée, hors `ENTITIES` (AD-7, AD-19c).** Les entity_id de la table « Mappé en 12.1 » vivent dans une interface `TeslaConfig` + `teslaConfig()` dans `src/entities/mapping.ts`, sur le moule `vacuumDetail()` / `electricityConfig()`. Tous sont ajoutés à `AUX_ENTITY_IDS` (gate de format). **Aucune** entité Tesla dans `ENTITIES` ; `climate()` renvoie toujours `climate.climatiseur_etage_room_temperature` — **un test le verrouille**. Aucun id de la liste « NON mappé » n'apparaît dans le bundle source (`rg parking_tesla_klaxonner src` vide, etc. — un test liste les ids interdits et vérifie qu'aucun n'est dans `teslaConfig()`).
2. **Tuile en 5ᵉ colonne RDC (UX-DR32).** `TeslaTile` est poussée **en dernier** dans la liste de tuiles du RDC de `Home.tsx` (ordre : Salon · Aspirateur · Courses · Bureau · Tesla) ; `GRID_COLS[5]` → `grid-cols-5`. L'étage n'est pas modifié. La barre supérieure n'est pas modifiée.
3. **Contenu de la tuile.** En-tête « Tesla » + icône voiture ; **valeur héros** = niveau `NN %` (tabular-nums) ; autonomie `NNN km` (entier) ; **une ligne d'état de recharge en mots** :

   | `en_charge` | Libellé |
   |---|---|
   | `charging` | « En charge » + « · pleine à HH:MM » si la fin de charge est un horodatage valide |
   | `starting` | « Démarrage de la charge » |
   | `stopped` | « Branchée · en pause » |
   | `complete` | « Charge terminée » |
   | `no_power` | « Branchée · pas de courant » |
   | `disconnected` | « Débranchée » |
   | autre / inconnu | « — » (jamais l'enum brut) |

   Le libellé ne repose **jamais sur la couleur seule** (UX-DR14).
4. **Alerte seulement si anormal (Nielsen 8).** Une ligne d'alerte apparaît **uniquement** si au moins un des cas : verrou ≠ `locked` → « Non verrouillée » ; une portière `on` → « Portière ouverte » ; une vitre `on` → « Vitre ouverte » ; coffre ou coffre avant ≠ `closed` → « Coffre ouvert ». Plusieurs cas → le **premier** dans cet ordre + « +N ». Tout normal → **aucune** ligne, et la tuile garde **la même hauteur** (pas de saut de mise en page). Une entité d'alerte `unavailable`/`unknown` ne déclenche **pas** d'alerte (ne pas crier au loup).
5. **Endormie ≠ obsolète (AD-19a).** `statut` = `on` → pied « En ligne ». `statut` = `off` → pied **« Endormie · depuis HH:MM »** où HH:MM = `last_changed` de `statut` formaté par `formatSince` (`src/hakit/stale.ts`) ; les valeurs restent affichées, **sans** pill « Hors ligne », **sans** bordure dashed. Si `statut` est `unavailable`/absent → pas de pied de fraîcheur (on ne sait pas), la règle AD-6 de l'AC 6 s'applique.
6. **Obsolescence AD-6.** Socket perdu ou niveau de batterie `unavailable`/`unknown` → dernière valeur connue + `OfflinePill` « Hors ligne · HH:MM » + bordure dashed (moule `VacuumTile` stale), via `useEntityValue` sur l'**entité héros uniquement**. Jamais de blanc ni de spinner ; avant toute donnée → `Skeleton` (moule existant).
7. **Tap → `/tesla`.** Toute la tuile est un unique `<button>` (cible ≥ 48px, NFR2) qui navigue vers `/tesla`. **Aucun autre bouton** sur la tuile. `aria-label` résume l'état (« Tesla, 70 %, débranchée »).
8. **Page `/tesla` (UX-DR33).** Route ajoutée dans `AppRoutes` (`App.tsx`). Rangée d'en-tête : `BackLink` « ‹ Accueil » + titre « Tesla » + rappel de fraîcheur (même règle que l'AC 5). Puis **trois cartes** en grille 3 colonnes, **sans scroll à 1024×748** :
   - **Recharge** : niveau, autonomie, état (libellé AC 3), limite `NN %`, puissance `kW`, vitesse `km/h`, énergie ajoutée `kWh` (libellée « Dernière charge »), fin de charge `HH:MM` ou « — », câble « Branché / Débranché » ;
   - **Confort** : intérieur / extérieur `°C`, climatisation « Arrêtée » ou « En marche · 21 °C », dégivrage « Arrêté / En marche », siège gauche / siège droit / volant en mots (`off`→« Arrêt », `low`→« Doux », `medium`→« Moyen », `high`→« Fort ») ;
   - **État** : verrou « Verrouillée / Non verrouillée », sentinelle « Active / Inactive », portières (« Toutes fermées » ou la liste des ouvertes), vitres (idem), coffre, coffre avant, trappe, emplacement « À la maison / Hors de la maison ».
   Les états de confort sont du **texte**, rien qui ressemble à un interrupteur (Nielsen 4). Un champ sans objet ou `unavailable` rend « — » ; **seule l'entité héros** déclenche l'état « Hors ligne » de la page.
9. **Lecture seule.** Aucun `useService`, aucun `callService`, aucun `useOptimisticControl` dans les fichiers de cette story (un `rg` en Validation le prouve).
10. **Preuve sur l'iPad (TD-9).** Florian valide sur l'appareil : rangée RDC à 5 colonnes lisible (sparkline du Salon, Courses, Bureau non tronqués de façon gênante), tuile Tesla complète dans ~190px, page `/tesla` sans scroll ; captures ou validation écrite consignées dans le Debug Log. **Chrome/Mac ne prouve rien pour le rendu kiosque** (mémoire « nommer l'instrument »).

## Tasks / Subtasks

- [ ] **Task 0 — Observer la voiture endormie (Florian + dev, hors repo) (AC: 5, 6)**
  - [ ] 0.1 Laisser la voiture s'endormir (≈ 15-30 min sans usage, sentinelle **coupée** — la sentinelle empêche le sommeil). Relever dans HA : `binary_sensor.parking_tesla_statut` passe-t-il à `off` ?
  - [ ] 0.2 Pendant le sommeil : `sensor.parking_tesla_niveau_de_batterie` et les autres **gardent-ils leur valeur** ou passent-ils `unavailable` ? Noter le résultat dans le Debug Log.
  - [ ] 0.3 **Si les entités passent `unavailable` pendant le sommeil** : l'AC 5 tel qu'écrit est faux (la surface tomberait en « Hors ligne » chaque nuit). STOP, remonter à Florian avant de coder l'AC 5/6 ; piste : tester `statut` **avant** l'obsolescence (endormie l'emporte sur unavailable).
  - [ ] 0.4 Noter : la sentinelle est `on` aujourd'hui → la voiture ne dort peut-être jamais en pratique ; l'état « endormie » reste à coder (il arrivera dès qu'on coupe la sentinelle).
- [ ] **Task 1 — Mapping dédié (AC: 1)**
  - [ ] 1.1 `TeslaConfig` (champs nommés par rôle, pas un tableau anonyme : `batteryLevel`, `range`, `chargingState`, `chargeEndsAt`, `chargeLimit`, `chargerPower`, `chargeRate`, `energyAdded`, `cable`, `online`, `insideTemp`, `outsideTemp`, `climate`, `defrost`, `seatLeft`, `seatRight`, `steeringWheel`, `lock`, `sentry`, `doors: LabelledEntity[]`, `windows: LabelledEntity[]`, `trunk`, `frunk`, `chargePort`, `location`) + `TESLA` + `teslaConfig()`. Docstring : source Fleet, date du relevé, **pourquoi hors `ENTITIES`** (AD-19c).
  - [ ] 1.2 Ajouter tous les ids à `AUX_ENTITY_IDS`.
  - [ ] 1.3 `mapping.test.ts` : gate de format ; `climate()` inchangé ; `ENTITIES` sans `parking_tesla` ; aucun id interdit (liste FR-T5) dans `Object.values` aplatis de `teslaConfig()`.
- [ ] **Task 2 — Formatage pur `src/widgets/tesla-format.ts` (AC: 3, 4, 5, 8)** — moule `vacuum-status.ts` / `weather-format.ts`
  - [ ] 2.1 `chargingLabel(state, endsAtIso)` — table AC 3 ; horodatage invalide/`unavailable` → pas de « pleine à ».
  - [ ] 2.2 `roundKm(raw)` → entier ou `null` ; `parsePercent` (réutiliser `parseBattery` de `vacuum-status.ts` si le contrat colle — **DRY**, ne pas réécrire).
  - [ ] 2.3 `teslaAlert({lock, doors[], windows[], trunk, frunk})` → `{ text, extra } | null` (ordre et règle « unavailable ne crie pas » de l'AC 4).
  - [ ] 2.4 `freshnessLabel(statutState, statutLastChanged)` → « En ligne » / « Endormie · depuis HH:MM » / `null` (réutilise `formatSince`).
  - [ ] 2.5 `seatHeatLabel`, `openListLabel` (portières/vitres « Toutes fermées » ou liste).
  - [ ] 2.6 `tesla-format.test.ts` : chaque branche de chaque table, y compris `unknown`, `unavailable`, `null`, enum inconnu.
- [ ] **Task 3 — `src/widgets/TeslaTile.tsx` (AC: 2-7)**
  - [ ] 3.1 Lit le héros via `useEntityValue` (obsolescence AD-6) ; les autres via `useEntity(..., { returnNullIfNotFound: true })`.
  - [ ] 3.2 États : skeleton / normal / endormie / stale. Hauteur constante avec ou sans ligne d'alerte (réserver la ligne : `min-h` ou ligne vide `aria-hidden`).
  - [ ] 3.3 `TeslaIcons.tsx` si une icône voiture est nécessaire (moule `ConsumptionIcons.tsx`, SVG inline, `currentColor`) — pas de nouvelle dépendance.
  - [ ] 3.4 `TeslaTile.test.tsx` (moule `VacuumTile.test.tsx`, `vi.mock("@hakit/core")`) : héros + km arrondi ; chaque libellé de recharge clé ; alerte présente/absente ; endormie ; stale ; tap → `/tesla` ; **aucun bouton autre que la tuile** (`getAllByRole("button")` longueur 1).
- [ ] **Task 4 — Intégration accueil (AC: 2)**
  - [ ] 4.1 `Home.tsx` : `tiles.push(<TeslaTile key="tesla" />)` **après** la boucle des lumières, sur `floor === "rdc"`, garde `teslaConfig()` défini. Mettre à jour la docstring de `HomeContent` (ordre des tuiles RDC).
  - [ ] 4.2 `Home.test.tsx` / `home-grid.test.ts` : le RDC porte 5 tuiles → `grid-cols-5` ; l'étage reste à 4.
  - [ ] 4.3 `ConnectingZones` (App.tsx) : vérifier si le squelette doit refléter 5 colonnes au RDC pour éviter le saut connecting→connected (lire le code ; corriger seulement si le squelette mime la rangée).
- [ ] **Task 5 — Page `src/pages/TeslaDetail.tsx` + route (AC: 8, 9)**
  - [ ] 5.1 Route `/tesla` dans `AppRoutes`. `BackLink` : **vérifié le 2026-10-03, il est dupliqué localement dans 5 pages** (`VacuumDetail.tsx:234`, `ClimateDetail.tsx:187`, `RoomDetail.tsx:187`, `WeatherDetail.tsx:321`, `ElectricityDetail.tsx:974`). Suivre le précédent (copie locale identique). L'extraire vers `src/ui/` est un refactor **distinct**, à proposer hors de cette story (Rule 6).
  - [ ] 5.2 Trois cartes (moule `Tile`/`SectionCard` de `VacuumDetail`), grille 3 colonnes, `overflow-hidden`, zéro scroll.
  - [ ] 5.3 `TeslaDetail.test.tsx` : chaque carte rend ses lignes ; « — » pour fin de charge `unavailable` **sans** « Hors ligne » ; endormie ; stale piloté par le héros seul ; non configuré → message « Tesla non configurée » + `BackLink`.
- [ ] **Task 6 — Doc (Doc Impact)**
  - [ ] 6.1 `docs/home-assistant.md` : section « Tesla — état (Story 12.1) » : intégration Tesla Fleet, ids mappés, ids exclus et **pourquoi** (FR-T5), comportement de sommeil observé en Task 0, effet de la sentinelle sur le sommeil.
- [ ] **Task 7 — Validation**
  - [ ] 7.1 `npm run typecheck`, `npm run lint`, `npm test` (suite complète, exit codes au Debug Log).
  - [ ] 7.2 `rg -n "useService|callService|useOptimisticControl" src/widgets/TeslaTile.tsx src/widgets/tesla-format.ts src/pages/TeslaDetail.tsx` → vide (AC 9).
  - [ ] 7.3 `rg -n "parking_tesla" src --glob '!*.test.*'` → uniquement `src/entities/mapping.ts`.
  - [ ] 7.4 Mutations ciblées (pratique 9.4/9.5) : inverser la règle « unavailable ne crie pas », retirer l'arrondi km, inverser `statut` on/off, pousser la Tesla dans `ENTITIES` → au moins un test rouge chaque fois.
  - [ ] 7.5 Preuve iPad (AC 10) par Florian.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

- **Moule tuile + page** : `src/widgets/VacuumTile.tsx` (tuile riche, stale dashed + `OfflinePill`, navigation vers page détail) et `src/pages/VacuumDetail.tsx` (page à cartes, `BackLink`, `overflow-hidden`, zéro scroll, garde « non configuré »).
- **Config dédiée** : `vacuumDetail()` / `VACUUM_DETAIL` et `electricityConfig()` dans `src/entities/mapping.ts:268-352, 488-520` ; `LabelledEntity` existe déjà (mapping.ts:268) — l'utiliser pour portières/vitres.
- **Gate des ids** : `AUX_ENTITY_IDS` + `assertWellFormedAuxIds` (mapping.ts:642-668), exécuté en dev et en test.
- **Obsolescence** : `useEntityValue` (`src/hakit/useEntityValue.ts`) — valeur, `isStale`, `loading`, `since` ; `isStale` / `formatSince` (`src/hakit/stale.ts`).
- **Batterie** : `parseBattery` / `batteryColorClass` (`src/widgets/vacuum-status.ts`), `BatteryPill` (`src/ui/BatteryPill.tsx`) — la couleur de niveau existe déjà (vert ≥ 50, ambre ≥ 20, rouge) ; le **chiffre** porte l'état, la couleur n'est qu'un renfort.
- **Grille accueil** : `GRID_COLS` (`src/pages/home-grid.ts`) dérive les colonnes de la **liste** des tuiles — ajouter la tuile à la liste suffit, ne jamais coder `grid-cols-5` en dur.

### Pièges identifiés (à ne pas redécouvrir)

1. **`climate()` renvoie le premier `climate`** (mapping.ts:263-265) : mettre la Tesla dans `ENTITIES` détournerait la tuile Climatisation de l'étage **sans erreur**. Idem `roomSensors()` qui filtre `sensor` par pièce. → config dédiée (AD-19c), verrouillée par test.
2. **`last_reported` n'atteint pas le client** : `home-assistant-js-websocket/dist/entities.js` ne mappe que `lc` (last_changed) et `lu` (last_updated) — vérifié 2026-10-03. Une valeur inchangée n'avance **pas** `last_changed`, donc on ne peut pas dater « le dernier relevé » d'un capteur stable. D'où la datation par le `last_changed` de `statut` (heure d'endormissement). Cohérent avec AD-18a (branche 11-1), qui fait le même constat.
3. **Champs optionnels ≠ obsolescence** : `temps_avant_la_charge_complete` est `unavailable` dès que la voiture ne charge pas. Si on le passe par `useEntityValue`, la page afficherait « Hors ligne » en permanence. Seule l'entité héros pilote l'obsolescence (AC 6, 8).
4. **Autonomie** : l'état brut est `346.68488448` — arrondir, ne jamais afficher de décimales.
5. **Énergie ajoutée** (`state_class: total`, `27.04`) = énergie de la **dernière session** de charge, pas du jour : libeller « Dernière charge », jamais « Aujourd'hui » (UX-DR30).
6. **Sentinelle `on` empêche le sommeil** : en pratique la voiture peut ne jamais être « endormie » ; ne pas en conclure que l'état est inutile (Task 0.4).
7. **Emplacement** : `device_tracker` porte lat/long en attributs — **ne jamais les afficher** sur un écran mural (seulement « À la maison / Hors de la maison » via l'état `home` / `not_home` / nom de zone).
8. **Largeur ~190px** : toutes les tuiles RDC rétrécissent. Le titre « Courses », la sparkline du Salon et le libellé « Bureau » doivent rester lisibles — seule la preuve iPad tranche (UX-DR25/32, TD-9).

### Heuristiques appliquées (raison des AC)

- **Nielsen 1 (visibilité de l'état)** : « Endormie · depuis HH:MM » plutôt qu'un chiffre nu ; « Hors ligne » distinct de « endormie ».
- **Nielsen 4 (cohérence)** : rien de ce qui ressemble à un interrupteur n'est non-touchable en 12.1.
- **Nielsen 8 (minimalisme)** : l'alerte n'existe que si quelque chose est anormal ; la tuile ne liste pas 4 portières fermées.
- **UX-DR14** : chaque état porté par un mot, jamais par la couleur seule.
- **Krug « Don't make me think »** : « Débranchée » plutôt que `disconnected`, « Doux / Fort » plutôt que `low/high`.

### Project Structure Notes

| Fichier | Statut |
|---|---|
| `src/entities/mapping.ts` | UPDATE — `TeslaConfig`, `TESLA`, `teslaConfig()`, `AUX_ENTITY_IDS` |
| `src/entities/mapping.test.ts` | UPDATE |
| `src/widgets/tesla-format.ts` + `.test.ts` | NEW |
| `src/widgets/TeslaTile.tsx` + `.test.tsx` | NEW |
| `src/widgets/TeslaIcons.tsx` | NEW (si icône nécessaire) |
| `src/pages/TeslaDetail.tsx` + `.test.tsx` | NEW |
| `src/pages/Home.tsx` (+ test) | UPDATE — tuile poussée en dernier au RDC, docstring |
| `src/App.tsx` | UPDATE — route `/tesla` ; squelette `ConnectingZones` à vérifier |
| `docs/home-assistant.md` | UPDATE — section Tesla |

Nommage : français dans l'UI et la doc, anglais dans le code (convention du dépôt). Aucune nouvelle dépendance.

### Ce qui reste en place (ne pas casser)

- Rangée de l'étage (4 tuiles) et barre supérieure (`TopBarSlots`, 6 éléments) : **inchangées**.
- `climate()`, `vacuum()`, `lights()`, `roomSensors()` : comportement identique (tests existants verts + test neuf AC 1).
- `UnconfiguredFallback` : la Tesla est HA-native, elle **n'y apparaît pas** (contrairement à Courses).

### Décisions tranchées

- Placement **B** (5ᵉ colonne RDC) — Florian, 2026-10-03.
- Gestes irréversibles exclus par construction (FR-T5) — Florian, 2026-10-03 (non contesté après proposition).
- Lecture 100 % Tesla Fleet ; TeslaMate hors HA → hors périmètre.
- Pas de sprint-change-proposal séparé — Florian, 2026-10-03.

### Décisions ouvertes / dépendances

- **Task 0** conditionne l'AC 5 (voir 0.3 : STOP si les entités passent `unavailable` en dormant).
- Paliers de limite de recharge (12.3) : défaut 80/90/100 %, à confirmer.
- Délai d'expiration des commandes (12.2) : à mesurer, pas à choisir.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — FR-T1…T5, AD-19, UX-DR32, UX-DR33, Epic 12 / Story 12.1]
- [Source: _bmad-output/planning-artifacts/epics.md — UX-DR14, UX-DR25, UX-DR27, UX-DR30, AD-6 (obsolescence), AD-7 (mapping)]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-home-dashboard-2026-07-12/ARCHITECTURE-SPINE.md — AD-3, AD-5, AD-6, AD-7, AD-10, AD-11]
- [Source: src/entities/mapping.ts:186-352, 642-697] — précédents config dédiée et gates
- [Source: src/widgets/VacuumTile.tsx, src/pages/VacuumDetail.tsx] — moule tuile riche + page
- [Source: src/hakit/useEntityValue.ts, src/hakit/stale.ts] — obsolescence
- [Source: src/pages/home-grid.ts, src/pages/Home.tsx] — grille dérivée de la liste
- [Source: node_modules/home-assistant-js-websocket/dist/entities.js:9-57] — `lc`/`lu` seulement, pas de `last_reported`
- [Source: feat/11-1-tuile-temps-de-trajet : epics.md AD-18a] — même constat sur `last_reported`
- [Source: mémoire projet — target-device-and-layout, name-the-instrument-before-claiming-verified]

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

- Contexte complet créé par create-story le 2026-10-03 — guide développeur prêt.

### File List

## Change Log

- 2026-10-03 — Story créée (create-story) : epic 12 ajouté à `epics.md` (FR-T1…T5, AD-19, UX-DR32-33, stories 12.1-12.4) et à `sprint-status.yaml`.
