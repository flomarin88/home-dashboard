# Tech Debt

Deliberate deferrals, each with **what · why deferred · payback trigger** (per the
Core contract). Deliberate debt is fine; undocumented debt is just bugs.

Opened from the Epic 1 retrospective (`_bmad-output/implementation-artifacts/epic-1-retro-2026-07-15.md`).

---

## TD-1 — Shell remounts on HA (re)connect · ✅ PAID (Story 2.1)

_Source: Story 1.3 code-review finding #2. Resolved: Story 2.1 (2026-07-15)._

- **What:** `App` passed `<Home/>` as both `HassConnect`'s `loading` fallback **and**
  its children. On connect (and every reconnect) HassConnect swaps loading→children,
  so `Home` unmounted and a fresh `Home` mounted — the `Clock` interval restarted and any
  component state was lost.
- **Fix (Story 2.1):** introduced `KioskShell` (App.tsx) — the ground + `TopBar` (which
  runs the Clock) now live **above** the connection gate; `HakitProvider` wraps only the
  data zones, with a `ConnectingZones` skeleton fallback. A (re)connect now remounts only
  the data zones (they degrade via `useEntityValue`), never the shell or Clock. `TopBar`
  extracted to `src/ui/TopBar.tsx`; `Home`/`RoomDetail` became content-only (shell owns the
  ground). Note: because the pending layer (AD-11) is a module-level Zustand store, in-flight
  optimistic state already survived a remount — so this fix is about chrome/Clock stability
  and structural correctness, not saving pending state.
- **Follow-up (minor):** `TopBar` is now persistent across routes (also shows on the
  `RoomDetail` stub). Fine for the kiosk; revisit when Epic 5 designs RoomDetail.

## TD-2 — Test files are not type-checked · severity: low

_Source: Story 1.3 code-review finding #5._

- **What:** `tsconfig.app.json` excludes `*.test.*` from `tsc -b`, and Vitest transpiles
  via esbuild without type-checking — so a type error in a test (wrong prop, renamed
  export, bad import) is caught by nothing until it blows up at runtime.
- **Why deferred:** tooling nicety; low risk; keeps the build/typecheck fast and clean.
- **Payback trigger:** when a test type-error slips through, or when test complexity grows.
  Options: `vitest --typecheck`, or a test-scoped tsconfig added to the build graph.

## TD-3 — Foundation unverified on real HA · severity: medium (verification, not code)

_Source: Epic 1 retrospective._

- **What:** Epic 1 stories were accepted with **live/device proof pending** (owner away
  from the LAN). The dashboard has not been run end-to-end against real Home Assistant
  this cycle — the offline/loading behaviour, live sensors, and PWA kiosk are all
  machine-verified but not eyeballed on real data.
- **Why deferred:** HA is LAN-only and the owner was off-network.
- **Payback trigger:** once Tailscale + the deploy secrets are set — run the E2E proof
  (all four rooms live + refresh, offline degradation, warm PWA start, tap→room stub).

## TD-4 — Top-bar HA widgets are hand-placed `fixed` siblings · ✅ PAID (Story 6.4)

_Source: Story 6.2 (2026-07-16). Recurring since 6.1. **Paid 2026-07-17 (Story 6.4):**
extracted `src/ui/TopBarSlots.tsx` — a `fixed` flex region mounted under the provider
that flows its HA children (`TopBarWeather`, `BinTile`, and the turtle in 6.3) instead of
per-tile coordinates; a conditional tile that renders `null` now leaves no gap. Final
on-device offsets validated in 6.4's device-proof (Florian)._

