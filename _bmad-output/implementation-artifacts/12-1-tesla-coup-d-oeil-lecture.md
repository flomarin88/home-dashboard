---
baseline_commit: 6d5aa386d9f50a7d6081ddad2cdd83a24dde399b
---

# Story 12.1: Tesla en un coup d'œil (carte d'accueil + page, lecture)

Status: review

<!-- Contextualisée le 2026-10-03 (create-story), sur demande directe de Florian.
     Propositions UX (heuristiques Nielsen/Krug + Hook Model) validées en séance.
     REPRISE le 2026-11-28 (create-story), demandée par Florian (« on passe à la première story pour
     la tuile Tesla ») : la tuile en 5ᵉ colonne RDC (UX-DR32) est remplacée par la carte Tesla en tête
     de la colonne droite de l'accueil par domaine (UX-DR38, SCP 2026-11-27) ; la page prend l'en-tête
     commun de 13.6 ; la tuile Courses quitte l'accueil pour faire la place (Florian, même séance).
     Conservés : mapping Tesla Fleet, exclusion par construction (FR-T5), AD-19 (endormie ≠ obsolète),
     formatage pur, Task 0. -->

## Story

As a Florian,
I want voir sur l'accueil si la Tesla est branchée, combien elle a de batterie et quelle température il fait dedans,
so that je n'ouvre plus l'appli Tesla juste pour vérifier que j'ai pensé à la brancher.

## Contexte & valeur

La Tesla Model 3 du foyer est garée sur **le parking privé, avec sa borne** (courant max 16 A, `zone.home`). Florian a connecté l'intégration **Tesla Fleet** à HA : 52 entités, appareil « Tesla », zone « Parking », **commandes vérifiées** (clé virtuelle appairée). TeslaMate n'est **pas exposé dans HA** → hors périmètre.

Les questions que la carte doit trancher sans ouvrir d'appli (déclencheur interne, Hook Model) :
- le soir : **« ai-je pensé à brancher ? »** → état de recharge en mots ;
- le matin : **« combien j'ai ? »** → niveau + autonomie ;
- l'hiver : **« il fait froid dedans ? »** → température de l'habitacle (la clim pilotable arrive en 12.2) ;
- à tout moment : **« elle est bien fermée ? »** → alerte seulement si anormal.

Pas de récompense variable fabriquée : c'est une carte utilitaire (profil « Facilitateur » de la Manipulation Matrix).

12.1 est la **tracer bullet** de l'epic 12 : config dédiée (AD-19c), lecture « endormie ≠ obsolète » (AD-19a), carte d'accueil (UX-DR38), page `/tesla` (UX-DR33). **Aucun geste** : la clim (−/+ et « Lancer la clim à N° ») arrive en 12.2, la recharge en 12.3, le verrouillage (optionnel) en 12.4.

**Ce que la reprise change par rapport au 2026-10-03** :

| Avant (caduc) | Maintenant |
|---|---|
| `TeslaTile` en 5ᵉ colonne RDC, `GRID_COLS[5]` (AC 2, UX-DR32) | `TeslaCard` en **tête de la colonne droite** de `HomeByDomain`, au-dessus d'« Extérieur » (UX-DR11, UX-DR38). `GRID_COLS` / `home-grid.ts` n'existent plus (13.1) |
| Tuile : niveau, km, état, alerte, pied de fraîcheur | Carte : niveau + km + état, **barre de niveau avec repère de limite**, « Pleine à HH:MM · lim. N % » + puissance, **ligne Habitacle (dedans · dehors)**, alerte si anormal, fraîcheur dans le titre (maquette v3) |
| `aria-label` « Tesla, 70 %, débranchée » | Nom VoiceOver composé avec les états (même mécanique que la carte Extérieur de 4.2, demandée par Florian le 2026-11-28) |
| Page avec `BackLink` copié | `PageHeader` (13.6), fraîcheur dans son emplacement droit |
| Courses dans la carte « Maison » | **Courses retirée de l'accueil** (Florian, 2026-11-28) pour faire la place à la carte |

**Contrainte mesurée : la hauteur de la colonne droite.** Mesure WebKit du 2026-11-28 (contenu maximal, en ligne), colonne de 650 px de large et 634 px de haut (90 → 724) :

| Bloc | Hauteur |
|---|---|
| Carte Extérieur (4.2) | 132 px |
| Carte Maison : en-tête 47 px + tuiles en grille 2 colonnes (Aspirateur 129 · Courses 143 / Bureau 196 · Arrosage 56) + padding 16 | 488 px (`flex-1`, contenu 412 px) |
| **Marge sous le contenu** | **76 px** |

Sans Courses, la grille Maison passe à Aspirateur · Bureau (196) / Arrosage (56) : environ 87 px gagnés, marge ≈ **160 px**. La carte Tesla et son écart de 14 px doivent y tenir : **carte ≤ ~145 px**. La carte de la maquette (sans les commandes de 12.2) est estimée à **~170 px** ; avec la grille Maison en 3 colonnes (Aspirateur · Bureau · Arrosage sur une rangée de 196 px), la marge monte à ≈ 230 px. D'où la décision D1.

## Contrat d'interface HA ↔ app

Relevé par Florian le 2026-10-03 (Outils de développement → États, filtre `parking_tesla`). États observés entre parenthèses.

### Mappé en 12.1 (lecture)

