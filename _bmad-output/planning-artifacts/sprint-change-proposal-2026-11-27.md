---
title: Sprint Change Proposal — Refonte de l'accueil en direction B « par domaine »
status: approved
approved_by: Florian
approved_on: 2026-11-27
created: 2026-11-27
mode: correct-course (batch)
scope_classification: Majeur côté UX (nouvel epic 13, amendements PRD/UX/epics/DESIGN), mais sans replanification produit — handoff PO/DEV = Florian
source: ux-designs/ux-home-dashboard-2026-11-26/UX-DELTA-ACCUEIL-B.md (10 décisions) + 4 maquettes
---

# Sprint Change Proposal — refonte de l'accueil, direction B « par domaine »

## Section 1 — Résumé du déclencheur

**Déclencheur.** Florian veut ajouter sur le kiosque les **caméras** (Entrée, Jardin, ajoutées dans HA le 2026-11-26), les **volets** et les **lumières** des 7 pièces (Bureau, Salon, Salle à manger, Cuisine, Parents, Gaspard, Nathan), et une **Tesla qui agit**. L'accueil actuel ne peut pas les absorber.

**Catégorie.** Nouvelle exigence du porteur (stakeholder), avec un pivot de mise en page.

**Preuves (mesurées, pas supposées) :**

- L'accueil actuel est fait de **deux rangées par étage** (TD-8), avec le nombre de colonnes dérivé de la liste des tuiles (`src/pages/home-grid.ts`).
  - La rangée RDC compte déjà 4 tuiles. La Tesla (UX-DR32) la porterait à 5, les caméras à 6, soit environ 155 px par tuile.
  - Sur la maquette A, les trois boutons de 48 px d'une carte de pièce **débordent** à cette largeur (`mock-accueil-3-propositions.html`).
- **UX-DR25** a mesuré le budget vertical restant : **179 px**. Une 3ᵉ rangée standard (~265 px) ne rentre pas.
- 7 lumières + 7 volets ne tiennent dans **aucune** des colonnes de la direction B v2 (`mock-accueil-b-v2.html`, note « 3 lignes visibles sur 4 »).
- La **barre supérieure est saturée** (6 puces + pill HC/HP, cf. 10.1).

**Décisions prises en séance (Florian, 2026-11-26/27) :** les 10 décisions de `UX-DELTA-ACCUEIL-B.md`, plus l'arrosage dans la carte « Maison ». Résumé :

1. Direction **B « par domaine »** : Ambiance · centre · Tesla / Extérieur / Maison.
2. **Ambiance à tendance** :
   - température colorée selon l'écart à la consigne de la clim ;
   - flèche de tendance sur 1 h ;
   - CO₂ coloré, avec sa flèche.
3. **Salon : objectif fixe de 20°**.
4. **Tesla** : recharge + clim de l'habitacle sur l'accueil.
5. **Agir sur la recharge** : oui.
6. **Plantes retirées de la barre** → tuile dans **« Maison »** (décision du 2026-11-27).
7. **Icônes au trait**, avec libellé, partout.
8. **Inventaire des 7 pièces** (ASSUMPTION : vaut pour les lumières **et** les volets).
9. **Colonne centrale = scènes et automatisations complexes**. Lumières et volets passent en **tuiles de résumé** sur l'accueil et ont chacun **leur page**.
10. **Camembert heures creuses / pleines** sur `/electricite`.

## Section 2 — Analyse d'impact

### 2.1 Epics