- **What:** HA-backed top-bar elements (`BinTile` 6.1, `TopBarWeather` 6.2) can't live in
  `TopBar` (it's above the connection gate, TD-1), so each is a `fixed`-positioned sibling
  mounted under the provider in `KioskShell`, with hand-tuned coordinates to avoid overlap
  (weather left `left-44`, bins centered). This is now the **3rd** top-bar element and the
  placement is coordinate-fragile — a 4th will make collisions likely, and the offsets are
  guesses until validated on the real iPad.
- **Why deferred:** two/three elements are manageable; a real composition layer is scope
  the current stories don't need.
- **Payback trigger:** a 4th HA top-bar element, or an observed overlap on-device. Then
  extract a `TopBarSlots` layout (a `fixed` fl/grid region under the provider that lays
  out its HA children) so elements flow instead of being individually positioned.

## TD-5 — Half-open WebSocket freezes data silently (no auto-refresh) · severity: HIGH · diagnosed, fix pending

_Source: bug report 2026-07-18 ("dashboard not refreshing, last temp data 30 min late").
Root-caused this session; fix proposed & approved-pending._

- **Symptom (observed on the iPad kiosk):** the dashboard stops refreshing — a temperature
  value was ~30 min stale. **No** stale/offline pill was shown (data looked normal), the
  panel did **not** recover on its own (a manual reload fixed it), and it is **recurring**.
- **Root cause:** all live data flows through the single `@hakit` `HassConnect` WebSocket
  (AD-2); there is **no polling**. `home-assistant-js-websocket` drives reconnect **only**
  from the socket `close`/`error` event (`socket.js:100-101` → `connection.js:66
_handleClose` → `reconnect`); it has **no periodic heartbeat** (`ping()` exists at
  `connection.js:239` but is never called on an interval). `connected` is just
  `socket.readyState == OPEN` (`connection.js:143`). On iOS the OS silently tears down the
  socket's TCP connection (screen dim / power mgmt / network handoff) **without firing
  `close`** → the socket sits half-open: `readyState` stays OPEN → `connectionStatus` stays
  `"connected"` → `isStale()` (`src/hakit/stale.ts`) returns false → no reconnect, no pill,
  frozen data until a fresh socket is opened by reload.
- **Why the three observations confirm it:** no pill rules out @hakit's clean suspend (that
  sets status `"suspended"` → pill; see `handleSuspendResume.js`, `hiddenDelayMs` 5 min);
  reload-fixes-it proves the server had newer data (client socket was dead, not the sensor);
  recurring matches a systematic connection failure. The freeze happens while the page is
  still **visible** (no `visibilitychange` fired), which is why neither the suspend path nor
  a resume-triggered reload would catch it.
