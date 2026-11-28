---
baseline_commit: 678fdcad5cdb34520333f563dd3e3dc22150aa48
---

# Story 13.2: Ambiance à tendance

Status: review

<!-- Contextualisée le 2026-11-28 (create-story), après la story 13.1 (done,
     678fdca). Trois décisions à ratifier par Florian AVANT dev-story (§ Décisions),
     et une vérification HA (Task 0). -->

## Story

As a Florian,
I want voir si une chambre chauffe ou se refroidit, et si l'air se charge,
so that j'agis avant que ce soit inconfortable.

## Contexte & valeur

La 13.1 a posé les lignes de pièce (`RoomRow`) dans la carte « Ambiance » avec les **valeurs actuelles seulement** : température neutre, CO₂ coloré par ses seuils, humidité, dB du Salon. Une valeur seule ne dit pas l'essentiel : « 23,6° », c'est trop chaud ? Ça monte ? La 13.2 donne à chaque ligne sa **référence** et sa **tendance** (UX-DR34, FR-H1) :

- la **couleur de la température** dit l'écart à une référence : la **consigne de la clim** pour les chambres de l'étage, un **objectif fixe de 20°** pour le Salon (pas de clim au RDC) ;
- un **texte** porte cet écart, parce que la couleur n'est jamais seule (UX-DR14) : « +1.6° / clim », « +1.4° / obj. 20° », « ≈ consigne » ;
- une **flèche ↑ → ↓** dit si la température bouge sur la dernière heure (±0,3°) ;
- le **CO₂** passe en **pastille** colorée (seuils 1000/2000 existants) avec sa propre flèche (±100 ppm sur 1 h).

Maquette de référence : `mock-accueil-v3-et-details.html`, colonne gauche (lignes Parents, Gaspard, Nathan, Salon). Elle a été validée par Florian le 2026-11-26.

**Hors périmètre :**
- la page Pièce enrichie (courbes avec ligne de consigne, appareils) relève des stories 5.1 et 5.2 (backlog). La seule exception est la ligne des 26°, voir D2 ;
- les tuiles de résumé Lumières et Volets (13.4, 13.5) ;
- la colonne centrale (13.3).

## Acceptance Criteria

1. **Référence par étage.** Pour une pièce de l'étage (`Room.floor === "etage1"` : Parents, Gaspard, Nathan), la référence est la **consigne de la clim** (`attributes.temperature` de l'entité `climate()`). Pour le Salon (`floor === "rdc"`), c'est la nouvelle constante **`SALON_TARGET_C = 20`** de `src/config.ts`. Aucun `entity_id` hors de `src/entities/` (AD-7).

2. **Couleur selon l'écart** (UX-DR34). L'écart vaut `température − référence` :
   - de −0,5° à +0,5° inclus : neutre (`text-text`) ;
   - au-dessus de +0,5° et jusqu'à +2° inclus : `t-warm` ;
   - au-dessus de +2° : `security-alert` (« t-hot ») ;
   - en dessous de −0,5° : `t-cool`.

   Les bornes sont fixées par des tests unitaires.

3. **Écart en texte**, sous la température (ou à la place définie par D1). Il est formaté avec un signe et une décimale :
   - « +1.6° / clim » pour l'étage ;
   - « +1.4° / obj. 20° » pour le Salon ;
   - dans la bande neutre, « ≈ consigne » pour l'étage et « ≈ obj. 20° » pour le Salon.

   Le texte prend la même couleur que la température. La couleur n'est jamais seule (UX-DR14).

4. **Pas de référence, pas d'écart.** Si la consigne de la clim n'est pas numérique (clim arrêtée sans consigne, `dry` ou `fan_only`, entité absente ou périmée), la température reste neutre. Le texte dit pourquoi, en mots (libellé selon la Task 0 et D3 ; défaut proposé : « clim arrêtée » ou « pas de consigne »). Jamais une couleur calculée sur une référence inconnue.

5. **Tokens.** `--color-t-warm: #ff9a62` et `--color-t-cool: #9db7ff` sont ajoutés à `src/index.css` (`@theme`), alignés sur `DESIGN.md`, qui les porte déjà depuis la SCP du 2026-11-27. Pas de token `t-hot` : on utilise `security-alert`. Ils servent uniquement à une valeur de capteur comparée à sa référence, jamais d'accent de domaine (DESIGN.md, Do/Don't).

6. **Flèche de température.** Elle est calculée sur la dernière heure à partir de l'historique HA (`useHistory`, voir Dev Notes) :
   - `actuelle − valeur d'il y a 1 h` ≥ +0,3° → ↑ ;
   - ≤ −0,3° → ↓ ;
   - sinon → ;
   - sans historique exploitable : pas de flèche, mais la place est réservée pour éviter un saut de mise en page.

   La flèche a un **nom accessible** (« en hausse », « stable », « en baisse ») : la direction ne doit pas dépendre du seul glyphe.

7. **Pastille CO₂ avec flèche.** Le CO₂ passe en pastille bordée colorée (ok, warn ou alert, avec les classes existantes de `co2ColorClass`, plus une bordure et un fond dérivés). Elle porte sa flèche, avec le même calcul et un seuil de ±100 ppm sur 1 h.

