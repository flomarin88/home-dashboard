---
baseline_commit: be3de8dac6a2acb811e26cdaee9bf2c00efbb0f2
---

# Story 12.2: Préconditionner la voiture (clim, dégivrage, sièges, volant)

Status: review

<!-- Contextualisée le 2026-11-28 (create-story), sur demande de Florian (« passe à la story suivante
     pour tesla »), juste après 12.1 (commit be3de8d). -->

## Story

As a Florian,
I want lancer la clim ou le dégivrage de la Tesla depuis la cuisine,
so that la voiture est chaude et le pare-brise dégagé quand je sors.

## Contexte & valeur

12.1 a livré la Tesla **en lecture** : une carte en tête de la colonne droite de l'accueil (`TeslaCard`) et la page `/tesla` (`TeslaDetail`), toutes deux nourries par `useTesla()` et les libellés purs de `tesla-format.ts`. 12.2 apporte le **premier geste** de l'epic : préchauffer ou refroidir l'habitacle, dégivrer, régler les sièges avant et le volant chauffants.

La nouveauté technique est AD-19b : **une commande sur une voiture endormie la réveille d'abord**, ce qui prend 10 à 30 s avant l'écho HA, contre moins d'une seconde pour la maison. Ce délai n'est pas un échec : la surface doit afficher **« Réveil de la voiture… »**, puis converger sur l'écho, avec un **délai d'expiration propre au véhicule**, mesuré (Task 0), jamais celui par défaut. Au-delà : retour à l'état confirmé et **« Voiture injoignable »** en mots (Nielsen 9).

Sur l'accueil (SCP 2026-11-27, UX-DR38) : une consigne réglée **localement** par −/+ puis **un seul envoi** au toucher « Lancer la clim à N° » — un cran de −/+ ne réveille jamais la voiture tant que la clim est arrêtée.

Hors périmètre : la recharge (12.3), le verrouillage (12.4), les modes `preset` de la clim (`keep`, `dog`, `camp`), les sièges arrière, les interrupteurs « automatiques » des sièges et du volant. Aucun geste FR-T5.

**Contrainte mesurée : la hauteur de l'accueil.** Mesure WebKit de 12.1 (contenu maximal) : la colonne droite n'a que **36 px** de marge sous la carte Tesla (178,5 px), la carte Extérieur et « Maison ». La maquette v3 ajoute à la carte une rangée Habitacle avec −/+ (~44 px au lieu de la ligne de 20 px) **et** un bouton de 52 px : environ **+84 px**, soit ~48 px de trop. D'où la décision D1.

## Contrat d'interface HA ↔ app

Ids relevés par Florian le 2026-10-03, déjà dans `teslaConfig()` (12.1). 12.2 les **commande** :

| Rôle | entity_id | Service | Notes |
|---|---|---|---|
| Climatisation | `climate.parking_tesla_climatisation` | `climate.set_temperature` (`temperature`, `hvac_mode`) ; `climate.set_hvac_mode` (`off`) | `hvac_modes`, `min_temp`, `max_temp`, `target_temp_step` **à relever en Task 0** (supposé : `heat_cool` / `off`, 15-28 °C, pas de 0,5) |
| Dégivrage | `switch.parking_tesla_degivrage` | `switch.turn_on` / `turn_off` | |
| Siège avant gauche | `select.parking_tesla_chauffage_du_siege_avant_gauche` | `select.select_option` | `off, low, medium, high` |
| Siège avant droit | `select.parking_tesla_siege_chauffant_avant_droit` | `select.select_option` | `off, low, medium, high` |
| Volant | `select.parking_tesla_volant_chauffant` | `select.select_option` | `off, low, high` |
| En ligne / endormie | `binary_sensor.parking_tesla_statut` | — (lecture) | pilote l'affichage « Réveil de la voiture… » |

