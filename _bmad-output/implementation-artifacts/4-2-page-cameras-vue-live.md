# Story 4.2: Page Caméras — vue live (Entrée, Jardin)

Status: ready-for-dev

<!-- Contextualisée le 2026-11-26 (create-story), sur demande directe de Florian.
     Décisions prises en séance : live à la demande, tuile sur l'accueil, vue live seule
     (4.3 reste en backlog), passage par create-story. -->

## Story

As a Florian,
I want ouvrir depuis l'accueil une page qui montre mes caméras Entrée et Jardin, et lancer le direct d'un toucher,
so that je vois qui est à la porte ou dans le jardin sans sortir mon téléphone, sans vider la batterie des caméras.

## Contexte & valeur

Florian a ajouté dans HA **deux caméras extérieures sur batterie**, « Entrée » et « Jardin », reliées à un **Home Hub Mini**. **Ce ne sont pas des Arlo.** L'epic 4, le PRD et l'architecture ont été écrits pour Arlo (FR8, AD-2, NFR5). Les entités relevées correspondent à l'intégration **Reolink** : `hub_mini`, `pre_sirene`, `sensibilite_personne_ia`, `mode_projecteur`, `sonnerie_sirene_home_hub`, le suffixe `_fluide` (flux secondaire « Fluent »).
DERIVED : intégration Reolink. Florian peut confirmer d'un coup d'œil dans Paramètres → Appareils. Le code de la story n'en dépend pas : il ne parle qu'aux entités `camera.*` standard de HA.

**Contrainte qui dicte la conception : la batterie.** Une caméra sur batterie dort. Chaque flux live, et très probablement chaque snapshot, la réveille. Un kiosque est allumé en permanence. Si une surface tient un flux ouvert ou rafraîchit une image en boucle, la caméra se vide en quelques jours. D'où les décisions de Florian (2026-11-26) :

- **Aucune image sur l'accueil.** La tuile n'affiche que du texte et la batterie, ce qui ne réveille rien.
- **Page `/cameras`** : un aperçu chargé **une fois** à l'ouverture. Le direct (HLS) ne démarre **qu'au toucher**. Il s'arrête en quittant la page, sur « Arrêter », quand l'écran se met en veille, et **au bout d'un délai** : le kiosque peut rester sur cette page des heures si personne ne revient à l'accueil, et aucun retour automatique n'existe dans l'app (vérifié : `rg "idle|inactiv" src`).
- **Historique (4.3) hors périmètre.** L'armement (4.1) aussi.

## Contrat d'interface HA ↔ app

