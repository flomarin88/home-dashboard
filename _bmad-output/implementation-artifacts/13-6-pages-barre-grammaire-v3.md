---
baseline_commit: 530326f
---

# Story 13.6: Pages de la barre dans la grammaire v3 (Météo, Agenda)

Status: review

<!-- Contextualisée le 2026-11-28 (create-story), après 13.2 (review, 530326f).
     Pas de Task 0 HA. Quatre décisions à ratifier par Florian AVANT dev-story
     (§ Décisions) : la maquette contredit des décisions déjà prises. -->

## Story

As a Florian,
I want que les pages Météo et Agenda parlent la même langue que le nouvel accueil,
so that je lis d'un coup d'œil le froid du week-end et d'où vient chaque rendez-vous.

## Contexte & valeur

L'epic 13 a donné à l'accueil une grammaire v3 :
- des cartes titrées avec une icône et un libellé (UX-DR37) ;
- une échelle de valeur `t-warm` / `t-cool` (13.2) ;
- la couleur jamais seule (UX-DR14).

Les deux pages ouvertes depuis la barre, `/meteo` (story 6.2) et `/agenda` (story 10.2), sont restées dans l'ancienne mise en page. La maquette `mock-details-meteo-elec-agenda.html`, validée avec la direction B le 2026-11-26, les reprend **en gardant toutes leurs fonctions**. Elle n'ajoute que deux nouveautés côté Météo :

- **Météo** : le **min et le max marqués sur la courbe 24 h**, et une **barre min→max par jour** sur une échelle commune à la semaine (« on voit le week-end froid d'un coup d'œil ») ;
- **Agenda** : l'**en-tête** et les **événements** prennent la forme de la maquette, avec le **nom du calendrier sur chaque événement** et **aucune couleur par calendrier** (UX-DR26, décision Florian du 2026-07-29).

**Hors périmètre :**
- la rangée de filtres par calendrier (10.3, en backlog), visible dans la maquette mais marquée « 10.3 » ;
- la page Électricité et son camembert (9.6) ;
- les calendriers `travail` et `ido_sport_app`, absents du mapping : « Travail » n'apparaît dans la maquette que pour l'exemple.

## Acceptance Criteria

1. **En-tête v3, commun aux deux pages.** Une seule rangée d'environ 48 px :
   - « ‹ Accueil » (cible ≥ 44 px, il ramène à `/`) ;
   - l'icône et le titre de la page en 20 px gras (« Météo extérieure », « Agenda »), l'icône toujours accompagnée de son libellé (UX-DR37) ;
   - à droite : pour la Météo, la source et la batterie du module (« Module extérieur Netatmo · batterie 78 % », avec la `BatteryPill` existante) ; pour l'Agenda, les contrôles existants (voir AC 6).

   Le composant d'en-tête est **partagé** (un seul composant pour les deux pages), et il remplace le `BackLink` de la Météo et le `Breadcrumb` de l'Agenda.

2. **Météo — min / max sur la courbe 24 h.** Le point le plus bas et le point le plus haut de la série sont marqués d'un rond et d'une étiquette (« min 4.8° », « max 9.6° »), avec un point décimal comme dans le reste de l'app :
   - le rond du min en `t-cool`, celui du max en `t-warm` (échelle de valeur de la 13.2) ;
   - **l'étiquette porte le mot « min » ou « max »** : la couleur n'est jamais seule (UX-DR14) ;
   - pas de marque si la série est vide ou plate (min = max) ;
   - en cas d'égalité, c'est le **premier** point qui est marqué.

   La couche d'interaction de la 6.2 (survol ou toucher → valeur de l'heure) est inchangée.

3. **Météo — barre min→max par jour.** Chaque jour de la carte « 7 jours » porte une barre horizontale de `templow` à `temperature` sur une **échelle commune à la semaine** : minimum des `templow` et maximum des `temperature` des jours affichés. Le min et le max du jour sont écrits de part et d'autre de la barre (« 4° ▬▬ 10° »). Un jour sans `templow` affiche seulement son max, sans barre. Une semaine sans écart (échelle nulle) ne provoque ni division par zéro ni `NaN`. Le calcul est **pur et testé**.