| Epic | Statut | Impact |
|---|---|---|
| **1** Fondation | done | FR9 (écran d'accueil) est reformulé, sans rien rouvrir. |
| **2** Pilotage | in-progress | **2.5 Volets** (backlog) est **remplacée par 13.5** : même besoin, nouvelle surface (tuile + page `/volets`). 2.3 et 2.4 (lumières, done) restent valides : leur logique est **réutilisée** par 13.4. |
| **3** Scènes | backlog | **3.1 est absorbée par 13.3** (colonne centrale). L'epic 3 est fermé sans implémentation, ses FR sont transférés. |
| **4** Sécurité & caméras | in-progress | FR8 corrigé (Reolink sur batterie, pas Arlo). **4.2** : AC 2-5 (tuile RDC) remplacés par la carte « Extérieur » ; la page `/cameras` reste valable. **Nouvelle 4.4** : prise d'écran sur détection (backlog, règles à valider). |
| **5** Détail de pièce | backlog | 5.1/5.2 sont amendées pour suivre la maquette « Page Pièce » : écart à la consigne, tendance, courbes 24 h avec consigne et seuil CO₂, appareils de la pièce. |
| **7** Arrosage | done | FR-6 / UX-DR22 : la tuile **quitte la barre** pour la carte « Maison » de l'accueil. Le changement de code est porté par 13.1. |
| **9** Électricité | in-progress | **Nouvelle 9.6** : camembert heures creuses / pleines sur `/electricite`. |
| **10** Agenda | in-progress | 10.3 (filtres) inchangée sur le fond. La page reprend la grammaire v3 dans 13.6. |
| **12** Tesla | in-progress | FR-T1 / UX-DR32 : la **tuile RDC 5ᵉ colonne** devient une **carte en colonne droite**. FR-T3/FR-T4 : la clim de l'habitacle et l'état de recharge sont **aussi** sur l'accueil (actions de la clim en 12.2, de la recharge en 12.3). **12.1** (ready-for-dev, non codée) est amendée avant dev. |
| **13** _(nouveau)_ Accueil par domaine | — | 6 stories, voir § 4.4. |

**Numérotation.** L'**epic 11** (info trafic) existe sur la branche `feat/11-1-tuile-temps-de-trajet`, qui n'est pas mergée. Le nouvel epic prend donc le numéro **13**. La tuile « Temps de trajet » (11.1) devra trouver sa place dans la direction B au moment de son merge : c'est un point ouvert, § 4.9.

### 2.2 Artefacts

- **PRD v1** (`prd-home-dashboard-2026-07-12`) : FR8 (Arlo) et FR9 (zones de l'accueil). Amendés **via `epics.md`** (inventaire FR), comme lors des SCP précédentes. Le PRD source n'est pas réécrit.
- **PRD v2** (`prd-home-dashboard-2026-07-20`) : FR-6 « tuile Arrosage (barre supérieure) ». Même traitement, via `epics.md`.
- **Architecture** (`ARCHITECTURE-SPINE.md`) :
  - **AD-2** : l'exception « helper média `src/media/` » n'est **plus nécessaire**, car `useCamera` de `@hakit/core` passe par la connexion `@hakit` (constat de la story 4.2).
  - **AD-10** (modèle d'écran) : 4 nouvelles pages profondes, `/lumieres`, `/volets`, `/automatisations` et `/cameras`.
  - **AD-5** : suspendre une automatisation (`automation.turn_off`) est un **geste d'écriture** soumis au contrôle optimiste. Il est réversible : pas d'undo requis, mais l'état « Suspendue » est porté en mots.
- **UX** :
  - `DESIGN.md` (status final) : nouveaux tokens `t-warm` / `t-cool`, règle « icône + libellé », composants « ligne de pièce » et « carte Tesla ».
  - `EXPERIENCE.md` : zones de l'accueil.
  - `epics.md` : **UX-DR11, UX-DR22, UX-DR25, UX-DR32** remplacés ; **UX-DR34 à UX-DR40** nouveaux.
- **TECH_DEBT** :
  - **TD-8** (accueil par étage) : **soldée par abandon du regroupement**, à clore par la 13.1.
  - **TD-9** (invariant de hauteur non testé) : **toujours ouverte**, et la refonte la rend plus pressante. La 13.1 doit poser le test (payback).
- **Code** : aucun changement dans cette proposition. Les fichiers touchés sont listés par story.
- **Docs HA** (`docs/home-assistant.md`) : chaque story bloquée par HA (13.3, 13.4, 13.5) aura sa section HA, comme les précédentes.

### 2.3 Dépendances bloquantes (Task 0 hors repo)

| Story | Bloquée par | Constat |
|---|---|---|
| 13.3 Scènes & automatisations | Liste réelle des `scene.*`, `script.*` et `automation.*` à afficher | HA expose aujourd'hui `automation.counter_reset` seulement : les maquettes inventent 6 scènes et 5 automatisations. |
| 13.4 Lumières | Entités `light.*` des 7 pièces | Une seule existe (`light.bureau_elgato`). |
| 13.5 Volets | Entités `cover.*` des 7 pièces | Aucune n'existe. |
| 4.4 Prise d'écran | Validation des règles, écran toujours allumé (Accès guidé, verrouillage « Jamais ») | Une page web ne peut pas rallumer l'iPad. |

## Section 3 — Approche recommandée

**Option 1, ajustement direct (retenue).** Un **nouvel epic 13**, découpé en tranches livrables. L'accueil n'est **jamais cassé** entre deux livraisons : chaque story ajoute ou déplace une carte dans la grille B, et les cartes dont la source manque restent masquées, sans placeholder. Les epics existants sont **amendés**, pas réécrits.

- **Option 2, rollback : non viable.** Rien de livré n'est faux. Les tuiles existantes (pièces, clim, aspirateur, courses, lumière du bureau) changent de **gabarit**, pas de logique, et leurs hooks sont réutilisés.
- **Option 3, revue du MVP : non nécessaire.** Le MVP v1/v2 est livré. C'est une évolution de surface.

**Effort :** élevé au total, mais 13.1, 13.2 et 13.6 sont débloquées dès aujourd'hui. **Risque :** moyen. C'est la **refonte du gabarit le plus visible** : la preuve iPad à chaque story est non négociable, et TD-9 doit être payée en 13.1.

**Séquence :**

```
13.1 squelette B ──► 13.2 ambiance ──► 12.1 amendée (carte Tesla) ──► 12.2 / 12.3
       │                                     4.2 amendée (carte Extérieur) ──► 4.4
       ├──► 13.6 pages barre (météo, agenda) · 9.6 camembert HC/HP
       └──► 13.3 / 13.4 / 13.5  (chacune dès sa Task 0 HA levée)
```

## Section 4 — Propositions de changement détaillées

### 4.1 `epics.md` — Functional Requirements

```
OLD: FR8: **Page Caméras** : vue **live** + **historique** des événements. _[À RISQUE — repli snapshots si le live Arlo via HA n'est pas fiable]_
NEW: FR8: **Page Caméras** : vue **live à la demande** + **historique** des événements, pour les
     caméras **Reolink sur batterie** (Entrée, Jardin, via Home Hub Mini). Aucune surface ne tient de
     flux ouvert sans geste explicite (batterie). _[Corrigé 2026-11-27 : ce ne sont pas des Arlo]_

OLD: FR9: **Écran d'accueil kiosque** glanceable regroupant capteurs + contrôles primaires + scènes, avec navigation vers les pages d'approfondissement.
NEW: FR9: **Écran d'accueil kiosque** glanceable **organisé par domaine** (direction B, 2026-11-26) :
     Ambiance (températures à tendance + clim) et résumés Lumières / Volets à gauche ; scènes et
     automatisations au centre ; Tesla, Extérieur et Maison à droite. Chaque carte mène à sa page.

OLD: FR-6: **Tuile Arrosage (barre supérieure)** — une tuile plante dans `TopBarSlots` affiche un **niveau de remplissage** …
NEW: FR-6: **Tuile Arrosage (carte « Maison » de l'accueil)** — la tuile plante quitte `TopBarSlots`
     (décision 2026-11-26) et rejoint Aspirateur et Courses dans la carte « Maison » ; même
     **niveau de remplissage** reflétant l'état HA, même geste « arrosé » ; obsolescence → AD-6.

OLD: FR-T1: **Tesla en un coup d'œil (accueil)** — une tuile dans la rangée RDC (5ᵉ colonne, UX-DR32) … **lecture seule** ;
NEW: FR-T1: **Tesla en un coup d'œil (accueil)** — une **carte en colonne droite** (UX-DR38) donne
     niveau, autonomie, état de recharge (fin, limite, puissance) et la température de l'habitacle ;
     alerte verrou/portières/vitres/coffres **seulement si anormale** ; lecture seule en 12.1, les
     gestes arrivent par 12.2/12.3.

OLD: FR-T3: **Préconditionnement** — … pilotés depuis `/tesla` …
NEW: FR-T3: **Préconditionnement** — … pilotés depuis `/tesla` **et, pour la clim de l'habitacle,
     depuis la carte de l'accueil** (consigne choisie localement, **un seul envoi** au toucher
     « Lancer la clim à N° » pour un seul réveil) …
```

**FR nouveaux (v3) :**

```
FR-H1: **Ambiance à tendance** — chaque pièce Netatmo montre sa température colorée selon l'écart à
       sa référence (consigne de la clim pour l'étage, **objectif fixe 20° pour le Salon**), l'écart
       en texte (« +1,6° / clim »), une flèche de tendance sur 1 h, et le CO₂ coloré (seuils
       1000/2000) avec sa flèche.
FR-H2: **Scènes** — une rangée de scènes HA déclenchées d'un toucher, avec undo (transfert de FR10/Epic 3).
FR-H3: **Automatisations** — les automatisations choisies montrent leur prochaine exécution et se
       **suspendent / réactivent** depuis le kiosque ; elles ne se modifient que dans HA.
FR-H4: **Lumières** — tuile de résumé (« N allumées » + « Tout éteindre ») et page `/lumieres` :
       7 pièces par étage, allumer/éteindre, paliers d'intensité, teintes si supportées, commande par étage.
FR-H5: **Volets** — tuile de résumé (« N ouverts » + « Tout fermer ») et page `/volets` :
       7 pièces par étage, ▼ ■ ▲, position, commande par étage et pour toute la maison, avec undo.
FR-E5: **Répartition heures creuses / pleines** — sur `/electricite`, part en kWh et en coût de chaque
       période, pour le jour ou le mois affiché (Epic 9).
FR8b:  **Prise d'écran sur détection** — une personne détectée par une caméra prend l'écran en direct
       (ou un bandeau si l'écran est en cours d'usage), avec retour automatique (Epic 4, story 4.4).
```

**FR Coverage Map :** ajouter les FR-H1 à H5 → Epic 13, FR-E5 → Epic 9, FR8b → Epic 4. Le FR de la scène (Epic 3) passe à 13.3.

### 4.2 `epics.md` — UX Design Requirements

```
OLD: UX-DR11: **Écran d'accueil** (paysage) — zones : barre · **Scènes (proéminence)** · Ambiance · Éclairage · Volets · Climatisation.
NEW: UX-DR11: **Écran d'accueil — direction B « par domaine »** (2026-11-26, `mock-accueil-v3-et-details.html`) :
     barre (horloge + 5 puces) puis **trois colonnes** ≈ 312 / 1fr / 292 px :
     gauche = Ambiance (clim + 4 pièces) puis tuiles Lumières | Volets ;
     centre = Scènes (grille 2×3) puis Automatisations ;
     droite = Tesla, Extérieur, puis « Maison » (Aspirateur, Courses, Arrosage).
     Remplace le regroupement par étage (TD-8).

OLD: UX-DR22: **Tuile Arrosage (barre supérieure)** — **clone du moule `TurtleTile`** … dans `TopBarSlots` …
NEW: UX-DR22: **Tuile Arrosage (carte « Maison »)** — même anatomie (remplissage bas→haut, icône plante,
     pas de texte de statut, `aria-label`), dimensionnée comme ses voisines Aspirateur / Courses ;
     **retirée de `TopBarSlots`** (la barre passe à 5 puces).

OLD: UX-DR25: **Budget vertical de l'accueil — contrainte dure, mesurée (2026-07-27).** … **une 3ᵉ rangée standard ne rentre pas**.
NEW: UX-DR25: **Budget vertical de l'accueil — contrainte dure.** 748 px − padding 48 − barre 56 − gap 14
     = **~630 px par colonne**. Chaque colonne de la direction B est mesurée séparément ; une carte qui
     dépasse sa colonne se résume (ligne compacte) au lieu de pousser. Mesure gardée par un **test**
     (TD-9), plus seulement par la preuve iPad.

OLD: UX-DR32: **Tuile Tesla — 5ᵉ colonne de la rangée RDC.** …
NEW: UX-DR32: _(remplacé par UX-DR38, 2026-11-27)_
```

**UX-DR nouveaux :**

```
UX-DR34: **Ligne de pièce (Ambiance)** — nom + icône (lit / canapé) ; à droite la température (24–26 px,
         tabular-nums) colorée selon l'écart (±0,5° neutre ; +0,5 à +2° `t-warm` ; > +2° `t-hot` =
         security-alert ; < −0,5° `t-cool`) + flèche ↑→↓ ; en dessous l'écart en texte (« +1,6° / clim »,
         « +1,4° / obj. 20° », « ≈ consigne ») ; pastille CO₂ (ok / warn / alert existants) avec flèche
         (±100 ppm/h). La couleur n'est jamais seule (UX-DR14). Toucher → page Pièce.
UX-DR35: **Tuiles de résumé Lumières / Volets** — accent du domaine, « N allumées » / « N ouverts »,
         **un** bouton d'action groupée (« Tout éteindre » / « Tout fermer », undo), le reste de la tuile
         ouvre la page. Pages `/lumieres` et `/volets` : grille 4 colonnes, rangée RDC puis rangée Étage,
         4ᵉ case de l'étage = commande « Tout l'étage » ; 56 px pour Gaspard et Nathan.
UX-DR36: **Scènes** — boutons de 76 px, icône + nom ; **Automatisations** — ligne icône + nom + prochaine
         exécution en mots + pastille « Active / Suspendue » (≥ 44 px, état en mots). Page
         `/automatisations` : une phrase par automatisation, et ce que fait chaque scène.
UX-DR37: **Icônes** — SVG inline au trait, `currentColor`, **toujours avec un libellé** ; aucun emoji dans
         l'interface.
UX-DR38: **Carte Tesla (accueil, colonne droite)** — niveau (30 px) + autonomie + état de recharge ; barre
         de niveau avec repère de limite ; « Pleine à HH:MM · lim. N % » ; ligne Habitacle (dedans / dehors)
         + −/+ local + bouton « Lancer la clim à N° » (52 px) ; états réveil / en marche / échec en mots.
UX-DR39: **Carte Extérieur** — une ligne par caméra : nom, état (« Calme · dernier passage HH:MM »), batterie ;
         **aucune image** sur l'accueil (batterie) ; toucher → `/cameras`.
UX-DR40: **Camembert heures creuses / pleines** — donut à 2 parts, tokens `tariff-creuses` / `tariff-pleines`,
         **étiquettes directes** (kWh, part, coût) + une phrase de conclusion ; légende par nom. Validateur :
         séparation CVD OK (ΔE 9,8 protan), luminosité hors plage pour fond sombre → les étiquettes directes
         sont obligatoires.
```

### 4.3 `epics.md` — Additional Requirements (architecture)

```
OLD: - **Connectivité HA exclusivement via @hakit** derrière un seam `src/hakit/` ; **exception unique** = helper média caméras (`camera_proxy`/HLS) (AD-2).
NEW: - **Connectivité HA exclusivement via @hakit** derrière un seam `src/hakit/` ; le média caméra passe
       par `useCamera` (`@hakit/core`), **sans** helper `src/media/` : l'exception AD-2 reste inutilisée
       (constat de la story 4.2, 2026-11-26). Seul le chargement HTTP d'URLs **signées par HA** a lieu hors
       WebSocket (`<img>`, `<video>`, `hls.js`).

OLD: - **Modèle d'écran** : accueil composé + pages profondes **Caméras** et **Détail de pièce** (AD-10).
NEW: - **Modèle d'écran** : accueil par domaine + pages profondes d'**un seul niveau** : Pièce, Lumières,
       Volets, Automatisations, Caméras, Tesla, et les pages déjà livrées (Aspirateur, Clim, Courses,
       Météo, Électricité, Agenda) (AD-10).
```

`ARCHITECTURE-SPINE.md` reçoit les mêmes deux amendements, dans le même commit.

### 4.4 `epics.md` — nouvel Epic 13

```markdown
## Epic 13: Accueil par domaine (direction B)

Refonte de l'accueil décidée par Florian le 2026-11-26 sur maquettes
(`ux-designs/ux-home-dashboard-2026-11-26/`). L'accueil passe du regroupement par étage (TD-8) à trois
colonnes par domaine, pour accueillir caméras, Tesla, lumières, volets, scènes et automatisations sans
scroll. Chaque story laisse l'accueil **complet et sans scroll** ; une carte sans source reste masquée.

> **Task 0 (hors repo) :** 13.3 (liste réelle des scènes/automatisations), 13.4 (entités `light.*`
> des 7 pièces), 13.5 (entités `cover.*` des 7 pièces). 13.1, 13.2 et 13.6 n'en ont pas.

### Story 13.1: Squelette de l'accueil par domaine
_Tracer bullet : gabarit 3 colonnes avec les contenus existants, plantes dans « Maison », TD-9 payée._
As a Florian, I want l'accueil organisé par domaine, so that chaque nouvel appareil a une place sans casser l'écran.
- **Given** l'accueil **When** il se rend à 1024×748 **Then** trois colonnes (UX-DR11) : gauche = clim
  compacte + 4 lignes de pièce (valeurs actuelles, sans tendance encore) ; centre = vide ou masqué ;
  droite = « Maison » (Aspirateur, Courses, Arrosage) ; la lumière du Bureau devient la tuile de résumé
  Lumières (1 lumière). Aucun scroll.
- **And** `PlantTile` quitte `TopBarSlots` (5 puces) et rejoint « Maison » (UX-DR22).
- **And** un **test** mesure que chaque colonne tient dans ~630 px pour le contenu maximal connu (TD-9).
- **And** TD-8 est clos ; preuve iPad.

### Story 13.2: Ambiance à tendance
As a Florian, I want voir si une chambre chauffe ou se refroidit, et si l'air se charge, so that j'agis avant que ce soit inconfortable.
- **Given** une pièce de l'étage **Then** couleur + texte selon l'écart à la consigne de la clim (UX-DR34) ;
  **Given** le Salon **Then** référence = objectif fixe **20°** (nouvelle constante ; la ligne de 26° de la
  courbe est remplacée) ; flèches de température (±0,3° sur 1 h) et de CO₂ (±100 ppm sur 1 h) calculées
  depuis l'historique (`useHistory`) ; tokens `t-warm` / `t-cool` ajoutés à `DESIGN.md` et `index.css`.

### Story 13.3: Scènes & automatisations
_Absorbe la story 3.1._ Bloquée par Task 0 (liste réelle).
- Colonne centrale (UX-DR36) : scènes d'un toucher avec undo (AD-5, Story 2.2) ; automatisations avec
  prochaine exécution et Active / Suspendue (`automation.turn_on/turn_off`, optimiste) ; page
  `/automatisations`.

### Story 13.4: Lumières — tuile de résumé et page `/lumieres`
Bloquée par Task 0 (entités `light.*`). Réutilise la logique de 2.3/2.4 (toggle, paliers, préréglages).
- Tuile « N allumées » + « Tout éteindre » (undo) ; page UX-DR35 ; paliers et teintes **seulement si**
  `supported_color_modes` le permet.

### Story 13.5: Volets — tuile de résumé et page `/volets`
_Remplace la story 2.5._ Bloquée par Task 0 (entités `cover.*`).
- Tuile « N ouverts » + « Tout fermer » (undo) ; page UX-DR35 avec ▼ ■ ▲, position, commandes par étage ;
  « Mi-hauteur » / « Lamelles » seulement si le matériel les supporte.

### Story 13.6: Pages de la barre dans la grammaire v3 (Météo, Agenda)
- `/meteo` : min / max marqués sur la courbe 24 h, barre min→max par jour sur l'échelle de la semaine ;
  `/agenda` : en-tête et événements selon `mock-details-meteo-elec-agenda.html`, **nom** du calendrier sur
  chaque événement, sans couleur (UX-DR26, décision 2026-07-29). Fonctions de 6.2 et 10.2 conservées.
```

### 4.5 `epics.md` — epics existants

**Epic 2 :** story 2.5 → `_(remplacée par 13.5, 2026-11-27)_`. Le texte est conservé, barré par une note.

**Epic 3 :** intro → `_(fermé sans implémentation le 2026-11-27 : la rangée de scènes est absorbée par 13.3, colonne centrale de l'accueil.)_`

**Epic 4 :**

```
OLD (Story 4.2, AC 1) : … une page dédiée affiche les flux **live** Arlo, routés par le **helper média unique** (seule exception à AD-2) …
NEW (Story 4.2, AC 1) : **Given** la carte « Extérieur » de l'accueil (UX-DR39) **When** je la touche
     **Then** `/cameras` affiche un aperçu chargé une fois par caméra et le **direct au toucher**, via
     `useCamera` (`@hakit/core`) ; une seule caméra en direct ; arrêt automatique (60 s, veille, sortie).
```

Nouvelle **Story 4.4 — Prise d'écran sur détection** (backlog). Règles proposées, à valider en create-story :
- déclencheur `binary_sensor.*_personne` seulement ;
- bandeau au lieu du plein écran si l'écran a été touché depuis moins de 15 s ;
- retour automatique 30 s après la fin de la détection, avec compte à rebours ;
- « Fermer » en 56 px, anti-rafale de 2 min ;
- direct seulement, « revoir » relevant de 4.3.

Task 0 : écran toujours allumé.

**Epic 5 :** 5.1/5.2 → ajouter à chaque AC la référence « maquette Page Pièce » :
- écart à la référence et tendance en tête ;
- courbes 24 h avec la ligne de consigne (étage) ou d'objectif 20° (Salon), et le seuil CO₂ de 1000 ppm ;
- appareils de la pièce (lumière, volet, clim) à droite.

Les pièces sans Netatmo (Bureau, Salle à manger, Cuisine) **n'ont pas** de page Pièce.

**Epic 9 :** nouvelle **Story 9.6 — Répartition heures creuses / pleines** (FR-E5, UX-DR40) :
- calcul depuis les barres horaires déjà réparties par période (9.4), donc **aucune nouvelle source** ;
- vue Jour et vue Mois ;
- coût de chaque période = kWh × prix de la période (`input_number`) ;
- une phrase de conclusion.

**Epic 12 :**

```
OLD (intro, décisions) : placement **B** (UX-DR32)
NEW : placement **carte colonne droite** (UX-DR38, refonte 2026-11-26) — remplace la 5ᵉ colonne RDC

OLD (Story 12.1, AC 1) : … une **tuile Tesla** occupe la **5ᵉ colonne** de la rangée RDC (UX-DR32) …
NEW (Story 12.1, AC 1) : … une **carte Tesla** occupe la colonne droite de l'accueil (UX-DR38) et affiche
     niveau, autonomie, état de recharge (fin, limite, puissance) et la température de l'habitacle —
     **en lecture seule** (le −/+ et « Lancer la clim » apparaissent en 12.2)

Story 12.2, AC ajouté : **Given** la carte de l'accueil **When** je règle −/+ puis « Lancer la clim à N° »
     **Then** **un seul** envoi (consigne + marche), puis réveil → en marche → convergence ; le −/+
     n'envoie rien tant que la clim est arrêtée.
```

### 4.6 `sprint-status.yaml`

```
epic-2: in-progress
  2-5-volets-ouvrir-fermer-position: backlog → SUPPRIMÉE (remplacée par 13-5)
epic-3: backlog → SUPPRIMÉ (et 3-1, epic-3-retrospective) — absorbé par 13-3
epic-4: in-progress
  4-2-page-cameras-vue-live: ready-for-dev   # + « AC carte Extérieur amendés par SCP 2026-11-27 ; story à reprendre avant dev »
  4-4-prise-d-ecran-sur-detection: backlog   (nouvelle)
epic-9:
  9-6-repartition-heures-creuses-pleines: backlog   (nouvelle, après 9-5)
epic-12:
  12-1-tesla-coup-d-oeil-lecture: ready-for-dev   # + « carte colonne droite (UX-DR38), story à reprendre avant dev »
# Epic 13 — Accueil par domaine (ajouté 2026-11-27)
epic-13: backlog
  13-1-squelette-accueil-par-domaine: backlog
  13-2-ambiance-a-tendance: backlog
  13-3-scenes-et-automatisations: backlog   # Task 0 : liste réelle
  13-4-lumieres-resume-et-page: backlog     # Task 0 : entités light.*
  13-5-volets-resume-et-page: backlog       # Task 0 : entités cover.*
  13-6-pages-barre-grammaire-v3: backlog
  epic-13-retrospective: optional
last_updated: 2026-11-27  + commentaire v2m
```

### 4.7 `DESIGN.md` (status final, amendé)

- **Tokens** : `t-warm: #ff9a62`, `t-cool: #9db7ff` (`t-hot` = `security-alert`), avec une note : « échelle de *valeur* de capteur, pas un accent de domaine ».
- **Layout & Spacing** : la grille de cartes de section est remplacée par la description 3 colonnes de UX-DR11.
- **Components** : ajouter Ligne de pièce (UX-DR34), Tuile de résumé (UX-DR35), Scène / Automatisation (UX-DR36), Carte Tesla (UX-DR38), Carte Extérieur (UX-DR39).
- Retirer « Arm/disarm tile » et « Cameras entry » de la barre : ils avaient déjà été retirés du code le 2026-07-23.
- **Do's and Don'ts** : « Icône + libellé, jamais d'emoji ni d'icône seule » (UX-DR37).
- Lien vers `ux-home-dashboard-2026-11-26/` comme maquettes de référence de l'accueil.

### 4.8 Autres artefacts

- **`4-2-page-cameras-vue-live.md`** : le Change Log porte déjà l'avertissement. Les AC 2-5 seront réécrits par un **create-story 4.2** (reprise) avant dev.
- **`12-1-tesla-coup-d-oeil-lecture.md`** : même traitement, create-story de reprise. Les AC 2, 3 et 7 (tuile 5ᵉ colonne, tap → `/tesla`) deviennent la carte UX-DR38.
- **`TECH_DEBT.md`** : TD-8 → « soldée par la refonte B (SCP 2026-11-27), clôture effective à la livraison de 13.1 » ; TD-9 → payback trigger = 13.1.
- **`EXPERIENCE.md`** : tableau des zones de l'accueil et liste des pages profondes, alignés sur UX-DR11 et AD-10.

### 4.9 Points ouverts (non bloquants pour l'approbation)

- **Inventaire** : les 7 pièces valent-elles pour les lumières **et** les volets ? À confirmer en Task 0 de 13.4/13.5.
- **Tuile « Temps de trajet » (11.1, branche non mergée)** : sa place dans la direction B (carte de droite ou puce de barre) se décidera au merge de la branche 11.
- **Calendriers `travail` et `ido_sport_app`** : non lus aujourd'hui, à ajouter au mapping si souhaité (10.3 / 13.6).

## Section 5 — Handoff & implémentation

- **Classification :** **Majeur côté UX, modéré côté backlog.** Nouvel epic, deux epics fermés ou absorbés, amendements PRD (via `epics.md`), UX et architecture. Aucune replanification produit : PO/DEV = **Florian**, exécution par l'agent dev.
- **Séquence :**
  1. Approbation → appliquer les §§ 4.1–4.8 (`epics.md`, `ARCHITECTURE-SPINE.md`, `DESIGN.md`, `EXPERIENCE.md`, `TECH_DEBT.md`, `sprint-status.yaml`) en **un commit `docs(planning)`** sur master, convention du dépôt.
  2. `create-story 13-1` → `dev-story` → `code-review` (contexte frais) → **preuve iPad**.
  3. Puis 13.2, puis les reprises 12.1 et 4.2 (create-story de reprise), 13.6 et 9.6.
  4. 13.3, 13.4 et 13.5 démarrent **chacune quand sa Task 0 HA est levée**. On ne crée pas de story sur des identifiants supposés (leçons 9.1 et 11.1).
- **Critères de succès :**
  - au terme de 13.1, l'accueil est en 3 colonnes, **sans scroll sur l'iPad**, avec un **test** qui garde la hauteur de chaque colonne, et la barre a 5 puces ;
  - au terme de l'epic 13, chaque appareil des 7 pièces est atteignable en un toucher (résumé) ou deux (page), et aucune surface ne réveille une caméra ou la voiture sans geste explicite.