Relevé par Florian le 2026-11-26 (liste d'entités collée en séance).

### Mappé en 4.2

| Rôle | entity_id | Notes |
|---|---|---|
| **Caméra Entrée** | `camera.entree_fluide` | Flux secondaire (basse définition) : suffisant pour une vignette de ~480px, moins de débit. L'état HA (`idle` / `streaming` / `recording` / `unavailable`) **décide de l'obsolescence** de la carte |
| Batterie Entrée | `sensor.entree_batterie` | `%`, via `BatteryPill` (ne rend rien si non numérique) |
| **Caméra Jardin** | `camera.jardin_fluide` | idem |
| Batterie Jardin | `sensor.jardin_batterie` | idem |

### Volontairement NON mappé en 4.2

- **Sirènes et gestes à effet physique** (`siren.*_sirene`, `siren.hub_mini_sirene`, `button.*_pre_sirene`, `light.*_projecteur`). Une sirène déclenchée par un enfant sur un écran mural n'a pas d'undo possible. Si un jour on en veut, ce sera une story dédiée, **exclue par construction** sur le modèle de FR-T5 (12.1).
- **Réglages** (`number.*_sensibilite_*`, `number.*_volume`, `select.*_mode_*`, `switch.*_enregistrer*`, `switch.*_notifications_push`, `switch.*_e_mail_sur_evenement`, `switch.*_mode_confidentialite`, `update.*_micrologiciel`, tout `hub_mini_*`). Leur place est l'appli Reolink, pas le kiosque.
- **Détections** (`binary_sensor.*_mouvement|personne|vehicule|animal|etat_de_veille`). Elles ont été écartées du périmètre par Florian le 2026-11-26. Candidates naturelles pour 4.3 ou une story « détections ».
- **Flux principal « Clair »** : non exposé dans la liste (seul `_fluide` existe). Ne pas le chercher.

## Acceptance Criteria

1. **Config dédiée, hors `ENTITIES` (AD-7).** Les 4 entity_id vivent dans une interface `CamerasConfig` et une fonction `camerasConfig()` dans `src/entities/mapping.ts`, sur le moule `vacuumDetail()` / `electricityConfig()`. Champs nommés : `cameras: readonly CameraRef[]` avec `CameraRef = { label, cameraEntityId, batteryEntityId }`, ordre **Entrée puis Jardin**. Tous sont ajoutés à `AUX_ENTITY_IDS` (gate de format). `EntityDomain` et `ENTITIES` **ne changent pas**. Aucun id de la liste « NON mappé » n'apparaît dans `src/` hors tests : un test liste les ids interdits (au minimum les `siren.*`, `button.*_pre_sirene` et `light.*_projecteur`) et vérifie qu'aucun ne figure dans `camerasConfig()`.
2. **Tuile accueil `CamerasTile` sans aucune image (décision batterie).** En-tête « Caméras » + icône caméra (SVG inline). Puis une ligne par caméra : libellé (« Entrée », « Jardin ») + `BatteryPill` de sa batterie. La tuile n'appelle **ni** `useCamera`, **ni** `camera_proxy`, **ni** `entity_picture`, **ni** `<img>`/`<video>`. Un test le verrouille : `useCamera` mocké, jamais appelé au rendu de la tuile. Un `rg` en Validation le prouve aussi.
3. **État par caméra sur la tuile, en mots.** Caméra `unavailable`/`unknown` (socket ouvert) → la ligne affiche « Indisponible » à la place de la batterie, en texte et pas en couleur seule (UX-DR14). Socket perdu → tuile en obsolescence AD-6 : bordure dashed + `OfflinePill`, moule `VacuumTile` stale. **Jamais de blanc.** Avant toute donnée → `Skeleton`.
4. **Tap → `/cameras`.** Toute la tuile est **un seul** `<button>` (cible ≥ 48px, NFR2) qui navigue vers `/cameras`. Aucun autre bouton sur la tuile. `aria-label` = « Caméras — ouvrir ».
5. **Placement accueil (décision D1, voir « Décisions ouvertes »).** Par défaut, la tuile est poussée **en dernier au RDC**. L'Entrée et le Jardin sont au rez-de-chaussée, ce qui respecte le moule « pièce d'abord, étage en en-tête léger ». Le RDC passe de 4 à **5** tuiles, `GRID_COLS` dérive `grid-cols-5` de la liste (ne jamais coder la classe en dur). L'étage et la barre supérieure ne sont **pas** modifiés. ⚠️ Si 12.1 (Tesla, 5ᵉ colonne RDC) est livrée avant ou après, le RDC passe à **6** colonnes (~155px par tuile). La preuve iPad de la story livrée en second doit couvrir les 6.
6. **Page `/cameras`, sans scroll à 1024×748.** Route ajoutée dans `AppRoutes`. Rangée d'en-tête : `BackLink` « ‹ Accueil » + titre « Caméras ». Puis **deux cartes côte à côte** (grille 2 colonnes, ~480px chacune). Chaque carte contient un en-tête (libellé + `BatteryPill`) et une **zone d'image 16:9** (≈ 270px de haut), `overflow-hidden`. Garde « non configuré » : si `camerasConfig()` est vide, afficher « Caméras non configurées » + `BackLink` (moule `VacuumDetail`).
7. **Aperçu chargé une seule fois (décision batterie).** À l'ouverture de la page, chaque carte affiche **un** aperçu, obtenu par `useCamera(id, { stream: false })` (`poster.url`, URL signée par HA via `auth/sign_path`). Sous l'image, la mention « Aperçu · HH:MM » donne l'heure de **chargement** de l'image (valeur datée, UX-DR30). **Aucun rafraîchissement périodique.** Pendant le chargement → `Skeleton` 16:9. Échec (`poster.error`) ou caméra `unavailable` → carte lisible : libellé + « Aperçu indisponible », sans blanc ni spinner infini. Le bouton direct reste proposé si la caméra n'est pas `unavailable`.
8. **Direct au toucher, et seulement au toucher.** Chaque carte porte **un** bouton « ▶ Voir en direct » (≥ 48px). **Avant le toucher, aucun appel `camera/stream`** n'est émis : `useCamera` est appelé avec `stream: false`, vérifié par test. Le toucher monte un composant de direct qui appelle `useCamera(id, { poster: false })` et lit `stream.url` (HLS) dans un `<video muted playsInline autoPlay>` : **muet par défaut**, lecture en ligne sur iPad. Pendant que le flux s'établit, l'aperçu reste affiché avec la mention « Connexion… ». Le réveil d'une caméra sur batterie prend plusieurs secondes : ne pas afficher d'erreur avant **15 s**. Échec du flux (`stream.error`, erreur du lecteur, ou 15 s sans lecture) → retour à l'aperçu + « Direct indisponible », et le bouton redevient « ▶ Voir en direct ».
9. **Une seule caméra en direct à la fois.** Lancer le direct de la 2ᵉ caméra arrête celui de la 1ʳᵉ. On ne réveille jamais deux caméras pour un seul regard. L'état « quelle caméra est en direct » vit dans la page (`useState`), pas dans un store global.
10. **Le direct s'arrête de lui-même.** Le composant de direct est **démonté**, ce qui arrête les requêtes HLS ; HA ferme alors le flux après son délai d'inactivité, et `hls.destroy()` est appelé si `hls.js` est utilisé. Cela arrive dans **chacun** des cas suivants, chacun couvert par un test :
    - toucher « ■ Arrêter », qui remplace le bouton direct pendant la lecture ;
    - quitter la page (navigation, `BackLink`) ;
    - `document.visibilityState === "hidden"`, quand l'écran se met en veille ;
    - fin du **délai de direct** `CAMERA_LIVE_MAX_MS` (constante dans `src/config.ts`, défaut **60 000 ms**, décision D3). À l'arrêt par délai, la carte revient à l'aperçu avec la mention « Direct arrêté · relancer ? ».
11. **Lecteur HLS (décision D2).** Sur le kiosque (Safari 16.6), on utilise le HLS **natif** : `video.canPlayType("application/vnd.apple.mpegurl")` non vide → `video.src = url`. Sinon, sur Chrome/Mac, second instrument, `hls.js` est chargé **en import dynamique** (`import("hls.js")`), jamais dans le chunk d'accueil. `hls.js` est ajouté en **dépendance directe** dans `package.json`, à la version déjà présente dans l'arbre (1.6.16, tirée par `@hakit/components`). On n'importe **pas** `CameraStream` de `@hakit/components` (voir Dev Notes : coût du chunk, Emotion, comportement de chargement non contrôlé).
12. **Lecture seule.** Aucun `useService`, `callService` ni `useOptimisticControl` dans les fichiers de cette story. Aucun geste qui change l'état d'une caméra ou du hub.
13. **Preuve sur l'iPad (TD-9).** Florian valide sur l'appareil :
    - la rangée RDC à 5 colonnes est lisible, ou 6 si 12.1 est livrée ;
    - la tuile Caméras est complète ;
    - la page `/cameras` s'affiche sans scroll, avec les deux aperçus ;
    - le direct démarre au toucher sur **Safari kiosque** (HLS natif) et s'arrête au retour à l'accueil.
    Captures ou validation écrite à consigner au Debug Log. **Chrome/Mac ne prouve rien pour le rendu ni pour le HLS natif du kiosque** (mémoire « nommer l'instrument »).

## Tasks / Subtasks

- [ ] **Task 0 — Observer les caméras côté HA (Florian + dev, hors repo) (AC : 7, 8, 10, 11)**
  - [ ] 0.1 Outils de développement → onglet WebSocket, ou console du navigateur sur le dashboard HA : envoyer `{"type":"camera/capabilities","entity_id":"camera.entree_fluide"}`. Relever `frontend_stream_types` (`hls` ? `web_rtc` ?). **Si `hls` est absent**, l'AC 8/11 tel qu'écrit est faux : STOP, remonter à Florian avant de coder le direct. Piste : WebRTC via go2rtc, autre lecteur.
  - [ ] 0.2 Ouvrir la carte caméra native de HA et lancer le direct. Mesurer le **délai jusqu'à la première image** (réveil de la caméra). Il calibre les 15 s de l'AC 8.
  - [ ] 0.3 Batterie : relever `sensor.entree_batterie` avant et ~24 h après une journée d'usage normal du kiosque. Noter si un aperçu (`/api/camera_proxy`) **réveille la caméra**, c'est-à-dire si l'appli Reolink la montre éveillée ou si l'image est fraîche, ou si le Hub sert une image en cache (image ancienne). Le résultat va au Debug Log et dans `docs/home-assistant.md`.
  - [ ] 0.4 Si l'aperçu s'avère servi depuis un cache ancien (image de la veille, par exemple), la mention « Aperçu · HH:MM » de l'AC 7 (heure de chargement) devient trompeuse : remonter à Florian, piste « Dernière image connue ».
- [ ] **Task 1 — Mapping dédié (AC : 1)**
  - [ ] 1.1 `CameraRef`, `CamerasConfig`, `CAMERAS` et `camerasConfig()` dans `mapping.ts`. Docstring : intégration (Reolink, Home Hub Mini), date du relevé, **pourquoi hors `ENTITIES`** (aucun widget générique ne doit les ramasser par domaine), **pourquoi `_fluide`**, et la liste des exclus avec leur raison.
  - [ ] 1.2 Ajouter les 4 ids à `AUX_ENTITY_IDS`.
  - [ ] 1.3 `mapping.test.ts` : gate de format ; ordre Entrée puis Jardin ; aucun id interdit dans `camerasConfig()` ; `ENTITIES` sans `camera.`.
- [ ] **Task 2 — Tuile `src/widgets/CamerasTile.tsx` (AC : 2, 3, 4)**
  - [ ] 2.1 Obsolescence : `useEntityValue(cameraEntityId)` par caméra. Ligne « Indisponible » si la valeur est `unavailable`/`unknown` socket ouvert. Tuile stale (dashed + `OfflinePill`) si **les deux** sont stale, cas typique : socket perdu. Skeleton si `loading` pour les deux.
  - [ ] 2.2 `CameraIcon` en SVG inline, `currentColor`, sur le moule de `VacuumIcon`. **Aucune nouvelle dépendance d'icônes.**
  - [ ] 2.3 `CamerasTile.test.tsx` (moule `VacuumTile.test.tsx`, `vi.mock("@hakit/core")`) : les deux lignes avec batterie ; « Indisponible » ; stale ; skeleton ; tap → `/cameras` ; `getAllByRole("button")` de longueur 1 ; **`useCamera` jamais appelé** ; aucun `img`/`video` dans le DOM.
- [ ] **Task 3 — Intégration accueil (AC : 5)**
  - [ ] 3.1 `Home.tsx` : `tiles.push(<CamerasTile key="cameras" />)` en **dernier** sur `floor === "rdc"`, gardé par `camerasConfig().cameras.length > 0`. Mettre à jour la docstring de `HomeContent` : ordre RDC = Salon · Aspirateur · Courses · Bureau · Caméras.
  - [ ] 3.2 `Home.test.tsx` : le RDC porte 5 tuiles → `grid-cols-5` ; l'étage reste à 4.
  - [ ] 3.3 `ConnectingZones` (`App.tsx`) : son squelette est **déjà** désaligné (`md:grid-cols-4`, 4 + 2 tuiles, lu le 2026-11-26) et ne mime pas la rangée réelle. **Ne pas le corriger ici** (Rule 6). Le consigner comme constat dans les Completion Notes s'il gêne la preuve device.
- [ ] **Task 4 — Lecteur `src/widgets/CameraLive.tsx` (AC : 8, 10, 11)**
  - [ ] 4.1 `useCamera(id, { poster: false })` ; `stream.url` → `<video muted playsInline autoPlay>`.
  - [ ] 4.2 Attache HLS isolée dans une fonction pure et testable, par exemple `attachHls(video, url): () => void` dans `src/widgets/camera-player.ts` : natif si `canPlayType` est non vide, sinon `import("hls.js")` puis `new Hls()`, `loadSource`, `attachMedia`. Retourne le nettoyage : `hls.destroy()`, ou `video.removeAttribute("src")` + `video.load()` en natif.
  - [ ] 4.3 Garde de 15 s sans événement `playing` → `onFail()`. Remonter `onPlaying` et `onFail` au parent.
  - [ ] 4.4 Ajouter `hls.js` en dépendance directe (`npm install hls.js@1.6.16`). Vérifier dans la sortie de `npm run build` que `hls` tombe dans un **chunk séparé**, absent de `assets/index-*.js` (précache AD-9 : `globPatterns` ne prend que `index-*`).
- [ ] **Task 5 — Page `src/pages/CamerasDetail.tsx` + route (AC : 6, 7, 9, 10)**
  - [ ] 5.1 Route `/cameras` dans `AppRoutes`. `BackLink` : suivre le précédent, une **copie locale** identique à `VacuumDetail.tsx:234`. Le précédent est dupliqué dans 5 pages, cf. story 12.1 Task 5.1 ; l'extraction est un refactor distinct.
  - [ ] 5.2 `CameraCard` (local à la page) : aperçu via `useCamera(id, { stream: false })`, heure de chargement figée **au moment où `poster.url` arrive** (pas à chaque rendu), bouton direct ou arrêt.
  - [ ] 5.3 État `liveId: string | null` dans la page : une seule caméra en direct (AC 9) ; minuterie `CAMERA_LIVE_MAX_MS`, réarmée à chaque lancement et nettoyée au démontage ; écouteur `visibilitychange` → `setLiveId(null)` si hidden. Sur le modèle de `useStatistics.ts:218`, avec retrait de l'écouteur au démontage.
  - [ ] 5.4 `CAMERA_LIVE_MAX_MS = 60_000` dans `src/config.ts`, commentaire « pourquoi » : batterie, kiosque sans retour automatique.
  - [ ] 5.5 `CamerasDetail.test.tsx` (faux timers, `useCamera` mocké) :
    - au montage, `useCamera` est appelé avec `stream: false` pour les deux caméras, et **jamais** avec un stream actif ;
    - le toucher monte `CameraLive` ;
    - le 2ᵉ toucher, sur l'autre caméra, démonte le 1ᵉʳ direct ;
    - « Arrêter » démonte le direct ;
    - avancer de 60 s → démonté + « Direct arrêté » ;
    - `visibilitychange` hidden → démonté ;
    - démontage de la page → nettoyage appelé ;
    - `poster.error` → « Aperçu indisponible » ;
    - caméra `unavailable` → pas de bouton direct ;
    - garde « non configurées ».
  - [ ] 5.6 `camera-player.test.ts` : chemin natif (`canPlayType` mocké → `src` posé, nettoyage qui le retire) ; chemin `hls.js` (`vi.mock("hls.js")` → `loadSource`/`attachMedia` puis `destroy` au nettoyage).
- [ ] **Task 6 — Doc (Doc Impact)**
  - [ ] 6.1 `docs/home-assistant.md`, nouvelle section « Caméras — vue live (Story 4.2) » : intégration (Reolink + Home Hub Mini), ids mappés, ids exclus et **pourquoi** (sirènes sans undo, réglages, détections reportées), politique batterie (aucune image sur l'accueil, aperçu unique, direct au toucher, arrêt au bout de 60 s, en veille ou en quittant la page), résultats de la Task 0 (types de flux, délai de réveil, impact batterie observé).
  - [ ] 6.2 Ne **pas** modifier `epics.md` dans cette story : le fichier porte des changements non commités de la 12.1. La correction « Arlo → Reolink » de FR8/AD-2/NFR5/Story 4.2 est un constat à reporter, voir « Décisions ouvertes » D4.
- [ ] **Task 7 — Validation**
  - [ ] 7.1 `npm run typecheck`, `npm run lint`, `npm test` (suite complète), `npm run build` : exit codes et nombre de tests au Debug Log.
  - [ ] 7.2 `rg -n "useCamera|camera_proxy|entity_picture|<img|<video" src/widgets/CamerasTile.tsx` → vide (AC 2).
  - [ ] 7.3 `rg -n "useService|callService|useOptimisticControl" src/widgets/CamerasTile.tsx src/widgets/CameraLive.tsx src/widgets/camera-player.ts src/pages/CamerasDetail.tsx` → vide (AC 12).
  - [ ] 7.4 `rg -n "entree_|jardin_" src --glob '!*.test.*'` → uniquement `src/entities/mapping.ts`.
  - [ ] 7.5 `rg -l "hls" dist/assets/index-*.js` → vide (AC 11, hls hors du chunk d'accueil).
  - [ ] 7.6 Mutations ciblées (pratique 9.4/9.5/12.1), avec au moins un test rouge à chaque fois :
    - passer `stream: true` dans l'aperçu ;
    - retirer la minuterie de 60 s ;
    - retirer l'écouteur `visibilitychange` ;
    - autoriser deux directs simultanés ;
    - ajouter un `useCamera` dans la tuile.
  - [ ] 7.7 **Revue en contexte frais** (mémoire « nommer l'instrument », forme auto-revue) avant de passer en review.
  - [ ] 7.8 Preuve iPad (AC 13) par Florian.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

- **`useCamera` de `@hakit/core` 6.0.2** (`node_modules/@hakit/core/dist/es/hooks/useCamera/index.js`, lu le 2026-11-26). Il renvoie :
  - `poster.url`, une URL signée par `auth/sign_path` sur `/api/camera_proxy/<id>`, mise en cache 9 s, avec `&width=&height=` dimensionnés sur `devicePixelRatio` ;
  - `stream.url`, obtenue par le message WebSocket `camera/stream`, qui renvoie l'URL `/api/hls/<token>/master_playlist.m3u8` ;
  - `mjpeg.url` ;
  - `frontend_stream_types`, obtenu par `camera/capabilities`.
  Options `{ stream?: boolean, poster?: boolean, imageWidth?, aspectRatio? }`. **Il passe par la connexion `@hakit`** : la story ne crée **pas** le helper `src/media/` que prévoyait l'exception AD-2 (voir « Conformité architecture »).
- **Moule tuile + page** : `src/widgets/VacuumTile.tsx` (tuile, stale dashed + `OfflinePill`, navigation) et `src/pages/VacuumDetail.tsx` (page à cartes, `BackLink:234`, garde « non configuré », image d'entité lue au runtime ligne 51-57).
- **Batterie** : `BatteryPill` (`src/ui/BatteryPill.tsx`) ne rend **rien** si la valeur n'est pas numérique. Pour l'AC 3, le mot « Indisponible » vient donc de l'état de la **caméra**, pas de la pill.
- **Obsolescence** : `useEntityValue` (`src/hakit/useEntityValue.ts`) fournit `value`, `isStale`, `loading` et `since`.
- **Grille** : `GRID_COLS` (`src/pages/home-grid.ts`) dérive le nombre de colonnes de la **liste** des tuiles.
- **Config d'entités dédiée + gate** : `vacuumDetail()` (`mapping.ts:279-352`), `AUX_ENTITY_IDS` (`mapping.ts:642`), `assertWellFormedAuxIds`.
- **Écouteur de visibilité** : précédent dans `src/hakit/useStatistics.ts:218-219`.

### Pièges identifiés (à ne pas redécouvrir)

1. **`useCamera` démarre le flux dès le montage par défaut.** `stream` vaut `true` sauf `stream: false` explicite, et l'effet appelle `camera/stream` immédiatement. Or `camera/stream` **ouvre le flux côté HA**, donc réveille la caméra, **même si aucune vidéo n'est jouée**. Un `useCamera(id)` nu sur la page ou la tuile casse toute la politique batterie, en silence. D'où `stream: false` pour l'aperçu, et un composant de direct séparé, monté au toucher (AC 7, 8, mutation 7.6).
2. **`entity_picture` d'une caméra n'est PAS un équivalent sûr du poster.** Sa forme est `/api/camera_proxy/camera.x?token=<access_token>`, et HA **fait tourner `access_token` toutes les ~5 min** (ASSUMPTION, d'après le comportement connu de HA, non vérifiée dans ce dépôt : à observer en Task 0 en regardant l'attribut changer). Une `<img src={entity_picture}>` change donc d'URL toutes les 5 min, se recharge, et redemande un snapshot. Résultat : la caméra est réveillée 288 fois par jour. Le précédent `VacuumDetail` (carte Roborock via `entity_picture`) est **sans danger pour une `image.*` secteur, mais dangereux ici** : ne pas le copier.
3. **Le poster de `useCamera` n'est chargé qu'une fois** (garde `l.current`). C'est voulu. Ne pas appeler `poster.refresh()` sur minuterie (AC 7).
4. **Chemin signé expirant** : `auth/sign_path` produit un chemin valable peu de temps, 30 s par défaut dans HA (ASSUMPTION non vérifiée ici). L'`<img>` le charge tout de suite, ce qui suffit. Ne **pas** stocker l'URL pour la réutiliser plus tard (AD-8 : jamais de token persisté).
5. **Réveil lent.** Une caméra sur batterie met plusieurs secondes à fournir la première image (Task 0.2). Afficher « Direct indisponible » trop tôt ferait croire à une panne. Délai de 15 s avant d'échouer (AC 8).
6. **Autoplay iOS** : `<video>` doit être `muted` + `playsInline` pour jouer en ligne sans plein écran forcé. Le toucher sur « Voir en direct » est un geste utilisateur, mais la lecture démarre **après** l'arrivée asynchrone de l'URL : sans `muted`, Safari peut refuser `play()`.
7. **HLS hors du précache** : le service worker ne précache que `assets/index-*` (`vite.config.ts:159-163`). `hls.js` pèse ~500 Ko et doit rester un chunk chargé à la demande (AC 11, 7.5). Les requêtes `/api/hls/...` vont sur la même origine (l'app est servie par HA sous `/local/`), donc pas de CORS. La portée du SW (`/local/…`) ne les intercepte pas.
8. **`@hakit/components` n'est utilisé nulle part dans `src/`** (vérifié par `rg`). Son `CameraStream` tire le chunk `ThemeControlsModal` (~380 Ko) et le runtime Emotion, que `index.css` isole volontairement des utilitaires Tailwind. Il appelle aussi `useCamera` avec ses propres options. Importer ce composant pour ~40 lignes de lecteur, c'est perdre le contrôle du moment où le flux démarre, qui est précisément le cœur de la story.
9. **Largeur RDC** : à 5 colonnes, ~190px par tuile ; à 6 (avec la Tesla), ~155px. La sparkline du Salon, le titre « Courses » et le libellé « Bureau » rétrécissent. Seule la preuve iPad tranche (TD-9).
10. **`EntityDomain` contient `alarm_control_panel`, pas `camera`.** Ne pas l'étendre : les caméras ne vont pas dans `ENTITIES` (AC 1).

### Conformité architecture

- **AD-2 (connectivité via `@hakit`)**, *rationale evolved* : l'exception unique « helper média `src/media/` » avait été prévue parce qu'on supposait qu'il faudrait sortir de `@hakit` pour le média. Or `useCamera` obtient poster et flux **via la connexion `@hakit`**. Le seul accès hors WebSocket est le chargement HTTP, par `<img>`/`<video>`/`hls.js`, d'URLs **signées par HA**. Ce n'est pas une connexion ad-hoc. Conséquence : **`src/media/` n'est pas créé**, et l'exception AD-2 reste inutilisée. Le commentaire de `src/hakit/index.ts:6-7` (« future camera media helper (`src/media/`) ») devient faux : le mettre à jour pour pointer vers `useCamera` et cette story.
- **AD-6** : pas de blanc. Skeleton, aperçu indisponible et direct indisponible sont tous des états lisibles.
- **AD-7** : ids uniquement dans `mapping.ts`.
- **AD-8** : aucun token ni URL signée persistés.
- **AD-9** : `hls.js` hors précache.
- **AD-10** : navigation sur un seul niveau (accueil → `/cameras` → retour).
- **UX-DR14** : chaque état est porté par un mot.
- **UX-DR30** : l'aperçu est daté.
- **NFR2** : cibles ≥ 48px.

### Heuristiques appliquées (raison des AC)

- **Nielsen 1 (visibilité de l'état)** : « Aperçu · HH:MM », « Connexion… », « Direct arrêté · relancer ? ». On sait toujours si l'image est vivante ou figée.
- **Nielsen 5 (prévention des erreurs)** : une seule caméra en direct, arrêt automatique, aucun geste de sirène. On rend impossible de vider une batterie ou d'alerter tout le quartier d'un toucher.
- **Nielsen 8 (minimalisme)** : la tuile d'accueil ne montre pas d'image. La valeur est sur la page, à un toucher.

### Project Structure Notes

| Fichier | Statut |
|---|---|
| `src/entities/mapping.ts` | UPDATE — `CameraRef`, `CamerasConfig`, `CAMERAS`, `camerasConfig()`, `AUX_ENTITY_IDS` |
| `src/entities/mapping.test.ts` | UPDATE |
| `src/widgets/CamerasTile.tsx` + `.test.tsx` | NEW |
| `src/widgets/CameraLive.tsx` | NEW |
| `src/widgets/camera-player.ts` + `.test.ts` | NEW |
| `src/pages/CamerasDetail.tsx` + `.test.tsx` | NEW |
| `src/pages/Home.tsx` (+ test) | UPDATE — tuile poussée en dernier au RDC, docstring |
| `src/App.tsx` | UPDATE — route `/cameras` |
| `src/config.ts` | UPDATE — `CAMERA_LIVE_MAX_MS` |
| `src/hakit/index.ts` | UPDATE — commentaire AD-2 (`src/media/` abandonné au profit de `useCamera`) |
| `package.json` / `package-lock.json` | UPDATE — `hls.js` en dépendance directe |
| `docs/home-assistant.md` | UPDATE — section Caméras |

Nommage : français dans l'UI et la doc, anglais dans le code (convention du dépôt).

### Ce qui reste en place (ne pas casser)

- Rangée de l'étage (4 tuiles) et barre supérieure (`TopBarSlots`, 6 éléments) : **inchangées**. Le retrait de l'entrée « Caméras » de la barre (Florian, 2026-07-23, `TopBar.tsx:11`) est **respecté** : l'entrée passe par une tuile.
- `climate()`, `vacuum()`, `lights()`, `roomSensors()` : comportement identique.
- `UnconfiguredFallback` : les caméras sont natives HA, elles **n'y apparaissent pas**.
- Story 12.1 (non commitée dans l'arbre au 2026-11-26) : ne pas toucher à son fichier, ni à ses lignes dans `epics.md` / `sprint-status.yaml`.

### Décisions tranchées (Florian, 2026-11-26)

- Live **à la demande** : aperçu unique, direct au toucher, arrêt en quittant la page.
- Point d'entrée = **tuile sur l'accueil**, pas la barre supérieure.
- Périmètre = **vue live seule**. 4.3 (historique) et 4.1 (armer) restent en backlog. Détections exclues.
- Processus create-story.

### Décisions ouvertes (défaut appliqué par la story, à ratifier à l'approbation)

- **D1 — Placement de la tuile.** Défaut : **RDC, en dernier**, ce qui donne 5 colonnes, puis 6 avec la Tesla. Alternative : **étage en 5ᵉ** ; les deux rangées passent à 5 quand la Tesla arrive au RDC, ce qui est plus équilibré en largeur, mais l'Entrée et le Jardin ne sont pas à l'étage.
- **D2 — Lecteur.** Défaut : `<video>` propre + HLS natif + `hls.js` dynamique (~40 lignes à nous, contrôle total du démarrage). Alternative : `CameraStream` de `@hakit/components` (pas de code lecteur, mais ~380 Ko + Emotion, et un démarrage du flux qu'on ne maîtrise pas, piège 8).
- **D3 — Délai de direct.** Défaut : 60 s. À ajuster après la Task 0.3 (impact batterie mesuré).
- **D4 — Corriger `epics.md` (Arlo → Reolink : FR8, AD-2, NFR5, AC 4.2) et l'architecture (AD-2 sans `src/media/`).** À faire une fois les changements 12.1 commités, en commit `docs(planning)` séparé.

### Recherche web

Non effectuée pendant la contextualisation. Les faits techniques ci-dessus viennent de la **lecture des sources installées** (`@hakit/core` 6.0.2, `@hakit/components` 6.0.2, `hls.js` 1.6.16) et de la configuration du dépôt. Deux comportements restent à observer plutôt qu'à supposer, et la Task 0 les couvre : les types de flux exposés par l'intégration Reolink, et le réveil de la caméra par un snapshot.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — FR8, NFR2, NFR5, UX-DR12, UX-DR14, AD-6, AD-10, Epic 4 / Story 4.2 (lignes 33, 40, 43, 79, 81, 365-379)]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-home-dashboard-2026-07-12/ARCHITECTURE-SPINE.md — AD-2 (l. 60-63), AD-6 (l. 83), structure `media/` (l. 145), FR8 [À RISQUE] (l. 162, 173)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/EXPERIENCE.md — page Cameras, navigation peu profonde (l. 28-37, 84, 92)]
- [Source: node_modules/@hakit/core/dist/es/hooks/useCamera/index.js, camera.js, constants.js]
- [Source: node_modules/@hakit/components/dist/es/Cards/CameraCard/stream/index.js — `CameraStream` → chunk `ThemeControlsModal`]
- [Source: src/entities/mapping.ts:268-352, 642-697 ; src/widgets/VacuumTile.tsx ; src/pages/VacuumDetail.tsx:51-57, 234 ; src/ui/BatteryPill.tsx ; src/hakit/useEntityValue.ts ; src/pages/Home.tsx ; src/pages/home-grid.ts ; src/App.tsx ; src/ui/TopBar.tsx:11 ; src/hakit/index.ts:6-7 ; vite.config.ts:156-170]
- [Source: _bmad-output/implementation-artifacts/12-1-tesla-coup-d-oeil-lecture.md — précédent config dédiée, exclusion par construction (FR-T5), 5ᵉ colonne RDC]
- [Source: TECH_DEBT.md — TD-9 (invariant de hauteur non testé)]
- [Source: mémoire projet — target-device-and-layout, name-the-instrument-before-claiming-verified, check-master-divergence-before-planning]

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

- Contexte complet créé par create-story le 2026-11-26 : guide développeur prêt.

### File List

## Change Log

- 2026-11-26 — ⚠️ **AC 2-5 et D1 caducs avant dev** : le même jour, Florian a retenu la refonte de l'accueil en direction B « par domaine » (`planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/UX-DELTA-ACCUEIL-B.md`). Les caméras vont dans une carte « Extérieur », plus dans une tuile en dernier au RDC. La page `/cameras` (AC 6-13) reste valable. Reprendre la story avant dev-story.
- 2026-11-26 — Story créée (create-story) : 4-2 passée de backlog à ready-for-dev, epic-4 de backlog à in-progress dans `sprint-status.yaml`. `epics.md` volontairement non modifié (D4).