4. **Météo — fonctions de la 6.2 conservées.** Elles restent toutes, sans régression de leurs tests :
   - valeurs actuelles : condition, température, flèche de tendance, humidité, lever et coucher du soleil, batterie ;
   - courbe 24 h avec sa couche d'interaction ;
   - prévisions horaires (8 heures, probabilité de pluie) ;
   - prévisions sur 7 jours ;
   - affichage hors ligne, avec l'« Hors ligne » de l'AD-6 ;
   - les solutions de repli « À venir » et « Prévisions indisponibles ».

   La disposition des cartes suit D3, et les lignes de référence de la courbe suivent D4.

5. **Agenda — événements selon la maquette.**
   - Chaque événement des vues **Jour** et **Semaine** porte le **nom de son calendrier** : un petit libellé en capitales au-dessus du titre, `text-text-muted` (`.ev .src` de la maquette).
   - Les **journées entières** sont distinguées des rendez-vous horodatés par un fond plus clair **et** par le mot « Journée », jamais par le fond seul.
   - **Aucune couleur par calendrier.**
   - La vue Mois suit D2.

6. **Agenda — fonctions de la 10.2 conservées.** Elles restent toutes, sans régression de leurs tests :
   - vues Jour / Semaine / Mois, flèches ‹ › et rappel de la période en mots ;
   - « Aujourd'hui », jamais `disabled` ;
   - aujourd'hui marqué par un **mot** et une bordure claire ;
   - mois strict, avec les cellules hors mois atténuées ;
   - « +N » au-delà de 2 puces ;
   - états chargement / illisible / hors ligne, jamais un calendrier vide trompeur ;
   - vue et ancre remises à aujourd'hui à chaque visite.

   Les contrôles rejoignent la rangée d'en-tête (AC 1) **si elle tient en largeur** (mesuré, AC 8). Sinon, ils restent sur leur rangée de 52 px et la règle UX-DR29 « bascule et filtres sur une seule rangée » est préservée pour la 10.3.

7. **Aucun scroll** à 1024×748 pour `/meteo` et `/agenda` (les trois vues), avec le contenu maximal connu.

8. **Garde automatique.** Le harnais WebKit de la 13.1 (`npm run test:layout`) est étendu aux deux pages. Il mesure :
   - la hauteur : rien ne passe le bas de la scène ;
   - la largeur de la rangée d'en-tête : rien ne dépasse, et aucun contrôle n'en recouvre un autre ;
   - Agenda : une semaine chargée et un mois dense ;
   - Météo : 8 heures et 7 jours.

   Les marges sont consignées dans TD-9, qui ne couvrait jusqu'ici que l'accueil.

9. **Preuve iPad** (WebKit) consignée pour les deux pages, y compris les trois vues de l'Agenda.

## Tasks / Subtasks

- [x] **Task 0 — Ratification (AVANT le code)** : Florian tranche D1 à D4 (§ Décisions). Ratifié le 2026-11-28 : D1 1, D2 1, D3 1, D4 1.

- [x] **Task 1 — En-tête partagé (AC : 1, 6)**
  - [x] 1.1 Nouveau `src/ui/PageHeader.tsx` (à côté de `SectionCard.tsx`). Props : `title`, `icon`, `right?: ReactNode`. « ‹ Accueil » est un `button` qui fait `navigate("/")` (même comportement que `BackLink` et `Breadcrumb`, même nom accessible `/Accueil/`).
  - [x] 1.2 Icônes : `WeatherIcon` (ou une icône dédiée) pour la Météo. Pour l'Agenda, réutiliser `src/widgets/AgendaIcons.tsx` ; ne pas dessiner de nouvelle icône si une existe.
  - [x] 1.3 Test unitaire : le titre est rendu, l'icône a un libellé voisin, « Accueil » ramène à `/`. Les tests existants `getByRole("button", { name: /Accueil/i })` de `WeatherDetail.test` et `AgendaDetail.test` doivent passer **sans modification**.

