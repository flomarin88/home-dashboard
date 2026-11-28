---
baseline_commit: 6b5d7118338dd5cdb8b001078b6d27d11fa86c31
---

# Story 4.2: Carte Extérieur et page Caméras en direct à la demande (Entrée, Jardin)

Status: review

<!-- Contextualisée le 2026-11-26 (create-story), sur demande directe de Florian.
     REPRISE le 2026-11-28 (create-story), demandée par Florian (« je veux avancer sur les 2 caméras ») :
     la tuile au rez-de-chaussée (anciens AC 2-5, D1) est remplacée par la carte « Extérieur » de
     l'accueil par domaine (SCP 2026-11-27, UX-DR39), et la page prend l'en-tête commun de 13.6.
     Ce qui reste valide de la version du 2026-11-26 est conservé : mapping, politique batterie,
     aperçu unique, direct au toucher, HLS natif, Task 0. -->

## Story

As a Florian,
I want voir sur l'accueil si quelqu'un est passé devant l'Entrée ou dans le Jardin, puis ouvrir d'un toucher une page où je lance le direct d'une caméra,
so that je sais qui est à la porte ou dans le jardin sans sortir mon téléphone, sans vider la batterie des caméras.

## Contexte & valeur

Florian a ajouté dans HA **deux caméras extérieures sur batterie**, « Entrée » et « Jardin », reliées à un **Home Hub Mini** (intégration **Reolink**, pas Arlo : FR8 corrigé par le SCP du 2026-11-27).

**Contrainte qui dicte la conception : la batterie.** Une caméra sur batterie dort. Chaque flux live, et très probablement chaque snapshot, la réveille. Le kiosque est allumé en permanence. Une surface qui tient un flux ouvert ou rafraîchit une image en boucle vide la caméra en quelques jours (FR8 : « Aucune surface ne tient de flux ouvert sans geste explicite »). D'où :

- **Accueil : carte « Extérieur », aucune image.** Une ligne par caméra : nom, état en mots, batterie. Ces informations viennent de capteurs HA (batterie, détection de personne) qui **ne réveillent pas** la caméra.
- **Page `/cameras`** : un aperçu chargé **une fois** à l'ouverture. Le direct (HLS) ne démarre **qu'au toucher**, une seule caméra à la fois, et s'arrête seul : en quittant la page, sur « Arrêter », quand l'écran se met en veille, et au bout de 60 s. Le kiosque peut rester des heures sur la page, et l'app n'a aucun retour automatique à l'accueil (vérifié le 2026-11-26 : `rg "idle|inactiv" src`).
- **Hors périmètre** : l'historique des passages (4.3, emplacement grisé sur la maquette), la prise d'écran sur détection (4.4, qui réutilisera le lecteur de cette story), l'armement (4.1).

**Ce que la reprise change par rapport au 2026-11-26** :

| Avant (caduc) | Maintenant |
|---|---|
| Tuile `CamerasTile` en dernier au RDC, `grid-cols-5` (AC 2-5, D1) | Carte « Extérieur » dans la **colonne droite** de `HomeByDomain`, au-dessus de « Maison » (UX-DR11, UX-DR39) |
| Tuile : libellé + batterie | Ligne : nom + **état en mots** (« Calme · 08:12 », « Personne détectée », « Indisponible ») + batterie : la détection de personne entre dans le périmètre, **en lecture** (décision D1) |
| `BackLink` copié de `VacuumDetail` | `PageHeader` partagé (13.6) |
| Échec du direct → aperçu figé | Échec du direct → aperçu + « Nouvel aperçu » au geste (décision D2, concilie l'AC de repli d'`epics.md` et la batterie) |
| Arrêt par délai sans indication préalable | Compte à rebours visible « S'arrête seul dans N s » (maquette v3) |
| Correction d'`epics.md` Arlo → Reolink à faire (D4) | **Faite** par le SCP du 2026-11-27 (FR8, AD-2, AC 4.2). D4 sans objet |

## Contrat d'interface HA ↔ app