- **Proposed fix (approved-pending):** add the missing socket-liveness heartbeat.
  New `useConnectionWatchdog()` hook in `src/hakit/`, mounted once (render-null component)
  **inside** `HakitProvider` (needs `useHass`). It reads `connection` from
  `useHass((s) => s.connection)` — the public store exposes `connection: Connection | null`
  (in `DATA_KEYS`). While `document.visibilityState === "visible"` (stand down when hidden so
  it never fights @hakit's own suspend/resume), every ~30 s race `connection.ping()` against
  a 5 s timeout (a hung ping = dead socket → the timeout is the detector); on timeout call
  `connection.reconnect(true)` (force-close + reopen; the library auto-resubscribes). Also
  ping immediately on `visibilitychange`→visible / `pageshow`. During the forced reconnect
  the library emits disconnect→ready, so tiles show the stale pill briefly then refresh —
  honest, not silent.
  - **Test:** `useConnectionWatchdog.test.ts` (fake timers + mock `connection`): healthy
    ping → no reconnect; hung ping → `reconnect(true)` after timeout; hidden → stands down;
    resume → immediate probe.
  - **Doc:** add a liveness/heartbeat note to `docs/home-assistant.md` under AD-6.
  - **Rejected alternatives:** age-based staleness in `stale.ts` (only makes it _visible_,
    doesn't restore auto-refresh, false-positives on legitimately-stable sensors);
    `location.reload()` on resume (doesn't fire — the freeze happens while visible).
- **Why deferred:** owner switched context; logged for pickup.
- **Payback trigger:** next work session — implement the watchdog, then validate on the
  real iPad through a screen-off/idle cycle (temps advance without a reload). Related to
  TD-3 (needs on-device proof).

## TD-6 — Climate attribute optimism is a component-local overlay, not the shared pending layer · severity: low

_Source: Story 2.6 (deliberate design decision — see story Dev Notes)._

- **What:** `ClimateTile` drives the numeric setpoint + fan + swing through a component-local
  `useOptimisticAttr` overlay, NOT the shared per-`entity_id` pending layer (AD-11) used by
  lights/vacuum/climate-mode. This is deliberate: AD-11's single slot per `entity_id` is
  already taken by the hvac_mode intent, and a climate entity has several independently-set
  facets. A single tile owns the entity, so there's no cross-widget race (the harm AD-11
  prevents) — the local overlay is sound here.
- **Why deferred:** unifying attribute optimism into a per-`(entity_id, facet)` pending layer
  would change an AD-11 invariant and touch the 2.1 infra shared by lights/vacuum — out of
  scope for a single feature story, and unnecessary while only one widget owns the entity.
- **Payback trigger:** a **second** widget needs to drive the same climate entity's attributes
  (e.g. a future "Détail climatisation" page controlling the setpoint alongside the home tile),
  OR a second attribute-driven device appears. Then promote the overlay to a shared
  per-`(entity_id, facet)` pending layer so the two owners reconcile instead of racing.

## TD-7 — Climate card redesign not visually verified on 1024×768 · ✅ VERIFIED (2026-07-18, iPad)

_Source: Climate card UX redesign (2026-07-18, branch `feat/climate-card-redesign`).
Resolved: eyeballed on the wall iPad against live HA — the lower band fits with no scroll._

- **What:** the redesigned `ClimateTile` is taller than the previous version (header +
  central setpoint + 5 icon'd mode chips + two full-width segmented rows for Vitesse/
  Oscillation), and `Home` now packs it beside a left column (éclairage + aspirateur) in a
  `md:grid-cols-[1fr_1.3fr]` band. All behaviour is machine-verified (191 tests, typecheck,
  lint), but the **no-scroll invariant at 1024×768** (memory: target-device-and-layout) has
  NOT been eyeballed on a real render — jsdom has no layout, and HA data is LAN-only from the
  build machine.
- **Why deferred:** owner chose to commit as-is and verify on the wall iPad later, rather
  than block on a partial (skeleton-only) local screenshot.
- **Payback trigger:** next time the dashboard runs against live HA on the iPad — confirm the
  lower band fits with no scroll. If it overflows, reduce row heights (mode chips `min-h-[56px]`,
  segments `min-h-[48px]`) or the inter-row `gap-3` on the climate card before anything else.

## TD-8 — Home regrouped by floor: section chrome reversed + no-scroll at risk until climate is compacted · severity: medium (temporary) · ✅ soldée (13.1)

> **✅ Soldée (13.1, 2026-11-27)** — par abandon : la refonte de l'accueil en direction B « par domaine » (`sprint-change-proposal-2026-11-27.md`, epic 13) a supprimé le regroupement par étage. `Home` délègue à `HomeByDomain` (colonnes Ambiance · Maison, table `HOME_COLUMNS`) ; `GRID_COLS` / `home-grid.ts`, `RoomSensorCard` et `TileTempChart` sont supprimés. Le risque de débordement résiduel est désormais gardé par le test de TD-9.

_Source: U1 rework (2026-07-20) — floor pills replaced by a floor-grouped home
("pièce d'abord, étage en en-tête léger"). Intent A of a two-part change._

- **What:** `Home` now renders two discreet floor headings ("1er étage", "RDC")
  with room cards grouped under each (`roomsOnFloor`), replacing the per-tile
  `FloorPill` (deleted). This **reverses the "tiles only — no titled section
  chrome" decision (UX-DR11 / AD-10)**, on purpose. The Climatisation card is
  still the **full control surface** (setpoint + 5 mode chips + Vitesse +
  Oscillation) placed at the top of the étage, so the **no-scroll invariant at
  1024×768** (memory: target-device-and-layout) is at risk until it is reduced.
- **Why deferred:** owner chose to lay the reversible structural "mould" first
  (Intent A), then compact `ClimateTile` to temperature-only with a dedicated
  `/climatisation` detail page (Intent B, per the provided mock) — which is what
  frees the vertical room.
- **Payback trigger:** Intent B (compact `ClimateTile` + `/climatisation` detail
  page). On landing it, re-confirm no-scroll on the wall iPad. If A ships before
  B, eyeball the iPad first; if it overflows, reduce the climate card rows (as
  TD-7) or drop it below the room row. Also open then: the RDC row shows a lone
  Salon card at 1/3 width (`grid-cols-3`) — revisit the grid when lights/glyphs
  backfill.
- **Progress (Intent B1, 2026-07-20):** `ClimateTile` reduced to a
  temperature-only compact tile; the full controls (mode / speed / oscillation /
  power) + a 24 h temperature history chart moved to the new `/climatisation`
  detail page, over a shared `useClimate` hook. The étage section is now short,
  so the home no-scroll pressure is largely relieved. **Still to confirm on the
  wall iPad:** no-scroll on BOTH the home and the new detail page. **Remaining:**
  B2 = the Mode/Vitesse 24 h timeline on the detail page — feasibility confirmed
  (`entityHistory[].a.fan_mode` with `minimalResponse:false`); residual real-HA
  density risk only (Onecta is a polled cloud entity).
- **Progress (Intent C, 2026-07-20):** the home is now one row per floor — étage
  = [Clim, Parents, Gaspard, Nathan] (4 col), RDC = [Salon, Aspirateur] (2 col).
  The lone-Salon-at-1/3 concern above is resolved. New device-check item: the
  compact ClimateTile at 1/4 width (its −/+ stepper) — confirm it reads well.
- **Progress (Intent B2, 2026-07-20):** the Mode/Vitesse 24 h timeline shipped on
  the detail page (`ClimateTimeline`, from `useHistory(climateId,
{minimalResponse:false})`). The detail's right column is now two stacked tiles
  (Température chart + timeline) — add to the device check: no-scroll on the
  detail page. The Vitesse band's real density depends on how often HA recorded
  `fan_mode` changes on the polled Onecta entity — it degrades to fewer segments,
  never blank.
- **Progress (2026-07-25):** the no-scroll risk tracked here **did** materialise —
  the RDC row declared `grid-cols-3` while carrying 4 tiles (the `LightTile` from
  `lights()` was never counted in "RDC = [Salon, Aspirateur]"), wrapping onto a
  2nd row and clipping the bottom card on the iPad. Fixed by deriving the column
  count from the tile list (`GRID_COLS`, `Home.tsx`); the RDC row is now
  [Salon, Aspirateur, Courses, Bureau] on one row. Measured 748/748 with ~180px
  of slack. The residual, unguarded part is TD-9.

## TD-9 — L'invariant de hauteur du kiosque n'est gardé par aucun test · severity: medium · ✅ test posé (13.1), étendu (13.6)

> **✅ Étendu à la tuile Lumières et à `/lumieres` (13.4, 2026-11-30)** : le harnais de l'accueil
> vérifie en plus que **chaque carte contient son propre contenu** (la carte Ambiance, `flex-1
min-h-0` au-dessus de la tuile, aurait pu rétrécir et glisser ses lignes sous la tuile sans que
> la mesure de colonne le voie — c'est ce que ce contrôle a montré avant les leviers : 15 px), et
> que la tuile de résumé tient dans la colonne sans texte coupé (« 7 allumées », « Hors ligne »),
> bouton ≥ 48 px. Leviers utilisés, dans l'ordre de la story : tuile en ligne pleine largeur
> (66 px), écart Ambiance → tuile à 10 px, lignes de pièce à 72 px. Marges mesurées (WebKit
> desktop) : **dans la carte Ambiance 5 px** (2 et 3 colonnes ; 89,5 px socket perdue), colonne
> droite **75 px** (2 colonnes) et **71 px** (3 colonnes) depuis que la lumière a quitté Maison,
> centre 11 px (inchangé). `/lumieres` (`LightsDetail.layout.test.tsx`, 7 lumières allumées à
> 100 %, toutes réglables, deux enfants) : **11 px** sous les rangées. **La colonne gauche n'a
> plus de place** : la tuile Volets de la 13.5, à côté de Lumières sous sa forme verticale
> (~110 px au lieu de 66), demandera ~45 px de plus — à trancher en 13.5 (la colonne droite en
> a 71).

> **✅ Étendu à l'accueil en 3 colonnes et à `/automatisations` (13.3, 2026-11-29)** :
> `HomeByDomain.layout.test.tsx` mesure en plus la variante 3 colonnes (config de test maximale :
> 6 scènes et 3 automatisations aux noms de la longueur maximale admise par la config, tous les
> boutons en « Lancement… », pastilles « Suspendue », dernière exécution « hier 23:41 ») dans les
> états Tesla déjà couverts, pièces hors ligne et socket perdue. Les 9 tests 2 colonnes passent
> sans changement d'assertion (seuls les sélecteurs de colonne sont devenus « la dernière
> colonne »). `AutomationsDetail.layout.test.tsx` mesure la page. Le harnais a trouvé quatre
> défauts, corrigés avant livraison : l'en-tête Tesla trop large de 10 px, les états de charge
> longs (+23 px de haut, km coupés de 4 px), les noms d'automatisation de 22 caractères coupés
> derrière « Indisponible », et les lignes d'une liste trop longue qui se tassaient au lieu de
> défiler.
>
> Marges mesurées le 2026-11-29 (WebKit desktop), accueil en 3 colonnes : Ambiance **65 px**
> (inchangé), centre **11 px** (35 px sans « Lancement… » ; une 4ᵉ automatisation demanderait
> ~72 px), colonne droite **5 px** (carte Tesla 280,5 px, Extérieur 132 px, Maison 193,5 px pour
> ~184 px de contenu ; 18 px socket perdue). `/automatisations` : 19 px sous le contenu peint,
> liste des scènes 8 px (6 scènes avec une phrase sur deux lignes), liste des automatisations
> 199 px (3 lignes). Au-delà, la liste défile dans sa carte, jamais la page. **La colonne droite
> à 5 px ne laisse de place à rien** : la tuile de résumé des lumières (13.4) devra remplacer la
> tuile compacte, pas s'y ajouter.

> **✅ Étendu aux pages de la barre (13.6, 2026-11-28)** : `WeatherDetail.layout.test.tsx` et
> `AgendaDetail.layout.test.tsx`, sur un harnais partagé extrait de celui de l'accueil
> (`src/test/kiosk-frame.tsx` : cadre `KioskShell`, `settle`, mesure du peint). Chaque page est
> rendue avec son contenu maximal connu et mesurée en hauteur (rien sous 748 − 24), en largeur
> de la rangée d'en-tête (rien ne dépasse, aucun contrôle n'en recouvre un autre) et carte par
> carte (rien n'est rogné par un `overflow-hidden`, ce que la mesure de page seule ne voit pas).
> Deux corrections apportées au mesureur : un texte en `truncate` compte jusqu'à sa propre
> boîte (le `Range` rend la largeur non tronquée), et les marges consignées sont celles du
> **peint**, plus celles des boîtes `flex-1` qui finissent toujours au bord (0 px vide).
> Le harnais a trouvé deux vrais défauts, corrigés avant livraison : l'étiquette « max » coupée
> de 19 px au bord droit de la courbe, et « pluie 100 % » sur deux lignes dans les 7 jours.
>
> Marges mesurées le 2026-11-28 (WebKit desktop) :
>
> - **/meteo** : 17 px sous le contenu peint le plus bas ; en-tête 474 px de jeu ; cartes « Actuel »
>   2 px, « 7 jours » 6 px, horaires 67 px sous leur contenu ; étiquettes min / max à 2,9 px du
>   bord droit et 21 px du haut de la courbe au pire cas (max au dernier point) ;
> - **/agenda** : en-tête 117 px de jeu dans les trois vues, le libellé de période le plus long
>   tient dans son plancher de 170 px ; Jour (8 événements) 111 px ; Semaine (3 cartes par jour,
>   « +2 ») 21 px, cartes de 240 px (plancher de lisibilité 160 px) ; Mois (4 événements par
>   jour) 6,5 px, cellule la plus serrée **1,5 px**. Hors ligne, le tampon prend sa propre
>   ligne (il demande 122 px dans l'en-tête, qui n'en a que 117) : Jour 79 px, Semaine 19 px.

> **✅ Test posé (13.1, 2026-11-27)** : `src/pages/HomeByDomain.layout.test.tsx`, lancé par
> `npm run test:layout` (vitest browser mode + Playwright **WebKit**, Tailwind compilé, cadre
> 1024×748 qui reproduit `KioskShell`, fuseau `Europe/Paris` épinglé sur le contexte du
> navigateur). Il rend l'accueil avec le contenu maximal connu et mesure **par rectangles**
> (`getBoundingClientRect`, jamais `scrollHeight`, cf. note d'instrument) que chaque colonne
> contient son contenu et que rien ne dépasse 748 − 24. Pour la largeur des lignes de pièce
> (3 niveaux depuis la 13.2), il mesure **ce qui est peint** (texte via `Range`, icônes SVG,
> bordures des pastilles) : rien ne dépasse le bord intérieur, et le contenu de gauche ne passe
> jamais sous celui de droite. Cinq états mesurés : en direct avec les écarts les plus longs et
> les flèches (13.2), pièces hors ligne avec heure, socket perdue (toutes les tuiles en variante
> périmée), dB du Salon jamais vu (tampon sans heure, « — »). Branché en CI (`ci.yml`) et au
> déploiement (`deploy.yml`) ; pas en pre-commit (coût du lancement de WebKit, décision D4).
>
> Marges mesurées le 2026-11-28 (après la 13.2, lignes de pièce de 76 px) :
>
> - hauteur : **65 px** dans Ambiance, 222 px dans Maison (socket perdue : 149 / 340 px). **Une
>   5ᵉ ligne de pièce ne tient plus** (76 + 8 px) : choix D1 de la 13.2 (Florian), qui revient
>   sur l'AC 9 amendée de la 13.1. Les tuiles de résumé de la 13.4 et de la 13.5 devront tenir
>   dans ces 65 px ou aller ailleurs ;
> - largeur : 36,2 px sur le Salon entre valeurs et température ou écart ; sur les chambres, la
>   pastille de batterie est collée à l'écart de la grille (8 px par construction, le nom se
>   tronque d'abord).
>
> Il couvrait l'accueil seulement jusqu'à la 13.6 (voir l'extension ci-dessus). **La preuve iPad
> reste due** à chaque changement de gabarit : WebKit desktop, sans SF Pro sur le runner Linux, ce n'est pas
> iPadOS 16.6.

_Source: bug « carte du bas rognée » (2026-07-25), trouvé sur l'iPad, diagnostiqué
en reproduisant `main` contraint à 1024×748 dans Chrome._

- **What (historique, avant 13.1):** rien ne vérifiait automatiquement que la home
  tenait dans les 748px du viewport PWA de l'iPad. jsdom ne fait pas de layout :
  seul un navigateur réel peut mesurer. La grille par étage de l'époque a disparu
  avec la refonte par domaine (TD-8, soldée).
- **Note d'instrument:** le DIAG embarqué (`0c75dfa`) rapportait `ovf 0` sur
  l'iPad là où Chrome mesurait 56px de dépassement. WebKit n'a pas remonté le
  débordement des descendants dans le `scrollHeight` d'un `flex-col` +
  `overflow:hidden`. **Ne pas refaire confiance à cette mesure sur ce moteur.**
- **Reste ouvert:** les pages de détail autres que /meteo et /agenda (Pièce, Climat,
  Électricité, Aspirateur, Courses) ne sont pas mesurées ; le texte qui déborde
  d'une boîte de hauteur fixe et les valeurs hors plage ne sont pas couverts (cf.
  `deferred-work.md`, revue de code 13.1). Déclencheur : une page de détail qui
  déborde sur l'iPad, ou une story qui ajoute du contenu à l'accueil (le test doit
  alors être enrichi du nouveau contenu maximal).

## TD-10 — Avis react-router non corrigeable par bump · severity: low (non exploitable ici)

_Source: `npm audit` du 2026-07-26 (GHSA-qwww-vcr4-c8h2), pendant la montée des
dépendances._

- **What:** `react-router` 7.12.0 – 8.2.0 est marqué high — « RSC Mode CSRF
  Bypass Allows Action Execution Before 400 Response ». `react-router-dom@^7.18.1`
  en dépend, donc **2 lignes rouges permanentes** dans `npm audit`.
- **Why deferred:** **non exploitable dans cette app.** L'avis porte sur le mode
  RSC ; le dashboard est un SPA statique servi par HA en `HashRouter`, sans rendu
  serveur, sans action ni loader serveur, sans RSC. Et il n'existe pas de
  correctif sous forme de bump : `react-router-dom` s'arrête à 7.18.1, la v8
  (corrigée en 8.3.0) ayant consolidé l'API dans `react-router` — passer au
  correctif est une **migration**, donc un intent distinct (Rule 2, Atomic
  Intent). Le « correctif » que propose `npm audit fix --force` est un
  **downgrade** en 7.11.0, soit 7 mineures de régression pour un avis hors sujet.
- **Payback trigger:** publication d'un `react-router-dom` corrigé ; OU migration
  vers `react-router` v8 entreprise pour une autre raison ; OU — et là ça devient
  **bloquant, pas différable** — introduction d'un rendu serveur, d'actions
  serveur ou du mode RSC dans l'app.

## TD-11 — Chaîne build-time de vite-plugin-pwa sans correctif amont · severity: low (build-time)

_Source: `npm audit` du 2026-07-26 — 8 des 10 vulnérabilités high restantes._

- **What:** `vite-plugin-pwa@1.3.0` → `workbox-build@7.4.1` → `@trickfilm400/rollup-plugin-off-main-thread`,
  `ejs` → `jake` → `filelist`, `minimatch`, `brace-expansion`. Toutes high.
- **Why deferred:** **aucun correctif amont n'existe** — `1.3.0` EST la dernière
  publiée, et npm ne sait proposer qu'un downgrade en `1.2.0`. Forcer par
  `overrides` injecterait des majors (`ejs` 3→6, `filelist` 1→2, `jake` 10→12)
  dans le générateur du service worker. Le mode de défaillance n'est pas « le
  build casse » (visible) mais « le SW est généré, subtilement faux » — or le SW
  porte le shell hors-ligne du kiosque (AD-6/AD-9, « never blank »). Échanger une
  exposition build-time contre un risque de corruption silencieuse du runtime de
  l'appareil est le mauvais côté du marché. **Exposition réelle : build-time
  uniquement** — `workbox-build` s'exécute pendant `vite build`, rien de cette
  chaîne n'atteint l'iPad.
- **Payback trigger:** publication d'un `vite-plugin-pwa` / `workbox-build`
  corrigé (à re-tester à chaque `npm audit`) ; OU si le build cesse d'être
  exécuté sur une machine de confiance (CI partagée, entrées non maîtrisées) —
  l'exposition build-time cesse alors d'être théorique.
- **Si on veut quand même tenter les `overrides`:** l'instrument honnête est de
  rebuild et **differ le `dist/sw.js` généré** contre la version connue bonne.
  Identique = innocuité prouvée, pas supposée.
- **Réglé au passage (2026-07-26):** `fast-uri` (même chaîne, via `ajv`) corrigé
  par `npm audit fix` non forcé — 11 → 10 vulnérabilités.

## TD-12 — Le squelette de connexion (`ConnectingZones`) mime l'ancien accueil · severity: low · ✅ soldée (13.3)

> **✅ Soldée (13.3, 2026-11-29)** : `ConnectingZones` sort de `App.tsx` (`src/ui/ConnectingZones.tsx`) et imite l'accueil réel, 2 ou 3 colonnes selon la même règle que `HomeByDomain` (la config des scènes et automatisations, `hasCentreColumn()`, jamais l'état HA). Hauteurs relevées avec le harnais WebKit : A/C 162, ligne de pièce 76, Tesla 211 (2 colonnes) / 281 (3 colonnes), Extérieur 132, tuiles Maison 129 · 196 · 56 ou 59 · 59 · 56 (compactes), carte Scènes 314, ligne d'automatisation 62. `ConnectingZones.test.tsx` vérifie le nombre de colonnes dans chaque cas.

_Source : revue en contexte frais de la story 12.1 (2026-11-28, constat P2-5)._

- **What:** `ConnectingZones` (`src/App.tsx`), affiché pendant chaque (re)connexion, dessine encore la
  carte « Maison » en grille 2×2 avec Courses, sans la carte Tesla (12.1) ni la carte Extérieur (4.2).
  À la fin de la connexion, la colonne droite saute vers Tesla (~178 px) · Extérieur (~132 px) ·
  « Maison » en 3 colonnes : le « pas de saut de mise en page » promis par son commentaire n'est plus
  tenu. La dérive existait avant 12.1 (Extérieur absent) ; le retrait de Courses l'a aggravée.
- **Why deferred:** hors des AC de 12.1 et 4.2 (Rule 6) ; l'accueil évolue encore (13.3 donnera la
  colonne centrale et réduira la colonne droite à 292 px, 13.4 remplacera la lumière par une tuile
  résumé). Recaler le squelette maintenant, c'est le refaire deux fois.
- **Payback trigger:** livraison de 13.3 (disposition à 3 colonnes stabilisée), ou un saut visible
  jugé gênant par Florian lors d'une reconnexion sur l'iPad. Mesurer les hauteurs avec le harnais
  WebKit et en dériver le squelette, plutôt que de les recopier à la main.