- [x] **Task 2 — Météo : marques min / max (AC : 2)**
  - [x] 2.1 Fonction pure `seriesExtremes(series)` → `{ min: {t, value}, max: {t, value} } | null`, testée : série vide, plate, égalité (premier point), valeurs `null` ignorées. Emplacement : `src/widgets/weather-format.ts`, ou un nouveau module à côté de `SensorHistoryChart`.
  - [x] 2.2 `SensorHistoryChart` reçoit une prop optionnelle `extremes?: { min; max }`. Elle rend deux `ReferenceDot` de Recharts (déjà une dépendance), avec un `label` « min x.x° » / « max x.x° ». Sans la prop, le rendu est **identique** : la page Pièce et l'Électricité ne changent pas.
  - [x] 2.3 Couleurs : `var(--color-t-cool)` et `var(--color-t-warm)` (tokens de la 13.2), plus une bordure de la couleur du fond de carte, comme dans la maquette.

- [x] **Task 3 — Météo : barres min→max (AC : 3)**
  - [x] 3.1 Fonction pure `weekRangeBars(days)` → `{ scaleMin, scaleMax, bars: { left%, width% } | null }[]`, testée : échelle commune, jour sans `templow`, semaine plate, valeurs non finies.
  - [x] 3.2 Rendu de `DailyForecast` en **rangées** : jour (« Auj. », « Ven. » via `forecastDayLabel`), icône, min, barre, max, et pluie si `precipitation_probability`. Barre : `h-1.5 rounded-full bg-white/8`, segment en dégradé `from-t-cool to-t-warm` (classes Tailwind littérales). Le dégradé est un repère de lecture du min et du max ; la valeur reste écrite.

- [x] **Task 4 — Météo : disposition selon D3 (AC : 4, 7)**
  - [x] 4.1 Remplacer `BackLink` par `PageHeader` (batterie à droite).
  - [x] 4.2 Appliquer D3 (ordre et largeur des colonnes) et D4 (lignes de référence).
  - [x] 4.3 Mettre à jour la docstring de `WeatherDetail`. Elle dit aujourd'hui « no threshold line » alors que le code passe `TEMP_REFERENCE_LINES` : corriger l'écart selon D4.

- [x] **Task 5 — Agenda : en-tête et événements (AC : 1, 5, 6)**
  - [x] 5.1 Remplacer `Breadcrumb` par `PageHeader`. Si la mesure de la Task 6 le permet, y placer la bascule, les flèches, le rappel de période, « Aujourd'hui » et la pastille hors ligne, et supprimer la rangée de 52 px. Sinon, garder la rangée de 52 px sous l'en-tête.
  - [x] 5.2 Composant `EventCard` (local à `AgendaDetail.tsx`), utilisé par les vues Jour et Semaine : nom du calendrier (`calendarName(e.calendarId)`, déjà présent) en `text-caption uppercase tracking-wider text-text-muted`, puis l'heure (`whenLabel`) et le titre. Journée entière : `bg-white/[0.11]` et le mot « Journée ». Rendez-vous horodaté : `bg-white/[0.07]`.
  - [x] 5.3 Vue Semaine selon D1. Vue Mois selon D2.
  - [x] 5.4 Mettre à jour la docstring d'`AgendaDetail` et le commentaire de la vue Semaine (la règle UX-DR29 et la décision D1).