| Rôle | entity_id | Notes |
|---|---|---|
| **Héros — niveau** | `sensor.parking_tesla_niveau_de_batterie` | `%`, (`70`). **Décide seul de l'obsolescence de la surface** |
| Autonomie | `sensor.parking_tesla_autonomie_de_batterie` | `km`, (`346.68488448`) → **arrondir à l'entier** |
| État de recharge | `sensor.parking_tesla_en_charge` | enum : `starting, charging, stopped, complete, disconnected, no_power` (`disconnected`) |
| Fin de charge | `sensor.parking_tesla_temps_avant_la_charge_complete` | `timestamp`, **`unavailable` hors charge** → « — », jamais « Hors ligne » |
| Limite | `number.parking_tesla_limite_de_recharge` | `%`, min 50 / max 100 (`80`) — **affichage seul** en 12.1 (repère sur la barre) |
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

1. **Config dédiée, hors `ENTITIES` (AD-7, AD-19c).** Les entity_id de la table « Mappé en 12.1 » vivent dans une interface `TeslaConfig` + `teslaConfig()` dans `src/entities/mapping.ts`, sur le moule `camerasConfig()` / `electricityConfig()`. Tous sont ajoutés à `AUX_ENTITY_IDS` (gate de format), et un test vérifie leur **appartenance** via `auxEntityIds()` (constat P2-1 de la revue 4.2). **Aucune** entité Tesla dans `ENTITIES` ; `climate()` renvoie toujours la clim de l'étage — **un test le verrouille**. Un test liste les ids interdits (FR-T5) et vérifie qu'aucun n'est dans `teslaConfig()`.