Relevé par Florian le 2026-11-26 (liste d'entités collée en séance).

### Mappé en 4.2

| Rôle | entity_id | Notes |
|---|---|---|
| **Caméra Entrée** | `camera.entree_fluide` | Flux secondaire « Fluent » (basse définition) : suffisant pour une vignette de ~450 px, moins de débit. L'état HA (`idle` / `streaming` / `recording` / `unavailable`) décide de « Indisponible » |
| Batterie Entrée | `sensor.entree_batterie` | `%`, via `BatteryPill` (ne rend rien si non numérique) |
| Personne Entrée | `binary_sensor.entree_personne` | **ASSUMPTION** : nom déduit du motif `binary_sensor.*_personne` relevé le 2026-11-26, à confirmer en Task 0.5. Lecture seule. `on` = personne détectée maintenant |
| **Caméra Jardin** | `camera.jardin_fluide` | idem |
| Batterie Jardin | `sensor.jardin_batterie` | idem |
| Personne Jardin | `binary_sensor.jardin_personne` | idem Entrée (ASSUMPTION, Task 0.5) |

### Volontairement NON mappé en 4.2

- **Sirènes et gestes à effet physique** (`siren.*_sirene`, `siren.hub_mini_sirene`, `button.*_pre_sirene`, `light.*_projecteur`). Une sirène déclenchée par un enfant sur un écran mural n'a pas d'undo. Si un jour on en veut, ce sera une story dédiée, **exclue par construction** sur le modèle de FR-T5 (12.1).
- **Réglages** (`number.*_sensibilite_*`, `number.*_volume`, `select.*_mode_*`, `switch.*_enregistrer*`, `switch.*_notifications_push`, `switch.*_e_mail_sur_evenement`, `switch.*_mode_confidentialite`, `update.*_micrologiciel`, tout `hub_mini_*`). Leur place est l'appli Reolink.
- **Autres détections** (`binary_sensor.*_mouvement|vehicule|animal|etat_de_veille`). Seule `_personne` compte : chats, vent et phares déclenchent `_mouvement` et `_animal` (règle reprise d'`epics.md`, story 4.4).
- **Flux principal « Clair »** : non exposé dans la liste (seul `_fluide` existe). Ne pas le chercher.

## Acceptance Criteria

1. **Config dédiée, hors `ENTITIES` (AD-7).** Les 6 entity_id vivent dans une interface `CamerasConfig` et une fonction `camerasConfig()` dans `src/entities/mapping.ts`, sur le moule `vacuumDetail()` / `electricityConfig()`. Champs : `cameras: readonly CameraRef[]` avec `CameraRef = { label, cameraEntityId, batteryEntityId, personEntityId }`, ordre **Entrée puis Jardin**. Tous sont ajoutés à `AUX_ENTITY_IDS` (gate de format). `EntityDomain` et `ENTITIES` **ne changent pas**. Un test liste les ids interdits (au minimum les `siren.*`, `button.*_pre_sirene`, `light.*_projecteur`, `binary_sensor.*_mouvement`, `binary_sensor.*_animal`) et vérifie qu'aucun ne figure dans `camerasConfig()`.

2. **Carte « Extérieur » sur l'accueil, sans aucune image (UX-DR39).** Dans `HomeByDomain`, colonne droite, **au-dessus** de la carte « Maison » (ordre de la maquette v3 : Tesla, Extérieur, Maison ; la Tesla viendra avec la reprise 12.1). Une `SectionCard` titrée « Extérieur » avec l'icône caméra (SVG inline `currentColor`, aucune nouvelle dépendance d'icônes). Puis une ligne par caméra : icône caméra + nom (« Entrée », « Jardin »), état en mots (AC 3), `BatteryPill`. La carte n'appelle **ni** `useCamera`, **ni** `camera_proxy`, **ni** `entity_picture`, **ni** `<img>`/`<video>` : un test le verrouille (`useCamera` mocké, jamais appelé au rendu de l'accueil) et un `rg` le prouve en Validation. Si `camerasConfig().cameras` est vide, la carte **n'est pas rendue** (règle de l'epic 13 : une carte sans source reste masquée).

3. **État par caméra, en mots (UX-DR14, UX-DR30), décision D1.**
   - `binary_sensor.<caméra>_personne` à `on` → « Personne détectée », en texte, couleur d'alerte en renfort seulement ;
   - sinon, s'il y a eu un passage **aujourd'hui** (dernière transition vers `on` depuis minuit, heure locale, lue dans l'historique HA) → « Calme · HH:MM » (heure du début de ce passage) ;
   - sinon → « Calme » ;
   - caméra `unavailable`/`unknown` socket ouvert → « Indisponible » à la place de l'état **et** de la batterie ;
   - capteur de personne absent ou `unavailable` alors que la caméra répond → la ligne affiche la batterie sans état de passage (jamais « Calme » inventé).
   La règle vit dans une fonction pure testée (`src/widgets/camera-state.ts`), pas dans le JSX.

4. **Obsolescence de la carte (AD-6).** Socket perdu → bordure dashed + `OfflinePill` dans l'emplacement `right` du titre (`SectionCard`), moule `VacuumTile` stale ; les lignes gardent nom et dernière batterie connue, sans état de passage (il pourrait être faux). Avant toute donnée → `Skeleton` par ligne. **Jamais de blanc.**

5. **Toucher → `/cameras`.** Toute la carte est **un seul** `<button>` (cible ≥ 48 px, NFR2) qui navigue vers `/cameras`, avec un chevron « › » dans le titre comme sur la maquette. Aucun autre bouton dans la carte. Nom accessible composé par `aria-labelledby` à partir de phrases masquées, avec l'état et la batterie de chaque caméra : « Extérieur — Entrée : Calme · 08:12, Batterie 87 % ; Jardin : Personne détectée, Batterie 92 % — ouvrir les caméras » (« Extérieur, Hors ligne — … » quand le socket est perdu) _(amendé le 2026-11-28 à la demande de Florian : l'ancien `aria-label` « Extérieur — ouvrir les caméras » masquait les états à VoiceOver, constat P2-4 de la revue)_.

6. **L'accueil tient toujours à 1024×748 sans scroll (UX-DR25, TD-9).** `HomeByDomain.layout.test.tsx` rend la carte Extérieur dans ses états les plus hauts (personne détectée + heure, hors ligne avec `OfflinePill`) avec le contenu maximal déjà mesuré par 13.1/13.2, et vérifie : pas de débordement du stage, la colonne droite contient ses cartes, aucune ligne de caméra rognée. La marge mesurée de la colonne droite est consignée (référence avant la story : 222 px en ligne, 149 px socket perdu, 13.2).

7. **Page `/cameras`, sans scroll à 1024×748.** Route ajoutée dans `AppRoutes`. En-tête : `PageHeader` (13.6) titre « Caméras », icône caméra, emplacement `right` vide (la batterie est déjà sur chaque carte ; la ligne « Batteries : … » de la maquette ferait doublon, Nielsen 8). Puis **deux cartes côte à côte** (grille 2 colonnes). Chaque carte : en-tête (icône + nom + `BatteryPill`), **zone d'image 16:9** `overflow-hidden` arrondie, un bouton d'action ≥ 56 px de haut (maquette), une ligne d'état sous le bouton. Garde « non configuré » : si `camerasConfig()` est vide, « Caméras non configurées » + `PageHeader`. Un test WebKit (`CamerasDetail.layout.test.tsx`, harnais `src/test/kiosk-frame` / `kiosk-measure`) vérifie que la page tient, aperçu et direct, en ligne et hors ligne.

8. **Aperçu chargé une seule fois (batterie).** À l'ouverture, chaque carte affiche **un** aperçu obtenu par `useCamera(id, { stream: false })` (`poster.url`, URL signée par HA). Sur l'image, la mention « Aperçu · HH:MM » donne l'heure de **chargement** (UX-DR30). **Aucun rafraîchissement périodique.** Pendant le chargement → `Skeleton` 16:9. Échec (`poster.error`) ou caméra `unavailable` → « Aperçu indisponible » dans la zone, sans blanc ni spinner infini.

9. **Direct au toucher, et seulement au toucher.** Chaque carte porte **un** bouton « ▶ Voir en direct ». **Avant le toucher, aucun appel `camera/stream`** n'est émis : `useCamera` est appelé avec `stream: false`, vérifié par test. Le toucher monte un composant de direct qui appelle `useCamera(id, { poster: false })` et lit `stream.url` (HLS) dans un `<video muted playsInline autoPlay>`. Pendant l'établissement, l'aperçu reste affiché avec « Connexion… ». Pas d'erreur avant **15 s** (réveil de la caméra, à recalibrer en Task 0.2). En lecture : mention « ● En direct · m:ss » sur l'image et liseré d'alerte autour de la zone (maquette), bouton « ■ Arrêter », ligne d'état « S'arrête seul dans N s (batterie) ».

10. **Échec du direct, décision D2.** `stream.error`, erreur du lecteur, ou 15 s sans événement `playing` → démontage du direct, retour à l'aperçu avec « Direct indisponible », bouton « ▶ Voir en direct » rétabli, et un bouton secondaire « Nouvel aperçu » qui appelle **une fois** `poster.refresh()` au toucher. Jamais de rafraîchissement automatique. C'est le « repli snapshots » de l'AC d'`epics.md`, tenu au geste pour respecter FR8.

11. **Une seule caméra en direct à la fois.** Lancer le direct de la 2ᵉ caméra arrête celui de la 1ʳᵉ. L'état `liveId: string | null` vit dans la page (`useState`), pas dans un store global.

12. **Le direct s'arrête de lui-même.** Le composant de direct est **démonté**, ce qui arrête les requêtes HLS ; HA ferme le flux après son délai d'inactivité ; `hls.destroy()` est appelé si `hls.js` est utilisé. Dans **chacun** des cas suivants, chacun couvert par un test :
    - toucher « ■ Arrêter » ;
    - quitter la page (navigation, « ‹ Accueil ») ;
    - `document.visibilityState === "hidden"` (écran en veille) ;
    - fin du délai `CAMERA_LIVE_MAX_MS` (`src/config.ts`, défaut **60 000 ms**, décision D3). La carte revient à l'aperçu avec « Direct arrêté · relancer ? ».

13. **Lecteur HLS (décision D4).** Sur le kiosque (Safari 16.6), HLS **natif** : `video.canPlayType("application/vnd.apple.mpegurl")` non vide → `video.src = url`. Sinon (Chrome/Mac, second instrument), `hls.js` chargé en **import dynamique**, jamais dans le chunk d'accueil. `hls.js` passe en **dépendance directe** à la version déjà présente dans l'arbre (1.6.16, tirée par `@hakit/components`). On n'importe **pas** `CameraStream` de `@hakit/components` (piège 8).

14. **Lecture seule.** Aucun `useService`, `callService` ni `useOptimisticControl` dans les fichiers de cette story. Aucun geste qui change l'état d'une caméra, d'un capteur ou du hub.

15. **Preuve sur l'iPad (TD-9).** Florian valide sur l'appareil :
    - la carte Extérieur est complète et l'accueil ne défile pas ;
    - la page `/cameras` s'affiche sans scroll, avec les deux aperçus ;
    - le direct démarre au toucher sur **Safari kiosque** (HLS natif), le compte à rebours défile, et le direct s'arrête au retour à l'accueil.
    Captures ou validation écrite au Debug Log. **Chrome/Mac ne prouve rien pour le rendu ni pour le HLS natif du kiosque** (mémoire « nommer l'instrument »).

## Tasks / Subtasks

- [ ] **Task 0 — Observer les caméras côté HA (Florian + dev, hors repo) (AC : 1, 3, 9, 10, 13)**
  - [ ] 0.1 Console du navigateur sur le tableau de bord HA :
        `await document.querySelector("home-assistant").hass.callWS({type: "camera/capabilities", entity_id: "camera.entree_fluide"})`.
        Relever `frontend_stream_types` (`hls` ? `web_rtc` ?). **Si `hls` est absent**, les AC 9 et 13 sont faux : STOP, remonter à Florian avant de coder le direct (pistes : WebRTC via go2rtc, autre lecteur).
  - [ ] 0.2 Lancer le direct dans la carte caméra native de HA et mesurer le **délai jusqu'à la première image**. Il calibre les 15 s de l'AC 9.
  - [ ] 0.3 Batterie : relever `sensor.entree_batterie` avant et ~24 h après une journée d'usage normal du kiosque. Noter si un aperçu (`/api/camera_proxy`) **réveille la caméra** (image fraîche) ou si le Hub sert une image en cache (image ancienne). Résultat au Debug Log et dans `docs/home-assistant.md`.
  - [ ] 0.4 Si l'aperçu est servi depuis un cache ancien, « Aperçu · HH:MM » (heure de chargement) devient trompeur : remonter à Florian, piste « Dernière image connue ».
  - [ ] 0.5 Confirmer les ids `binary_sensor.entree_personne` et `binary_sensor.jardin_personne` (Outils de développement → États). Observer une détection : passe-t-il à `on` puis revient à `off` en quelques secondes ? Une détection réveille-t-elle quelque chose côté app ? (Elle ne doit pas : le capteur est poussé par le Hub.)
  - [ ] 0.6 Noter l'état HA d'une caméra **endormie** (`idle` attendu). Si une caméra endormie passe `unavailable`, l'AC 3 afficherait « Indisponible » à tort la plupart du temps : STOP, remonter à Florian.
- [x] **Task 1 — Mapping dédié (AC : 1)**
  - [x] 1.1 `CameraRef`, `CamerasConfig`, `CAMERAS`, `camerasConfig()` dans `mapping.ts`. Docstring : intégration (Reolink, Home Hub Mini), date du relevé, **pourquoi hors `ENTITIES`** (aucun widget générique ne doit les ramasser par domaine), **pourquoi `_fluide`**, **pourquoi `_personne` seul**, et la liste des exclus avec leur raison.
  - [x] 1.2 Ajouter les 6 ids à `AUX_ENTITY_IDS`.
  - [x] 1.3 `mapping.test.ts` : gate de format ; ordre Entrée puis Jardin ; aucun id interdit ; `ENTITIES` sans `camera.`.
- [x] **Task 2 — État de caméra pur `src/widgets/camera-state.ts` (AC : 3, 4)**
  - [x] 2.1 `cameraRowState({ camera, person, personHistory, isStale, now })` → union discriminée (`detected` · `calm` avec `since?: Date` · `unavailable` · `noPerson` · `stale` · `loading`). `lastPassageToday(history, now)` : dernière transition `off`→`on` (ou premier point `on`) depuis minuit local. Entrées de l'historique au format `entityHistory` de `useHistory` (`s`, `lu` en secondes), comme `room-trend.ts`.
  - [x] 2.2 `camera-state.test.ts` : chaque état ; passage d'hier ignoré ; plusieurs passages → le dernier ; `on` en cours → `detected` ; capteur absent → `noPerson` ; minuit pile ; fuseau Europe/Paris (même convention que les tests existants).
- [x] **Task 3 — Carte `src/widgets/OutdoorCard.tsx` (AC : 2, 3, 4, 5)**
  - [x] 3.1 Une ligne par `CameraRef` : `useEntityValue` pour caméra, batterie, personne ; `useHistory(personEntityId, { hoursToShow: 24 })` pour le dernier passage (moule `RoomRow.tsx:104`). Libellé d'état via `camera-state.ts`. Heure formatée avec le formateur HH:MM déjà utilisé par l'app (`rg "formatTime|HH:MM|hour: \"2-digit\"" src`, ne pas en écrire un nouveau).
  - [x] 3.2 `CameraIcon` en SVG inline dans `src/ui/SectionIcons.tsx` (moule des icônes existantes), réutilisée par la carte et la page.
  - [x] 3.3 Carte entière = un `<button>` → `navigate("/cameras")`. Obsolescence : dashed + `OfflinePill` via `SectionCard` `right` si les deux caméras sont stale.
  - [x] 3.4 `OutdoorCard.test.tsx` (`vi.mock("@hakit/core")`, moule `VacuumTile.test.tsx`) : deux lignes avec batterie ; « Personne détectée » ; « Calme · 08:12 » ; « Calme » ; « Indisponible » ; capteur absent ; stale ; skeleton ; tap → `/cameras` ; `getAllByRole("button")` de longueur 1 ; **`useCamera` jamais appelé** ; aucun `img`/`video`.
- [x] **Task 4 — Intégration accueil (AC : 2, 6)**
  - [x] 4.1 `HomeByDomain.tsx` : `<OutdoorCard />` dans la colonne droite, avant « Maison », gardé par `camerasConfig().cameras.length > 0`. La carte Maison garde `flex-1` ; Extérieur est `flex-none`. Mettre à jour la docstring (la carte Extérieur n'est plus « coming next »).
  - [x] 4.2 `HomeByDomain.test.tsx` : la carte apparaît avant Maison ; absente si config vide.
  - [x] 4.3 `HomeByDomain.layout.test.tsx` : ajouter les états de l'AC 6 au mock (`useEntity`/`useHistory` des 6 ids), mesurer la colonne droite et chaque ligne de caméra, consigner la marge. **Le test doit tomber rouge si la carte déborde** : le prouver par une mutation (7.6).
- [x] **Task 5 — Lecteur `src/widgets/CameraLive.tsx` + `src/widgets/camera-player.ts` (AC : 9, 10, 12, 13)**
  - [x] 5.1 `CameraLive` : `useCamera(id, { poster: false })` ; `stream.url` → `<video muted playsInline autoPlay>` ; garde de 15 s sans `playing` → `onFail()` ; remonte `onPlaying`/`onFail`.
  - [x] 5.2 `attachHls(video, url): () => void` (fonction pure testable) : natif si `canPlayType` non vide, sinon `import("hls.js")` puis `new Hls()`, `loadSource`, `attachMedia`. Nettoyage : `hls.destroy()`, ou `video.removeAttribute("src")` + `video.load()` en natif. Le nettoyage doit être sûr si le composant est démonté **avant** la fin de l'import dynamique (drapeau d'annulation).
  - [x] 5.3 `npm install hls.js@1.6.16` (dépendance directe). Vérifier dans `npm run build` que `hls` tombe dans un chunk séparé, absent de `assets/index-*.js` (précache AD-9).
  - [x] 5.4 `camera-player.test.ts` : chemin natif ; chemin `hls.js` (`vi.mock("hls.js")` → `loadSource`/`attachMedia` puis `destroy`) ; démontage avant résolution de l'import → aucun `attachMedia`.
- [x] **Task 6 — Page `src/pages/CamerasDetail.tsx` + route (AC : 7, 8, 10, 11, 12)**
  - [x] 6.1 Route `/cameras` dans `AppRoutes` (moule des routes /meteo et /agenda).
  - [x] 6.2 `CameraCard` (local à la page) : aperçu via `useCamera(id, { stream: false })`, heure de chargement figée **au moment où `poster.url` arrive** ; bouton direct / arrêt ; « Nouvel aperçu » après échec (`poster.refresh()`, un appel par toucher). **Ne monter `CameraCard` que si l'entité caméra existe** (`useEntityValue`) : `useCamera` résout l'entité via `useEntity` sans `returnNullIfNotFound` et risque de lever (ASSUMPTION, piège 11 ; le vérifier en lisant `node_modules/@hakit/core/dist/index-CPm3GSga.js` avant de coder).
  - [x] 6.3 État `liveId` dans la page ; minuterie `CAMERA_LIVE_MAX_MS` réarmée à chaque lancement et nettoyée au démontage ; compte à rebours affiché (tick 1 s, seulement pendant un direct) ; écouteur `visibilitychange` → `setLiveId(null)` si hidden, retiré au démontage (moule `useStatistics.ts:218`).
  - [x] 6.4 `CAMERA_LIVE_MAX_MS = 60_000` dans `src/config.ts`, commentaire « pourquoi » (batterie, kiosque sans retour automatique).
  - [x] 6.5 `CamerasDetail.test.tsx` (faux timers, `useCamera` mocké) :
    - au montage, `useCamera` appelé avec `stream: false` pour les deux caméras, **jamais** avec un stream actif ;
    - le toucher monte `CameraLive`, « Connexion… » puis « En direct » au `playing` ;
    - le 2ᵉ toucher, sur l'autre caméra, démonte le 1ᵉʳ direct ;
    - « Arrêter » démonte le direct ;
    - compte à rebours : 60 s → 59 s… ; à 60 s, démonté + « Direct arrêté · relancer ? » ;
    - `visibilitychange` hidden → démonté ;
    - démontage de la page → nettoyage appelé ;
    - échec (erreur ou 15 s) → « Direct indisponible » + « Nouvel aperçu » → `poster.refresh` appelé **une** fois par toucher ;
    - `poster.error` → « Aperçu indisponible » ;
    - caméra `unavailable` → pas de bouton direct ;
    - garde « non configurées ».
  - [x] 6.6 `CamerasDetail.layout.test.tsx` (WebKit) : page en aperçu, en direct (liseré + mentions), hors ligne ; pas de scroll, cartes entières, en-tête qui tient. Marges consignées.
- [x] **Task 7 — Doc (Doc Impact)**
  - [x] 7.1 `docs/home-assistant.md`, section « Caméras — Extérieur et direct (Story 4.2) » : intégration, ids mappés, ids exclus et **pourquoi**, politique batterie (aucune image sur l'accueil, aperçu unique, direct au toucher, arrêt 60 s / veille / sortie, nouvel aperçu au geste seulement), résultats de la Task 0.
  - [x] 7.2 `src/hakit/index.ts:6-7` : le commentaire « future camera media helper (`src/media/`) » devient faux ; pointer vers `useCamera` et cette story (AD-2 tel qu'amendé par le SCP).
  - [x] 7.3 `DESIGN.md` : compléter la ligne « Extérieur card » (états en mots, carte = un bouton) et ajouter « Camera card » (page : 16:9, mentions Aperçu / En direct, compte à rebours).
  - [x] 7.4 `epics.md` : corriger l'AC de repli de la Story 4.2 (« snapshots rafraîchis » → « nouvel aperçu au geste ») **si D2 est ratifiée**, en commit `docs(planning)` séparé ou dans le commit de la story selon la préférence de Florian.
- [ ] **Task 8 — Validation**
  - [x] 8.1 `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:layout`, `npm run build` : exit codes et nombre de tests au Debug Log. Typecheck ponctuel des fichiers de test touchés (le `typecheck` du dépôt ne les couvre pas, constat 13.6).
  - [x] 8.2 `rg -n "useCamera|camera_proxy|entity_picture|<img|<video" src/widgets/OutdoorCard.tsx src/pages/HomeByDomain.tsx` → vide (AC 2).
  - [x] 8.3 `rg -n "useService|callService|useOptimisticControl" src/widgets/OutdoorCard.tsx src/widgets/CameraLive.tsx src/widgets/camera-player.ts src/widgets/camera-state.ts src/pages/CamerasDetail.tsx` → vide (AC 14).
  - [x] 8.4 `rg -n "entree_|jardin_" src --glob '!*.test.*'` → uniquement `src/entities/mapping.ts`.
  - [x] 8.5 `rg -l "hls" dist/assets/index-*.js` → vide (AC 13).
  - [x] 8.6 Mutations ciblées, au moins un test rouge à chaque fois, fichier restauré et vérifié par `cmp` :
    - passer `stream: true` dans l'aperçu ;
    - retirer la minuterie de 60 s ;
    - retirer l'écouteur `visibilitychange` ;
    - autoriser deux directs simultanés ;
    - ajouter un `useCamera` dans `OutdoorCard` ;
    - appeler `poster.refresh()` sur minuterie ;
    - compter un passage d'hier comme « aujourd'hui » ;
    - gonfler la carte Extérieur (padding) jusqu'au débordement → test WebKit rouge.
  - [x] 8.7 **Revue en contexte frais** avant de passer en review.
  - [ ] 8.8 Preuve iPad (AC 15) par Florian.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

- **`useCamera` de `@hakit/core` 6.0.2** (`node_modules/@hakit/core/dist/es/hooks/useCamera/index.js`, relu le 2026-11-28). Il renvoie :
  - `poster.url` : URL signée (`auth/sign_path`) sur `/api/camera_proxy/<id>`, dimensionnée sur `imageWidth × devicePixelRatio` ; `poster.refresh()` relance **un** chargement (remet la garde `l.current` à faux) ;
  - `stream.url` : obtenue par `camera/stream`, qui renvoie `/api/hls/<token>/master_playlist.m3u8` ;
  - `mjpeg.url` (calculée, non chargée tant qu'on ne la rend pas) ;
  - `frontend_stream_types` : `camera/capabilities` est envoyé **à chaque montage**, quelles que soient les options (message WebSocket vers HA, ne réveille pas la caméra : ASSUMPTION raisonnable, c'est une lecture d'attributs de l'intégration).
  Options `{ stream?, poster?, imageWidth?, aspectRatio? }`. Passe par la connexion `@hakit` : **pas** de helper `src/media/` (AD-2 amendé par le SCP 2026-11-27).
- **Accueil** : `src/pages/HomeByDomain.tsx` (colonnes `HOME_COLUMNS[2]` = `312px | 1fr` tant que 13.3 n'a pas livré le centre ; colonne droite = une `SectionCard` « Maison » en `flex-1`). La carte Extérieur s'insère **avant** elle, dans le même `div data-testid="home-col"`.
- **`SectionCard`** (`src/ui/SectionCard.tsx`) : titre en capitales + icône + emplacement `right` (13.6) — parfait pour l'`OfflinePill`. La carte doit être un `<button>` : envelopper la `SectionCard` dans le bouton, ou passer `className` ; ne pas dupliquer le style verre.
- **`PageHeader`** (`src/ui/PageHeader.tsx`, 13.6) : « ‹ Accueil » + icône + titre + `right`, rangée de 52 px.
- **Ligne compacte** : `RoomRow` (13.2) montre la densité d'une ligne de la colonne ; `useHistory` y est utilisé pour une fenêtre d'1 h (`RoomRow.tsx:104`).
- **Batterie** : `BatteryPill` ne rend **rien** si la valeur n'est pas numérique. « Indisponible » vient donc de l'état de la **caméra**.
- **Obsolescence** : `useEntityValue` (`src/hakit/useEntityValue.ts`) fournit `value`, `isStale`, `loading`, `since`.
- **Config dédiée + gate** : `vacuumDetail()` (`mapping.ts:279-352`), `AUX_ENTITY_IDS` (`mapping.ts:642`), `assertWellFormedAuxIds`.
- **Écouteur de visibilité** : `src/hakit/useStatistics.ts:218-219`.
- **Harnais WebKit** (13.6) : `src/test/kiosk-frame.tsx` (`KioskFrame`), `src/test/kiosk-measure.ts` (`settle`, `expectStageFits`, `expectInside`, `expectHeaderFits`, `paintedBox`). Règles TD-9 : mesurer des rectangles, jamais `scrollHeight` ; marges prises sur le peint ; texte `truncate` rogné à sa boîte.

### Pièges identifiés (à ne pas redécouvrir)

1. **`useCamera` démarre le flux dès le montage par défaut.** `stream` vaut `true` sauf `stream: false` explicite, et l'effet appelle `camera/stream` immédiatement. `camera/stream` **ouvre le flux côté HA**, donc réveille la caméra, **même sans vidéo jouée**. Un `useCamera(id)` nu casse toute la politique batterie, en silence. D'où `stream: false` pour l'aperçu et un composant de direct séparé, monté au toucher (mutation 8.6).
2. **`entity_picture` d'une caméra n'est PAS un poster sûr.** Forme `/api/camera_proxy/camera.x?token=<access_token>` ; HA fait tourner `access_token` (~5 min, ASSUMPTION). Une `<img src={entity_picture}>` se rechargerait toutes les 5 min et réveillerait la caméra ~288 fois par jour. Le précédent `VacuumDetail` (`image.*` secteur) n'est **pas** à copier ici.
3. **Le poster n'est chargé qu'une fois** (garde `l.current`). C'est voulu. `poster.refresh()` seulement au toucher « Nouvel aperçu » (AC 10).
4. **Chemin signé expirant** (~30 s, ASSUMPTION) : l'`<img>` le charge tout de suite. Ne **pas** stocker l'URL (AD-8).
5. **Réveil lent** : plusieurs secondes avant la première image (Task 0.2). Pas d'erreur avant 15 s (AC 9).
6. **Autoplay iOS** : `<video>` `muted` + `playsInline`. La lecture démarre **après** l'arrivée asynchrone de l'URL : sans `muted`, Safari peut refuser `play()`.
7. **HLS hors précache** : le SW ne précache que `assets/index-*` (`vite.config.ts:159-163`). `hls.js` (~500 Ko) reste un chunk à la demande. `/api/hls/...` est sur la même origine (app servie par HA sous `/local/`) : pas de CORS, hors portée du SW.
8. **`@hakit/components` n'est utilisé nulle part dans `src/`.** Son `CameraStream` tire le chunk `ThemeControlsModal` (~380 Ko) et Emotion, et appelle `useCamera` avec ses propres options : on perdrait le contrôle du démarrage du flux, cœur de la story.
9. **`EntityDomain` contient `alarm_control_panel`, pas `camera`.** Ne pas l'étendre.
10. **Hauteur de la colonne droite.** Marge avant la story : 222 px en ligne, **149 px socket perdu** (13.2). La carte Extérieur (padding 16 × 2, titre ~28 px, deux lignes ~32 px + écart) pèse ~130-140 px : ça tient, mais de peu hors ligne. La reprise 12.1 (carte Tesla, ~260 px sur la maquette) ne tiendra **pas** en plus dans la colonne actuelle : ce sera son problème (13.3 rétrécit la colonne à 292 px, ce qui allonge aussi la grille « Maison »). Consigner la marge mesurée pour la 12.1.
11. **`useCamera` sur une entité absente** : il résout l'entité via le `useEntity` interne de `@hakit/core` (`returnNullIfNotFound` à faux par défaut, `dist/index-CPm3GSga.js:24,54`), qui lève probablement une erreur → `ErrorBoundary`. Vérifier en lisant le code avant de coder, et ne monter `CameraCard` / `CameraLive` que pour une caméra présente.
12. **« Dernier passage » et `last_changed`** : ne **pas** prendre `last_changed` du capteur de personne. Il marque la fin du passage (retour à `off`) et, surtout, il est remis à l'heure du **redémarrage de HA** : « Calme · 04:02 » mentirait après chaque mise à jour de HA. D'où la lecture de l'historique (D1).
13. **Fuseau** : « aujourd'hui » = depuis minuit **heure locale du kiosque**. Les tests épinglent Europe/Paris (vitest jsdom : `TZ` ; WebKit : `timezoneId` du contexte, `vitest.layout.config.ts`).

### Conformité architecture

- **AD-2** (amendé SCP 2026-11-27) : média via `useCamera` ; seul le chargement HTTP d'URLs signées par HA a lieu hors WebSocket. `src/media/` **n'est pas créé**.
- **AD-6** : pas de blanc ; skeleton, aperçu indisponible, direct indisponible, carte stale sont des états lisibles.
- **AD-7** : ids uniquement dans `mapping.ts`. **AD-8** : aucun token ni URL signée persistés. **AD-9** : `hls.js` hors précache. **AD-10** : un seul niveau (accueil → `/cameras` → retour).
- **UX-DR11 / UX-DR39** : carte Extérieur, colonne droite, aucune image. **UX-DR14** : chaque état est un mot. **UX-DR25** : pas de scroll. **UX-DR30** : aperçu et passage datés. **UX-DR37** : icône toujours avec son libellé. **NFR2** : cibles ≥ 48 px (56 px pour les boutons de la page, maquette).

### Heuristiques appliquées (raison des AC)

- **Nielsen 1 (visibilité de l'état)** : « Calme · 08:12 », « Aperçu · HH:MM », « Connexion… », « En direct · 0:24 », « S'arrête seul dans 36 s ». On sait toujours si l'image est vivante ou figée, et pourquoi le direct va s'arrêter.
- **Nielsen 5 (prévention des erreurs)** : une seule caméra en direct, arrêt automatique, aucune sirène. Impossible de vider une batterie ou d'alerter le quartier d'un toucher.
- **Nielsen 8 (minimalisme)** : aucune image sur l'accueil ; pas de ligne « Batteries » en double dans l'en-tête de la page.
- **Hook Model, côté éthique** : la carte informe (« Calme ») sans inciter à ouvrir le direct ; le direct coûte de la batterie et le dit.

### Project Structure Notes

| Fichier | Statut |
|---|---|
| `src/entities/mapping.ts` (+ test) | UPDATE — `CameraRef`, `CamerasConfig`, `CAMERAS`, `camerasConfig()`, `AUX_ENTITY_IDS` |
| `src/widgets/camera-state.ts` + `.test.ts` | NEW — état de ligne pur, dernier passage du jour |
| `src/widgets/OutdoorCard.tsx` + `.test.tsx` | NEW — carte Extérieur |
| `src/widgets/CameraLive.tsx` | NEW |
| `src/widgets/camera-player.ts` + `.test.ts` | NEW |
| `src/ui/SectionIcons.tsx` | UPDATE — `CameraIcon` |
| `src/pages/HomeByDomain.tsx` (+ test, + layout test) | UPDATE — carte Extérieur avant Maison |
| `src/pages/CamerasDetail.tsx` + `.test.tsx` + `.layout.test.tsx` | NEW |
| `src/App.tsx` | UPDATE — route `/cameras` |
| `src/config.ts` | UPDATE — `CAMERA_LIVE_MAX_MS` |
| `src/hakit/index.ts` | UPDATE — commentaire AD-2 |
| `package.json` / `package-lock.json` | UPDATE — `hls.js` en dépendance directe |
| `docs/home-assistant.md`, `DESIGN.md` | UPDATE |

Nommage : français dans l'UI et la doc, anglais dans le code (convention du dépôt). `OutdoorCard` (et non `ExterieurCard`) pour rester en anglais dans le code.

### Ce qui reste en place (ne pas casser)

- Colonne Ambiance, carte Maison et son contenu (Aspirateur, Courses, `LightTile`, `PlantTile`) : **inchangés**, seulement décalés vers le bas.
- Barre supérieure (`TopBarSlots`) : inchangée. L'entrée « Caméras » y a été retirée le 2026-07-23 et n'y revient pas.
- `UnconfiguredFallback` : les caméras sont natives HA, elles n'y apparaissent pas.
- Story 12.1 (Tesla, `ready-for-dev`, reprise à venir) : ne pas toucher à son fichier ; laisser la place au-dessus de la carte Extérieur.
- Pages /meteo et /agenda (13.6) et leurs tests de mise en page : inchangés ; le harnais partagé peut gagner un helper, sans changer d'assertion existante (T0.3).
- **Tests existants de l'accueil** (`Home.test.tsx`, `HomeByDomain.test.tsx`, `HomeByDomain.layout.test.tsx`) : ils mockent `@hakit/core`. La carte Extérieur y ajoute des appels `useEntity` / `useHistory` sur 6 ids nouveaux, et `useCamera` doit exister dans le mock pour que le test « jamais appelé » ait un sens. Compléter les **mocks** (comme 13.6 l'a fait pour `ReferenceDot`) est permis ; changer une **assertion** de comportement ne l'est pas (T0.3). Lancer ces trois fichiers en premier après l'intégration.

### Décisions tranchées (Florian)

- 2026-11-26 : direct **à la demande** (aperçu unique, direct au toucher, arrêt en quittant la page) ; périmètre = vue live (4.3, 4.1 en backlog) ; processus create-story.
- 2026-11-27 (SCP) : point d'entrée = **carte Extérieur** de l'accueil par domaine (UX-DR39), pas une tuile RDC ni la barre ; correction Arlo → Reolink faite dans `epics.md`.

### Décisions ratifiées par Florian le 2026-11-28 (D1 1, D2 1, D3 60 s, D4 lecteur maison)

- **D1 — État de passage sur la carte Extérieur.** La maquette et UX-DR39 montrent « Calme · 08:12 », ce qui exige le capteur `binary_sensor.<caméra>_personne`, écarté du périmètre le 2026-11-26.
  1. **(défaut)** Le lire (lecture seule) : « Personne détectée » en cours, sinon « Calme · HH:MM » si passage aujourd'hui, lu dans l'historique HA ; sinon « Calme ».
  2. Même chose mais avec `last_changed` du capteur : plus simple, faux après chaque redémarrage de HA (piège 12).
  3. Pas de détection en 4.2 : la ligne n'affiche que nom + batterie (+ « Indisponible ») ; le passage arrive avec 4.3.
- **D2 — Repli quand le direct échoue.** `epics.md` demande des « snapshots rafraîchis », ce qui réveillerait la caméra en boucle (contraire à FR8).
  1. **(défaut)** Aperçu + « Direct indisponible » + bouton « Nouvel aperçu » (un snapshot par toucher) ; corriger l'AC d'`epics.md` en conséquence (Task 7.4).
  2. Aperçu figé + « Direct indisponible », sans nouvel aperçu.
  3. Snapshots rafraîchis automatiquement pendant un temps borné (ex. toutes les 5 s pendant 60 s), conforme à la lettre d'`epics.md`, coûteux en batterie.
- **D3 — Délai de direct.** Défaut : **60 s** avec compte à rebours visible ; à ajuster après la Task 0.3.
- **D4 — Lecteur.** Défaut : `<video>` à nous + HLS natif + `hls.js` dynamique (~40 lignes, contrôle total du démarrage). Alternative : `CameraStream` de `@hakit/components` (pas de code lecteur, mais ~380 Ko + Emotion et un démarrage du flux qu'on ne maîtrise pas, piège 8). Proposée le 2026-11-26, jamais ratifiée.

### Recherche web

Non effectuée. Les faits techniques viennent de la lecture des sources installées (`@hakit/core` 6.0.2 relu le 2026-11-28, `@hakit/components` 6.0.2, `hls.js` 1.6.16, versions vérifiées dans `node_modules` et `package.json`). Les comportements propres aux caméras Reolink (types de flux, réveil par snapshot, état d'une caméra endormie, durée d'une détection) s'observent sur l'installation, pas sur le web : Task 0.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — FR8, FR8b, UX-DR11, UX-DR12, UX-DR14, UX-DR39, AD-2, Epic 4 / Stories 4.2 et 4.4 (l. 33, 52, 78, 79, 371-423, 653)]
- [Source: _bmad-output/planning-artifacts/sprint-change-proposal-2026-11-27.md — Epic 4 (l. 54), AD-2 (l. 69, 220-224), UX-DR39 (l. 209-210), Story 4.2 AC 1 (l. 296-299), reprise 4.2 (l. 376, 393)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/UX-DELTA-ACCUEIL-B.md (l. 18, 39)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-accueil-v3-et-details.html — carte Extérieur (l. 202-206), page Caméras (l. 351-372), `.cam` / `.lbl` (l. 101-103)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md — Layout (l. 210), Page header, Extérieur card (l. 232-239)]
- [Source: node_modules/@hakit/core/dist/es/hooks/useCamera/index.js ; node_modules/@hakit/core/dist/index-CPm3GSga.js:24,54]
- [Source: src/pages/HomeByDomain.tsx ; src/pages/home-columns.ts ; src/ui/SectionCard.tsx ; src/ui/PageHeader.tsx ; src/widgets/RoomRow.tsx:104 ; src/entities/mapping.ts:279-352, 642 ; src/hakit/index.ts:6-7 ; src/test/kiosk-frame.tsx ; src/test/kiosk-measure.ts ; vitest.layout.config.ts]
- [Source: _bmad-output/implementation-artifacts/13-2-ambiance-a-tendance.md — marges mesurées de la colonne Maison (l. 360)]
- [Source: _bmad-output/implementation-artifacts/13-6-pages-barre-grammaire-v3.md — PageHeader, harnais WebKit partagé]
- [Source: TECH_DEBT.md — TD-9]
- [Source: mémoire projet — target-device-and-layout, name-the-instrument-before-claiming-verified, check-master-divergence-before-planning]

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), dev-story du 2026-11-28.

### Debug Log References

**Validation finale (après corrections de la revue), toutes exit 0 :**

- `npx prettier --check .` → 0 ; `npm run typecheck` → 0 ; `npm run lint` (oxlint) → 0, aucun avertissement.
- `npm test` → 65 fichiers, **700 tests** passés (646 avant la story).
- `npx vitest run -c vitest.layout.config.ts` → 4 fichiers, **16 tests** WebKit passés.
- `VITE_HA_TOKEN= npm run build` → 0 (le garde AD-8 refuse le build tant que le jeton de `.env.local` est dans l'environnement ; le fichier n'a pas été lu).

**Marges mesurées (WebKit desktop, 1024×748) :**

- Accueil, colonne droite : **76 px** de marge en ligne (222 px avant la story), **190 px** socket perdu (340 avant). Carte Extérieur : 132 px de haut (136,5 px hors ligne), lignes 7,8 px au-dessus du bas de la carte. La carte Tesla de la reprise 12.1 (~260 px sur la maquette) **ne tiendra pas** en plus dans cette colonne.
- `/cameras` : zone d'image 447×251 (16:9) ; contenu peint le plus bas à 550,5 px en direct (**173,5 px** de marge, place du bandeau 4.3), 219 px en aperçu, 277 px hors ligne ; en-tête 777 px de jeu.

**Contrôles `rg` :** 8.2 vide (après reformulation d'une docstring qui citait les mots interdits) ; 8.3 vide ; 8.4 uniquement `src/entities/mapping.ts`. **8.5 pas vide au sens littéral** : `dist/assets/index-*.js` contient le mot « hls » une fois, dans le spécificateur de l'import dynamique (`import("./hls-….js")`) et la colle d'`attachHls`. La bibliothèque elle-même est dans son propre chunk `hls-*.js` (509 Ko), hors précache AD-9 : c'est l'intention de l'AC 13.

**Mutations (fichier restauré et vérifié par `cmp` à chaque fois), toutes rouges :**

- M1 `stream: true` dans l'aperçu → 2 tests rouges ; M2 sans minuterie de 60 s → 1 ; M3 sans `visibilitychange` → 1 ; M4 deux directs simultanés → 8 ; M5 `poster.refresh()` sur minuterie → 1 ; M6 `useCamera` dans `OutdoorCard` (import compris) → 1, le test « jamais appelé » ; M7 passage d'hier compté → 2 ; M8 sans drapeau d'annulation dans `attachHls` → 1 ; M9 sans garde de 15 s → 1 ; M10 carte Extérieur gonflée de 90 px → 3 tests WebKit rouges (le cas socket perdu, 190 px de marge, reste vert, attendu).
- Après la revue, R1-R7 : chaque correction annulée fait tomber son nouveau test (voir ci-dessous).

**Revue en contexte frais (8.7)** — sous-agent, à partir des AC et du diff. Aucun P0 batterie. Constats vérifiés dans le code de `@hakit/core` puis corrigés :

- **P1-1** : `useCamera` démarre `poster.loading` à vrai et ne le remet jamais à faux pour une caméra indisponible (il saute le chargement) → squelette sans fin. Corrigé (`posterLoading`), test refait avec le comportement réel du hook (R1 rouge sans la correction).
- **P1-2** : `poster.error` n'est jamais effacé après un succès → « Nouvel aperçu » semblait mort après un premier échec. Corrigé (drapeau `retried`), test ajouté (R2).
- **P2-7** : la vidéo restait en `opacity-0` jusqu'à sa première image ; WebKit pourrait refuser l'autoplay d'une vidéo jugée invisible. La vidéo est désormais opaque, l'aperçu est peint **au-dessus** jusqu'au `playing` (R3). À confirmer sur l'iPad.
- **P2-5** : un `unavailable` bref au milieu d'une détection comptait comme un nouveau passage. Corrigé (R4).
- **P2-6** : « Hors ligne » s'affichait pendant la première connexion (`pending`). Corrigé (R5).
- **P2-1** : le test d'enregistrement dans `AUX_ENTITY_IDS` ne pouvait pas échouer. `auxEntityIds()` exporté, test d'appartenance (R6).
- **P2-2** : chemin `hls.js` sans remontée d'erreur fatale (Chrome seulement). `attachHls(video, url, onError)` (R7).
- **P2-3** : test de l'accueil instable entre 00:00 et 00:05 (passage à `now − 5 min`), passage mis à minuit ; batteries des caméras à 100 % (valeur la plus large).
- **Non corrigés, signalés** : P1-3 (délai de fermeture du flux par HA, voir Completion Notes) ; P2-4 (une `<section>` dans un `<button>` sort du modèle de contenu HTML et l'`aria-label` masque les états à VoiceOver ; l'AC 5 impose ce libellé, à trancher) ; P2-3 en partie (le contrôle « bas » des cartes est peu discriminant, la largeur et le débordement de colonne restent réels) ; P2-8 (compte à rebours non aligné sur la seconde du toucher, jusqu'à 1 s d'écart).

### Completion Notes List

- Contexte complet créé par create-story le 2026-11-26 : guide développeur prêt.
- Reprise par create-story le 2026-11-28 : carte Extérieur (UX-DR39) au lieu de la tuile RDC, `PageHeader` au lieu de `BackLink`, détection de personne en lecture (D1), nouvel aperçu au geste (D2), compte à rebours, tests WebKit de l'accueil et de la page.
- **Implémenté (dev-story 2026-11-28)** : `camerasConfig()` (6 ids, hors `ENTITIES`) ; règles pures `camera-state.ts` (dernier passage du jour lu dans l'historique, jamais `last_changed`) ; `OutdoorCard` en tête de la colonne droite, un seul bouton vers `/cameras`, aucune image ; `/cameras` avec `PageHeader`, aperçu unique (`stream: false`), direct monté au toucher, une caméra à la fois, arrêt sur « Arrêter », sortie, veille et 60 s avec compte à rebours, « Nouvel aperçu » au geste après échec ; lecteur `attachHls` (HLS natif, `hls.js` en import dynamique, dépendance directe 1.6.16). `SectionCard` gagne une variante `stale`. `epics.md` : AC de repli amendé (D2).
- **`useCamera` lève sur une entité inconnue** (vérifié : `useSubscribeEntity` lance `entity_not_found`) : la page ne monte l'image que si `useEntity(…, { returnNullIfNotFound: true })` trouve la caméra.
- **⚠️ Risque batterie à mesurer (revue P1-3)** : l'app arrête de lire le direct à 60 s, mais HA ferme le flux après son propre délai d'inactivité, cité de mémoire en revue autour de 5 min, **non vérifié**. Si c'est le cas, un direct garde la caméra éveillée ~6 min. Consigné dans `docs/home-assistant.md` avec la mesure à faire (passage `streaming` → `idle` après « Arrêter », option de préchargement du flux désactivée).
- **Restent à faire hors dépôt** : Task 0 (Florian : types de flux — le direct suppose `hls` —, réveil, ids `_personne`, état d'une caméra endormie, délai de fermeture du flux) et la preuve iPad (AC 15, 8.8 ; vérifier en particulier que le direct démarre bien, constat P2-7).

### File List

- `src/entities/mapping.ts` (modifié) — `CameraRef`, `CamerasConfig`, `camerasConfig()`, ids dans `AUX_ENTITY_IDS`, `auxEntityIds()`
- `src/entities/mapping.test.ts` (modifié)
- `src/widgets/camera-state.ts` (nouveau) + `camera-state.test.ts` (nouveau)
- `src/widgets/OutdoorCard.tsx` (nouveau) + `OutdoorCard.test.tsx` + `OutdoorCard.empty.test.tsx` (nouveaux)
- `src/widgets/CameraLive.tsx` (nouveau)
- `src/widgets/camera-player.ts` (nouveau) + `camera-player.test.ts` (nouveau)
- `src/pages/CamerasDetail.tsx` (nouveau) + `CamerasDetail.test.tsx` + `CamerasDetail.layout.test.tsx` (nouveaux)
- `src/pages/HomeByDomain.tsx`, `HomeByDomain.test.tsx`, `HomeByDomain.layout.test.tsx` (modifiés)
- `src/ui/SectionCard.tsx` (modifié — variante `stale`), `src/ui/SectionIcons.tsx` (modifié — `CameraIcon`)
- `src/App.tsx` (modifié — route `/cameras`), `src/config.ts` (modifié — `CAMERA_LIVE_MAX_MS`, `CAMERA_CONNECT_TIMEOUT_MS`), `src/hakit/index.ts` (modifié — commentaire AD-2)
- `package.json`, `package-lock.json` (modifiés — `hls.js` 1.6.16 en dépendance directe)
- `docs/home-assistant.md` (modifié — section Caméras)
- `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md` (modifié — Extérieur card, Camera card)
- `_bmad-output/planning-artifacts/epics.md` (modifié — AC de repli de la Story 4.2, D2)
- `_bmad-output/implementation-artifacts/sprint-status.yaml`, ce fichier

## Change Log

- 2026-11-28 — AC 5 amendé (Florian) : le nom VoiceOver de la carte Extérieur porte l'état et la batterie de chaque caméra (`aria-labelledby` sur des phrases masquées). Le modèle de contenu HTML du bouton (une `<section>` dedans) reste tel quel.

- 2026-11-28 — **dev-story** : carte Extérieur, page `/cameras`, lecteur HLS, tests unitaires et WebKit, doc ; revue en contexte frais, 2 P1 et 6 P2 corrigés. Statut review ; Task 0 (Home Assistant) et preuve iPad (AC 15) dues par Florian.

- 2026-11-28 — **Reprise (create-story)** : AC réécrits pour la carte Extérieur de l'accueil par domaine (SCP 2026-11-27, UX-DR39) et l'en-tête commun de 13.6 ; anciens AC 2-5 et D1 retirés ; D4 (correction d'`epics.md`) sans objet, faite par le SCP ; nouvelles décisions D1 (état de passage), D2 (repli), D3 (délai), D4 (lecteur) à ratifier. Statut maintenu à ready-for-dev.
- 2026-11-26 — ⚠️ AC 2-5 et D1 caducs avant dev : le même jour, Florian a retenu la refonte de l'accueil en direction B « par domaine ». La page `/cameras` restait valable.
- 2026-11-26 — Story créée (create-story) : 4-2 passée de backlog à ready-for-dev, epic-4 de backlog à in-progress dans `sprint-status.yaml`.
- 2026-11-28 — D1 à D4 ratifiés par Florian : D1 option 1 (capteur `_personne` lu, passage du jour tiré de l'historique), D2 option 1 (« Nouvel aperçu » au geste, AC d'`epics.md` à corriger), D3 60 s, D4 lecteur maison.