- [x] **Task 6 — Harnais WebKit étendu (AC : 7, 8)**
  - [x] 6.1 `src/pages/WeatherDetail.layout.test.tsx` : cadre `KioskFrame` (le reprendre de `HomeByDomain.layout.test.tsx` en l'**extrayant** dans un module de test partagé, par exemple `src/test/kiosk-frame.tsx`, plutôt que de le copier) ; mock `useWeather` avec 8 heures et 7 jours ; série 24 h avec min et max. Mesures : hauteur de la scène, largeur de l'en-tête.
  - [x] 6.2 `src/pages/AgendaDetail.layout.test.tsx` : vues Jour (8 événements), Semaine (2 à 3 événements par jour, titres longs) et Mois (cellules denses avec « +N »). Mêmes mesures. Pour le rendu de la vue sous test, cliquer sur la bascule ; ne pas exposer d'état interne.
  - [x] 6.3 Reprendre `contentExtent` (mesure de ce qui est peint, 13.2) dans le module partagé.
  - [x] 6.4 Mutations : retirer l'échelle commune (barres sur leur propre jour), forcer une rangée d'en-tête trop large, ajouter un événement de trop en Semaine. Chaque mutation doit faire échouer un test.

- [x] **Task 7 — Tests unitaires (AC : 2 à 6)**
  - [x] 7.1 `weather-format.test.ts` (ou le nouveau module) : `seriesExtremes`, `weekRangeBars`.
  - [x] 7.2 `WeatherDetail.test.tsx` : la carte 7 jours affiche « 4° » et « 10° » par jour, une barre par jour avec `templow` et aucune sans. Le mock Recharts doit rendre `ReferenceDot` avec son `label`, pour que les mots « min » et « max » soient vérifiés.
  - [x] 7.3 `AgendaDetail.test.tsx` : le nom du calendrier est présent sur chaque événement en vues Jour et Semaine ; le mot « Journée » est présent pour un événement sur la journée ; aucune classe de couleur de domaine sur un événement.
  - [x] 7.4 Garder **tous** les tests existants. N'adapter que des sélecteurs, jamais une assertion de comportement (T0.3), et le dire dans le Debug Log.

- [x] **Task 8 — Docs (AC : 8)**
  - [x] 8.1 TD-9 : la garde couvre désormais `/meteo` et `/agenda`, avec leurs marges.
  - [x] 8.2 Si D1 retient les 7 colonnes de la maquette, amender UX-DR29 dans `epics.md` en la datant, sur le modèle des amendements de la SCP.
  - [x] 8.3 `src/config.ts` : mettre à jour le commentaire de `TEMP_REFERENCE_LINES` selon D4. Il dit depuis la 13.2 que `/meteo` garde ces lignes.

- [ ] **Task 9 — Validation**
  - [x] 9.1 `npm run typecheck`, `npm run lint`, `npx prettier --check`, `npm test`, `npm run test:layout`, `VITE_HA_TOKEN= npm run build` : codes de sortie consignés.
  - [ ] 9.2 Preuve iPad (AC 9).

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

- **`src/pages/WeatherDetail.tsx`** (332 lignes, story 6.2), lu le 2026-11-28 :
  - `WeatherDetail` renvoie l'état « non configurée » ou `WeatherDetailContent` ;
  - grille `grid-cols-2` ;
  - colonne gauche : `Tile` « Actuel » (condition, température, flèche `trendArrow` / `trendColorClass`, humidité, lever et coucher, `BatteryPill` en haut à droite), puis `Tile` « Historique — température (24 h) » avec `SensorHistoryChart` (cyan, `referenceLines={TEMP_REFERENCE_LINES}`) ;
  - colonne droite : « Prévisions horaires » au-dessus de « Prévisions 7 jours » (**décision Florian du 2026-07-17 : horaire au-dessus du quotidien**), chacune sous un `ErrorBoundary` ;
  - `useWeather(id, { type: "daily" | "hourly" })` vient de @hakit ; `forecast.forecast[]` porte `datetime`, `condition`, `temperature`, `templow?` et `precipitation_probability?`.
- **`src/widgets/SensorHistoryChart.tsx`** : chargé en différé (`lazy`, partagé avec la page Pièce et l'Électricité). Props : `series`, `color`, `ariaLabel`, `tickSuffix`, `unit`, `decimals`, `tickStep`, `referenceLines`, `kind: "line" | "bar"`. Lignes de référence : `ReferenceLine` en pointillés 5 3, `ifOverflow="hidden"`. **Toute prop ajoutée doit être optionnelle**, avec un rendu identique quand elle est absente.
- **`src/widgets/weather-format.ts`** : `trendArrow`, `trendColorClass`, `conditionLabel`, `forecastDayLabel`, `forecastHourLabel`, `formatSunTime`, `conditionCategory`. C'est la place des nouvelles fonctions pures.
- **`src/pages/AgendaDetail.tsx`** (467 lignes, story 10.2), lu le 2026-11-28 :
  - `Breadcrumb` (34 px, « ‹ Accueil · Agenda »), puis une rangée de contrôle de 52 px (onglets `role="tab"` Jour / Semaine / Mois, `NavButton` ‹ ›, `rangeLabel`, « Aujourd'hui », pastille hors ligne), puis `AgendaBody` ;
  - `DayView` : rangées heure | titre | nom du calendrier ;
  - `WeekView` : **7 rangées** (UX-DR29), avec des puces heure + titre, **sans nom de calendrier** ;
  - `MonthView` : grille 7×6, 2 puces puis « +N », **sans nom**, conformément à la décision du 2026-07-29 ;
  - `calendarName(id)` lit `calendarsConfig()` ; `whenLabel(e)` donne « Journée » ou l'heure.
- **Lecture de l'agenda** : `useCalendarEvents(range)` (AD-17), `groupByDay`, `capEvents` (`src/agenda/`). **Ne pas toucher à la lecture** : seul le rendu change.
- **Tokens** (`src/index.css`) : `--color-t-warm` et `--color-t-cool` (13.2), `--color-tile-fill`, `--color-tile-border`, `--color-card-*`, `--text-title` 16 px. **Pas de token à 20 px** : le titre à 20 px de la maquette passe par une classe littérale `text-[20px]`, ou par un nouveau token `--text-page-title` documenté dans DESIGN.md. Privilégier le token si la classe sert à deux endroits, ce qui est le cas ici.
- **Harnais WebKit** : `vitest.layout.config.ts`, `HomeByDomain.layout.test.tsx` (helpers `KioskFrame`, `settle`, `contentExtent`, `expectFitsHeight`), fuseau épinglé sur le contexte Playwright.

### Pièges identifiés

- **Courbes en différé** : les tests unitaires doivent attendre la fin de « Chargement… » avant de lire le graphe (leçon de la 13.2).
- **Recharts dans jsdom** : il est bouchonné dans les tests de page. `ReferenceDot` doit être ajouté au mock, et rendre son `label` pour que le mot soit vérifiable.
- **Mesure de largeur** : mesurer ce qui est **peint** (`Range`, SVG, pastilles), jamais l'union des boîtes. Une boîte `flex-1` donne toujours la largeur de sa cellule (leçon de la 13.2 : la première mesure était vide et a laissé passer un débordement de 6 px).
- **WebKit ne remonte pas les débordements dans `scrollHeight`** (TD-9) : mesurer par rectangles.
- **Classes dynamiques** : uniquement des classes littérales, ou des tables.
- **Vue Semaine en colonnes (si D1 = 2)** : UX-DR29 l'avait mesurée et écartée, parce qu'une colonne de 134 px tronque tout. Le test WebKit doit alors mesurer les titres tronqués et le débordement vertical d'une journée chargée.
- **Contrôles jamais `disabled`** (précédent de la 6.1 et de la 10.2).

### Conformité architecture

- AD-6 : obsolescence (pastille « Hors ligne », valeur atténuée, jamais d'écran blanc).
- AD-10 : pages de détail, contenu seulement (le sol et la barre appartiennent à `KioskShell`).
- AD-17 : lecture de l'agenda par requête, inchangée.
- UX-DR14 et UX-DR26 : la couleur jamais seule, aucune couleur par calendrier.
- UX-DR29 : selon D1.
- UX-DR37 : une icône toujours avec un libellé.

### Décisions à ratifier par Florian (avant dev-story)

**D1 — Vue Semaine de l'Agenda.** La maquette montre **7 colonnes**. UX-DR29, mesurée et non amendée par la SCP, impose **7 rangées**, parce qu'une colonne de 134 px tronque tout. La vue actuelle est en rangées.
1. *(recommandé)* **Garder les 7 rangées** et habiller les événements selon la maquette (nom du calendrier au-dessus, journée entière plus claire). La règle mesurée est respectée, et chaque événement a la place de porter son nom.
2. Passer aux 7 colonnes de la maquette, amender UX-DR29, et mesurer la troncature.

**D2 — Nom du calendrier en vue Mois.** L'AC dit « sur chaque événement ». Les cellules de 134×79 px n'ont pas la place, et la décision du 2026-07-29 l'avait retiré du mois.
1. *(recommandé)* **Garder le mois sans nom.** Le nom est présent partout où l'événement est lu en entier (Jour, Semaine). Lire l'AC ainsi.
2. Ajouter un nom abrégé (2 à 3 lettres) dans chaque puce du mois, au prix d'une troncature du titre.

**D3 — Disposition de la Météo.** La maquette donne une colonne gauche large (en-tête « Actuel » enrichi, puis la courbe agrandie) et une colonne droite de 400 px (**7 jours au-dessus**, horaires en dessous). Aujourd'hui, ce sont deux colonnes égales, avec les **horaires au-dessus** (décision du 2026-07-17).
1. *(recommandé)* **Suivre la maquette** : gauche flexible, droite de 400 px, 7 jours en haut. Les barres min→max ont besoin de largeur et se lisent comme une semaine ; la courbe agrandie porte mieux ses marques min et max. **Cela revient sur la décision du 2026-07-17.**
2. Garder deux colonnes égales et les horaires en haut, et n'ajouter que les marques et les barres.

**D4 — Lignes 26° / 20° sur la courbe extérieure.** La maquette n'en a pas. La docstring de `WeatherDetail` dit « no threshold line », alors que le code les trace (écart existant). La 13.2 a noté que `/meteo` les gardait.
1. *(recommandé)* **Les retirer** : avec les marques min et max, deux lignes rouge et bleu de plus encombrent une courbe extérieure qui n'a pas de référence de confort. `TEMP_REFERENCE_LINES` n'a alors plus d'usage : supprimer la constante et `TEMPERATURE_THRESHOLD_C` / `TEMPERATURE_COLD_C` si plus rien ne les lit.
2. Les garder et corriger la docstring.

### Project Structure Notes

- Nouveaux fichiers :
  - `src/ui/PageHeader.tsx` (+ test) ;
  - `src/test/kiosk-frame.tsx` (ou un module partagé équivalent pour le harnais WebKit, à aligner sur l'existant : vérifier qu'il n'y a pas déjà un dossier de helpers de test) ;
  - `src/pages/WeatherDetail.layout.test.tsx` et `src/pages/AgendaDetail.layout.test.tsx` (le motif `*.layout.test.tsx` est déjà inclus par `vitest.layout.config.ts`).
- Aucune nouvelle dépendance (`ReferenceDot` fait partie de Recharts).

### Ce qui reste en place (ne pas casser)

- La lecture des événements de l'agenda (`useCalendarEvents`, `groupByDay`, `capEvents`), sans changement.
- `SensorHistoryChart` pour la page Pièce (référence de la pièce, 13.2) et pour l'Électricité (barres colorées) : rendu identique sans les nouvelles props.
- La barre supérieure et ses puces, qui appartiennent à `KioskShell`.
- La remise à aujourd'hui de l'Agenda à chaque visite (AD-1 / AD-3).

### Intelligence des stories précédentes

- **13.2** : une mesure de largeur qui renvoie toujours la même valeur est une mesure vide. La mesure de ce qui est peint a trouvé un débordement réel. Une mutation qui ne mord pas doit être expliquée, pas cachée.
- **13.1** : le harnais WebKit et `KioskFrame` existent ; la revue a montré que le contenu maximal doit couvrir **tous** les états, pas seulement le plus large en apparence.
- **10.2** : la vue Semaine en rangées et le mois strict sont des décisions mesurées. « Aujourd'hui » n'est jamais `disabled`. Le fuseau de la suite est épinglé (incident des 8 déploiements en échec).
- **6.2** : `useWeather` peut lever une erreur ; l'`ErrorBoundary` dégrade la tuile au lieu de vider la page.

### Git (5 derniers commits)

- `530326f` feat(home) : ambiance à tendance (13.2).
- `678fdca` fix(home) : corrections de la revue 13.1.
- `558aa62` feat(home) : accueil par domaine (13.1), harnais WebKit.
- `24c8c41`, `4dcf313` : documents (story 13.1, SCP).

### References

- [Source: _bmad-output/planning-artifacts/epics.md — Story 13.6, UX-DR14, UX-DR26, UX-DR29, UX-DR37]
- [Source: _bmad-output/planning-artifacts/sprint-change-proposal-2026-11-27.md — § Agenda (« reprend la grammaire v3 dans 13.6 »), séquence 13.6]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-details-meteo-elec-agenda.html — Météo (l. 163-201 ; `.fc`, `.rng` l. 111-113), Agenda (l. 245-264 ; `.ev`, `.day` l. 114-120)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/UX-DELTA-ACCUEIL-B.md — l. 10]
- [Source: _bmad-output/implementation-artifacts/13-2-ambiance-a-tendance.md — tokens t-warm/t-cool, mesure du peint]
- [Source: src/pages/WeatherDetail.tsx, src/pages/AgendaDetail.tsx, src/widgets/SensorHistoryChart.tsx, src/widgets/weather-format.ts, src/widgets/AgendaIcons.tsx, src/pages/HomeByDomain.layout.test.tsx, src/config.ts]
- [Source: TECH_DEBT.md — TD-9]

## Dev Agent Record

### Agent Model Used

claude-opus-5-5 (Claude Code, dev-story, 2026-11-28)

### Debug Log References

- **Tests existants (T0.3)** : aucune assertion modifiée. Seuls les mocks Recharts ont reçu
  `ReferenceDot` (5 fichiers : `null` dans Pièce, Climat, Électricité ; rendu avec son `label`
  dans `WeatherDetail.test` et `SensorHistoryChart.test`), et le mock `ReferenceLine` de
  `WeatherDetail.test` rend un marqueur pour vérifier D4. Les titres « Prévisions 7 jours » /
  « Prévisions horaires » et la rangée `h-[52px]` contenant les onglets sont conservés : les
  tests de la 6.2 et de la 10.2 passent tels quels.
- **Défauts réels trouvés par le harnais WebKit**, corrigés :
  - étiquette « max » coupée de 19 px au bord droit (max au dernier point, cas de l'après-midi) →
    marge droite de 30 px quand les marques sont présentes ;
  - « pluie 100 % » sur deux lignes dans la colonne de 64 px → 76 px + `whitespace-nowrap`.
- **Défauts du mesureur, corrigés** (leçon de la 13.2) :
  - `expectStageFits` mesurait la boîte de la scène elle-même (toujours 748) ;
  - les marges des boîtes `flex-1` valaient toujours 0 px → marges consignées sur le **peint** ;
  - le `Range` d'un texte `truncate` rend sa largeur non tronquée → découpé à la boîte qui
    porte l'ellipse, et seulement celle-là (un texte coupé sans ellipse reste compté) ;
  - les cellules horaires n'étaient mesurées par aucun sélecteur → la carte entière est mesurée.
- **Vite** : au premier lancement, Recharts découvert en cours de route provoquait une
  ré-optimisation et deux copies de React (`dispatcher.useContext` null) → `optimizeDeps.include`
  dans `vitest.layout.config.ts` (sinon chaque runner CI neuf échouerait).
- **Mutations** (code restauré et vérifié avec `cmp` après chacune) :
  - M1 échelle par jour au lieu de la semaine → 2 tests rouges (`weather-format`, `WeatherDetail`) ;
  - M2 onglets à 140 px → l'en-tête déborde de 52 px, 6 tests WebKit rouges ;
  - M3 plafond de la semaine à 5 → test unitaire « 3 cartes au plus » rouge (le test WebKit tombe
    sur sa précondition « +2 ») ; M3b cartes à 150 px → plancher de lisibilité de 160 px rouge ;
  - M4 marge droite revenue à 8 px → étiquette « max » coupée, 2 tests rouges ;
  - M5 retrait de `whitespace-nowrap` seul → **ne mord pas** : à 76 px le texte tient sans lui. La
    régression d'origine (64 px) a été vue rouge avant la correction.
- `typecheck` ne couvre pas les fichiers de test (`tsconfig.app.json` les exclut, écart antérieur à
  la story) : vérification ponctuelle avec un tsconfig temporaire hors dépôt sur les 10 fichiers
  de test touchés et `src/test` → 0 erreur.

### Completion Notes List

- Analyse de contexte complète (create-story du 2026-11-28). D1 à D4 ratifiés par Florian le
  2026-11-28 : D1 1 (semaine en 7 rangées), D2 1 (mois sans nom), D3 1 (disposition de la
  maquette, 7 jours au-dessus des horaires), D4 1 (lignes 26° / 20° retirées).
- **AC 1** : `src/ui/PageHeader.tsx` partagé (rangée de 52 px, `h1` en `text-page-title` 20 px,
  nouveau token documenté dans DESIGN.md), utilisé par /meteo et /agenda.
- **AC 2** : `seriesExtremes` + `extremeLabel` (purs, testés) ; `SensorHistoryChart` reçoit
  `extremes` (optionnel, rendu identique sans) → deux `ReferenceDot` `t-cool` / `t-warm` avec
  « min x.x° » / « max x.x° ».
- **AC 3** : `weekRangeBars` (pur, testé : échelle commune, jour sans paire lisible, semaine
  plate, valeurs non finies, paire inversée) ; 7 jours en rangées avec barre en dégradé.
- **AC 4 / D3 / D4** : grille `minmax(0,1fr) 400px`, 7 jours au-dessus des horaires, cartes
  `SectionCard` (emplacement `right` optionnel ajouté), aucune ligne de référence ;
  `TEMP_REFERENCE_LINES`, `TEMPERATURE_THRESHOLD_C` et `TEMPERATURE_COLD_C` supprimées (plus
  aucun lecteur). Toutes les fonctions de la 6.2 conservées.
- **AC 5 / AC 6 / D1 / D2** : `EventCard` (nom du calendrier en capitales, heure ou « Journée »,
  titre ; fond plus clair pour la journée entière) en vues Jour et Semaine ; mois inchangé. Les
  contrôles tiennent dans l'en-tête (117 px de jeu mesurés), la rangée de 52 px séparée est
  supprimée.
- **Décision dérivée, validée par Florian le 2026-11-28** : la vue Semaine montre au plus **3 cartes par jour,
  puis « +N »** (`WEEK_CHIP_CAP`). Avant, les puces passaient à la ligne et la 2ᵉ ligne était
  rognée sans le dire ; avec des cartes à deux lignes, un rendez-vous aurait disparu de la
  semaine en silence. Réversible en une constante.
- **Décision dérivée** : hors ligne, le tampon « Hors ligne · HH:MM » prend une ligne à lui sous
  l'en-tête (mesuré : il demande 122 px, l'en-tête en a 117).
- **AC 7 / AC 8** : `WeatherDetail.layout.test.tsx` (2 tests) et `AgendaDetail.layout.test.tsx`
  (6 tests : 3 vues × en ligne / hors ligne) sur le harnais partagé `src/test/kiosk-frame.tsx` +
  `src/test/kiosk-measure.ts`. Marges consignées dans TD-9. Point serré : la cellule de mois la
  plus dense n'a que **1,5 px** de marge sous macOS ; le runner CI (Linux, sans SF Pro) peut
  différer.
- **AC 9 non faite** : la preuve sur l'iPad reste due (Florian), pour /meteo et les trois vues
  de /agenda.

### File List

- `src/ui/PageHeader.tsx` (nouveau), `src/ui/PageHeader.test.tsx` (nouveau)
- `src/ui/SectionCard.tsx` (emplacement `right` optionnel)
- `src/index.css` (token `--text-page-title`)
- `src/widgets/weather-format.ts`, `src/widgets/weather-format.test.ts`
- `src/widgets/SensorHistoryChart.tsx`, `src/widgets/SensorHistoryChart.test.tsx`
- `src/widgets/room-trend.ts` (commentaire)
- `src/config.ts` (constantes 26° / 20° supprimées)
- `src/pages/WeatherDetail.tsx`, `src/pages/WeatherDetail.test.tsx`
- `src/pages/AgendaDetail.tsx`, `src/pages/AgendaDetail.test.tsx`
- `src/pages/RoomDetail.test.tsx`, `src/pages/ClimateDetail.test.tsx`,
  `src/pages/ElectricityDetail.test.tsx` (mock `ReferenceDot`)
- `src/test/kiosk-frame.tsx` (nouveau), `src/test/kiosk-measure.ts` (nouveau)
- `src/pages/HomeByDomain.layout.test.tsx` (harnais partagé, comportement inchangé)
- `src/pages/WeatherDetail.layout.test.tsx` (nouveau), `src/pages/AgendaDetail.layout.test.tsx`
  (nouveau)
- `vitest.layout.config.ts` (`optimizeDeps.include: ["recharts"]`)
- `TECH_DEBT.md` (TD-9),
  `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`, ce fichier

## Change Log

- 2026-11-28 — Story créée (create-story) : 13-6 de backlog à ready-for-dev. Décisions D1 (semaine en rangées ou en colonnes), D2 (nom en vue mois), D3 (disposition Météo), D4 (lignes 26°/20°) à ratifier.
- 2026-11-28 — D1 à D4 ratifiés (1, 1, 1, 1). Implémentation (dev-story) : en-tête partagé,
  marques min / max, barres min→max, disposition D3, lignes 26° / 20° retirées, `EventCard`,
  semaine plafonnée à 3 cartes + « +N », harnais WebKit étendu à /meteo et /agenda. Statut
  review ; preuve iPad (AC 9) due.
- 2026-11-28 — Plafond de la semaine (3 cartes + « +N ») validé par Florian.