8. **Hors ligne** (AD-6, suite de la décision F2 de la 13.1). Quand la ligne est hors ligne :
   - toutes les valeurs restent visibles, atténuées ;
   - la température **perd sa couleur d'écart** et la pastille CO₂ **perd sa couleur**, parce qu'une couleur périmée induirait en erreur ;
   - les **flèches sont masquées**, parce qu'une tendance calculée sur des données figées ment. Leur place reste réservée ;
   - le texte d'écart est masqué ou remplacé par le tampon compact (selon D1) ;
   - le tampon compact « HH:MM » / « — » de la 13.1 reste.

   Les squelettes avant la première donnée sont inchangés.

9. **Hauteur et largeur gardées.** Le test WebKit (`npm run test:layout`) est étendu au **nouveau contenu maximal** :
   - écart le plus long (« +1.4° / obj. 20° » ou plus large, par exemple « −10.5° / obj. 20° ») ;
   - flèches présentes, pastille CO₂ à 4 chiffres ;
   - batteries ;
   - les trois états existants (pièces hors ligne, socket perdue, dB du Salon jamais vu).

   Il passe sans scroll, et les colonnes gardent la marge décidée par D1. Les marges mesurées sont consignées dans TD-9.

10. **Ligne des 26° de la page Pièce** : selon D2.

11. **Non-régressions.** La ligne reste **un seul bouton** vers `/room/:id`. Les comportements de la 13.1 restent couverts par leurs tests :
    - hors ligne si une mesure affichée est périmée ;
    - tampon daté sur la mesure périmée la plus ancienne ;
    - batterie des chambres ;
    - dB du Salon ;
    - glyphe lit / canapé.

12. **Preuve iPad** (WebKit) consignée : une ligne de chaque couleur si possible, ou au minimum l'état réel du jour, plus une capture hors ligne.

## Tasks / Subtasks

- [ ] **Task 0 — Vérifications HA et ratification (hors repo, AVANT le code) (AC : 1, 4)**
  - [x] 0.1 Florian ratifie D1, D2 et D3 (§ Décisions) — 2026-11-28.
  - [ ] 0.2 *(non bloquant depuis D3)* Dans HA (Outils de développement → États), relever `attributes.temperature` de `climate.climatiseur_etage_room_temperature` **clim arrêtée**, puis en `cool`, `heat`, `dry` et `fan_only`. Consigner les valeurs dans le Debug Log. Elles fixent la règle de l'AC 4 : si la consigne reste lisible clim arrêtée, elle sert de référence (comme dans la maquette, « Étage · arrêt » avec 22°) ; sinon, texte de l'AC 4.
  - [ ] 0.3 Vérifier que l'historique 1 h des capteurs Netatmo de température et de CO₂ remonte bien (un point toutes les ~10 min). Le Debug Log doit noter combien de points arrivent sur une heure.