Toujours **non mappé** : `button.parking_tesla_reveiller`. ASSUMPTION à vérifier en Task 0.3 : l'intégration Tesla Fleet réveille seule la voiture avant une commande. Si ce n'est pas le cas, STOP et remonter à Florian (piste : appuyer d'abord sur ce bouton, ce qui ajoute un id mappé et un geste).

## Acceptance Criteria

1. **Un modèle de commande par domaine, branché sur la couche existante (AD-5, AD-11).** Les gestes passent par `useOptimisticControl` + des `ControlModel` (`src/state/control-model.ts`) : `teslaClimateModel` (`climate`, cible `heat_cool` | `off`), `teslaSwitchModel` (`switch`, `on` | `off`), `teslaSelectModel` (`select`, cible = option). Leur `timeoutMs` vaut **`TESLA_COMMAND_TIMEOUT_MS`** (`src/config.ts`), dont la valeur vient de la mesure de la Task 0.2 (réveil + commande + écho, avec une marge), commentaire « pourquoi » et date de mesure. Avant la mesure, valeur provisoire documentée comme telle. **Aucun** modèle Tesla n'utilise le délai d'un autre domaine.

2. **Réveil ≠ échec (AD-19b).** Tant qu'une commande est en vol et que `binary_sensor.parking_tesla_statut` vaut `off`, la commande concernée affiche **« Réveil de la voiture… »** (texte, pas une couleur seule) ; une fois la voiture en ligne et toujours en attente, « Envoi… » ; l'état visé s'affiche dès le toucher (optimiste, < 200 ms, NFR1). Aucun « Échec » ni « Voiture injoignable » avant `TESLA_COMMAND_TIMEOUT_MS`.

3. **Délai dépassé sans écho → « Voiture injoignable » (Nielsen 9).** Retour à l'état confirmé et le mot **« Voiture injoignable »** sur la commande concernée, jusqu'au prochain geste ou à la convergence tardive (comportement `failed` existant de `useOptimisticControl`).

4. **Accueil : consigne locale, un seul envoi (UX-DR38, SCP 2026-11-27).** Sur la carte Tesla, selon la disposition retenue en **D1** :
   - −/+ change une consigne **locale** au pas `target_temp_step`, bornée par `min_temp` / `max_temp` ; **clim arrêtée, −/+ n'envoie rien** (vérifié par test : aucun appel de service) ;
   - « Lancer la clim à N° » envoie **un seul** appel `climate.set_temperature` avec `temperature: N` **et** `hvac_mode` (marche) — un seul réveil ;
   - clim en marche : le bouton devient « Arrêter la clim » (`set_hvac_mode: off`) et −/+ envoie la consigne (debounce, moule `useOptimisticAttr` de `useClimate`) ;
   - consigne initiale : la consigne confirmée de HA (`attributes.temperature`), sinon 21 °C.
   Les cibles font ≥ 48 px (NFR2). Les états de l'AC 2 et 3 s'affichent dans la carte, en mots.

5. **La carte n'est plus un seul bouton.** Les commandes ne peuvent pas être imbriquées dans le bouton de navigation (HTML interdit un bouton dans un bouton). Moule `VacuumTile` : une **zone d'information** (titre, niveau, recharge, habitacle) qui reste **un bouton** vers `/tesla`, avec le nom VoiceOver de 12.1 (`spokenTesla`), et des **boutons frères** pour −, +, et Lancer / Arrêter. Toucher une commande ne navigue jamais (test).

6. **L'accueil tient toujours à 1024×748 sans scroll (UX-DR25, TD-9).** `HomeByDomain.layout.test.tsx` rend la carte avec ses commandes dans ses états les plus larges et les plus hauts (« Réveil de la voiture… », « Voiture injoignable », alerte « +2 », endormie) ; la colonne droite tient, chaque ligne de la carte tient (bord droit et textes ellipsés non rognés, gardes de 12.1). Marge consignée. Mutation : gonfler la carte de la marge mesurée → rouge.

7. **Page `/tesla`, carte Habitacle commandable (UX-DR33).** Les lignes texte de 12.1 deviennent des commandes, **toutes visibles** (Nielsen 6) :
   - consigne −/+ et « Lancer la clim à N° » / « Arrêter la clim », mêmes règles que l'AC 4 (partagées, pas dupliquées) ;
   - « Dégivrage » : un bouton à état (« Dégivrage · Arrêté » / « Dégivrage · En marche ») ;
   - sièges gauche / droit : segments **Arrêt · Doux · Moyen · Fort** ; volant : **Arrêt · Doux · Fort** (options lues dans `attributes.options`, libellés de `seatHeatLabel`), le segment actif marqué autrement que par la couleur (contour + `aria-pressed`) ;
   - chaque commande affiche ses états AC 2 / 3.
   Les cartes Recharge et État restent en lecture. La page tient sans scroll (test WebKit étendu).

8. **Obsolescence et sommeil.** Socket perdu ou héros hors ligne (AD-6) → **aucune** commande n'est proposée (boutons désactivés, état « Hors ligne » de 12.1). Voiture **endormie** → les commandes restent proposées (c'est précisément le cas d'usage) ; si la Task 0.1 montre que la climatisation passe `unavailable` pendant le sommeil, `useOptimisticControl` refuserait l'envoi (`send` no-op sur entité stale) : STOP, remonter à Florian avant de contourner.

9. **Pas d'undo toast pour la clim (décision D3).** Le retour arrière est le bouton « Arrêter la clim » / l'état inverse, visible tout de suite ; un undo automatique enverrait une seconde commande à une voiture qui vient de se réveiller.

10. **Lecture seule ailleurs.** Aucune commande de recharge, de verrou, de coffre, de vitre ; aucun nouvel id dans `teslaConfig()` (sauf si la Task 0.3 l'impose, sur décision de Florian). Le test FR-T5 de 12.1 reste vert.

11. **Preuve sur l'iPad et sur la voiture (TD-9).** Florian valide : la carte et la page ne défilent pas ; un « Lancer la clim » sur voiture endormie affiche « Réveil de la voiture… » puis « En marche » dans le délai ; un geste sans réseau voiture finit en « Voiture injoignable ». Délais mesurés consignés au Debug Log.

## Tasks / Subtasks

- [ ] **Task 0 — Observer les commandes sur la voiture (Florian + dev, hors repo) (AC : 1, 2, 4, 8)**
  - [ ] 0.1 Prérequis : la Task 0 de 12.1 (les valeurs restent-elles affichées quand la voiture dort ?). En particulier, `climate.parking_tesla_climatisation` passe-t-il `unavailable` pendant le sommeil ? Si oui → AC 8, STOP.
  - [ ] 0.2 Voiture endormie, sentinelle coupée : Outils de développement → Actions → `climate.set_temperature` (`temperature: 21`, `hvac_mode: heat_cool`) sur la climatisation. Chronométrer jusqu'à l'écho (`state` = `heat_cool`). Répéter 3 fois ; `TESLA_COMMAND_TIMEOUT_MS` = le pire × 2, arrondi.
  - [ ] 0.3 L'intégration réveille-t-elle la voiture seule (statut `off` → `on` après la commande) ? Si la commande échoue sur voiture endormie → STOP, remonter à Florian.
  - [ ] 0.4 Relever les attributs de la climatisation : `hvac_modes`, `min_temp`, `max_temp`, `target_temp_step` ; et `options` des trois `select`.
- [x] **Task 1 — Modèles de commande + délai (AC : 1, 3)**
  - [x] 1.1 `teslaClimateModel`, `teslaSwitchModel`, `teslaSelectModel` dans `control-model.ts` (moule `climateModel`), `timeoutMs: TESLA_COMMAND_TIMEOUT_MS`.
  - [x] 1.2 `TESLA_COMMAND_TIMEOUT_MS` dans `src/config.ts` (valeur Task 0.2, ou provisoire signalée).
  - [x] 1.3 `control-model.test.ts` : convergence, `apply` appelle le bon service avec les bonnes données (mock `service`), délai = constante.
- [x] **Task 2 — Hook de commande `src/widgets/useTeslaControls.ts` (AC : 2, 3, 4, 7, 8)**
  - [x] 2.1 Clim : `useOptimisticControl(climate, teslaClimateModel)` + consigne locale (`useState`, bornes et pas des attributs) ; `launch()` = **un** `climate.set_temperature` (`temperature`, `hvac_mode`) avec l'intention optimiste `heat_cool` posée dans la couche pending ; `stop()` = `send("off")` ; `bump(±1)` local si arrêtée, sinon `useOptimisticAttr` (debounce) vers `set_temperature`.
  - [x] 2.2 Dégivrage, 2 sièges, volant : `useOptimisticControl` avec les modèles switch / select.
  - [x] 2.3 Libellé d'état pur, dans `tesla-format.ts` : `commandStatus({ pending, failed, asleep })` → « Réveil de la voiture… » / « Envoi… » / « Voiture injoignable » / `null`.
  - [x] 2.4 Commandes désactivées si socket perdu ou héros hors ligne (`useTesla().offline`).
  - [x] 2.5 Tests (`useTeslaControls.test.tsx` ou via les composants) : −/+ clim arrêtée → **aucun** appel ; Lancer → **un** appel `set_temperature` avec `hvac_mode` ; réveil affiché tant que statut `off` et pending ; « Voiture injoignable » à l'expiration (faux timers) ; rien n'est envoyé hors ligne ; bornes et pas de la consigne.
- [x] **Task 3 — Carte d'accueil (AC : 4, 5, 6)** — disposition D1
  - [x] 3.1 `TeslaCard` : zone d'information = bouton vers `/tesla` (nom `spokenTesla`), commandes en boutons frères ; disposition retenue en D1.
  - [x] 3.2 `TeslaCard.test.tsx` : les tests de 12.1 restent verts (sauf « un seul bouton », remplacé par « un seul bouton de navigation + les commandes », changement d'exigence) ; toucher −/+/Lancer ne navigue pas ; états AC 2 / 3 affichés.
  - [x] 3.3 `HomeByDomain.layout.test.tsx` : états les plus hauts / larges de l'AC 6, marge consignée, mutation de hauteur.
- [x] **Task 4 — Page `/tesla` (AC : 7, 8)**
  - [x] 4.1 Carte Habitacle : consigne + Lancer / Arrêter, Dégivrage, segments sièges et volant (`aria-pressed`), états AC 2 / 3 par commande.
  - [x] 4.2 `TeslaDetail.test.tsx` : chaque commande appelle le bon service ; segment actif ; hors ligne → désactivé ; Recharge et État toujours sans bouton.
  - [x] 4.3 `TeslaDetail.layout.test.tsx` : la page tient avec la carte Habitacle commandable, états les plus longs.
- [ ] **Task 5 — Doc et validation**
  - [x] 5.1 `docs/home-assistant.md`, section Tesla : services utilisés, délai mesuré, comportement du réveil, effet de la sentinelle.
  - [x] 5.2 `DESIGN.md` : « Tesla card » (commandes de la clim, états réveil / injoignable), page `/tesla`.
  - [x] 5.3 `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:layout`, `VITE_HA_TOKEN= npm run build` : exit codes au Debug Log ; typecheck ponctuel des tests touchés.
  - [x] 5.4 `rg -n "callService|useService" src/widgets/TeslaCard.tsx src/pages/TeslaDetail.tsx` → les seuls appels passent par `useTeslaControls` ; `rg -n "lock\.|cover\.|recharge" src/widgets/useTeslaControls.ts` → aucune commande hors périmètre.
  - [x] 5.5 Mutations : −/+ envoie quand la clim est arrêtée ; Lancer fait deux appels ; délai par défaut au lieu de `TESLA_COMMAND_TIMEOUT_MS` ; « Réveil » affiché comme un échec ; commande proposée hors ligne ; gonfler la carte → au moins un test rouge à chaque fois.
  - [x] 5.6 Revue en contexte frais avant review.
  - [ ] 5.7 Preuve iPad + voiture (AC 11) par Florian.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

- **Couche optimiste** : `useOptimisticControl` (`src/hakit/useOptimisticControl.ts`) — affichage optimiste, convergence, délai, `failed`, refus d'envoi sur entité stale ; `usePendingStore` (`src/state/pending.ts`, une intention par entité, AD-11) ; `ControlModel` et le précédent `climateModel` (`src/state/control-model.ts`, délai long justifié par le cloud).
- **Attributs optimistes** : `useOptimisticAttr` (`src/hakit/useOptimisticAttr.ts`) et son usage pour la consigne dans `src/widgets/useClimate.ts` (debounce 500 ms, `clampSetpoint` dans `climate-status.ts` — **réutiliser** pour bornes et pas).
- **Lecture Tesla** : `useTesla()` (`src/widgets/useTesla.ts`, `offline`, `status`), `tesla-format.ts` (`seatHeatLabel`, `climateLabel`, `formatTemp`…), `teslaConfig()`.
- **Moule carte avec actions** : `VacuumTile` (zone d'info = bouton de navigation, actions = boutons frères ≥ 48 px).
- **Harnais WebKit** : `src/test/kiosk-frame.tsx`, `src/test/kiosk-measure.ts` ; gardes de 12.1 dans `HomeByDomain.layout.test.tsx` (`expectTeslaCardHolds`, troncature, `expectMaisonTilesFit`).

### Pièges identifiés (à ne pas redécouvrir)

1. **Imbrication de boutons** : la carte de 12.1 est un seul `<button>`. Y mettre −/+ produirait un bouton dans un bouton (HTML invalide, clics qui naviguent). Restructurer (AC 5).
2. **`useOptimisticControl` refuse d'envoyer sur une entité stale** (`isStale(state, connected)`) : si la clim passe `unavailable` en dormant, aucun geste ne partira — exactement quand on en a besoin. Dépend de la Task 0.1 (AC 8).
3. **Une intention par entité (AD-11)** : la consigne et le mode de la clim ne peuvent pas partager l'emplacement pending. Le mode passe par `useOptimisticControl`, la consigne par `useOptimisticAttr` (même partage que `useClimate`). « Lancer » est un seul appel qui porte les deux : poser l'intention de **mode** (`heat_cool`) dans la couche pending et la consigne dans l'overlay local, puis un seul `set_temperature`.
4. **`climate.set_temperature` avec `hvac_mode`** : HA applique d'abord le mode puis la consigne (deux commandes côté intégration), mais **un seul appel** de l'app et un seul réveil. Vérifier en Task 0.2 que l'écho arrive bien.
5. **Délai** : ne jamais reprendre les 120 s de `climateModel` ni les 5 s de `lightModel` (AD-19b) ; la constante dédiée est mesurée.
6. **Pas de « Échec » pendant le réveil** : le libellé dépend de `pending` + `statut`, pas d'un état de l'entité commandée (le réveil n'est pas un état de la clim).
7. **Hauteur** : 36 px de marge seulement (voir D1). 13.3 réduira ensuite la colonne à 292 px : consigner les largeurs minimales de la rangée de commandes.
8. **`useEntity` lève sur une entité inconnue** sans `returnNullIfNotFound: true` (vérifié en 4.2).
9. **Classes Tailwind littérales** ; mock `@hakit/core` sensible à l'id ; logs WebKit avec `--reporter=verbose` ; `VITE_HA_TOKEN= npm run build` (leçons 4.2 / 12.1).

### Conformité architecture

- **AD-5 / AD-11** : optimiste + convergence + délai, une intention par entité. **AD-19b** : état « réveil », délai propre au véhicule. **AD-4** : services HA uniquement. **AD-6** : pas de commande hors ligne. **FR-T3** : clim, dégivrage, sièges, volant ; clim aussi sur l'accueil. **FR-T5** : rien de plus. **NFR1** : retour < 200 ms. **NFR2** : cibles ≥ 48 px. **UX-DR14** : chaque état en mots.

### Heuristiques appliquées

- **Nielsen 1** : « Réveil de la voiture… » explique les 10-30 s d'attente au lieu d'un bouton qui semble mort.
- **Nielsen 9** : « Voiture injoignable » dit quoi, pas un « Erreur » muet.
- **Nielsen 5** : −/+ ne réveille pas la voiture tant que rien n'est lancé ; un seul envoi par intention.
- **Nielsen 6** : toutes les commandes de l'habitacle visibles sur la page.

### Project Structure Notes

| Fichier | Statut |
|---|---|
| `src/state/control-model.ts` (+ test) | UPDATE — 3 modèles Tesla |
| `src/config.ts` | UPDATE — `TESLA_COMMAND_TIMEOUT_MS` |
| `src/widgets/useTeslaControls.ts` (+ test) | NEW |
| `src/widgets/tesla-format.ts` (+ test) | UPDATE — `commandStatus` |
| `src/widgets/TeslaCard.tsx` (+ test) | UPDATE — zone d'info + commandes |
| `src/pages/TeslaDetail.tsx` (+ test, + layout test) | UPDATE — carte Habitacle commandable |
| `src/pages/HomeByDomain.layout.test.tsx` | UPDATE — états de l'AC 6 |
| `docs/home-assistant.md`, `DESIGN.md` | UPDATE |

### Ce qui reste en place (ne pas casser)

- Lecture de 12.1 : libellés, fraîcheur, alerte, « Hors ligne » par le héros seul, nom VoiceOver de la zone d'info.
- Cartes Recharge et État de `/tesla` en lecture ; mapping et test FR-T5 inchangés.
- `useClimate` / `climateModel` (clim de l'étage) : non touchés.

### Previous story intelligence (12.1, 2026-11-28)

- Carte 178,5 px, colonne droite 36 px de marge ; largeurs de texte : « 499 km » 49 px, « Pleine à 06:10 · lim. 100 % » 152 px, « Habitacle -12.5° · ext. -18.5° » 166 px.
- Le badge batterie de `TileHeader` déborde volontairement de 8 px dans la marge (`-mr-2`) : mesurer les tuiles par leur bord.
- Les largeurs « naturelles » se mesurent avec un `Range` (une case `flex-1` s'étire).
- La revue en contexte frais a trouvé des écarts réels (puissance sans heure de fin, troncature non détectée) : la garder.
- Format des températures (point de l'app ou virgule de la maquette) : **encore à trancher** par Florian ; 12.2 suit la décision.

### Décisions ratifiées par Florian le 2026-11-28 (D1 option 1, D2 60 s, D3 pas d'undo, D4 niveaux en mots)

- **D1 — Faire tenir les commandes de la clim sur la carte d'accueil** (36 px de marge, maquette ≈ +84 px) :
  1. **(défaut)** Une seule rangée de commandes de 48 px **à la place** de la ligne Habitacle : « Dedans 24.9° » à gauche, puis − **21°** + et un bouton compact « Lancer » (ou « Arrêter ») ; la température extérieure ne reste que sur `/tesla` ; l'alerte passe dans le titre, devant la fraîcheur (« Portière ouverte · En ligne »). Estimation ≈ +28 px, ~8 px de marge.
  2. Maquette complète (ligne Habitacle + rangée −/+ + bouton de 52 px) **et** retirer la barre de niveau : ≈ +64 px, ne tient pas sans un autre retrait (à choisir : carte Extérieur réduite, ou attendre 13.4 qui réduira la lumière du Bureau).
  3. Sur l'accueil, seulement « Lancer la clim à N° » (consigne = celle de HA), sans −/+ ; −/+ sur `/tesla`. ≈ +28 px. Contraire à l'AC ajouté par le SCP (−/+ sur la carte).
  Si l'option retenue ne tient pas à la mesure, le dev s'arrête et revient vers Florian.
- **D2 — Délai d'expiration provisoire** tant que la Task 0.2 n'est pas faite : **60 s** (réveil annoncé 10-30 s, ×2), remplacé par la mesure.
- **D3 — Pas d'undo toast** pour les gestes de la voiture : l'inverse est visible tout de suite (« Arrêter la clim », segment « Arrêt ») ; un undo automatique renverrait une commande à une voiture tout juste réveillée.
- **D4 — Niveaux des sièges et du volant en mots** (Arrêt · Doux · Moyen · Fort, volant Arrêt · Doux · Fort), lus dans les `options` des `select`, au lieu des « 1 · 2 · 3 » de la maquette (cohérent avec les libellés de 12.1).

### Recherche web

Non effectuée. Le comportement du réveil, les délais et les attributs de la climatisation s'observent sur la voiture et dans HA (Task 0), pas sur le web.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — FR-T3 (l. 592), AD-19b (l. 626), UX-DR38 (l. 652), Story 12.2 (l. 1186-1207)]
- [Source: _bmad-output/planning-artifacts/sprint-change-proposal-2026-11-27.md — FR-T3 amendé (l. 135-136), AC 12.2 ajouté (l. 335)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-accueil-v3-et-details.html — carte Tesla (l. 193-201), page Tesla, carte Habitacle (l. 330-338)]
- [Source: src/hakit/useOptimisticControl.ts ; src/hakit/useOptimisticAttr.ts ; src/state/control-model.ts ; src/state/pending.ts ; src/widgets/useClimate.ts ; src/widgets/climate-status.ts ; src/widgets/VacuumTile.tsx]
- [Source: src/widgets/TeslaCard.tsx ; src/widgets/useTesla.ts ; src/widgets/tesla-format.ts ; src/pages/TeslaDetail.tsx ; src/pages/HomeByDomain.layout.test.tsx ; src/pages/TeslaDetail.layout.test.tsx]
- [Source: _bmad-output/implementation-artifacts/12-1-tesla-coup-d-oeil-lecture.md — Debug Log (mesures, revue)]
- [Source: mémoire projet — target-device-and-layout, name-the-instrument-before-claiming-verified]

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), dev-story du 2026-11-28.

### Debug Log References

**Validation finale (après corrections de la revue), toutes exit 0 :** `npx prettier --check .` ; `npm run typecheck` ; `npm run lint` (aucun avertissement) ; `npm test` → 69 fichiers, **786 tests** (755 avant la story) ; `npx vitest run -c vitest.layout.config.ts` → 5 fichiers, **22 tests** WebKit ; `VITE_HA_TOKEN= npm run build`. Typecheck ponctuel des fichiers de test touchés (tsconfig temporaire, supprimé) : 0 erreur.

**Mesures WebKit (desktop, 1024×748) :**

- Carte Tesla avec la rangée de commandes : **206,5 px** (178,5 en 12.1 : +28 px, l'estimation de D1). Colonne droite : **8 px** de marge en ligne, 117 px socket perdu. Mince : seule la rangée du niveau (`items-baseline`) dépend des métriques de police (1-3 px selon la police de repli sous Linux) ; la preuve iPad reste le vrai juge.
- Rangée de commandes : largeur minimale **397 px** (« Réveil de la voiture… », 116 px de texte), 388 px avec « Voiture injoignable » (gras, 110 px), 362 px au repos. ⚠️ **Ne tiendra pas** dans la colonne droite à 292 px que prévoit 13.3 : à traiter dans 13.3.
- `/tesla` : carte Habitacle commandable de 481 px, contenu le plus bas à 604 px (**120 px** de marge), avec le statut le plus long sur le dégivrage.

**Mutations (fichier restauré, `cmp` à chaque fois), toutes rouges :** M1 −/+ envoie clim arrêtée → 3 ; M2 « Lancer » fait deux appels (mode puis consigne) → 2 ; M3 délai de 5 s au lieu de `TESLA_COMMAND_TIMEOUT_MS` → 2 ; M4 réveil affiché comme un échec → 2 ; M5 commande proposée hors ligne → 1 ; M6 carte +10 px → 6 tests WebKit. Après la revue : R1 consigne lancée non retenue → 1 ; R2 commandes non bloquées pendant une commande → 1 ; R3 pas de resynchronisation → 1.

**Revue en contexte frais (5.6)** — sous-agent, depuis les AC et le diff, avec une sonde du hook dans le scratchpad. Ni P0 ; **2 P1 réels, corrigés** :

- **P1-1** : après « Lancer », la consigne affichée retombait sur l'ancienne valeur de HA pendant tout le réveil (le surplus optimiste de la consigne ignorait le lancement). Correction : la valeur lancée est retenue jusqu'au premier mouvement de la consigne de HA (écho ou appli Tesla) ; elle n'est pas retenue si HA l'a déjà (sinon rien ne la libérerait — cas trouvé en corrigeant, testé).
- **P1-2** : un −/+ pendant un lancement en attente envoyait une seconde commande, calculée sur la mauvaise base. Correction ci-dessous (P2-2).
- **P2-2 → décision dérivée, à faire valider par Florian** : les commandes de la clim sont **bloquées tant qu'une commande attend** (réveil de 10-30 s). Sinon un second toucher, probable sur un écran à portée d'enfants, enverrait « Arrêter » à une voiture qui se réveille, annulant le lancement. Conséquence : on ne peut pas annuler pendant le réveil ; on peut dès l'écho.
- P2-1 consigne locale jamais resynchronisée avec HA → corrigé ; P2-3 « Voiture injoignable » absent du test WebKit, largeur minimale de la rangée non consignée → ajoutés ; P2-4 consigne arrondie dans le libellé (« 22° » contre « 21.5° ») → corrigé ; P2-5 a/c statuts hors région live, segments sans nom de groupe → `role="status"`, `role="group" aria-label` ; P2-6 bordure du dégivrage cumulant `border` et `border-2` → exclusives ; P2-7 commentaire et `DESIGN.md` décrivant encore la ligne Habitacle de 12.1 → mis à jour.
- Non traités : P2-5 b (−/+ nommés sans la valeur courante ; la valeur est lue juste à côté) ; la mutation « carte gonflée » reste manuelle (non encodée dans le dépôt, comme en 4.2 et 12.1).

### Completion Notes List

- Contexte complet créé par create-story le 2026-11-28 : guide développeur prêt. Décisions D1-D4 à ratifier ; Task 0 (commandes sur la voiture) due.
- **Implémenté (dev-story 2026-11-28)** : modèles `makeTeslaClimateModel` (un seul `set_temperature` avec consigne et mode), `teslaSwitchModel`, `teslaSelectModel`, délai `TESLA_COMMAND_TIMEOUT_MS` (60 s provisoires, D2) ; `commandStatus` ; `useTeslaControls` partagé carte / page ; carte d'accueil restructurée (zone d'info = bouton de navigation, rangée de commandes à côté, alerte dans le titre, D1) via les nouveaux emplacements `wrap` / `footer` de `SectionCard` ; carte Habitacle de `/tesla` commandable (consigne, dégivrage, sièges et volant en mots, D4) ; pas d'undo (D3).
- **Task 0 non faite** (Florian) : délai réel, réveil automatique, attributs de la clim, comportement des entités pendant le sommeil (si la clim passe `unavailable` en dormant, aucune commande ne partira : AC 8, à revoir).
- **À valider par Florian** : le blocage des commandes de la clim pendant une commande en attente (décision dérivée de la revue).

### File List

- `src/state/control-model.ts`, `control-model.test.ts` (modifiés) — modèles Tesla
- `src/config.ts` (modifié) — `TESLA_COMMAND_TIMEOUT_MS`
- `src/widgets/useTeslaControls.ts` + `useTeslaControls.test.tsx` (nouveaux)
- `src/widgets/tesla-format.ts`, `tesla-format.test.ts` (modifiés) — `commandStatus`, consigne non arrondie
- `src/widgets/TeslaCard.tsx`, `TeslaCard.test.tsx` (modifiés) — zone d'info + rangée de commandes
- `src/ui/SectionCard.tsx` (modifié) — emplacements `wrap` / `footer`
- `src/pages/TeslaDetail.tsx`, `TeslaDetail.test.tsx`, `TeslaDetail.layout.test.tsx` (modifiés) — carte Habitacle commandable
- `src/pages/HomeByDomain.layout.test.tsx` (modifié) — états réveil / injoignable, largeur de la rangée
- `docs/home-assistant.md` (modifié — commandes de l'habitacle)
- `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md` (modifié — Tesla card)
- `_bmad-output/implementation-artifacts/sprint-status.yaml`, ce fichier

## Change Log

- 2026-11-29 — Florian valide le blocage des commandes de la clim pendant une commande en attente (décision D4 de 12.3).

- 2026-11-28 — **dev-story** : commandes de l'habitacle sur la carte et sur `/tesla`, état « Réveil de la voiture… », « Voiture injoignable », tests unitaires et WebKit, doc ; revue en contexte frais : 2 P1 et 6 P2 corrigés. Statut review ; Task 0 (voiture), preuve iPad + voiture et validation du blocage pendant le réveil dus.

- 2026-11-28 — D1 à D4 ratifiés par Florian (D1 option 1 : rangée de commandes à la place de la ligne Habitacle, alerte dans le titre).

- 2026-11-28 — Story créée (create-story) : 12-2 de backlog à ready-for-dev. Décisions D1 (disposition des commandes sur la carte), D2 (délai provisoire), D3 (pas d'undo), D4 (niveaux en mots) à ratifier.