2. **La tuile Courses quitte l'accueil (Florian, 2026-11-28).** `CoursesTile` n'est plus rendue par `HomeByDomain`. Le composant, la route `/courses`, la page `CoursesDetail` et le repli « HA non configuré » de `Home.tsx` **restent** (rien n'est supprimé : réversible en une ligne). Conséquence assumée, à dire à Florian dans le récit de fin : **la page `/courses` n'a plus d'entrée** depuis l'accueil configuré. Le test de composition `HomeByDomain.test.tsx` qui exigeait Courses dans « Maison » est **mis à jour pour la nouvelle exigence** (changement de spécification décidé par Florian, pas une correction de test pour masquer un bug — T0.3).

3. **Carte Tesla en tête de la colonne droite (UX-DR38).** `TeslaCard` est rendue dans `HomeByDomain`, colonne droite, **avant** `OutdoorCard`, gardée par `teslaConfig()` défini. `SectionCard` titrée « Tesla › » avec une icône voiture (SVG inline `currentColor` dans `src/ui/SectionIcons.tsx`, aucune dépendance). La fraîcheur (AC 6) occupe l'emplacement `right` du titre.

4. **Contenu de la carte (lecture seule, maquette v3 sans les commandes de 12.2).** De haut en bas :
   - **Rangée héros** : niveau `NN %` (texte 30 px, tabular-nums) ; autonomie `NNN km` (entier) ; à droite, l'**état de recharge en mots** avec une icône prise quand la voiture est branchée :

     | `en_charge` | Libellé |
     |---|---|
     | `charging` | « En charge » |
     | `starting` | « Démarrage de la charge » |
     | `stopped` | « Branchée · en pause » |
     | `complete` | « Charge terminée » |
     | `no_power` | « Branchée · pas de courant » |
     | `disconnected` | « Débranchée » |
     | autre / inconnu | « — » (jamais l'enum brut) |

   - **Barre de niveau** (12 px) remplie au niveau, couleur `batteryColorClass`, avec un **repère de limite** (trait 2 px à la position de la limite). `aria-hidden` : les chiffres portent l'information.
   - **Ligne recharge** : en charge avec une fin valide → « Pleine à HH:MM · lim. N % » à gauche et « N kW » à droite ; sinon « Limite N % » (et rien à droite). Fin de charge `unavailable` → pas de « Pleine à ».
   - **Ligne Habitacle** : « Habitacle 24,9° · ext. 8° » (une décimale au plus, virgule française, valeur absente → « — »). À droite de cette même ligne, l'**alerte** de l'AC 5 quand il y en a une : la hauteur de la carte ne change jamais avec l'alerte.
   Chaque état est porté par un mot ; la couleur ne fait que renforcer (UX-DR14). Si la décision D1 retient une variante réduite, la liste ci-dessus est amputée exactement de ce que D1 retire, rien d'autre.

5. **Alerte seulement si anormal (Nielsen 8).** Une alerte apparaît **uniquement** si au moins un des cas : verrou ≠ `locked` → « Non verrouillée » ; une portière `on` → « Portière ouverte » ; une vitre `on` → « Vitre ouverte » ; coffre ou coffre avant ≠ `closed` → « Coffre ouvert ». Plusieurs cas → le **premier** dans cet ordre + « +N ». Tout normal → **aucune** alerte. Une entité d'alerte `unavailable`/`unknown`/absente ne déclenche **pas** d'alerte (ne pas crier au loup).

6. **Endormie ≠ obsolète (AD-19a).** `statut` = `on` → « En ligne ». `statut` = `off` → **« Endormie · depuis HH:MM »**, HH:MM = `last_changed` de `statut` formaté par `formatSince` ; les valeurs restent affichées, **sans** « Hors ligne », **sans** bordure dashed. `statut` `unavailable`/absent → pas d'indication de fraîcheur, l'AC 7 s'applique.

7. **Obsolescence AD-6.** Socket **perdu** (pas pendant la première connexion `pending`, constat P2-6 de 4.2) ou niveau de batterie `unavailable`/`unknown` → dernière valeur connue + « Hors ligne · HH:MM » à la place de la fraîcheur + bordure dashed (`SectionCard` `stale`), via `useEntityValue` sur l'**entité héros uniquement**. Avant toute donnée → `Skeleton`. Jamais de blanc ni de spinner.

8. **Toucher → `/tesla`, nom VoiceOver complet.** Toute la carte est **un seul** `<button>` (cible ≥ 48 px, NFR2) qui navigue vers `/tesla`. **Aucun autre bouton** dans la carte. Son nom accessible est composé (`aria-labelledby` sur des phrases masquées, moule `OutdoorCard`) : « Tesla — 70 %, 347 km, En charge, pleine à 06:10, limite 80 % ; habitacle 24,9° ; Portière ouverte ; En ligne — ouvrir la page Tesla » (les morceaux absents sont omis).

9. **L'accueil tient toujours à 1024×748 sans scroll (UX-DR25, TD-9).** `HomeByDomain.layout.test.tsx` rend la carte Tesla dans ses états les plus hauts (en charge avec fin et puissance, alerte « Portière ouverte +2 », « Endormie · depuis HH:MM » ; puis hors ligne) avec le contenu maximal existant, et vérifie : pas de débordement du stage, la colonne droite contient ses trois cartes, aucune ligne de la carte Tesla rognée ni débordant à droite (texte le plus long : « Branchée · pas de courant », « Démarrage de la charge »). Marges consignées. Le test **doit tomber rouge** si la carte grandit de la marge mesurée (mutation 7.6).

10. **Page `/tesla` (UX-DR33), sans scroll.** Route ajoutée dans `AppRoutes`. En-tête : `PageHeader` titre « Tesla », icône voiture, emplacement droit = fraîcheur (AC 6) + « · à la maison » / « · hors de la maison » (emplacement en mots, jamais lat/long). Puis **trois cartes** en grille 3 colonnes :
    - **Recharge** : niveau (40 px), autonomie, barre avec repère de limite, état (libellé AC 4), « Pleine à » `HH:MM` ou « — », puissance `kW` + vitesse `km/h`, « Dernière charge » `kWh`, câble « Branché / Débranché », limite `NN %` ;
    - **Habitacle** : dedans / dehors `°C`, climatisation « Arrêtée » ou « En marche · 21 ° », dégivrage « Arrêté / En marche », siège gauche / droit / volant en mots (`off`→« Arrêt », `low`→« Doux », `medium`→« Moyen », `high`→« Fort ») ;
    - **État** : verrou « Verrouillée / Non verrouillée », sentinelle « Active / Inactive », portières (« Toutes fermées » ou la liste des ouvertes), vitres (idem), coffre et coffre avant, trappe de charge, emplacement.
    Les états sont du **texte**, rien qui ressemble à un interrupteur (Nielsen 4). Champ sans objet ou `unavailable` → « — » ; **seule l'entité héros** déclenche « Hors ligne ». Garde « non configurée » : « Tesla non configurée » + `PageHeader`. Un test WebKit (`TeslaDetail.layout.test.tsx`, harnais `kiosk-frame` / `kiosk-measure`) vérifie que la page tient, contenu maximal, en ligne et hors ligne.

11. **Lecture seule.** Aucun `useService`, `callService` ni `useOptimisticControl` dans les fichiers de cette story (`rg` en Validation).

12. **Preuve sur l'iPad (TD-9).** Florian valide sur l'appareil : l'accueil ne défile pas avec les trois cartes de la colonne droite ; la carte Tesla est complète ; la page `/tesla` ne défile pas ; VoiceOver annonce l'état. Captures ou validation écrite au Debug Log. **Chrome/Mac ne prouve rien pour le rendu kiosque** (mémoire « nommer l'instrument »).

## Tasks / Subtasks

- [ ] **Task 0 — Observer la voiture endormie (Florian + dev, hors repo) (AC : 6, 7)**
  - [ ] 0.1 Laisser la voiture s'endormir (≈ 15-30 min sans usage, sentinelle **coupée** — la sentinelle empêche le sommeil). Relever : `binary_sensor.parking_tesla_statut` passe-t-il à `off` ?
  - [ ] 0.2 Pendant le sommeil : `sensor.parking_tesla_niveau_de_batterie` et les autres **gardent-ils leur valeur** ou passent-ils `unavailable` ? Noter au Debug Log.
  - [ ] 0.3 **Si les entités passent `unavailable` pendant le sommeil** : l'AC 6 tel qu'écrit est faux (la carte tomberait en « Hors ligne » chaque nuit). STOP, remonter à Florian avant de coder les AC 6/7 ; piste : tester `statut` **avant** l'obsolescence (endormie l'emporte sur unavailable).
  - [ ] 0.4 Noter : la sentinelle est `on` aujourd'hui → la voiture ne dort peut-être jamais en pratique ; l'état « endormie » reste à coder.
- [x] **Task 1 — Mapping dédié (AC : 1)**
  - [x] 1.1 `TeslaConfig` (champs nommés par rôle : `batteryLevel`, `range`, `chargingState`, `chargeEndsAt`, `chargeLimit`, `chargerPower`, `chargeRate`, `energyAdded`, `cable`, `online`, `insideTemp`, `outsideTemp`, `climate`, `defrost`, `seatLeft`, `seatRight`, `steeringWheel`, `lock`, `sentry`, `doors: LabelledEntity[]`, `windows: LabelledEntity[]`, `trunk`, `frunk`, `chargePort`, `location`) + `TESLA` + `teslaConfig()`. Docstring : source Fleet, date du relevé, **pourquoi hors `ENTITIES`** (AD-19c), liste FR-T5.
  - [x] 1.2 Ajouter tous les ids à `AUX_ENTITY_IDS`.
  - [x] 1.3 `mapping.test.ts` : gate de format ; appartenance à `auxEntityIds()` ; `climate()` inchangé ; `ENTITIES` sans `parking_tesla` ; aucun id interdit (FR-T5) dans les valeurs aplaties de `teslaConfig()`.
- [x] **Task 2 — Formatage pur `src/widgets/tesla-format.ts` (AC : 4, 5, 6, 8, 10)**
  - [x] 2.1 `chargingLabel(state)` (table AC 4) ; `chargeLine({ state, endsAt, limit, power })` → `{ left, right }` (« Pleine à HH:MM · lim. N % » / « N kW », ou « Limite N % »).
  - [x] 2.2 `roundKm(raw)` → entier ou `null` ; pourcentage via `parseBattery` (`vacuum-status.ts`) — **DRY**.
  - [x] 2.3 `formatTemp(raw)` → « 24,9° » (virgule, une décimale au plus) ou « — » ; `cabinLine(inside, outside)` → « Habitacle 24,9° · ext. 8° ». Chercher d'abord un formateur existant (`rg "toLocaleString\\(\"fr-FR\"|maximumFractionDigits" src/widgets`, `weather-format.ts`, `room-sensor-format.ts`) et le réutiliser s'il colle.
  - [x] 2.4 `teslaAlert({ lock, doors[], windows[], trunk, frunk })` → `{ text, extra } | null` (ordre et règle « unavailable ne crie pas » de l'AC 5).
  - [x] 2.5 `freshnessLabel(statutState, statutLastChanged)` → « En ligne » / « Endormie · depuis HH:MM » / `null` (réutilise `formatSince`).
  - [x] 2.6 `seatHeatLabel`, `openListLabel` (« Toutes fermées » ou la liste), `locationLabel` (`home` → « À la maison », autre état → « Hors de la maison », absent → `null`).
  - [x] 2.7 `spokenTesla(…)` → la phrase VoiceOver de l'AC 8 (morceaux absents omis).
  - [x] 2.8 `tesla-format.test.ts` : chaque branche de chaque table, y compris `unknown`, `unavailable`, `null`, enum inconnu, minuit pour la fin de charge.
- [x] **Task 3 — Faire la place : Courses hors de l'accueil + disposition retenue en D1 (AC : 2, 9)**
  - [x] 3.1 `HomeByDomain.tsx` : retirer `<CoursesTile />` et son import ; appliquer la disposition de la carte Maison retenue en D1 (2 ou 3 colonnes, classe Tailwind **littérale**). Docstring à jour (Courses retirée le 2026-11-28 et pourquoi ; `/courses` sans entrée).
  - [x] 3.2 `HomeByDomain.test.tsx` : la composition exige Courses **absente** de l'accueil configuré (nouvelle exigence, AC 2) ; Aspirateur, lumières, Arrosage toujours dans « Maison ».
  - [x] 3.3 Ne **pas** toucher à `CoursesTile.tsx`, `CoursesDetail.tsx`, la route `/courses`, ni au repli non configuré de `Home.tsx`.
- [x] **Task 4 — Carte `src/widgets/TeslaCard.tsx` (AC : 3-8)**
  - [x] 4.1 Héros via `useEntityValue` (obsolescence AD-6) ; les autres via `useEntity(…, { returnNullIfNotFound: true })` ou `useEntityValue(...).value` **sans** propager leur `isStale` (piège 3).
  - [x] 4.2 États : skeleton / normal / endormie / hors ligne (socket perdu, pas `pending`). Hauteur constante avec ou sans alerte.
  - [x] 4.3 `CarIcon` (et `PlugIcon` si besoin) dans `src/ui/SectionIcons.tsx`.
  - [x] 4.4 Carte entière = un `<button>` → `navigate("/tesla")`, `aria-labelledby` vers les phrases masquées, `data-testid="tesla-card"`.
  - [x] 4.5 `TeslaCard.test.tsx` (`vi.mock("@hakit/core")` sensible à l'id, moule `OutdoorCard.test.tsx`) : héros + km arrondi ; chaque libellé de recharge clé ; « Pleine à » seulement en charge avec fin valide ; habitacle ; alerte présente / absente / « +N » / `unavailable` silencieux ; endormie ; hors ligne ; `pending` sans « Hors ligne » ; skeleton ; tap → `/tesla` ; `getAllByRole("button")` de longueur 1 ; nom VoiceOver exact dans 3 états.
- [x] **Task 5 — Intégration accueil (AC : 3, 9)**
  - [x] 5.1 `HomeByDomain.tsx` : `<TeslaCard />` en tête de la colonne droite, avant `<OutdoorCard />`, gardée par `teslaConfig()`.
  - [x] 5.2 `HomeByDomain.test.tsx` : stub de `TeslaCard` (moule des autres stubs) ; ordre Tesla → Extérieur → Maison.
  - [x] 5.3 `HomeByDomain.layout.test.tsx` : ajouter les entités Tesla au mock (états les plus hauts de l'AC 9), `expectTeslaCardHolds` (moule `expectOutdoorCardHolds`, ligne par ligne, bord droit compris), consigner la marge de la colonne droite. Lancer ce fichier en premier après l'intégration.
- [x] **Task 6 — Page `src/pages/TeslaDetail.tsx` + route (AC : 10, 11)**
  - [x] 6.1 Route `/tesla` dans `AppRoutes`.
  - [x] 6.2 `PageHeader` + trois cartes (`SectionCard`), grille 3 colonnes, zéro scroll.
  - [x] 6.3 `TeslaDetail.test.tsx` : chaque carte rend ses lignes ; « — » pour fin de charge `unavailable` **sans** « Hors ligne » ; endormie ; hors ligne piloté par le héros seul ; emplacement en mots, aucune coordonnée dans le DOM ; garde « non configurée ».
  - [x] 6.4 `TeslaDetail.layout.test.tsx` (WebKit) : contenu maximal (portières et vitres toutes ouvertes = listes les plus longues), en ligne et hors ligne ; pas de scroll, cartes entières, en-tête qui tient. Marges consignées.
- [ ] **Task 7 — Doc et validation**
  - [x] 7.1 `docs/home-assistant.md` : section « Tesla — état (Story 12.1) » : intégration Tesla Fleet, ids mappés, ids exclus et **pourquoi** (FR-T5), comportement de sommeil observé en Task 0, effet de la sentinelle.
  - [x] 7.2 `DESIGN.md` : compléter la ligne « Tesla card » (lecture seule en 12.1, fraîcheur dans le titre, alerte sur la ligne Habitacle, carte = un bouton, nom VoiceOver) ; noter le retrait de Courses de « Maison ».
  - [x] 7.3 `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:layout`, `VITE_HA_TOKEN= npm run build` : exit codes et nombre de tests au Debug Log ; typecheck ponctuel des fichiers de test touchés.
  - [x] 7.4 `rg -n "useService|callService|useOptimisticControl" src/widgets/TeslaCard.tsx src/widgets/tesla-format.ts src/pages/TeslaDetail.tsx` → vide (AC 11). `rg -n "parking_tesla" src --glob '!*.test.*'` → uniquement `src/entities/mapping.ts`. `rg -n "latitude|longitude" src/widgets/TeslaCard.tsx src/pages/TeslaDetail.tsx src/widgets/tesla-format.ts` → vide.
  - [x] 7.5 Mutations ciblées, au moins un test rouge à chaque fois, fichier restauré et vérifié par `cmp` (et pour les commandes, des arguments séparés : `${=V}` en zsh, leçon de 4.2) :
    - inverser la règle « unavailable ne crie pas » ;
    - retirer l'arrondi km ;
    - inverser `statut` on/off ;
    - pousser une entité Tesla dans `ENTITIES` ;
    - propager `isStale` d'un champ optionnel (fin de charge) à la carte ;
    - remettre `CoursesTile` dans « Maison » → test de composition rouge ;
    - gonfler la carte Tesla de la marge mesurée → test WebKit rouge.
  - [x] 7.6 **Revue en contexte frais** (sous-agent, depuis les AC et le diff) avant de passer en review.
  - [ ] 7.7 Preuve iPad (AC 12) par Florian.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

- **Moule carte + page de la story 4.2** (le plus proche) : `src/widgets/OutdoorCard.tsx` (carte = un bouton, `SectionCard` `stale`, « Hors ligne » seulement si `status !== "connected" && status !== "pending"`, nom VoiceOver composé par `aria-labelledby` + `useId`, `useMinute`) et `src/pages/CamerasDetail.tsx` (garde `isConfigured`, `PageHeader`, cartes `section`).
- **`SectionCard`** (`src/ui/SectionCard.tsx`) : titre + icône + emplacement `right` + variante `stale`. **`PageHeader`** (`src/ui/PageHeader.tsx`, 13.6).
- **Icônes** : `src/ui/SectionIcons.tsx` (`svgProps`, `CameraIcon`, `HouseIcon`…) — y ajouter `CarIcon`, `PlugIcon`.
- **Gate des ids** : `AUX_ENTITY_IDS`, `assertWellFormedAuxIds`, `auxEntityIds()` (`mapping.ts`), exécutés en dev et en test. `LabelledEntity` existe déjà dans `mapping.ts` (portières, vitres).
- **Obsolescence** : `useEntityValue` (`src/hakit/useEntityValue.ts`) — `value`, `isStale`, `loading`, `since` ; `formatSince` (`src/hakit/stale.ts`).
- **Batterie** : `parseBattery` / `batteryColorClass` (`src/widgets/vacuum-status.ts`).
- **Harnais WebKit** : `src/test/kiosk-frame.tsx`, `src/test/kiosk-measure.ts` (`settle`, `expectStageFits`, `expectInside`, `expectHeaderFits`, `paintedBox`). Règles TD-9 : rectangles, jamais `scrollHeight` ; marges sur le peint ; logs visibles avec `--reporter=verbose`.

### Pièges identifiés (à ne pas redécouvrir)

1. **`climate()` renvoie le premier `climate`** (`mapping.ts`) : mettre la Tesla dans `ENTITIES` détournerait la tuile Climatisation de l'étage **sans erreur**. Idem `roomSensors()`. → config dédiée (AD-19c), verrouillée par test.
2. **`last_reported` n'atteint pas le client** : `home-assistant-js-websocket` ne mappe que `lc` / `lu`. Une valeur inchangée n'avance **pas** `last_changed` → datation par le `last_changed` de `statut` (heure d'endormissement).
3. **Champs optionnels ≠ obsolescence** : `temps_avant_la_charge_complete` est `unavailable` dès que la voiture ne charge pas. Seule l'entité héros pilote l'obsolescence (AC 7, 10).
4. **Autonomie** : `346.68488448` — arrondir, jamais de décimales.
5. **Énergie ajoutée** = **dernière session** de charge : « Dernière charge », jamais « Aujourd'hui » (UX-DR30).
6. **Sentinelle `on` empêche le sommeil** : l'état « endormie » est à coder même s'il ne se voit pas aujourd'hui (Task 0.4).
7. **Emplacement** : `device_tracker` porte lat/long en attributs — **jamais affichés** (`rg` 7.4).
8. **`useEntity` de `@hakit` lève sur une entité inconnue** sans `returnNullIfNotFound: true` (vérifié en 4.2 : `useSubscribeEntity` lance `entity_not_found`). Toujours passer l'option, ou passer par `useEntityValue`.
9. **« Hors ligne » pendant la première connexion** : `connectionStatus` vaut `pending` au démarrage ; ne marquer la carte hors ligne que si le socket est **perdu** (constat P2-6 de 4.2).
10. **Hauteur** : la colonne droite est le goulot (voir « Contrainte mesurée »). Mesurer, pas estimer : le test WebKit tranche, la décision D1 dit quoi retirer si ça ne tient pas.
11. **Colonne droite à 292 px quand 13.3 livrera le centre** (`HOME_COLUMNS[3]`) : tout ce qui est mesuré ici à 650 px changera. Consigner les largeurs minimales de la carte Tesla (texte le plus long) pour 13.3.
12. **Classes Tailwind littérales** : jamais `grid-cols-${n}` (le compilateur ne génère que ce qu'il voit). Les variantes de grille de « Maison » s'écrivent en clair.
13. **Le bouton entoure une `<section>`** (moule `OutdoorCard`) : hors du modèle de contenu HTML, accepté par Florian en 4.2 ; le nom VoiceOver composé compense.

### Conformité architecture

- **AD-3 / AD-7** : entités ordinaires, ids uniquement dans `mapping.ts`. **AD-19a/c** : endormie ≠ obsolète, config dédiée. **AD-6** : obsolescence par l'entité héros seule, jamais de blanc. **AD-10** : un seul niveau (accueil → `/tesla` → retour).
- **UX-DR11 / UX-DR38** : carte en tête de la colonne droite. **UX-DR33** : page à trois cartes sans scroll. **UX-DR14** : chaque état en mots. **UX-DR25** : pas de scroll. **UX-DR30** : valeurs datées quand la voiture dort. **UX-DR37** : icône toujours avec son libellé. **NFR2** : cible ≥ 48 px. **FR-T5** : gestes exclus par construction.

### Heuristiques appliquées (raison des AC)

- **Nielsen 1** : « Endormie · depuis HH:MM » plutôt qu'un chiffre nu ; « Hors ligne » distinct d'« endormie ».
- **Nielsen 4** : rien de ce qui ressemble à un interrupteur n'est non-touchable en 12.1 (les −/+ de la maquette n'apparaissent qu'avec 12.2).
- **Nielsen 8** : l'alerte n'existe que si quelque chose est anormal ; Courses quitte l'accueil plutôt que d'y tasser la voiture.
- **Krug** : « Débranchée » plutôt que `disconnected`, « Doux / Fort » plutôt que `low/high`.

### Project Structure Notes

| Fichier | Statut |
|---|---|
| `src/entities/mapping.ts` (+ test) | UPDATE — `TeslaConfig`, `TESLA`, `teslaConfig()`, `AUX_ENTITY_IDS` |
| `src/widgets/tesla-format.ts` + `.test.ts` | NEW |
| `src/widgets/TeslaCard.tsx` + `.test.tsx` | NEW |
| `src/ui/SectionIcons.tsx` | UPDATE — `CarIcon`, `PlugIcon` |
| `src/pages/HomeByDomain.tsx` (+ test, + layout test) | UPDATE — Courses retirée, carte Tesla en tête de colonne, disposition D1 |
| `src/pages/TeslaDetail.tsx` + `.test.tsx` + `.layout.test.tsx` | NEW |
| `src/App.tsx` | UPDATE — route `/tesla` |
| `docs/home-assistant.md`, `DESIGN.md` | UPDATE |

Nommage : français dans l'UI et la doc, anglais dans le code. Aucune nouvelle dépendance.

### Ce qui reste en place (ne pas casser)

- Colonne Ambiance ; carte Extérieur (4.2) et ses tests ; Aspirateur, lumière Bureau, Arrosage dans « Maison ».
- `CoursesTile`, `CoursesDetail`, route `/courses`, repli non configuré de `Home.tsx` : **conservés**.
- `climate()`, `vacuum()`, `lights()`, `roomSensors()` : comportement identique.
- Barre supérieure : inchangée.

### Previous story intelligence (4.2, 2026-11-28)

- Le mock `@hakit/core` doit être **sensible à l'id** (sinon un nouvel appel `useEntity` hérite de l'état d'un autre test).
- Le contrôle « bas » d'une carte à hauteur automatique est peu discriminant : la vraie garde est le débordement de **colonne** et le bord **droit** des lignes.
- Les logs de marge n'apparaissent qu'avec `--reporter=verbose`.
- Le build échoue tant que `VITE_HA_TOKEN` est dans l'environnement (garde AD-8) : `VITE_HA_TOKEN= npm run build`, sans lire `.env.local`.
- La revue en contexte frais a trouvé deux vrais bugs que les tests (écrits par l'auteur) laissaient passer : la garder.

### Décisions tranchées (Florian)

- 2026-10-03 : gestes irréversibles exclus par construction (FR-T5) ; lecture 100 % Tesla Fleet ; TeslaMate hors périmètre.
- 2026-11-27 (SCP) : carte en colonne droite (UX-DR38), clim de l'habitacle et recharge aussi sur l'accueil, actions en 12.2/12.3.
- 2026-11-28 : la tuile Courses quitte l'accueil.

### Décisions ratifiées par Florian le 2026-11-28 (D1 option 1, D2 option 1)

- **D1 — Faire tenir la carte dans la colonne droite.** Sans Courses, il reste ≈ 160 px ; la carte complète (sans les commandes de 12.2) est estimée à ≈ 170 px.
  1. **(défaut)** Carte complète **et** carte « Maison » en **3 colonnes** (Aspirateur · Bureau · Arrosage sur une rangée) : marge ≈ 230 px avant la carte, ≈ 45 px après. Risque : l'Aspirateur et la lumière passent de 303 à ~200 px de large ; leurs boutons doivent tenir (le test WebKit le vérifie, bord droit compris).
  2. Carte réduite **sans barre de niveau** (le pourcentage et « lim. N % » restent écrits), « Maison » en 2 colonnes : ≈ 150 px, ça tient de justesse.
  3. Carte réduite **sans ligne Habitacle** (la température reste sur `/tesla`), « Maison » en 2 colonnes : contraire à FR-T1 tel qu'amendé (« et la température de l'habitacle »).
  Si l'option retenue ne tient pas à la mesure, le dev s'arrête et revient vers Florian (pas de retrait improvisé).
- **D2 — Accès à `/courses`.** La page n'a plus d'entrée depuis l'accueil configuré.
  1. **(défaut)** Assumé : la liste se gère dans NutriClaude ; la page reste pour un retour éventuel.
  2. Ajouter une entrée ailleurs (ex. chip de la barre du haut) — hors de cette story, à créer.

### Recherche web

Non effectuée. Les entités et leurs états viennent du relevé de Florian (2026-10-03) ; le comportement de sommeil s'observe sur la voiture (Task 0), pas sur le web. Aucune nouvelle bibliothèque.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — FR-T1…T5 (l. 590-594), AD-19 (l. 626), UX-DR32 remplacé / UX-DR33 / UX-DR38 (l. 646-652), Epic 12 / Story 12.1 (l. 1147-1184)]
- [Source: _bmad-output/planning-artifacts/sprint-change-proposal-2026-11-27.md — Epic 12 (l. 59), FR-T1/FR-T3 (l. 129-136), UX-DR38 (l. 206), Story 12.1 AC 1 (l. 330-333), reprise (l. 377)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-accueil-v3-et-details.html — carte Tesla (l. 193-201), `.tesla-bat` / `.kv` (l. 70-75), page Tesla (l. 306-345)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md — Layout, Tesla card, Extérieur card]
- [Source: src/pages/HomeByDomain.tsx ; src/pages/home-columns.ts ; src/widgets/OutdoorCard.tsx ; src/pages/CamerasDetail.tsx ; src/ui/SectionCard.tsx ; src/ui/PageHeader.tsx ; src/ui/SectionIcons.tsx ; src/entities/mapping.ts ; src/hakit/useEntityValue.ts ; src/hakit/stale.ts ; src/widgets/vacuum-status.ts ; src/pages/Home.tsx ; src/test/kiosk-frame.tsx ; src/test/kiosk-measure.ts]
- [Source: mesure WebKit du 2026-11-28 (sonde temporaire dans `HomeByDomain.layout.test.tsx`, fichier restauré) — hauteurs de la colonne droite]
- [Source: _bmad-output/implementation-artifacts/4-2-page-cameras-vue-live.md — Debug Log, revue en contexte frais (P1-1, P1-2, P2-1, P2-6)]
- [Source: node_modules/home-assistant-js-websocket/dist/entities.js — `lc`/`lu` seulement]
- [Source: mémoire projet — target-device-and-layout, name-the-instrument-before-claiming-verified]

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), dev-story du 2026-11-28.

### Debug Log References

**Validation finale (après corrections de la revue), toutes exit 0 :** `npx prettier --check .` ; `npm run typecheck` ; `npm run lint` (oxlint, aucun avertissement) ; `npm test` → 68 fichiers, **755 tests** (708 avant la story) ; `npx vitest run -c vitest.layout.config.ts` → 5 fichiers, **20 tests** WebKit ; `VITE_HA_TOKEN= npm run build` (garde AD-8, `.env.local` non lu). Typecheck ponctuel des fichiers de test touchés (tsconfig temporaire, supprimé) : 0 erreur dans le code de la story ; 2 erreurs préexistantes dans `mapping.test.ts` l. 198 et 228 (tests électricité de juillet et septembre, `git blame`), non touchées.

**Mesures WebKit (desktop, 1024×748) :**

- Colonne droite avant la story : 76 px de marge. Courses retirée et « Maison » en 3 colonnes (D1) : 229 px. Avec la carte Tesla : **36 px** en ligne, **145 px** socket perdu.
- Carte Tesla : **178,5 px** (183 px hors ligne). Largeurs de texte naturelles, à reprendre pour 13.3 (colonne à 292 px) : « 499 km » 49 px, « Pleine à 06:10 · lim. 100 % » 152 px, « Habitacle -12.5° · ext. -18.5° » 166 px ; états « Démarrage de la charge » et « Branchée · pas de courant » rendus et mesurés.
- « Maison » : tuiles de 199 px ; Aspirateur 129 px, lumière 196 px, Arrosage 56 px (hauteurs inchangées, rien ne passe à la ligne) ; rien ne peint au-delà du bord des tuiles. Fausse alerte écartée en cours de route : le badge batterie de `TileHeader` déborde **volontairement** de 8 px dans la marge intérieure (`-mr-2`), à toutes les largeurs ; le contrôle mesure donc le bord de la tuile, pas sa marge. Un essai de colonnes inégales fait pour ce faux problème a été annulé.
- `/tesla` : contenu peint le plus bas à 466,7 px (**257 px** de marge, place pour les commandes de 12.2 / 12.3) ; cartes de 274, 262 et 330 px ; en-tête 552 px de jeu.

**Écarts assumés par rapport au texte des AC (à faire ratifier) :**

- Températures au format du reste de l'app (`formatSensorValue`, point, une décimale : « 24.9° », « 8.0° ») et non « 24,9° » / « 8° » comme l'écrit l'AC 4. La revue le compte comme écart à faire trancher par Florian.
- Nom VoiceOver par `aria-label` (la carte connaît tous ses états) plutôt que par `aria-labelledby` comme dans `OutdoorCard` ; le contenu lu est celui de l'AC 8.
- Pas de garde « `teslaConfig()` défini » : la fonction ne renvoie jamais `undefined`.

**Mutations (fichier restauré, `cmp` à chaque fois), toutes rouges :** M1 alerte sur capteur `unavailable` → 2 ; M2 sans arrondi km → 4 ; M3 `statut` inversé → 5 ; M4 entité Tesla dans `ENTITIES` → 3 ; M5 la fin de charge pilote l'obsolescence → 5 ; M6 Courses remise dans « Maison » (import compris) → 1, le test de composition ; M7 « Hors ligne » pendant `pending` → 1 ; M8 carte Tesla +40 px → 4 tests WebKit ; M9 ligne Habitacle rognée → 4 tests WebKit (garde ajoutée après la revue).

**Revue en contexte frais (7.6)** — sous-agent, depuis les AC et le diff. Ni P0 ni P1. Traités :

- P2-2 la puissance s'affichait sans heure de fin (contraire à l'AC 4, et le titre du test contredisait son assertion) → corrigé ;
- P2-3 marge droite vide de sens et troncature non détectée → garde `scrollWidth ≤ clientWidth` sur les textes ellipsés, largeurs naturelles consignées, cas `starting` ajouté (M9) ;
- P2-4 liste FR-T5 incomplète dans le test → complétée (16 ids) ;
- P2-6 a/d emplacement perdu hors ligne sur `/tesla`, calcul de « Pleine à » dupliqué → corrigés (`endTime` partagé) ;
- P2-8 repère de limite qui dépassait de 2 px à 100 % → centré (`-translate-x-1/2`) ;
- « Dernière charge » au format kWh de l'électricité (`formatKwh`, « 12,4 kWh ») ;
- doc : le verrou, les coffres et la trappe sont lus, jamais commandés (formulation FR-T5 corrigée) ;
- P2-7 limite de `last_changed` après un redémarrage de HA → consignée dans `docs/home-assistant.md`.
  Non traités : P2-1 (virgule, à trancher), P2-5 (squelette de connexion périmé → **TD-12**), P2-6 b (pas de squelette sur la page avant toute donnée, masqué en pratique par le fournisseur HA) et c (heure de fin passée non filtrée).

### Completion Notes List

- Contexte complet créé par create-story le 2026-10-03 — guide développeur prêt.
- Reprise par create-story le 2026-11-28 : carte en tête de la colonne droite (UX-DR38) au lieu de la 5ᵉ colonne RDC, `PageHeader`, nom VoiceOver composé, Courses retirée de l'accueil, budget de hauteur mesuré, décisions D1 (disposition) et D2 (accès `/courses`).
- **Implémenté (dev-story 2026-11-28)** : `teslaConfig()` (ids littéraux, hors `ENTITIES`, dans `AUX_ENTITY_IDS`) ; `tesla-format.ts` (libellés purs) ; `useTesla()` (lecture partagée carte / page, le héros seul pilote « Hors ligne », jamais pendant `pending`) ; `TeslaCard` en tête de la colonne droite, un seul bouton vers `/tesla` ; `/tesla` à trois cartes en lecture ; Courses retirée de l'accueil, « Maison » en 3 colonnes ; icônes voiture et prise.
- **Task 0 non faite** (Florian) : le code suppose que les valeurs restent affichées quand la voiture dort. Si elles passent `unavailable`, la carte afficherait « Hors ligne » chaque nuit : à revoir alors.
- **À trancher par Florian** : format des températures (point du reste de l'app, ou virgule de l'AC 4).

### File List

- `src/entities/mapping.ts`, `src/entities/mapping.test.ts` (modifiés) — `TeslaConfig`, `teslaConfig()`, ids dans `AUX_ENTITY_IDS`
- `src/widgets/tesla-format.ts` + `tesla-format.test.ts` (nouveaux)
- `src/widgets/useTesla.ts` (nouveau)
- `src/widgets/TeslaCard.tsx` + `TeslaCard.test.tsx` (nouveaux)
- `src/pages/TeslaDetail.tsx` + `TeslaDetail.test.tsx` + `TeslaDetail.layout.test.tsx` (nouveaux)
- `src/pages/HomeByDomain.tsx`, `HomeByDomain.test.tsx`, `HomeByDomain.layout.test.tsx` (modifiés) — carte Tesla, Courses retirée, « Maison » en 3 colonnes
- `src/ui/SectionIcons.tsx` (modifié — `CarIcon`, `PlugIcon`), `src/App.tsx` (modifié — route `/tesla`)
- `docs/home-assistant.md` (modifié — section Tesla), `TECH_DEBT.md` (modifié — TD-12)
- `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md` (modifié — Tesla card, Maison)
- `_bmad-output/implementation-artifacts/sprint-status.yaml`, ce fichier

## Change Log

- 2026-11-28 — **dev-story** : carte Tesla, page `/tesla`, Courses retirée de l'accueil, « Maison » en 3 colonnes, tests unitaires et WebKit, doc ; revue en contexte frais (ni P0 ni P1), 6 P2 corrigés, 1 consigné (TD-12). Statut review ; Task 0 (voiture endormie), preuve iPad et format des températures dus.

- 2026-11-28 — D1 et D2 ratifiés par Florian : D1 option 1 (carte complète, « Maison » en 3 colonnes), D2 option 1 (`/courses` sans entrée, assumé).

- 2026-11-28 — **Reprise (create-story)** : AC réécrits pour la carte Tesla de l'accueil par domaine (SCP 2026-11-27, UX-DR38) et l'en-tête commun de 13.6 ; tuile 5ᵉ colonne (UX-DR32) retirée ; Courses retirée de l'accueil (Florian) ; hauteurs de la colonne droite mesurées ; décisions D1 et D2 à ratifier. Statut maintenu à ready-for-dev.
- 2026-10-03 — Story créée (create-story) : epic 12 ajouté à `epics.md` (FR-T1…T5, AD-19, UX-DR32-33, stories 12.1-12.4) et à `sprint-status.yaml`.