- [x] **Task 1 — Logique pure de référence, d'écart et de tendance (AC : 1, 2, 3, 4, 6, 7)**
  - [x] 1.1 Nouveau module `src/widgets/room-trend.ts` (à côté de `room-sensor-format.ts`), **sans React**, avec :
    - `gapLevel(gap) → "neutral" | "warm" | "hot" | "cool"` ;
    - `gapClass(level)` : classes littérales `text-text` / `text-t-warm` / `text-security-alert` / `text-t-cool` ;
    - `formatGap(gap, ref: "clim" | "salon")` ;
    - `trendOf(history, current, threshold) → "up" | "flat" | "down" | null`.
  - [x] 1.2 Tests unitaires `room-trend.test.ts` :
    - les bornes exactes (±0,5 inclus neutre, +2 inclus warm, +2,05 hot, −0,55 cool) ;
    - le signe et la décimale (« +1.6° », « −1.6° » avec un vrai signe moins ou un trait d'union, voir Dev Notes) ;
    - « ≈ consigne » et « ≈ obj. 20° » ;
    - pour la tendance : ±0,3 et ±100 aux bornes, historique vide → `null`, valeurs non numériques ignorées.
  - [x] 1.3 `SALON_TARGET_C = 20` dans `src/config.ts`, avec une docstring qui renvoie à UX-DR34.

- [x] **Task 2 — Référence par pièce (AC : 1, 4)**
  - [x] 2.1 Dans `RoomRow`, lire `getRoom(room).floor`. `etage1` → consigne de la clim ; `rdc` → `SALON_TARGET_C`. `Room.floor` redevient du code **vivant** : retirer `Room.floor` de l'entrée « code mort » de `deferred-work.md`, mais pas `FLOOR_ORDER`, `FLOOR_LABEL` ni `roomsOnFloor`.
  - [x] 2.2 Consigne : lire l'entité climat **une seule fois** pour les 3 chambres. Options : passer la consigne en prop depuis `HomeByDomain`, ou ajouter un petit hook `useClimateSetpoint()` qui lit `useEntity(climate().entityId)` et applique `parseTemp(attributes.temperature)`. **Ne pas** appeler `useClimate` : il monte des contrôles optimistes et des services inutiles ici. La consigne est périmée si l'entité est périmée (`isStale` de `src/hakit/stale.ts`) : on la traite alors comme « pas de référence » (AC 4).

- [x] **Task 3 — Historique 1 h et flèches (AC : 6, 7, 8)**
  - [x] 3.1 Dans `RoomRow` : `useHistory(tempId, { hoursToShow: 1 })` et `useHistory(co2Id, { hoursToShow: 1 })`, appelés sans condition. La valeur d'il y a 1 h est le **premier point** de `entityHistory` (`s`, horodaté par `lc ?? lu`, en secondes). Voir Dev Notes.
  - [x] 3.2 Flèche : un glyphe de largeur fixe (`w-4` ou `w-[18px]`, centré), avec `aria-label` (ou texte sr-only) « en hausse », « stable » ou « en baisse ». La couleur suit la température ou la pastille ; `→` reste muted, comme dans la maquette.
  - [x] 3.3 Hors ligne ou historique vide : la place est réservée mais la flèche est invisible (`invisible` / `aria-hidden`), pour qu'il n'y ait pas de saut.

- [x] **Task 4 — Mise en page de la ligne selon D1 (AC : 2, 3, 7, 8, 9)**
  - [x] 4.1 Implémenter la variante ratifiée en D1, avec des **classes Tailwind littérales** uniquement (pas d'interpolation de nom de classe : table de correspondance, comme `CO2_TEXT_CLASS`).
  - [x] 4.2 Pastille CO₂ : `rounded-full border px-2` avec une bordure et un fond dérivés du niveau. Ajouter `co2PillClass(level)` dans `room-sensor-format.ts`, sur le modèle de `co2ColorClass` : une seule source de seuils, avec des classes littérales. Hors ligne : `border-stale text-stale-text`, sans fond coloré.
  - [x] 4.3 Mettre à jour la docstring de `RoomRow` : « neutral colour — 13.2's » devient la description de la référence et de la tendance.

- [x] **Task 5 — Tokens (AC : 5)**
  - [x] 5.1 `src/index.css` : `--color-t-warm: #ff9a62;` et `--color-t-cool: #9db7ff;` dans `@theme`, avec un commentaire « échelle de valeur de capteur vs référence, pas un accent de domaine (DESIGN.md) ».
  - [x] 5.2 Vérifier le contraste sur `bg-tile-fill` (AA pour un texte de 11 à 12 px). Consigner le ratio dans le Debug Log. `#9db7ff` et `#ff9a62` sur un fond sombre doivent passer ; mesurer pour le prouver.

- [x] **Task 6 — Page Pièce : ligne des 26° selon D2 (AC : 10)**

- [x] **Task 7 — Tests unitaires de la ligne (AC : 1 à 4, 6 à 8, 11)**
  - [x] 7.1 Le mock de `RoomRow.test.tsx` gagne `useHistory` (un état mutable par entité : liste de `{ s, lu }`) et l'entité `climate.*` (consigne mutable, `unavailable`).
  - [x] 7.2 Cas à couvrir :
    - chambre à +1,6° → classe `text-t-warm` et « +1.6° / clim » ;
    - +2,4° → `text-security-alert` ;
    - −1,6° → `text-t-cool` ;
    - +0,3° → neutre et « ≈ consigne » ;
    - Salon à 21,4° → « +1.4° / obj. 20° », sans lien avec la consigne de la clim (consigne différente dans le mock) ;
    - consigne absente → neutre et texte de l'AC 4 ;
    - flèche ↑ / → / ↓ avec leur nom accessible ;
    - CO₂ +150 ppm/h → ↑ dans la pastille ;
    - historique vide → aucune flèche visible ;
    - hors ligne → aucune couleur d'écart, pastille sans couleur, flèches invisibles ;
    - un seul bouton.
  - [x] 7.3 Garder **tous** les tests existants de `RoomRow.test.tsx`. N'adapter que les sélecteurs, jamais une assertion de comportement (T0.3). Le test « keeps the temperature neutral — the gap colour is 13.2's » est **remplacé** par les tests de couleur d'écart : ce n'est pas une corruption, l'AC change. Le dire dans le Debug Log.
  - [x] 7.4 **Mocks à compléter ailleurs.** `src/App.test.tsx`, `src/App.topbar.test.tsx`, `src/pages/Home.test.tsx` et `src/pages/HomeByDomain.test.tsx` rendent `RoomRow`, mais leur mock de `@hakit/core` n'a **pas** de `useHistory` (vérifié le 2026-11-28). Ajouter `useHistory: () => ({ entityHistory: [], coordinates: [], timeline: [], loading: false })`, sinon ils plantent à l'import. Si D2 est retenue (option 1), faire de même pour les tests de `RoomDetail` (leur mock a déjà `useHistory` ; vérifier les lignes de référence attendues).
  - [x] 7.5 Pour chaque nouveau comportement, vérifier que le test échoue sur l'ancien code (pratique de la 13.1 : remettre le composant de HEAD, constater le rouge, restaurer et vérifier avec `cmp`).

- [x] **Task 8 — Test de hauteur et de largeur WebKit (AC : 9)**
  - [x] 8.1 Dans `HomeByDomain.layout.test.tsx` :
    - le mock `useHistory` renvoie un historique qui produit des **flèches** (aujourd'hui `entityHistory: []`) ;
    - le mock climat porte une consigne qui donne l'**écart le plus long** (au moins « −10.5° / clim ») ;
    - le Salon donne « +x.x° / obj. 20° ».
  - [x] 8.2 Adapter `expectRoomRowsFitWidth` à la nouvelle structure de ligne : aujourd'hui, elle suppose `row.children[1] = [values, stamp]`. Mesurer **chaque ligne de texte** : pas de débordement à droite, pas de chevauchement entre valeurs, écart et tampon.
  - [x] 8.3 Consigner les marges (hauteur des 2 colonnes, largeur de chaque ligne dans les 3 états) dans TD-9. Si la 5ᵉ ligne de pièce ne tient plus (D1), mettre à jour l'AC 9 de la 13.1 et le dire.
  - [x] 8.4 Mutations : retirer la flèche réservée (saut), forcer l'écart le plus long sans `whitespace-nowrap`, remettre la couleur hors ligne. Chaque mutation doit faire échouer un test.

- [x] **Task 9 — Docs (AC : 5, 9)**
  - [x] 9.1 TD-9 : nouvelles marges.
  - [x] 9.2 `deferred-work.md` : `Room.floor` sort de l'entrée « code mort » (Task 2.1).
  - [x] 9.3 DESIGN.md porte déjà les tokens et le composant « Room row ». Ne le toucher que si D1 change la description du composant.

- [x] **Task 10 — Validation**
  - [x] 10.1 `npm run typecheck`, `npm run lint`, `npx prettier --check`, `npm test`, `npm run test:layout`, `VITE_HA_TOKEN= npm run build` : codes de sortie à 0, consignés.
  - [x] 10.2 Preuve iPad (AC 12), consignée dans le Debug Log.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

- `src/widgets/RoomRow.tsx` : la ligne de la 13.1 (voir état ci-dessous).
- `src/widgets/room-sensor-format.ts` :
  - `formatSensorValue(state, decimals)` renvoie « — » pour une valeur non numérique ;
  - `co2Level` est privé ; `co2ColorClass` et `co2Color` en dérivent avec des tables de classes littérales.

  Ajouter `co2PillClass` **ici**, avec la même source de seuils.
- `src/config.ts` : `CO2_WARN_PPM` = 1000 et `CO2_ALERT_PPM` = 2000. `TEMPERATURE_THRESHOLD_C` = 26 et `TEMPERATURE_COLD_C` = 20 servent aux lignes des courbes (voir D2). `TEMP_REFERENCE_LINES` est **partagé avec `/meteo`** (température extérieure) : ne pas le modifier pour la page Pièce, en créer un propre si D2 l'exige.
- `src/widgets/climate-status.ts` : `parseTemp(v)` renvoie `number | null`. À réutiliser pour la consigne.
- `src/entities` : `climate()` renvoie l'`EntityEntry` de la clim ou `undefined` ; `getRoom(id).floor` et `.kind` existent.
- `src/hakit/useEntityValue.ts` : la valeur, `isStale`, `loading` et `since` d'une entité. `src/hakit/stale.ts` : `isStale(state, connected)`.
- `src/ui/OfflinePill.tsx` : sa variante `compact` est le tampon de la 13.1. Sans heure, il affiche « — » (décision D1 de la revue 13.1).
- `useHistory` vient de `@hakit/core` 6.0.2 (`node_modules/@hakit/core/dist/types/hooks/useHistory/index.d.ts`) :
  - options : `hoursToShow` (entier, 24 par défaut), `minimalResponse` (true par défaut), `significantChangesOnly` et `disable` ;
  - retour : `{ entityHistory: { s: string; lu: number; lc?: number }[], loading, … }`, avec des horodatages **en secondes**.
  - Le modèle de lecture est dans `RoomDetail.tsx:136-139` : `.map(h => ({ t: (h.lc ?? h.lu) * 1000, value: Number(h.s) })).filter(Number.isFinite…)`.

### État actuel des fichiers modifiés (lu le 2026-11-28, HEAD 678fdca)

- **`src/widgets/RoomRow.tsx`** :
  - `<button>` `h-16`, en `flex-col` avec `justify-center gap-1 px-3`, sur deux lignes ;
  - ligne 1, `h-8` : icône, nom (`truncate`), `BatteryPill`, puis la température en `text-numeric-lg` (24 px), neutre ;
  - ligne 2, `h-5` : un bloc de valeurs `whitespace-nowrap text-meta text-text-muted` (CO₂ coloré par `co2ColorClass` sauf hors ligne, humidité, dB si `hasNoise`), puis, si hors ligne, le tampon compact `ml-auto shrink-0 pl-2` ;
  - logique hors ligne : `shown` (avec le dB seulement si `hasNoise`), `staleOnes`, `offline = !loading && staleOnes.length > 0`. `staleSince` est l'heure la plus ancienne des mesures périmées.

  **À préserver** : un seul bouton, les squelettes, la logique hors ligne et de tampon, la batterie, le dB, le glyphe, les hauteurs fixes (pas de saut entre chargement, direct et hors ligne).
- **`src/pages/HomeByDomain.layout.test.tsx`** :
  - mock `@hakit/core` mutable (`roomsOnline`, `connection`, `unseen`) ;
  - `useHistory` renvoie `entityHistory: []`, à changer ;
  - le climat est en `cool` avec une consigne de 22 ;
  - les températures des pièces sont toutes à `21.53`. Varier par pièce pour couvrir les quatre couleurs ou l'écart le plus long ;
  - helpers `expectFitsHeight(state)` et `expectRoomRowsFitWidth(state, labels)` ;
  - fuseau `Europe/Paris` épinglé sur le contexte Playwright.
- **`src/widgets/RoomRow.test.tsx`** : mock `@hakit/core` mutable (`connectionStatus`, `tempState`, `co2State`, `humState`, `noiseState`, `humChanged`), 16 tests, **sans** `useHistory` ni climat. À ajouter.
- **`src/index.css`** : `@theme` avec `--color-security-ok/alert`, `--color-accent-*`, `--color-stale`, `--color-stale-text`, `--color-text-muted`, `--text-meta` 12 px, `--text-caption` 11 px. Pas encore de `t-warm` ni de `t-cool`.

### Budget de place (mesuré par la 13.1, test WebKit du 2026-11-28)

- **Largeur intérieure d'une ligne** ≈ 312 (colonne) − 32 (`p-4` de la carte) − 24 (`px-3`) − 2 (bordures) = **~254 px** (DERIVED, à mesurer).
- La ligne 2 du Salon hors ligne n'a que **10,6 px** de marge aujourd'hui (CO₂, humidité, dB et « HH:MM »). **L'écart en texte (~90 px à 11 px pour « +1.4° / obj. 20° ») et la pastille CO₂ (+~18 px de bordure et de padding, +~16 px de flèche) ne tiennent pas sur cette ligne en l'état.** D'où D1.
- **Hauteur** : 113 px de marge dans Ambiance avec 4 lignes de 64 px. Une 5ᵉ ligne tient, une 6ᵉ déborde de 35 px. L'AC 9 de la 13.1 a été amendée (« une 5ᵉ tient »). La 13.4 et la 13.5 ajoutent les tuiles de résumé Lumières et Volets sous l'Ambiance, qui vont consommer cette marge.

### Calcul de la tendance (Task 3)

- `hoursToShow: 1` : HA renvoie l'état **au début** de la fenêtre comme premier point, puis les changements. Valeur d'il y a 1 h = premier point numérique ; valeur actuelle = `useEntityValue(...).value` (pas le dernier point d'historique, qui peut retarder sur le flux live).
- Seuils inclusifs : `Δ ≥ +0,3` → ↑, `Δ ≤ −0,3` → ↓ (CO₂ : ±100). Le test de bornes fige ce choix.
- Pour éviter les arrondis flottants (21,8 − 21,5 = 0,2999…), comparer `Math.round(Δ * 10) / 10` pour la température, ou utiliser un epsilon. Documenter le choix dans un test.
- 4 pièces × 2 souscriptions = **8 flux d'historique** sur l'accueil. `RoomSensorCard` en ouvrait 4 (24 h) avant la 13.1. Coût acceptable : la fenêtre de 1 h est petite. Ne pas ouvrir d'historique pour l'humidité ni le dB.

### Signe et format

- L'app affiche les températures avec un **point** (`toFixed`, « 21.5 °C »). La maquette écrit « 22,2° ». **Rester cohérent avec l'app** (point) : le passage à la virgule serait un changement transverse distinct (Rule 6). Signaler l'écart dans les Completion Notes.
- Signe : « + » pour un écart positif, et pour le négatif le vrai signe moins « − » (U+2212), comme dans la maquette (« −1,6° »). `toFixed` produit un trait d'union : remplacer explicitement, et le tester.

### Pièges identifiés

- **WebKit ne remonte pas les débordements dans `scrollHeight`** (TD-9) : mesurer par rectangles, comme le test existant.
- **Texte qui passe à la ligne dans une boîte de hauteur fixe** : invisible pour les rectangles d'éléments (point différé de la 13.1). `whitespace-nowrap` sur chaque ligne de valeurs. Si D1 ajoute une ligne, la garder en `nowrap` et en hauteur fixe.
- **`<button>` en flex** : WebKit n'étire pas un enfant flex d'un `<button>`. D'où `w-full` sur chaque ligne (commentaire de `RoomRow`). Si la variante D1 passe en `grid`, le vérifier dans le test WebKit.
- **Classes dynamiques** : Tailwind v4 ne voit que les classes littérales. Utiliser des tables (`Record<Level, string>`), jamais `` `text-${x}` ``.
- **Couleur hors ligne** : une seule classe de couleur par état. Ne jamais empiler `text-t-warm` et `text-stale-text` : c'est la leçon de cascade de la story 1.2, rappelée dans `RoomRow`.
- **Nom de la mesure « unknown »** : une pièce sans sonomètre lit le sentinelle `"unknown"`, toujours périmé. Ne pas ouvrir d'historique dessus.

### Conformité architecture

- AD-3 / AD-6 : état live par `useEntityValue`, obsolescence par entité, jamais d'écran vide.
- AD-7 : identifiants dans `src/entities/` seulement, avec `climate()` et `roomSensors()`.
- UX-DR14 : la couleur n'est jamais seule (texte d'écart, nom accessible des flèches).
- UX-DR25 : l'accueil tient en 1024×748 sans scroll, gardé par `test:layout`.
- UX-DR34 : composant ligne de pièce.

### Décisions ratifiées par Florian le 2026-11-28

> **D1 = option 1** (ligne sur 3 niveaux, comme la maquette ; la 5ᵉ ligne de pièce peut ne plus tenir).
> **D2 = option 1** (la courbe de la page Pièce trace la référence de la pièce au lieu de 26°/20°).
> **D3 = « clim arrêtée »** : clim en `off` → température neutre, texte « clim arrêtée », même si une
> consigne reste lisible (la Task 0.2 n'est donc plus bloquante). Cas résiduels (clim en marche sans
> consigne numérique : `dry`/`fan_only` ; entité absente ou périmée) → neutre, « pas de consigne »
> (ASSUMPTION du dev, à confirmer par Florian en revue).

Options telles que présentées :

**D1 — Mise en page de la ligne** (place, voir Budget). Options :

1. **Suivre la maquette : ligne sur 3 niveaux (~74 px)** *(recommandé)*.
   - À gauche : nom (avec batterie), puis la pastille CO₂ et sa flèche, puis l'humidité et le dB.
   - À droite : la température (24 px) et sa flèche, puis l'écart en texte.
   - Hors ligne : le tampon compact remplace l'écart en texte.
   - Coût : 4 × ~10 px = ~40 px de hauteur. La marge d'Ambiance passe d'environ 113 à environ 73 px. **La 5ᵉ ligne de pièce de l'AC 9 amendée ne tiendra plus** (~74 + 8 px), ce qui est à accepter. Les tuiles de résumé de la 13.4 et de la 13.5 devront tenir dans environ 73 px, ou passer ailleurs.
   - C'est le design validé, et il garde toutes les valeurs.
2. **Garder 64 px et 2 lignes**, en retirant l'humidité et le dB de l'accueil (ils restent sur la page Pièce).
   - Ligne 1 : nom, batterie, puis la température et sa flèche.
   - Ligne 2 : la pastille CO₂ et sa flèche, puis l'écart en texte, ou le tampon hors ligne.
   - La hauteur ne change pas, mais on perd de l'information que la 13.1 venait de garder (décision F2).
3. **Garder 64 px et 2 lignes avec tout**, en compressant : écart court (« +1.4° »), CO₂ sans « ppm ». C'est probablement insuffisant pour le Salon (dB), à mesurer. Le texte court perd « / clim » ou « / obj. 20° », c'est-à-dire la référence. **Déconseillé.**

**D2 — Ligne des 26° de la page Pièce** (AC 10). L'AC d'epics dit que « la ligne de 26° de la courbe du détail est remplacée ». La page Pièce enrichie (ligne de consigne pour l'étage, objectif de 20° pour le Salon) relève de la 5.2, en backlog. Options :

1. *(recommandé)* Faire en 13.2 le minimum cohérent : la courbe de température de la page Pièce trace **la référence de la pièce** (consigne pour l'étage, 20° pour le Salon) au lieu de 26° et 20°. Elle passe par un nouveau `roomReferenceLines(...)`. `/meteo` garde `TEMP_REFERENCE_LINES`. Une couleur sur la page Pièce et une autre sur l'accueil pour la même pièce prêteraient à confusion.
2. Laisser la page Pièce intacte et noter « 26° remplacé » dans la 5.2.

**D3 — Libellé sans référence** (AC 4), à fixer après la Task 0.2 : « clim arrêtée », « pas de consigne » ou rien (neutre seul). Si la consigne reste lisible clim arrêtée, la question ne se pose que pour `dry`, `fan_only` ou une entité absente ou périmée.

### Project Structure Notes

- Nouveau module : `src/widgets/room-trend.ts` (+ `.test.ts`), à côté de `room-sensor-format.ts`, qui suit la même convention de modules de format purs.
- Le hook de consigne, s'il est créé, va dans `src/widgets/` (comme `useClimate.ts`), ou passe en prop depuis `HomeByDomain` : ne pas créer de nouveau dossier.
- Aucune nouvelle dépendance.

### Ce qui reste en place (ne pas casser)

- La structure 2 colonnes de `HomeByDomain` et la table `HOME_COLUMNS`.
- `ClimateTile` (compacte) en tête de la carte Ambiance. La consigne est **lue** par la ligne, jamais modifiée.
- Les 4 tests `test:layout` existants, enrichis et pas affaiblis.
- `/meteo` et ses lignes de référence.

### Intelligence de la story précédente (13.1)

- Le tracer bullet a montré que **la largeur compte autant que la hauteur** : la marge du Salon est passée de 0 à 10,6 px avec `whitespace-nowrap` et `gap-2`. Tout ajout sur la ligne 2 doit être mesuré.
- **Les mutations sont la preuve** : un contrôle qui ne mord pas sur une mutation ne compte pas. Exemples en 13.1 : la pastille longue passait au vert avant l'ajout du contrôle de chevauchement ; le fuseau horaire passait sur le Mac en heure de Paris.
- La revue de la 13.1 a ajouté trois états au test de hauteur. Les garder et les enrichir.
- Pas de valeur colorée hors ligne (décision F2). Même règle pour l'écart et les flèches.
- **Leçon de la preuve iPad** : WebKit desktop sans SF Pro n'est pas iPadOS 16.6. La preuve iPad reste due à chaque changement de gabarit.

### Git (5 derniers commits)

- `678fdca` fix(home) : corrections de la revue 13.1. Heure du tampon, dB dans la garde, test WebKit à 3 états, fuseau épinglé.
- `558aa62` feat(home) : accueil par domaine (13.1). `RoomRow`, `HomeByDomain`, `home-columns`, harnais `vitest.layout.config.ts`.
- `24c8c41`, `4dcf313`, `43b89b7` : documents (story 13.1, SCP, UX).

Conventions : Conventional Commits avec un corps « pourquoi + quoi », un commit par intention, commit et push seulement sur demande.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — Epic 13 / Story 13.2, FR-H1, UX-DR14, UX-DR25, UX-DR34]
- [Source: _bmad-output/planning-artifacts/sprint-change-proposal-2026-11-27.md — § 2-3 (ambiance à tendance, Salon 20°), UX-DR34, tokens t-warm/t-cool]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/UX-DELTA-ACCUEIL-B.md — décisions 2 et 3, tokens]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-accueil-v3-et-details.html — CSS `.room`, `.tv`, `.arrow`, `.vs`, `.co2` (l. 59-68) ; lignes de pièce (l. 163-166) ; page Pièce (l. 284-290)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md — tokens t-warm/t-cool (l. 30-33), Room row (l. 229), Do/Don't (l. 251)]
- [Source: _bmad-output/implementation-artifacts/13-1-squelette-accueil-par-domaine.md — décision F2, AC 9 amendée, Review Findings]
- [Source: _bmad-output/implementation-artifacts/2-6-climatisation-etage.md — consigne masquée en `off` / `dry` / `fan_only` (AC 58)]
- [Source: TECH_DEBT.md — TD-9 (marges, note d'instrument WebKit)]
- [Source: src/widgets/RoomRow.tsx, src/widgets/room-sensor-format.ts, src/widgets/useClimate.ts, src/widgets/climate-status.ts, src/config.ts, src/pages/RoomDetail.tsx, src/pages/HomeByDomain.layout.test.tsx, src/entities/rooms.ts, src/entities/mapping.ts]
- [Source: node_modules/@hakit/core 6.0.2 — `hooks/useHistory/index.d.ts`, `history.d.ts`]
- [Source: mémoire projet — target-device-and-layout, name-the-instrument-before-claiming-verified]

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), Claude Code, 2026-11-28.

### Debug Log References

- **Task 1 (TDD)** : `room-trend.test.ts` rouge (module absent) puis 24 tests verts. L'écart est
  arrondi à 0,1° **avant** la bande, pour que la couleur suive le texte affiché (« +0.5° » est
  neutre). La tendance arrondit aussi le delta à 0,1 (21,8 − 21,5 = 0,2999… → ↑), et le test le fige.
- **Task 2** : hook `useClimateReading` (lecture du store, pas de souscription en plus), appelé
  par ligne, au lieu d'une prop depuis `HomeByDomain` : la ligne reste testable seule, et
  `useEntity` lit le même store partagé (écart assumé avec la formulation « une seule fois »).
- **Task 4, WebKit** : la grille est posée sur un `<span>` interne, pas sur le `<button>`.
- **Task 6** : les courbes sont chargées en différé (`Suspense`). Les tests attendent la fin de
  « Chargement… » ; avant ça, ils lisaient `[]` et le rouge était faux. Rouge confirmé ensuite :
  `[26, 20]` au lieu de `[20]` / `[22]` / `[]`.
- **Task 7.3** : le test 13.1 « keeps the temperature neutral — the gap colour is 13.2's » est
  **remplacé** par les tests de couleur d'écart, parce que l'AC a changé. Ce n'est pas une
  corruption. Les 15 autres tests de la 13.1 sont gardés tels quels.
- **Task 7.4** : vérifié, aucun mock à compléter. `App.test`, `App.topbar.test` et `Home.test`
  rendent l'accueil non configuré, et `HomeByDomain.test` mocke `RoomRow`. Suite complète verte.
- **Task 7.5** : la `RoomRow` de HEAD fait échouer 12 nouveaux tests sur 29. Le test « hors ligne »
  passait sur HEAD : avec la socket perdue, la clim est aussi périmée, donc il n'y a déjà plus de
  référence. Il est réécrit sur deux cas où la référence reste connue (CO₂ seul périmé ; Salon
  avec la socket perdue). Mutations : couleur hors ligne remise → 2 rouges ; flèche de
  température hors ligne → 2 rouges ; flèche CO₂ hors ligne → 1 rouge.
- **Task 8** : la première mesure de largeur (union des rectangles d'éléments) rendait toujours
  8,0 px, soit l'écart de la grille : le nom en `flex-1` remplit sa cellule, donc la mesure était
  vide. Elle est remplacée par la mesure de **ce qui est peint** (texte via `Range`, SVG,
  `rounded-full`). Elle a aussitôt trouvé un **vrai débordement** de 3 à 6 px : le glyphe de la
  flèche héritait des 24 px de la température dans une boîte de 16 px. Corrigé par une police de
  16 px dans une boîte de 18 px (comme la maquette `.arrow`). Mutations : flèche remise à 24 px
  dans `w-4` → 4 rouges ; ligne remise à 64 px → 4 rouges ; flèche réservée retirée → test
  unitaire rouge. **`whitespace-nowrap` retiré du texte d'écart → vert** : la colonne de droite est
  `auto` (largeur du contenu), donc le texte ne passe jamais à la ligne. Le `nowrap` reste une
  ceinture de sécurité que ce test ne garde pas.
- **Marges WebKit (2026-11-28)** :
  - hauteur Ambiance 65 px, Maison 222 px (socket perdue : 149 / 340) ;
  - largeur Salon 36,2 px ; chambres collées à l'écart de la grille (8 px par construction, le
    nom se tronque d'abord).
- **Task 5.2, contraste (WCAG)** : fond = sol (#1a1140, #122a3a, #251034) + carte 6 % + tuile
  4 %. `t-warm` ≥ 5,26:1 et `t-cool` ≥ 5,58:1 (AA ≥ 4,5). Approximation : les dégradés radiaux
  du sol sont ignorés.
- **Task 10.2** : vérification déclarée par Florian le 2026-11-28. Ce jour-là, Netatmo et Daikin
  Onecta étaient indisponibles côté HA (constaté en local : socket connectée, aspirateur en direct,
  pièces, clim et météo à « — »). Seul l'état hors ligne était observable (pointillés, tampon « — »,
  aucune couleur). Couleurs et flèches **non observées en réel**.
- **Task 10.1** : prettier 0, typecheck 0, lint 0, `npm test` 0 (59 fichiers, 617 tests),
  `npm run test:layout` 0 (5 tests), `VITE_HA_TOKEN= npm run build` 0.

### Completion Notes List

- Analyse de contexte complète (create-story du 2026-11-28) : guide développeur créé. D1, D2 et D3 ratifiées le 2026-11-28.
- Ligne de pièce sur 3 niveaux (76 px, D1) :
  - température colorée selon l'écart (consigne de la clim à l'étage, 20° au Salon) avec sa
    flèche sur 1 h ;
  - écart en texte ;
  - pastille CO₂ avec sa flèche ;
  - humidité et dB.

  Hors ligne : ni couleur ni flèche, et le tampon prend la place de l'écart.
- D3 : clim en `off` → « clim arrêtée », même si une consigne reste lisible. **ASSUMPTION à
  confirmer** : clim en marche sans consigne (`dry` / `fan_only`), périmée ou absente → « pas de
  consigne ».
- D2 : la courbe de température de la page Pièce trace la référence de la pièce. `/meteo` garde
  26° / 20°.
- Format : point décimal comme le reste de l'app (« +1.6° »), alors que la maquette écrit
  « 22,2° ». Vrai signe moins (U+2212).
- **5ᵉ ligne de pièce** : elle ne tient plus (marge Ambiance 65 px). Consigné dans TD-9 et dans
  le Change Log de la 13.1.
- **Reste ouvert** : Task 0.3 (historique réel sur 1 h) et l'observation des couleurs et flèches
  en réel, impossibles tant que Netatmo est indisponible ; Task 0.2 facultative depuis D3.

### File List

- `src/widgets/room-trend.ts` (A), `src/widgets/room-trend.test.ts` (A)
- `src/widgets/useClimateReading.ts` (A)
- `src/widgets/RoomRow.tsx` (M), `src/widgets/RoomRow.test.tsx` (M)
- `src/widgets/room-sensor-format.ts` (M, `co2PillClass`)
- `src/pages/RoomDetail.tsx` (M), `src/pages/RoomDetail.test.tsx` (M)
- `src/pages/HomeByDomain.layout.test.tsx` (M)
- `src/config.ts` (M, `SALON_TARGET_C`, commentaires 26°/20°)
- `src/index.css` (M, `--color-t-warm`, `--color-t-cool`)
- `TECH_DEBT.md` (M, TD-9)
- `_bmad-output/implementation-artifacts/deferred-work.md` (M), `13-1-squelette-accueil-par-domaine.md` (M, Change Log), `13-2-ambiance-a-tendance.md` (M), `sprint-status.yaml` (M)

## Change Log

- 2026-11-28 — Story créée (create-story) : 13-2 de backlog à ready-for-dev. Décisions D1 (mise en page), D2 (ligne des 26°) et D3 (libellé sans référence) à ratifier.
- 2026-11-28 — Implémentation (dev-story) : D1, D2, D3 appliquées, tests unitaires et WebKit étendus (5 états). Reste : Task 0.3 (historique réel) et preuve iPad (10.2).
- 2026-11-28 — Vérification déclarée par Florian (état hors ligne seul observable, Netatmo/Onecta indisponibles) ; story en review.
