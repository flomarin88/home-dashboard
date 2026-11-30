---
stepsCompleted: [step-01-validate-prerequisites, step-02-design-epics, step-03-create-stories]
inputDocuments:
  - prds/prd-home-dashboard-2026-07-12/prd.md
  - architecture/architecture-home-dashboard-2026-07-12/ARCHITECTURE-SPINE.md
  - ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md
  - ux-designs/ux-home-dashboard-2026-07-12/EXPERIENCE.md
v2StepsCompleted: [step-01-validate-prerequisites, step-02-design-epics, step-03-create-stories, step-04-final-validation]
v2InputDocuments:
  - prds/prd-home-dashboard-2026-07-20/prd.md
  - architecture/architecture-home-dashboard-2026-07-20/ARCHITECTURE-DELTA-V2.md
  - ux-designs/ux-home-dashboard-2026-07-20/UX-DELTA-V2.md
  - spikes/spike-nutricloud-kiosk-2026-07-20.md
---

# Home Dashboard - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for **Home Dashboard v1**, decomposing the requirements from the PRD, UX Design (DESIGN.md + EXPERIENCE.md), and Architecture Spine into implementable stories. v1 = a landscape iPad kitchen kiosk, a React SPA front-end over Home Assistant (no custom backend), covering sensors + lighting/shutters/AC/cameras/vacuum + scenes.

## Requirements Inventory

### Functional Requirements

FR1: Afficher, pour 4 pièces (Salon, Chambre Parents, Nathan, Gaspard), la **température + CO₂ + humidité** (Netatmo), rafraîchis automatiquement.
FR2: **Allumer / éteindre** l'éclairage **par pièce** et **par groupe**.
FR3: Régler l'**intensité** et la **couleur** d'un éclairage.
FR4: **Ouvrir / fermer** les volets et régler la **position (%)**, **par pièce** et **par groupe**.
FR5: Déclencher des **scènes mixtes** prédéfinies (**éclairage + volets + climatisation**), définies dans Home Assistant (ex. « Petit déjeuner », « Bonne nuit les petits »).
FR6: Piloter la **climatisation de l'étage** : on/off, consigne de température, mode (chaud / froid / auto).
FR7: **Armer / désarmer** la surveillance depuis l'écran d'accueil.
FR8: **Page Caméras** : vue **live à la demande** + **historique** des événements, pour les caméras **Reolink sur batterie** (Entrée, Jardin, via Home Hub Mini). Aucune surface ne tient de flux ouvert sans geste explicite (batterie). _[Corrigé le 2026-11-27 (SCP) : ce ne sont pas des Arlo]_
FR9: **Écran d'accueil kiosque** glanceable **organisé par domaine** (direction B, 2026-11-26) : Ambiance (températures à tendance + clim) et résumés Lumières / Volets à gauche ; scènes et automatisations au centre ; Tesla, Extérieur et Maison à droite. Chaque carte mène à sa page. _(SCP 2026-11-27)_
FR10: **Robot aspirateur (Roborock)** — lancer / arrêter le ménage, **retour à la base**, et afficher l'**état** (batterie, en charge / en ménage). Via l'intégration HA `vacuum`.

### NonFunctional Requirements

NFR1: **Rapidité** — accueil interactif **< 1 s** (état chaud) ; retour visuel de pilotage **< 200 ms**.
NFR2: **Simplicité / enfants** — utilisable par un enfant de 5 ans : cibles tactiles **≥ 48px** (**56px** chambres enfants), densité faible, navigation peu profonde.
NFR3: **Toujours allumé** — kiosque continu, réveil instantané, pas de ré-authentification.
NFR4: **Robustesse HA** — si HA/réseau indisponible : dernier état connu + indicateur d'obsolescence, **jamais de blanc**.
NFR5: **Réseau local** — pilotage/affichage en LAN, faible latence (Netatmo/Arlo = sources cloud ⇒ obsolescence NFR4 si internet tombe).
NFR6: **Réversibilité** — **undo** de quelques secondes (~6-8 s) sur les actions à fort impact (Tout fermer, Désarmer, application de scène).

### Additional Requirements

_(from Architecture Spine — AD-1 … AD-11)_

- **[SCAFFOLD — Epic 1]** Stack imposé : **Vite + React 19** (contrainte liée : peerDep requis de @hakit), **TypeScript**, **Tailwind / TailAdmin** (variante React/Vite), **@hakit/core + @hakit/components 6.0.2**. Build **statique**, pas de serveur applicatif.
- **HA = système de vérité unique** ; **aucun backend ni base de données propre** en v1 (AD-1).
- **Connectivité HA exclusivement via @hakit** derrière un seam `src/hakit/` ; le média caméra passe par `useCamera` (`@hakit/core`), **sans** helper `src/media/` : l'exception AD-2 reste inutilisée (constat de la story 4.2, 2026-11-26). Seul le chargement HTTP d'URLs **signées par HA** a lieu hors WebSocket (`<img>`, `<video>`, `hls.js`) (AD-2). _(SCP 2026-11-27)_
- **Autorité d'état** via l'abonnement temps réel @hakit ; **aucun cache persistant** de l'état d'entité (AD-3).
- **Couche « pending »** unique par `entity_id`, last-command-wins, bornée/expirante (AD-11).
- **Actions optimistes + convergence vers la cible** ; états transitionnels (volet opening/closing, clim target≠current) ≠ échec ; modèle par domaine + timeout (AD-5).
- **Dégradation par entité, indépendante du socket** (`unavailable`/`unknown`) (AD-6).
- **Mapping `entity_id` ↔ pièce/widget = source unique** ; une entité canonique par concept ; le mapping déclare domaine + service (AD-7).
- **Zéro logique d'automatisation côté client** : appels services/scènes HA uniquement (AD-4).
- **Auth** = long-lived token gitignoré injecté au runtime (jamais bundlé) / session HA si servi depuis HA (AD-8).
- **Déploiement** statique servi **depuis HA** (add-on/ingress ou `www`), même origine ; **PWA** cache l'app-shell (NFR1), données toujours live (AD-9).
- **Kiosque** = PWA (ajout écran d'accueil) + **Guided Access** iOS (setup iPad manuel).
- **Modèle d'écran** : accueil par domaine + pages profondes d'**un seul niveau** : Pièce, Lumières, Volets, Automatisations, Caméras, Tesla, et les pages déjà livrées (Aspirateur, Clim, Courses, Météo, Électricité, Agenda) (AD-10). _(SCP 2026-11-27)_

### UX Design Requirements

_(from DESIGN.md + EXPERIENCE.md)_

UX-DR1: **Système de tokens « Glass Gradient »** — fond dégradé indigo→teal→magenta, cartes givrées translucides, **accent par type d'appareil** (lumières ambre / volets bleu / clim cyan / sécurité vert-rouge / stale), rayons (sm/md/lg), spacing, **target-min 48px / 56px enfants**.
UX-DR2: Composant **Tuile appareil** — états défaut / on (accent+glow) / **stale** / **kid** (plus grande).
UX-DR3: Composant **Tuile master** (groupe : Toutes les lumières / Tous les volets), accent domaine.
UX-DR4: Composant **Carte capteur de pièce** — température en valeur de coup d'œil (grande), CO₂ + humidité secondaires ; tap → Détail de pièce.
UX-DR5: Composant **Contrôle volet** — boutons bas/pause/haut (≥48px, 56 enfants) + barre de position %.
UX-DR6: Composant **Stepper climatisation** — −/+ (≥48px) + consigne + chip de mode.
UX-DR7: Composant **Bouton scène** — héros (proéminence IA sur l'accueil).
UX-DR8: Composant **Barre supérieure** — heure + **Armer/Désarmer** (état par **texte + icône cadenas**, pas couleur seule) + entrée **Caméras**.
UX-DR9: Composant **Toast Undo** — 6-8 s, « Annuler » ≥52px, compte à rebours visible (NFR6).
UX-DR10: **Pattern d'état obsolescence** — pill « Hors ligne » **primaire** + valeur lisible (`stale-text`), jamais de blanc (NFR4/AD-6).
UX-DR11: **Écran d'accueil — direction B « par domaine »** (2026-11-26, `ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-accueil-v3-et-details.html`) : barre (horloge + 5 puces) puis **trois colonnes** ≈ 312 / 1fr / 292 px. Gauche = Ambiance (clim + 4 pièces) puis tuiles Lumières | Volets ; centre = Scènes (grille 2×3) puis Automatisations ; droite = Tesla, Extérieur, puis « Maison » (Aspirateur, Courses, Arrosage). Remplace le regroupement par étage (TD-8). _(SCP 2026-11-27)_
UX-DR12: **Page Caméras** (live + historique).
UX-DR13: **Page Détail de pièce** (tous les appareils + historique capteurs, ouverte depuis une carte de pièce).
UX-DR14: **Plancher d'accessibilité (NFR2)** — cibles minimales, **état jamais porté par la couleur seule**, tabular-nums, contraste sur fond sombre.
UX-DR15: **Voix & ton FR** — labels d'action disent ce qui se passe ; noms de scènes en langage naturel.
UX-DR16: **Configuration kiosque PWA** — manifest, service worker (cache app-shell), ajout à l'écran d'accueil + Guided Access.
UX-DR17: Composant **Tuile aspirateur** (Roborock) — état (batterie, en charge / en ménage), actions lancer/arrêter + retour base ; **nouvel accent d'appareil** à ajouter au système de tokens (ex. violet, distinct des accents existants).

### FR Coverage Map

FR1: Epic 1 — Capteurs Netatmo (temp/CO₂/humidité, 4 pièces) en lecture
FR2: Epic 2 — Éclairage on/off (pièce + groupe)
FR3: Epic 2 — Éclairage intensité + couleur
FR4: Epic 2 — Volets ouvrir/fermer + position %
FR5: Epic 3 — Scènes mixtes (lumières + volets + clim)
FR6: Epic 2 — Climatisation étage (on/off, consigne, mode)
FR7: Epic 4 — Armer/désarmer depuis l'accueil
FR8: Epic 4 — Page Caméras (live à la demande + historique, Reolink sur batterie)
FR8b: Epic 4 — Prise d'écran sur détection (story 4.4)
FR9: Epic 1 — Écran d'accueil kiosque (shell) ; Epic 13 — accueil par domaine (direction B)
FR10: Epic 2 — Robot aspirateur Roborock (contrôle + état)

## Epic List

### Epic 1: Fondation & coup d'œil
Le kiosque prend vie : scaffold Vite+React+@hakit, connexion HA, design system Glass Gradient, shell kiosque (accueil + PWA + Guided Access), mapping entity_id, et les capteurs Netatmo (4 pièces) visibles en lecture avec le pattern d'obsolescence. Après cet epic, Florian voit d'un coup d'œil temp/CO₂/humidité de ses 4 pièces sur un iPad toujours allumé.
**FRs covered:** FR1, FR9 (shell)

### Epic 2: Pilotage des appareils
Infra de contrôle (couche pending, optimiste+convergence, undo) puis les tuiles de pilotage : éclairage (on/off, intensité, couleur), volets (%), climatisation (étage), et robot aspirateur (Roborock). Après cet epic, tous les appareils se pilotent depuis la cuisine.
**FRs covered:** FR2, FR3, FR4, FR6, FR10

### Epic 3: Scènes
_(Fermé sans implémentation le 2026-11-27 (SCP) : la rangée de scènes est absorbée par la story 13.3, colonne centrale de l'accueil.)_
L'action-héros : boutons de scène en proéminence sur l'accueil, application en un tap de scènes mixtes (lumières + volets + climatisation) définies dans HA, avec undo. Après cet epic, « Petit déjeuner » et « Bonne nuit les petits » se déclenchent d'un doigt.
**FRs covered:** FR5

### Epic 4: Sécurité & caméras
Armer/désarmer la surveillance depuis l'accueil (état par texte+icône), page Caméras dédiée (direct à la demande + historique, caméras Reolink sur batterie) et prise d'écran sur détection (4.4). Après cet epic, la maison s'arme et les caméras se consultent.
**FRs covered:** FR7, FR8, FR8b

### Epic 5: Détail de pièce
Page d'approfondissement par pièce : tous les appareils de la pièce + historique des capteurs, ouverte en tapant une carte de pièce. Après cet epic, chaque pièce a sa vue complète.
**FRs covered:** FR1–FR6, FR10 (en contexte pièce)

> **Note transverse :** la voix & le ton FR (UX-DR15 — labels d'action disant ce qui se passe) et le plancher d'accessibilité (NFR2/UX-DR14 — cibles ≥48px/56px, état jamais par la couleur seule, tabular-nums) s'appliquent à **toutes** les stories ; ils sont posés en Epic 1 (design system) et rappelés en AC là où ils comptent.

## Epic 1: Fondation & coup d'œil

Le kiosque prend vie : socle technique connecté à Home Assistant, design system, shell kiosque, et les capteurs visibles.

### Story 1.1: Scaffold & connexion Home Assistant

As a développeur du Home Dashboard,
I want un projet Vite + React + @hakit qui se connecte à Home Assistant,
So that toutes les features suivantes disposent d'un socle connecté à la source de vérité.

**Acceptance Criteria:**

**Given** un dépôt vide
**When** je scaffolde le projet
**Then** il utilise Vite + React 19 + TypeScript + Tailwind (base TailAdmin React/Vite) et produit un **build statique** (aucun serveur applicatif)
**And** `@hakit/core` + `@hakit/components` 6.0.2 sont installés, l'accès HA passe par un seam unique `src/hakit/` (AD-2)

**Given** un long-lived token HA en **config locale gitignorée** (jamais bundlée) ou la session HA (AD-8)
**When** l'app démarre
**Then** le provider @hakit se connecte à HA en WebSocket et une vue de contrôle affiche le nombre d'entités et un état live
**And** aucun secret n'apparaît dans le bundle ni dans le dépôt

### Story 1.2: Design system « Glass Gradient »

As a développeur,
I want les tokens et composants de base du design system,
So that tous les écrans partagent une identité visuelle cohérente et accessible.

**Acceptance Criteria:**

**Given** DESIGN.md
**When** j'implémente les tokens
**Then** le fond dégradé, les cartes givrées, les rayons, le spacing, la typo (tabular-nums) et les **accents par appareil** (lumières ambre, volets bleu, clim cyan, aspirateur violet, sécurité vert/rouge, stale) sont disponibles (UX-DR1)

**Given** les tokens
**When** je crée les primitives
**Then** j'ai les composants Tuile appareil (défaut / on+glow / **stale** / **kid**) et Carte section (UX-DR2)
**And** le plancher a11y est ancré : **cible tactile min 48px (56px chambres enfants)**, contraste sur fond sombre, état jamais porté par la couleur seule (NFR2/UX-DR14)

### Story 1.3: Shell kiosque & PWA

As a Florian,
I want un écran d'accueil paysage toujours allumé et verrouillable,
So that l'iPad de la cuisine reste un dashboard dédié, rapide et sans ré-auth.

**Acceptance Criteria:**

**Given** le design system
**When** j'assemble l'accueil
**Then** le layout paysage présente les zones dans l'ordre : barre supérieure (heure + Armer/Désarmer + entrée Caméras) · **Scènes (proéminence)** · Ambiance · Éclairage · Volets · Climatisation (UX-DR11) — zones vides tant que non implémentées

**Given** l'app
**When** je l'installe en PWA
**Then** un manifest + service worker mettent en cache l'**app-shell** (démarrage à chaud **< 1 s**, NFR1) tandis que les données restent live (AD-9)
**And** une procédure documentée active l'ajout à l'écran d'accueil + **Guided Access** (NFR3, UX-DR16)

### Story 1.4: Mapping entity_id centralisé

As a développeur,
I want une config unique qui mappe les `entity_id` HA aux pièces et widgets,
So that aucun composant ne code d'`entity_id` en dur et un concept = une entité canonique.

**Acceptance Criteria:**

**Given** les entités HA (4 pièces : Salon, Chambre Parents, Nathan, Gaspard)
**When** je définis le mapping
**Then** une seule source déclare `entity_id` ↔ pièce/widget + **domaine + service** (AD-7)
**And** un même concept réel (ex. « alarme armée ») n'est mappé qu'à **une** entité canonique

### Story 1.5: Ambiance — capteurs Netatmo (4 pièces)

As a Florian,
I want voir la température, le CO₂ et l'humidité de mes 4 pièces,
So that je connais l'ambiance de la maison d'un coup d'œil.

**Acceptance Criteria:**

**Given** les capteurs Netatmo mappés
**When** j'ouvre l'accueil
**Then** 4 cartes (Salon, Chambre Parents, Nathan, Gaspard) affichent **température (valeur de coup d'œil, grande), CO₂ et humidité (secondaires)** (FR1, UX-DR4)

**Given** un changement d'état d'une entité
**When** HA pousse la mise à jour
**Then** la carte se rafraîchit automatiquement via l'abonnement @hakit, sans cache persistant (AD-3)
**And** taper une carte ouvrira le Détail de pièce (route posée, page en Epic 5)

### Story 1.6: Pattern d'obsolescence (hors ligne)

As a Florian,
I want que les données jamais fiables soient signalées plutôt que masquées,
So that je sais quand une valeur affichée n'est plus à jour.

**Acceptance Criteria:**

**Given** une entité qui passe `unavailable`/`unknown` ou une perte WebSocket
**When** l'app le détecte (par entité, indépendamment du socket)
**Then** la carte garde la **dernière valeur connue** + une **pill « Hors ligne » (indice primaire)** + horodatage, **jamais de blanc** (NFR4, AD-6, UX-DR10)
**And** les sources cloud (Netatmo/Arlo) tombées internet-coupé relèvent du même indicateur (NFR5)

## Epic 2: Pilotage des appareils

Infra de contrôle réutilisable, puis les tuiles de pilotage (lumières, volets, clim, aspirateur).

### Story 2.1: Infra de contrôle (optimiste + convergence)

As a développeur,
I want une couche de pilotage optimiste par entité,
So that chaque contrôle réagit instantanément puis se réconcilie avec HA de façon cohérente.

**Acceptance Criteria:**

**Given** une action de pilotage
**When** l'utilisateur appuie
**Then** l'intention entre dans **une couche pending unique par `entity_id`, last-command-wins, bornée** (AD-11) et un **retour visuel < 200 ms** est appliqué (NFR1, AD-5)

**Given** l'écho d'état HA
**When** il arrive
**Then** l'UI **converge vers la cible** ; les états transitionnels (volet `opening`/`closing`, clim `target ≠ current`) ne sont **pas** des échecs ; l'échec = timeout sans convergence → retour à l'état confirmé + signalement (AD-5)
**And** aucune logique d'automatisation n'est exécutée côté client — seuls des services HA sont appelés (AD-4)

### Story 2.2: Undo des actions à fort impact

As a Florian,
I want annuler une action à fort impact pendant quelques secondes,
So that une fausse manip (y compris un appui d'enfant) ne coûte rien.

**Acceptance Criteria:**

**Given** une action à fort impact (ex. « Tout éteindre », « Tout fermer »)
**When** elle est déclenchée
**Then** un **toast « Annuler »** apparaît **6-8 s** avec bouton ≥52px et **compte à rebours visible** (NFR6, UX-DR9)

**Given** le toast affiché
**When** j'appuie sur « Annuler »
**Then** l'état revient à l'état confirmé précédent

### Story 2.3: Éclairage — allumer/éteindre (pièce + groupe)

As a Florian ou un enfant,
I want allumer/éteindre les lumières par pièce et par groupe,
So that je gère l'éclairage de la maison depuis la cuisine.

**Acceptance Criteria:**

**Given** les lumières mappées
**When** j'appuie sur une tuile pièce ou la tuile master « Toutes les lumières »
**Then** la lumière (ou le groupe) bascule on/off, en optimiste + convergence (FR2, AD-5, UX-DR2/3)
**And** les tuiles des chambres enfants (Nathan, Gaspard) respectent la cible **56px** (NFR2)
**And** l'action master déclenche le pattern undo (Story 2.2)

### Story 2.4: Éclairage — intensité & couleur

As a Florian,
I want régler l'intensité et la couleur d'une lumière,
So that j'ajuste l'ambiance lumineuse.

**Acceptance Criteria:**

**Given** une lumière allumée compatible
**When** j'ajuste le slider d'intensité ou choisis une couleur
**Then** la valeur s'applique en optimiste puis converge (FR3, AD-5)
**And** le slider et les échantillons de couleur respectent la cible tactile min

### Story 2.5: Volets — ouvrir/fermer & position

_(Remplacée par la story 13.5 le 2026-11-27 (SCP) : même besoin, nouvelle surface, tuile de résumé + page `/volets`. Texte conservé pour l'historique.)_

As a Florian,
I want ouvrir/fermer et positionner les volets par pièce et par groupe,
So that je gère la lumière et l'intimité.

**Acceptance Criteria:**

**Given** les volets mappés
**When** j'utilise les boutons **bas/pause/haut** (≥48px) ou la position %
**Then** le volet réagit ; l'état transitionnel `opening`/`closing` + position est affiché comme légitime, pas comme une erreur (FR4, AD-5, UX-DR5)
**And** la tuile master « Tous les volets » + l'action « Tout fermer » déclenchent l'undo (Story 2.2)

### Story 2.6: Climatisation — étage

As a Florian,
I want piloter la climatisation de l'étage,
So that je règle le confort thermique.

**Acceptance Criteria:**

**Given** l'unité clim de l'étage
**When** j'utilise on/off, le stepper −/+ (≥48px) de consigne, ou le mode (chaud/froid/auto)
**Then** la commande s'applique en optimiste puis converge ; `target ≠ current` est transitionnel, pas un échec (FR6, AD-5, UX-DR6)

### Story 2.7: Robot aspirateur (Roborock)

As a Florian,
I want lancer/arrêter le ménage et voir l'état de l'aspirateur,
So that je pilote le Roborock sans ouvrir son app.

**Acceptance Criteria:**

**Given** l'entité `vacuum` Roborock mappée
**When** j'ouvre l'accueil
**Then** une tuile affiche l'**état** (batterie, en charge / en ménage) avec l'accent violet (FR10, UX-DR17)

**Given** la tuile aspirateur
**When** j'appuie sur lancer/arrêter ou retour à la base
**Then** la commande HA correspondante s'exécute, en optimiste + convergence (AD-5)

## Epic 3: Scènes

_(Fermé sans implémentation le 2026-11-27 (SCP) : absorbé par la story 13.3. Texte conservé pour l'historique.)_

L'action-héros : déclencher des routines mixtes d'un doigt.

### Story 3.1: Rangée de scènes & déclenchement

As a Florian,
I want déclencher une scène mixte d'un seul tap,
So that « Petit déjeuner » ou « Bonne nuit les petits » prépare la maison en un geste.

**Acceptance Criteria:**

**Given** des scènes définies dans HA (lumières + volets + climatisation)
**When** j'ouvre l'accueil
**Then** les **boutons de scène** sont en **proéminence** (héros), pas relégués en bas (FR5, UX-DR7)

**Given** un bouton de scène
**When** j'appuie
**Then** l'app **invoque la scène HA** (aucune logique de scène côté client, AD-4), les appareils bougent avec retours transitionnels, et un **undo** est offert (NFR6)
**And** les noms sont en langage naturel (« Petit déjeuner », « Bonne nuit les petits ») (UX-DR15)

## Epic 4: Sécurité & caméras

Armer la maison et consulter les caméras.

### Story 4.1: Armer / désarmer

As a Florian,
I want armer et désarmer la surveillance depuis l'accueil,
So that je sécurise la maison en un geste.

**Acceptance Criteria:**

**Given** la tuile de sécurité dans la barre supérieure
**When** je bascule armer/désarmer
**Then** l'état courant est porté par **texte + icône cadenas** (« Armé »/« Désarmé »), pas par la couleur seule ; vert = sûr, rouge = alerte (FR7, UX-DR8)
**And** l'action « Désarmer » déclenche l'undo (Story 2.2)

### Story 4.2: Page Caméras — vue live

As a Florian,
I want une page dédiée avec le flux live de mes caméras,
So that je vois ce qui se passe chez moi.

**Acceptance Criteria:**

**Given** la carte « Extérieur » de l'accueil (UX-DR39)
**When** je la touche
**Then** `/cameras` affiche un aperçu chargé une fois par caméra et le **direct au toucher**, via `useCamera` (`@hakit/core`) ; une seule caméra en direct ; arrêt automatique (60 s, veille, sortie de la page) (FR8, UX-DR12) _(amendé SCP 2026-11-27 : ni Arlo, ni entrée de barre, ni helper `src/media/`)_

**Given** un flux live indisponible/instable [À RISQUE]
**When** le live échoue
**Then** l'app revient à l'aperçu avec « Direct indisponible » et propose un **nouvel aperçu au geste** (un snapshot par toucher, jamais en boucle : batterie, FR8), sans écran blanc (AD-6) _(amendé le 2026-11-28, story 4.2 décision D2 : des snapshots rafraîchis automatiquement réveilleraient la caméra en boucle)_

### Story 4.3: Page Caméras — historique

As a Florian,
I want l'historique des événements caméra,
So that je consulte ce qui s'est passé.

**Acceptance Criteria:**

**Given** la page Caméras
**When** je consulte l'historique
**Then** les événements récents sont listés/consultables (FR8)
**And** un événement/flux obsolète relève du pattern d'obsolescence (AD-6)

### Story 4.4: Prise d'écran sur détection

_Ajoutée le 2026-11-27 (SCP). Règles proposées en séance, **à valider en create-story**._

As a Florian,
I want qu'une caméra qui détecte une personne vienne en plein écran sur le kiosque,
So that je vois qui est à la porte ou dans le jardin sans rien toucher.

**Acceptance Criteria:**

**Given** `binary_sensor.<caméra>_personne` passe à `on` (jamais `_mouvement` ni `_animal` : chats, vent, phares)
**When** l'écran n'a pas été touché depuis 15 s
**Then** le direct de cette caméra prend l'écran, avec « En direct », l'heure de détection, un compte à rebours visible et « Fermer » en 56 px ; retour automatique à la page précédente 30 s après la fin de la détection (FR8b)

**Given** l'écran touché depuis moins de 15 s
**When** une personne est détectée
**Then** un **bandeau** « Personne à l'Entrée · Voir » s'affiche au lieu du plein écran (Nielsen 3)

**Given** une prise d'écran fermée à la main
**When** la même caméra détecte à nouveau dans les 2 min
**Then** bandeau seulement (anti-rafale)

> **Task 0 (hors-repo) :** écran toujours allumé (Accès guidé + verrouillage automatique « Jamais ») : une page web ne peut pas rallumer l'iPad. « Revoir le passage » relève de 4.3.

## Epic 5: Détail de pièce

Vue complète par pièce.

### Story 5.1: Page Détail de pièce — appareils

As a Florian,
I want ouvrir une pièce pour voir et piloter tous ses appareils,
So that je gère une pièce sans chercher ses tuiles sur l'accueil.

**Acceptance Criteria:**

**Given** une carte de pièce sur l'accueil
**When** je la tape
**Then** une page dédiée s'ouvre (navigation peu profonde, un niveau) avec **tous les appareils de la pièce** (lumière, volet, capteurs…) réutilisant les widgets existants (UX-DR13, AD-10)
**And** la mise en page suit la maquette « Page Pièce » (`mock-accueil-v3-et-details.html`) : valeurs avec écart à la référence et tendance en tête (UX-DR34), appareils de la pièce à droite ; les pièces sans capteur Netatmo (Bureau, Salle à manger, Cuisine) n'ont pas de page Pièce _(amendé SCP 2026-11-27)_
**And** un retour « ‹ Accueil » ramène à l'écran d'accueil

### Story 5.2: Détail de pièce — historique capteurs

As a Florian,
I want l'historique des capteurs d'une pièce,
So that je vois l'évolution de la température/CO₂/humidité.

**Acceptance Criteria:**

**Given** la page Détail de pièce
**When** je la consulte
**Then** l'historique (température, CO₂, humidité) de la pièce est affiché (courbes), avec la ligne de **consigne** (étage) ou d'**objectif 20°** (Salon) et le seuil CO₂ de 1000 ppm _(amendé SCP 2026-11-27)_
**And** une série indisponible relève du pattern d'obsolescence (AD-6)

## Epic 6: Maison & coordination

_Ajouté en cours de sprint (2026-07-16, correct-course) — amorce de la **couche coordination familiale** (spine Deferred v2), tirée en avant. Persistée dans les **primitives HA natives** (sensors/calendar + `input_boolean`) ; le dashboard **reflète** (AD-1/AD-3) et **écrit via services HA** (AD-4), aucune logique d'échéancier côté client._

### Story 6.1: Sortie des poubelles (jaune / noire)

As a Florian,
I want une tuile poubelle (grosse icône jaune/noire selon le jour, rouge si oubli) à marquer « sortie » pendant le créneau,
So that on n'oublie pas de sortir la bonne poubelle, avec historique.

**Acceptance Criteria:**

**Given** un **capteur template HA** `sensor.poubelle_a_sortir` (état `jaune`/`noire`/`oubli_*`/`aucune`, **schéma horaire côté HA** — AD-4) et un `input_datetime` « sortie » par poubelle
**When** l'accueil s'affiche
**Then** une **tuile** montre une **grosse icône poubelle colorée** selon l'état (jaune/noire, **rouge si oubli**, atténuée si repos), reflétant HA (AD-1/AD-3) ; obsolescence → AD-6

**Given** un créneau actif
**When** j'appuie sur la tuile (≥56px)
**Then** l'app **écrit `now`** dans l'`input_datetime` (`set_datetime`, service HA uniquement — AD-4), en **optimiste** ; une fois sortie, le geste est désactivé (le capteur repasse `aucune`) ; **l'historique HA de l'`input_datetime` = le journal**

### Story 6.2: Météo — widget barre supérieure + détail

_Ajoutée en cours de sprint (2026-07-16). Coup d'œil météo extérieur, tout **via HA** (AD-1/AD-2)._

As a Florian,
I want un widget météo dans la barre supérieure (icône temps + température extérieure, humidité, tendance, batterie) qui ouvre une page détail (historique, prévisions 7 j, pluie dans 1 h),
So that j'ai la météo d'un coup d'œil sans quitter le dashboard.

**Acceptance Criteria:**

**Given** les capteurs Netatmo extérieurs mappés (`sensor.interieur_exterieur_temperature`/`_humidite`/`_batterie`/`_temperature_trend`)
**When** l'accueil s'affiche
**Then** un **widget compact** apparaît dans la barre supérieure (près de l'heure) : icône + **température extérieure**, **tendance** (↑/↓/→), **humidité**, **batterie** (colorée) ; obsolescence → AD-6

**Given** le widget météo
**When** je le tape
**Then** une **page `/meteo`** (AD-10) s'ouvre : **actuel** + **historique** de la température (courbe, réutilise 1.5) + **prévisions 7 jours** + **pluie dans 1 h** — ces deux dernières + l'**icône de condition** venant d'une **intégration météo HA** (`weather.*` + capteur pluie ; **à ajouter** — Task 0), affichées « à venir » tant qu'absentes ; retour « ‹ Accueil »

### Story 6.3: Nourrir les tortues (2×/jour)

_Ajoutée en cours de sprint (2026-07-17, correct-course) — rituel « tortues » (renvoyé à v2 dans 6.1) tiré en avant, même archi que 6.1 : **compteur + reset côté HA** (AD-4), l'app reflète + incrémente._

As a Florian,
I want une tuile tortue dans la barre supérieure qui se remplit à chaque repas (vide → moitié → pleine, 2 taps) et se désactive une fois les 2 repas donnés,
So that on n'oublie pas de nourrir les tortues 2×/jour, avec remise à zéro automatique chaque nuit.

**Acceptance Criteria:**

**Given** un **compteur HA** `counter.tortues_repas` (`0`..`2`, reset minuit par **automation HA** — AD-4)
**When** l'accueil s'affiche
**Then** une **tuile tortue** dans la barre supérieure montre un **niveau de remplissage** selon l'état (vide/moitié/plein), reflétant HA (AD-1/AD-3) ; obsolescence → AD-6

**Given** l'état `0` ou `1`
**When** j'appuie sur la tuile (≥56px)
**Then** l'app appelle **`counter.increment`** (service HA uniquement — AD-4) ; l'état reflète HA (`0`→`1`→`2`) ; à `2` le geste est **désactivé** ; le reset quotidien vit dans une **automation HA**, pas l'app

### Story 6.4: Composition barre supérieure — `TopBarSlots` (TD-4)

_Ajoutée en cours de sprint (2026-07-17) — **refactor / remboursement TD-4**, préalable à 6.3. La tortue (6.3) est le 4ᵉ élément top-bar → trigger TD-4._

As a Florian,
I want les tuiles HA de la barre supérieure disposées par une couche de composition (`TopBarSlots`) plutôt que par des coordonnées `fixed` posées à la main,
So that ajouter une tuile ne provoque plus de chevauchement et les positions ne sont plus fragiles.

**Acceptance Criteria:**

**Given** `TopBarWeather` (6.2) et `BinTile` (6.1), aujourd'hui frères `fixed` sous le provider (contrainte TD-1)
**When** l'accueil s'affiche
**Then** une **région `fixed` unique** (flex/grid) sous le provider dispose ces tuiles qui **s'écoulent** (aucune coordonnée par-tuile), **sans chevaucher** l'heure ni les contrôles de droite ; **comportement 6.1/6.2 inchangé** (tests verts) ; extensible (la tortue 6.3 s'y insère) ; TD-4 marqué payé

### Story 5.3: Page détail « Aspirateur » (Roborock)

_Ajoutée en cours de sprint (2026-07-16, correct-course) — page profonde **par appareil** (extension du thème « pages de détail » d'Epic 5 / AD-10), pour les infos riches gardées **hors** de la tuile glanceable (Story 2.7)._

As a Florian,
I want une page dédiée à l'aspirateur (état, batterie, nettoyage en cours, consommables, alertes) que j'ouvre depuis sa tuile,
So that j'ai le suivi complet du Roborock sans ouvrir son app.

**Acceptance Criteria:**

**Given** la tuile « Aspirateur » sur l'accueil (Story 2.7)
**When** je la tape (hors boutons d'action)
**Then** une **page dédiée** `/aspirateur` s'ouvre (navigation peu profonde, un niveau — AD-10) avec les **contrôles** (Lancer/Arrêter/Retour base) + un **jeu curé d'infos** : État & batterie · Nettoyage en cours (progression %, surface, durée, pièce) · Consommables (temps restant brosses/filtre/capteurs) · Alertes (erreur, eau, réservoir/serpillière)
**And** un retour « ‹ Accueil » ramène à l'écran d'accueil

**Given** les capteurs Roborock mappés
**When** une valeur est indisponible/obsolète
**Then** elle relève du **pattern d'obsolescence** (AD-6) — jamais de blanc

---

# Home Dashboard v2 — Epic Breakdown

## Overview

Cette section décompose le périmètre **Home Dashboard v2** — la **couche coordination familiale** — en epics et stories implémentables, à partir du PRD v2, de l'Architecture Delta v2 (AD-12…AD-15) et de l'UX Delta v2 (UX-DR18…UX-DR22). v2 **hérite** de tout le socle v1 (Epics 1-6, design system Glass Gradient, infra optimiste/pending Epic 2, pattern d'obsolescence, `TopBarSlots`) et n'ajoute que le neuf.

v2 livre **deux rituels partagés** de natures différentes : **Courses** (surface kiosque read-write sur **NutriClaude/Supabase**, 2ᵉ système de vérité borné, seam isolé `src/nutriclaude/`) et **Arrosage** (pur **HA-natif**, moule tortue de la Story 6.3). Le fil commun : le kiosque est la **vitre unique de la coordination familiale**, que l'état vive dans HA ou dans NutriClaude. Après v2, Florian ne oublie plus **ni le lait ni les plantes**, d'un geste d'enfant depuis la cuisine.

> **Nommage :** l'app nutrition = **NutriClaude** (nom canonique) ; son code interne la nomme **NutriCloud**. Supabase project `ywoubvebmlhtomwgouci`.

## Requirements Inventory (v2)

### Functional Requirements

_(Feature Courses — surface NutriClaude)_

FR-1: **Tuile Courses (accueil)** — afficher le nombre d'Articles **à acheter** (`status = pending`), un aperçu des **derniers ajouts** + **qui** (`added_by`), reflet quasi-temps réel (Realtime) ; fallback « Hors ligne » ; tap → page détail.
FR-2: **Page détail — liste par Rayon** — Articles à acheter **groupés par Rayon** (`grocery_list_by_aisle`) avec libellé, quantité/unité, provenance ; Articles **pris** distincts (section panier) ; fallback « Autres » pour un Rayon inconnu.
FR-3: **Pointer un Article (read-write)** — tap → `status = bought` en **optimiste** (retour < 200 ms) puis **convergence** sur l'écho Realtime ; rollback sur échec ; changement **partagé** au foyer.
FR-4: **Vider le panier (action à fort impact)** — **supprime** tous les Articles `bought` (delete direct sous RLS) ; **toast Undo 6-8 s** restaurant l'état précédent.
FR-5: **Refléter les ajouts multi-canaux NutriClaude** — un Article ajouté hors kiosque (Siri, Google Home, iOS, Claude/MCP, app web) apparaît sur le kiosque en quasi-temps réel avec sa **provenance** ; l'app **n'implémente aucun de ces canaux**.

_(Feature Arrosage — HA-natif)_

FR-6: **Tuile Arrosage (carte « Maison » de l'accueil)** — la tuile plante quitte `TopBarSlots` (décision 2026-11-26, SCP 2026-11-27) et rejoint Aspirateur et Courses dans la carte « Maison » ; elle affiche un **niveau de remplissage** reflétant l'état HA (**vide** = à faire, **plein** = fait) ; état jamais porté par la couleur seule ; obsolescence → AD-6.
FR-7: **Marquer « arrosé »** — tap (≥ 56px) → **service HA** (`counter.increment` ou bascule `input_boolean`) ; la tuile **reflète** le compteur (pattern **reflect-only** des tortues, pas d'optimiste) ; au **quota atteint** le geste est **désactivé**.
FR-8: **Reset quotidien (dépendance HA)** — le reset à minuit vit dans une **automation HA** ; l'app ne planifie rien ; création compteur + automation = **Task 0 HA** (hors app).

_(Feature Consommation — flux d'affichage, HA read-only)_

FR-E1: **Micro-tuile Électricité** — conso et **coût du dernier jour complet** lus depuis les **statistiques à long terme** de HA (source Linky, J-1, `recorder.get_statistics`, AD-17) ; coût **calculé par HA** au tarif HC/HP réel de chaque demi-heure (AD-4) ; **libellé daté** obligatoire (UX-DR30) ; **reflect-only** ; obsolescence AD-17 ; jamais de blanc. _(Amendé 2026-09-25 — `sprint-change-proposal-2026-09-25.md`.)_
FR-E2: **Heures creuses/pleines** — **indicateur de période courante** (depuis HA ; l'app ne calcule **pas** le planning tarifaire — AD-4) ; le **tarif appliqué** au coût suit la période.
FR-E3: **Micro-tuile Eau (SAUR)** — conso (capteur HA) + **coût du jour** dérivé (`conso × prix/m³`) ; clone du patron FR-E1 ; **reflect-only** ; obsolescence AD-6.
FR-E4 _(transverse)_: **Source & prix** — conso = **HA read-only**, sous l'une de deux formes : **capteur** (état d'entité, AD-3/AD-6) quand la source est temps réel, ou **statistique à long terme** (`recorder.get_statistics`, AD-17) quand la source n'existe qu'en J-1 (Linky). Prix = helpers HA `input_number`. **Coût** = statistique de coût **calculée par HA** quand l'intégration la fournit (ha-linky `costs`), sinon dérivation d'affichage `conso × prix` côté app ; **jamais un état persisté côté app** (AD-1). **Repli** = seam read-only isolé (exception AD-2 conditionnelle, précédent NutriClaude) si un fournisseur n'a pas d'intégration HA. _(Amendé 2026-09-25.)_

_(Feature Agenda — HA-natif, lecture par requête)_

FR-A1: **Prochain rendez-vous (accueil)** — afficher le **prochain événement** du jour, reflété depuis HA en **lecture seule** : heure, délai relatif, titre. La **journée complète** vit sur `/agenda` (vue Jour). « Aucun événement aujourd'hui » est un **état affiché**, jamais un blanc (UX-DR27) ; obsolescence → **dernière réponse connue + indicateur** (AD-17). Placement acté : **micro-tuile en barre supérieure** (UX-DR28).
FR-A2: **Page détail Agenda — jour / semaine / mois** — tap sur la micro-tuile → **page profonde** (AD-10) ouvrant sur la **vue Jour**, avec **bascule Jour / Semaine / Mois** ; la plage choisie pilote la requête `calendar.get_events` ; le retour ramène à l'accueil.
FR-A3: **Filtre par calendrier** — montrer/masquer chaque entité `calendar.*` mappée ; le filtre porte le **nom** du calendrier (UX-DR26), cibles **≥ 48px** (NFR2) ; l'état du filtre est **local à la vue, non persisté** (AD-1 — le dashboard ne détient aucun état propre).
FR-A4 _(transverse)_: **Lecture par requête HA** — les plages viennent de **`calendar.get_events`** via `src/hakit/` (AD-17) ; l'app **ne calcule ni récurrences ni fuseaux** (AD-4) ; les `entity_id` des calendriers vivent dans le **mapping central** (AD-7) ; activer l'intégration Google Calendar dans HA = **Task 0**, hors app.

_(Feature Tesla — HA-natif, intégration Tesla Fleet ; ajouté 2026-10-03)_

FR-T1: **Tesla en un coup d'œil (accueil)** — une **carte en colonne droite** (UX-DR38, SCP 2026-11-27) donne **niveau de batterie, autonomie, état de recharge** (fin, limite, puissance) et la température de l'habitacle, et ne parle de verrou, portières, vitres ou coffres **que s'ils sont anormaux** ; **lecture seule** ; tap → page `/tesla`.
FR-T2: **Page détail `/tesla`** — trois cartes **Recharge / Confort / État**, sans scroll ; lecture seule en 12.1, contrôles ajoutés par 12.2-12.4.
FR-T3: **Préconditionnement** — climatisation (marche/arrêt + consigne), dégivrage, sièges avant et volant chauffants, pilotés depuis `/tesla` **et, pour la clim de l'habitacle, depuis la carte de l'accueil** (consigne choisie localement, **un seul envoi** au toucher « Lancer la clim à N° », pour un seul réveil) avec un état intermédiaire **« réveil de la voiture »** (AD-19).
FR-T4: **Recharge** — limite de recharge **par paliers** (80 / 100 %), **ampérage** (8 à 16 A, pas de 1 A), marche/arrêt de la recharge et **planning de recharge en lecture**, depuis `/tesla` (AD-19). _(Élargi par Florian le 2026-11-29, story 12.3 : ampérage et planning.)_
FR-T5 _(transverse)_: **Gestes exclus du kiosque** — klaxon, appel de phares, « faire péter », HomeLink, **conduite sans clé**, ouverture des coffres, de la trappe et des vitres, **déverrouillage**, lecteur multimédia, mise à jour logicielle : **non mappés**, donc impossibles par construction. Raison : écran mural partagé, accessible aux enfants, sans undo possible sur ces gestes (un coffre avant ouvert ne se referme pas à distance ; la conduite sans clé autorise un démarrage sans téléphone). Décision Florian 2026-10-03.
FR-H1: **Ambiance à tendance** — chaque pièce Netatmo montre sa température colorée selon l'écart à sa référence (consigne de la clim pour l'étage, **objectif fixe 20° pour le Salon**), l'écart en texte (« +1,6° / clim »), une flèche de tendance sur 1 h, et le CO₂ coloré (seuils 1000/2000) avec sa flèche. _(SCP 2026-11-27)_
FR-H2: **Scènes** — une rangée de scènes HA déclenchées d'un toucher, avec undo (transfert de FR5 / Epic 3). _(SCP 2026-11-27)_
FR-H3: **Automatisations** — les automatisations choisies montrent leur **dernière exécution** et se **suspendent / réactivent** depuis le kiosque ; elles ne se modifient que dans HA. _(SCP 2026-11-27 ; « prochaine » → « dernière » le 2026-11-29, décision D3 de la story 13.3 : HA n'expose pas la prochaine exécution d'une automatisation, et la calculer dans l'app irait contre AD-4)_
FR-H4: **Lumières** — tuile de résumé (« N allumées » + « Tout éteindre ») et page `/lumieres` : les lumières **configurées**, par étage, allumer/éteindre, paliers d'intensité (25 / 50 / 75 / 100 %), teintes si supportées, commande par étage dès 2 lumières (« Éteindre l'étage », sans veilleuse). _(SCP 2026-11-27 ; amendé 13.4, D1–D4, 2026-11-30)_
FR-H5: **Volets** — tuile de résumé (« N ouverts » + « Tout fermer ») et page `/volets` : 7 pièces par étage, ▼ ■ ▲, position, commande par étage et pour toute la maison, avec undo. _(SCP 2026-11-27)_
FR-E5: **Répartition heures creuses / pleines** — sur `/electricite`, part en kWh et en coût de chaque période, pour le jour ou le mois affiché. _(SCP 2026-11-27)_

### Non-Functional Requirements

_(Aucun NFR neuf en v2 — les NFR v1 s'appliquent et sont étendus.)_

NFR1: **Rapidité** — retour visuel de pilotage **< 200 ms** (pointer un Article en optimiste).
NFR2: **Simplicité / enfants** — cibles tactiles **≥ 48px** (Courses) / **≥ 56px** (geste Arrosage).
NFR4: **Robustesse** — jamais de blanc + indicateur d'obsolescence ; **étendu à une source non-HA** (NutriClaude injoignable / JWT expiré).
NFR5: **Réseau** — NutriClaude/Supabase = source **cloud** ⇒ Courses en obsolescence si internet coupé (même classe que Netatmo/Arlo).
NFR6: **Réversibilité** — **undo** (~6-8 s) sur « Vider le panier ».

### Additional Requirements

_(from Architecture Delta v2 — AD-12…AD-15, amendements AD-1/AD-2, Task 0, bords durs)_

- **[AD-1 amendé — borné]** HA reste la vérité unique pour **toute la domotique + l'Arrosage** ; la feature **Courses** consomme un **2ᵉ système de vérité** (NutriClaude/Supabase), contexte borné déjà possédé par une app dédiée. **Aucun backend propre au dashboard** n'est créé — on est **client** d'un backend existant.
- **[AD-2 amendé — 2ᵉ exception]** Le seam **`src/nutriclaude/`** (client `@supabase/supabase-js`) accède à NutriClaude. **Jamais fusionné** avec `src/hakit/` ; les deux couches d'état restent séparées (pas de store commun).
- **[AD-12]** Source Courses : `public.grocery_list_items` (RLS foyer). Lecture = vue `grocery_list_by_aisle` (pending, `security_invoker`) + table filtrée `status='bought'`. Écriture = `update status→bought` (pointer) et `delete` des `bought` (vider). **Pas de cache persistant** (miroir AD-3). Seam isolé.
- **[AD-13]** Auth : compte **« cuisine » dédié** membre du foyer ; login **email+password** une fois ; session (**refresh token**) en **secret runtime gitignoré, non bundlé** (extension AD-8) ; **clé `anon` + URL uniquement**, **jamais `service_role`**.
- **[AD-14]** Optimiste + obsolescence **découplés du transport** : Courses = optimistic UI dans la **couche state** (réutilise Epic 2), **convergence via Supabase Realtime** + refetch ; obsolescence = perte Realtime / échec refresh JWT → indicateur **« Hors ligne »**, jamais de blanc.
- **[AD-15]** Pattern **« rituel partagé »** (généralisation Epic 6) : **lire** un état partagé → **rendre** en tuile (défaut / actif / **stale**) → **faire avancer** via un service. **Transport pluggable** : `@hakit`/HA (Arrosage) ou `@supabase`/NutriClaude (Courses). Composants communs : tuile, toast Undo, indicateur d'obsolescence, planchers a11y.
- **[Task 0 — hors-repo, préalables]** HA : entité compteur Arrosage (`counter.plantes_arrosees` 0..1 ou `input_boolean`) + automation reset minuit. NutriClaude : activer Realtime sur `grocery_list_items` ; créer + onboarder le compte « cuisine » dans le foyer ; fournir `SUPABASE_URL` + `anon key` + identifiants cuisine (secret runtime gitignoré).
- **[Bords durs Courses]** La RPC `generate_grocery_list_from_menu` **supprime tout le pending** puis régénère → traiter la liste pending comme **remplaçable en bloc** ; un pointage optimiste peut viser une ligne disparue → **converger vers la vérité serveur**. **Pas d'`updated_at`** ⇒ convergence par refetch/Realtime, pas par timestamp. **Fallback polling 15-30 s** si Realtime pose problème.
- **[AD-16 amendé (2026-09-25) — Flux de consommation : lecture HA read-only, capteur OU statistique]** La conso élec/eau vient de HA en **lecture seule**, sous deux formes selon la source : **(a)** un **capteur** (état d'entité — reflet AD-3, obsolescence AD-6, mapping AD-7) quand la donnée est temps réel ; **(b)** une **statistique à long terme** (`recorder.get_statistics`, lecture par requête AD-17, identifiant de statistique dans le mapping AD-7 au même titre qu'un `entity_id`) quand la donnée n'existe qu'en **J-1** (Linky, `linky:<PRM>`). En (b), la tuile affiche le **dernier jour complet** et le **dit** (UX-DR30). Le **coût** reste une valeur d'affichage **jamais persistée côté app** (AD-1) : **calculé par HA** quand l'intégration produit une statistique de coût (ha-linky `costs`), sinon `conso × prix` côté app. Les **prix** et le **planning HC/HP** vivent dans HA (AD-4) — y compris pour le calcul de coût de l'add-on, alimenté par un capteur template de prix courant, jamais par des horaires dupliqués. Source par fournisseur **vérifiée/activée en Task 0** ; **repli** = seam read-only isolé (exception AD-2 conditionnelle, précédent `src/nutriclaude/`) si un fournisseur n'a pas d'intégration HA.
- **[AD-17 — Lecture par requête : service HA à réponse, bornée au seam]** Les événements d'agenda ne sont **pas un état d'entité** : `calendar.*` n'expose que l'événement **courant/suivant**. Une **plage** (jour, semaine, mois) s'obtient par **`calendar.get_events`**, un service HA **qui retourne des données** (`callService` + `returnResponse: true`, exposé par `@hakit/core`). Ce mode reste **dans `src/hakit/`** — **aucune exception AD-2, aucun secret client**, contrairement à AD-12. Il **n'entre ni dans la couche pending (AD-11) ni dans l'optimisme (AD-5)** : c'est de la lecture. En revanche il a sa **propre politique de fraîcheur** — la réponse est datée de sa requête, **non poussée par le WebSocket** — donc **l'obsolescence AD-6, fondée sur l'état d'entité, ne la couvre pas** : rafraîchissement explicite (changement de plage, retour au premier plan, période), et sur échec **dernière réponse connue + indicateur d'obsolescence**, jamais de blanc. L'app **ne calcule ni récurrences ni fuseaux** — `get_events` renvoie les occurrences déjà déployées (AD-4). Précédent : `useHistory` (sparklines, Story 1.5) fait déjà cohabiter donnée récupérée et état reflété. **Deuxième instance (2026-09-25) : les statistiques à long terme.** Une statistique du recorder (ex. `linky:<PRM>`) n'a **ni état, ni entité, ni événement** ; elle se lit par **`recorder.get_statistics`** (`callService` + `returnResponse: true`, HA ≥ 2025.1), avec `period`, `types` (`change` pour l'énergie d'une période) et `units` (conversion Wh → kWh **par HA**). Mêmes règles : dans `src/hakit/`, fraîcheur propre (la réponse est datée de sa requête), rafraîchissement explicite (jour civil, connexion, premier plan, **et une relance horaire** parce que l'import J-1 tombe entre 6h et 10h30), dernière réponse + obsolescence sur échec, jamais de blanc. L'app **ne découpe ni ne somme** des périodes : elle demande à HA la granularité qu'elle affiche (AD-4). Aucune exception AD-2. **Précision (2026-09-27, Story 9.5) :** la même commande sert les périodes `month` (HA les accepte déjà), et une **fenêtre tronquée** (`end_time` en cours de mois) rend le `change` de la portion demandée — c'est ainsi qu'un mois en cours se compare « à date » à ses références, **sans somme côté app**.
- **[AD-19 — Véhicule : voiture endormie ≠ obsolète ; commande à réveil]** _(Ajouté 2026-10-03, Epic 12. Numéro choisi après AD-18, qui vit sur la branche `feat/11-1-…` — pas de collision au merge.)_ La Tesla est reflétée par l'intégration **Tesla Fleet** de HA (entités ordinaires : AD-3, mapping AD-7). **(a) Lecture.** Une voiture **endormie** n'est **pas** une source obsolète : le WebSocket est vivant, les entités gardent leurs dernières valeurs, AD-6 ne voit rien — et c'est correct. Mais ces valeurs sont **figées** : les afficher nues ferait passer un niveau de batterie d'hier soir pour un relevé frais (même défaut que UX-DR30). L'état **en ligne / endormie** vient de `binary_sensor.parking_tesla_statut` ; quand il est `off`, la surface le **dit** et **date** les valeurs par le `last_changed` de ce capteur (l'heure d'endormissement ≈ dernier relevé). `last_reported` **n'est pas utilisable** : le client WebSocket (`home-assistant-js-websocket`, `entities.js`) ne mappe que `lc`/`lu` — vérifié 2026-10-03. Le comportement exact des entités pendant le sommeil (valeurs gardées ou `unavailable`) est **à observer en Task 0 de 12.1**, pas supposé. **(b) Commande (12.2+).** Une commande sur voiture endormie la réveille d'abord : **10 à 30 s** avant l'écho, contre < 1 s pour la maison. C'est AD-5 avec un **état transitionnel « réveil »** qui n'est **pas** un échec (comme `returning` pour l'aspirateur), et un **délai d'expiration propre au véhicule**, mesuré en Task 0 de 12.2 — jamais le délai par défaut de la couche pending. **(c) Mapping.** Les entités Tesla vivent dans une **config dédiée** (`teslaConfig()`), **jamais dans `ENTITIES`** : `climate()` renvoie le premier `climate` du mapping et `roomSensors()` exige une pièce — y verser la voiture détournerait silencieusement la tuile Climatisation de l'étage.

### UX Design Requirements

_(from UX Delta v2 — numérotation continue après UX-DR17 de v1)_

UX-DR18: **Token `accent-courses = #ff6faf` (rose)** — accent neuf, **non-vert** (vert réservé sécurité) ; usage identique aux autres accents (teinte de tuile « à acheter », glow léger, icône panier, chrome des contrôles Courses), jamais décoratif. **Arrosage n'a pas d'accent** — son état est porté par le niveau de remplissage.
UX-DR19: **Tuile Courses (accueil)** — tuile givrée `{components.device-tile}`, teintée `accent-courses` si liste non vide ; **grand compteur** N (tabular-nums) + « à acheter » ; **aperçu des derniers Articles** + **provenance** (qui + horodatage relatif) ; chevron → détail. Obsolescence = `{components.device-tile-stale}` (bordure dashed + pill « Hors ligne » + dernier compteur), **jamais de blanc ni de spinner**. Placement = tuile de **coordination** groupée avec l'Ambiance.
UX-DR20: **Page détail Courses (`/courses`)** — en-tête fil d'Ariane + **chip « N à acheter · M pris »** (tabular-nums) + bouton **« Vider le panier »** ; corps **groupé par Rayon** (`{components.section-card}`, en-tête restant/total) ; **scroll vertical toléré** (exception no-scroll pour page profonde) ; **ligne d'Article** = case ≥48px + libellé + quantité/unité + provenance ; Articles **pris** barrés en section « panier » ; **`{components.undo-toast}`** sur vider ; stale → interactions destructives désactivées. **Retrait de la barre « voix » du mock**.
UX-DR21: **Provenance** = **personne** (`added_by`, prénom `display_name`) + **icône recette** si `recipe_id` ; **pas** de badge canal voix/note (correction du mock) ; **pas d'avatar** en v2.
UX-DR22: **Tuile Arrosage (carte « Maison »)** — **clone du moule `TurtleTile`** (Story 6.3) avec `maximum: 1`, **retirée de `TopBarSlots`** le 2026-11-27 (SCP, la barre passe à 5 puces) et dimensionnée comme ses voisines Aspirateur / Courses ; état = **niveau de remplissage** bas→haut (vide→plein) + icône plante lisible, **pas de texte de statut**, `aria-label` ; geste **≥56px** si `!done && !stale` → service HA ; **disabled** à plein jusqu'au reset ; **reflect-only** (pas d'optimiste) ; obsolescence → non-interactive.
UX-DR23: **Micro-tuiles Consommation (`TopBarSlots`)** — moule météo/tortue/plante, chip **neutre** (pas d'accent device). **Anatomie (variante B)** : icône + **coût du jour affiché** (€, tabular-nums) en **valeur héros** + **sous-ligne conso** (kWh / m³ sur la tuile) **+ libellé daté quand le jour n'est pas aujourd'hui** (UX-DR30) ; pill d'état HC/HP à droite (élec). **Au tap** : ~~popover tarifaire~~ → **page détail `/electricite`** (décision Florian 2026-07-23, Story 9.1) = coût + conso du jour affiché, **les deux prix** (HC & HP) avec le **tarif appliqué marqué** + la **prochaine bascule** (« passage en pleines à HH:MM »). **Obsolescence** = dernière valeur connue ; **pill « Hors ligne · HH:MM » sur la page détail**, atténuation seule sur la chip (règle de famille 9.1/10.1 : pas de pill sur la chip), bordure dashed `{colors.stale}`, **jamais de blanc ni de spinner** (AD-6) ; pour une source J-1, l'horodatage est celui de la **requête**, pas d'un relevé (AD-17). _(Amendé 2026-09-25.)_ **Densité (à trancher au build)** : selon l'espace réel des autres slots, **1 chip « Conso » fusionnée** (élec+eau) **ou 2 chips distinctes** ; libellé période responsive (« Creuses/Pleines » si place, « HC/HP » compact sinon).
UX-DR24: **Indicateur Heures Creuses/Pleines** — **icône lune (Creuses) / soleil (Pleines) + libellé**, sur **pill neutre sans teinte sémantique** : le **vert est proscrit** (réservé sécurité, UX-DR18) et la palette d'accents est saturée → l'état est porté par **icône + mot**, jamais la couleur (UX-DR14). Le **tarif appliqué** au coût **suit la période courante**. **Pas de nouvel accent** de domaine.
UX-DR25: **Budget vertical de l'accueil — contrainte dure** _(réécrit SCP 2026-11-27)_. 748 px − padding 48 − barre 56 − gap 14 = **~630 px par colonne**. Chaque colonne de la direction B (UX-DR11) est mesurée séparément ; une carte qui dépasse sa colonne se résume (ligne compacte) au lieu de pousser. Mesure gardée par un **test** (TD-9, payé en 13.1), plus seulement par la preuve iPad. _Ancienne version (2026-07-27, rangées par étage) : 179 px libres, une 3ᵉ rangée ne rentrait pas._
UX-DR26: **Couleur de calendrier jamais seule.** Si les événements sont teintés par calendrier, la distinction porte **aussi** un libellé ou un glyphe (instancie UX-DR14). Le filtre affiche le **nom** du calendrier, pas une pastille de couleur seule.
UX-DR27: **Agenda vide = un rendu, pas du vide.** « Aucun événement aujourd'hui » est un état à part entière — jamais un blanc ni un spinner (AD-6/NFR4) — et la surface conserve **la même empreinte** qu'avec des événements, pour éviter le saut de mise en page au chargement (mêmes hauteurs de lignes fixes que les cartes de pièce, Story 1.5).
UX-DR28: **Agenda sur l'accueil = micro-tuile « prochain rendez-vous ».** Décidé par Florian le 2026-07-27 sur maquettes (`ux-designs/ux-home-dashboard-2026-07-27/inputs/mock-agenda-approches.html`, approche A). L'accueil ne répond qu'à **une** question — *qu'est-ce qui arrive ensuite ?* : libellé **PROCHAIN**, heure (tabular-nums), **délai relatif** (« dans 4h »), titre tronqué sur une ligne. Le libellé est **obligatoire** — une icône calendrier seule serait du *mystery meat*. Moule `TopBarSlots`, **hauteur 52px** identique aux 4 micro-tuiles existantes (mesuré sur maquette) : **coût nul sur la grille**, les 179px de UX-DR25 restent intacts. **Écartées :** la tuile-journée en 5ᵉ colonne (toute la rangée RDC tombe de 237 à 187px, sparklines −21% — régression sur des tuiles qui allaient bien) et la bande temporelle pleine largeur (consomme la totalité du budget vertical, moule sans précédent dans le code). **Réversible :** passer de A à B ou C ne jette rien, le chemin de lecture (AD-17) est identique dans les trois.
UX-DR29: **Page `/agenda` — jour, semaine en 7 rangées, mois en grille 7×6.** Mesuré sur maquette (`mock-agenda-detail.html`) : le chrome (barre 52 + fil d'Ariane 34 + rangée de contrôle 52 + paddings et gaps) laisse **~524px** de grille. **Mois** = 42 cellules de **134×79px** portant le numéro du jour, **2 puces d'événement** et un « +N » — vérifié sans débordement sur 4 cellules denses. **Semaine** = **7 rangées** de ~70px, **pas 7 colonnes** : à 134px de large une colonne-jour tronque tout, alors qu'en rangée chaque jour porte son nom, sa date et ses événements en clair. **Bascule et filtres partagent une seule rangée** (52px au lieu de 108) — c'est ce qui rend le mois respirable. Un calendrier masqué reste **visible et rappelable** (Nielsen 3), signalé par **trois** marques simultanées : bordure pointillée, texte barré, pastille grisée (jamais la couleur seule, UX-DR14/UX-DR26).
UX-DR30: **Donnée différée = valeur datée.** Toute valeur qui n'est **pas** celle d'aujourd'hui porte **sa date dans son libellé** — « Hier · mer. 24 », « Avant-hier · mar. 23 » — jamais un chiffre nu qu'on lirait comme courant. Le libellé suit le jour réellement affiché (le **dernier jour complet disponible**), pas un jour calendaire supposé. L'absence de tout jour disponible est un **état rendu** (« Pas encore de relevé »), même empreinte que la version peuplée (UX-DR27). Instancie UX-DR14 (le sens ne repose jamais sur une seule modalité) pour la dimension temporelle. _(Ajouté 2026-09-25, Story 9.4 — une durée ou un coût périmé est indiscernable d'un chiffre frais, leçon AD-18b.)_
UX-DR31: **Page `/electricite` navigable — même moule que `/agenda` (UX-DR29).** Une **rangée de contrôle unique de 52px** sous « ‹ Accueil » : bascule **Jour / Mois**, flèches **‹ ›**, rappel de période en mots, bouton de retour **« Dernier relevé »** — pas « Aujourd'hui » (il n'existe pas pour une source J-1, UX-DR30), pas « Hier » (faux avant l'import du matin). L'ancrage ne dépasse **jamais** le dernier jour complet ni le mois en cours ; un contrôle en butée reste **actif et idempotent**, jamais `disabled` (précédent 6.1/10.2). Les **variations** (vs mois précédent, vs même mois l'an dernier) sont des pourcentages **signés en mots et en chiffres** (« vs août : conso +12 % · coût +9 % ») — jamais la couleur seule (UX-DR14) ; une référence absente ou nulle rend « — », jamais 0 (AD-16). Le mois en cours porte « à date (N j) » dans son titre. _(Ajouté 2026-09-27, Story 9.5.)_
UX-DR32: _(Remplacé par UX-DR38 le 2026-11-27, SCP : la Tesla quitte la 5ᵉ colonne RDC pour une carte en colonne droite.)_ ~~**Tuile Tesla — 5ᵉ colonne de la rangée RDC.** Décidé par Florian le 2026-10-03 (option B) : la rangée RDC passe de 4 à 5 tuiles (Salon · Aspirateur · Courses · Bureau · **Tesla**), donc d'environ **237 à 190px** de large pour **toutes** ses tuiles ; l'étage reste à 4. La barre supérieure n'est **pas** touchée (déjà saturée, 6 éléments). Coût assumé : c'est l'option écartée pour l'agenda en 10.1 (sparklines −21 %, mesuré en 10.1) ; **preuve sur l'iPad obligatoire** (TD-9). Anatomie : en-tête « Tesla » ; **valeur héros = niveau de batterie** (tabular-nums) ; autonomie en km **entiers** ; une ligne d'**état de recharge en mots** (« Débranchée », « En charge · pleine à 6 h 40 », « Charge terminée ») ; une ligne d'**alerte seulement si anormal** (« Non verrouillée », « Portière ouverte », « Vitre ouverte », « Coffre ouvert ») — rien quand tout va bien (Nielsen 8) ; pied **« En ligne »** ou **« Endormie · depuis HH:MM »** (AD-19a). Lecture seule : **aucun bouton sur la tuile**, la tuile entière ouvre `/tesla`.~~
UX-DR33: **Page `/tesla` — trois cartes, zéro scroll.** Fil d'Ariane « ‹ Accueil · Tesla » + rappel de fraîcheur (AD-19a) dans la même rangée ; puis **Recharge** (niveau, autonomie, état, limite, puissance, vitesse, énergie ajoutée, fin de charge, câble), **Confort** (températures intérieure/extérieure, climatisation et consigne, dégivrage, sièges, volant), **État** (verrou, sentinelle, portières, vitres, coffres, trappe, « À la maison » / « Hors de la maison »). En 12.1, les états de confort s'affichent en **texte**, jamais sous une forme qui ressemble à un interrupteur (Nielsen 4 : ce qui a l'air touchable doit l'être). Un champ **sans objet** (fin de charge hors charge) rend « — », jamais « Hors ligne » : seule l'entité héros (niveau de batterie) décide de l'obsolescence de la surface.
UX-DR34: **Ligne de pièce (Ambiance)** — nom + icône (lit / canapé) ; à droite la température (24–26 px, tabular-nums) colorée selon l'écart (±0,5° neutre ; +0,5 à +2° `t-warm` ; > +2° `t-hot` = `security-alert` ; < −0,5° `t-cool`) + flèche ↑→↓ ; en dessous l'écart en texte (« +1,6° / clim », « +1,4° / obj. 20° », « ≈ consigne ») ; pastille CO₂ (ok / warn / alert existants) avec flèche (±100 ppm/h). La couleur n'est jamais seule (UX-DR14). Toucher → page Pièce. _(SCP 2026-11-27)_
UX-DR35: **Tuiles de résumé Lumières / Volets** — accent du domaine, « N allumées » / « N ouverts », **un** bouton d'action groupée (« Tout éteindre » / « Tout fermer », undo), le reste de la tuile ouvre la page. Pages `/lumieres` et `/volets` : grille 4 colonnes, rangée RDC puis rangée Étage, 4ᵉ case de l'étage = commande « Tout l'étage » ; 56 px pour Gaspard et Nathan. _(SCP 2026-11-27)_ _Amendé 13.4 (2026-11-30) : la tuile Lumières est sous l'Ambiance, **pleine largeur et en ligne tant que la tuile Volets n'existe pas** ; « Tout l'étage » seulement sur un étage de 2 ou 3 lumières ; seules les lumières configurées ont une carte._
UX-DR36: **Scènes** — boutons de 76 px, icône + nom ; **Automatisations** — ligne icône + nom + dernière exécution en mots (« Dernière : hier 23:41 », D3 de la 13.3) + pastille « Active / Suspendue » (≥ 44 px, état en mots). Page `/automatisations` : une phrase par automatisation, et ce que fait chaque scène. _(SCP 2026-11-27)_
UX-DR37: **Icônes** — SVG inline au trait, `currentColor`, **toujours avec un libellé** ; aucun emoji dans l'interface. _(SCP 2026-11-27)_
UX-DR38: **Carte Tesla (accueil, colonne droite)** — niveau (30 px) + autonomie + état de recharge ; barre de niveau avec repère de limite ; « Pleine à HH:MM · lim. N % » ; ligne Habitacle (dedans / dehors) + −/+ local + bouton « Lancer la clim à N° » (52 px) ; états réveil / en marche / échec en mots ; alerte verrou/portières/vitres/coffres **seulement si anormale** ; pied « En ligne » / « Endormie · depuis HH:MM » (AD-19a). _(SCP 2026-11-27, remplace UX-DR32)_
UX-DR39: **Carte Extérieur** — une ligne par caméra : nom, état (« Calme · dernier passage HH:MM »), batterie ; **aucune image** sur l'accueil (batterie) ; toucher → `/cameras`. _(SCP 2026-11-27)_
UX-DR40: **Camembert heures creuses / pleines** — donut à 2 parts, tokens `tariff-creuses` / `tariff-pleines`, **étiquettes directes** (kWh, part, coût) + une phrase de conclusion ; légende par nom. Validateur : séparation CVD OK (ΔE 9,8 protan), luminosité hors plage pour fond sombre → les étiquettes directes sont obligatoires. _(SCP 2026-11-27)_

### FR Coverage Map (v2)

FR-6: Epic 7 — Tuile Arrosage (remplissage, reflet HA)
FR-7: Epic 7 — Marquer « arrosé » (service HA, reflect-only)
FR-8: Epic 7 — Reset quotidien (automation HA, Task 0)
FR-1: Epic 8 — Tuile Courses (accueil) : lecture, compteur pending, Realtime, obsolescence
FR-2: Epic 8 — Page détail par Rayon
FR-3: Epic 8 — Pointer un Article (write optimiste + convergence)
FR-4: Epic 8 — Vider le panier (delete + undo)
FR-5: Epic 8 — Reflet des ajouts multi-canaux (Realtime + provenance)
FR-E1: Epic 9 — Micro-tuile Électricité (9.1 patron + 9.4 source statistiques J-1)
FR-E2: Epic 9 — Heures creuses/pleines (période courante HA + tarif appliqué)
FR-E3: Epic 9 — Micro-tuile Eau (SAUR, conso + prix + coût)
FR-E4: Epic 9 — Source HA read-only (capteur ou statistique) + prix config + repli seam (transverse)
FR-A1: Epic 10 — Prochain rendez-vous sur l'accueil (micro-tuile, lecture HA par requête)
FR-A2: Epic 10 — Page détail Agenda (bascule Jour / Semaine / Mois)
FR-A3: Epic 10 — Filtre par calendrier
FR-A4: Epic 10 — Lecture par requête `calendar.get_events` (transverse)
FR-T1: Epic 12 — Tesla en un coup d'œil (carte colonne droite, lecture)
FR-T2: Epic 12 — Page détail `/tesla` (lecture en 12.1)
FR-T3: Epic 12 — Préconditionnement (commande à réveil, AD-19)
FR-T4: Epic 12 — Recharge (limite par paliers, marche/arrêt)
FR-T5: Epic 12 — Gestes exclus du kiosque (transverse)
FR-E5: Epic 9 — Répartition heures creuses / pleines (story 9.6)
FR-H1: Epic 13 — Ambiance à tendance
FR-H2: Epic 13 — Scènes (ex-FR5 / Epic 3)
FR-H3: Epic 13 — Automatisations (suspendre / réactiver)
FR-H4: Epic 13 — Lumières (résumé + page)
FR-H5: Epic 13 — Volets (résumé + page, ex-story 2.5)

## Epic List (v2)

### Epic 7: Arrosage des plantes
Une **tuile plante** dans la barre supérieure qui se remplit d'un tap et se réarme chaque jour via automation HA — le rituel d'arrosage quotidien visible et actionnable, sur le **moule prouvé des tortues** (Story 6.3). Pur HA-natif, reflect-only. Après cet epic, Florian voit d'un coup d'œil si l'arrosage du jour est fait et le valide d'un doigt ; le pattern « rituel partagé » (AD-15) est re-validé côté HA.
**FRs covered:** FR-6, FR-7, FR-8

### Epic 8: Courses — coordination au kiosque (surface NutriClaude)
Le kiosque devient la **vitre read-write** de la liste de courses du foyer : voir ce qui reste à acheter, pointer d'un doigt, vider le panier — en consommant **directement** NutriClaude/Supabase, **isolément** de HA (seam isolé `src/nutriclaude/`, auth compte « cuisine », adapter optimiste/stale hors-@hakit). Après cet epic, la liste partagée du foyer se consulte et s'avance depuis la cuisine, sans rouvrir le téléphone.
**FRs covered:** FR-1, FR-2, FR-3, FR-4, FR-5

### Epic 9: Consommation — flux élec & eau (coup d'œil coûts)
Des **micro-tuiles** dans la barre supérieure (moule météo/tortue/plante, Story 6.4) qui reflètent en lecture seule la **conso élec & eau** depuis HA et en donnent le **coût du dernier jour disponible** — **hier** pour Linky (donnée J-1, statistiques HA, Story 9.4), le jour courant si un capteur temps réel existe — avec l'**état heures creuses/pleines**. Purement **HA-natif read-only** (Story 1.5 comme précédent), *reflect-only*, **zéro nouveau backend** si les capteurs HA existent. Après cet epic, Florian voit d'un coup d'œil ce que consomment élec & eau, à quel tarif, sans quitter l'accueil.
**FRs covered:** FR-E1, FR-E2, FR-E3, FR-E4, FR-E5

### Epic 10: Agenda — coup d'œil sur la journée
Les événements **Google Calendar** du foyer, reflétés depuis HA en lecture seule : le **prochain rendez-vous** en micro-tuile sur l'accueil (UX-DR28), et une **page profonde jour / semaine / mois** avec un **filtre par calendrier**. HA-natif de bout en bout (intégration Google côté HA, **aucun secret côté kiosque**, aucun second seam) — mais un **mode de lecture neuf** : la plage vient d'un **service à réponse** (`calendar.get_events`, AD-17), pas d'un état d'entité. Après cet epic, Florian sait ce qui l'attend en passant dans la cuisine, et déplie sa journée, sa semaine ou son mois d'un tap.
**FRs covered:** FR-A1, FR-A2, FR-A3, FR-A4

### Epic 12: Tesla — état et préconditionnement
La **Tesla Model 3** du foyer, garée sur le parking privé avec sa borne, reflétée depuis HA (intégration **Tesla Fleet**, commandes fonctionnelles) : une **carte en colonne droite** de l'accueil (UX-DR38, SCP 2026-11-27) qui répond à « branchée ? chargée ? » sans ouvrir l'appli Tesla, une **page `/tesla`**, puis les gestes **réversibles** — préchauffer, dégivrer, régler la recharge. Les gestes à conséquence irréversible ou dangereuse depuis un écran partagé sont **exclus par construction** (FR-T5). Nouveauté technique : une source qui **dort** (AD-19). Après cet epic, Florian sait en passant dans la cuisine si la voiture sera prête, et la préchauffe d'un geste les matins d'hiver.
**FRs covered:** FR-T1, FR-T2, FR-T3, FR-T4, FR-T5

### Epic 13: Accueil par domaine (direction B)
Refonte de l'accueil décidée par Florian le 2026-11-26 sur maquettes (`ux-designs/ux-home-dashboard-2026-11-26/`) : trois colonnes par domaine (Ambiance · scènes & automatisations · Tesla / Extérieur / Maison) au lieu des rangées par étage, pour accueillir caméras, Tesla, lumières, volets, scènes et automatisations **sans scroll**. Après cet epic, chaque appareil des 7 pièces est atteignable en un toucher (résumé) ou deux (page). Créé par SCP 2026-11-27.
**FRs covered:** FR9 (refonte), FR-H1, FR-H2, FR-H3, FR-H4, FR-H5

## Epic 7: Arrosage des plantes

Le rituel d'arrosage quotidien, pur HA-natif, sur le moule prouvé des tortues (Story 6.3). Une tuile plante dans la barre supérieure reflète l'état HA, se valide d'un tap, se désactive au quota, et se réarme via automation HA.

### Story 7.1: Tuile Arrosage (barre supérieure)

_Rituel HA-natif quotidien, clone du moule `TurtleTile` (Story 6.3) avec `maximum: 1`. Reflect-only._

As a Florian,
I want une tuile plante dans la barre supérieure qui se remplit quand l'arrosage du jour est fait et se réarme chaque jour,
So that je vois d'un coup d'œil si j'ai arrosé et je le valide d'un doigt en passant, sans y penser.

**Acceptance Criteria:**

**Given** l'entité HA compteur (`counter.plantes_arrosees` 0..1, ou `input_boolean`) + l'automation de reset minuit **créées côté HA (Task 0, hors app)**
**When** l'accueil s'affiche
**Then** une **tuile plante** s'insère dans `TopBarSlots` (Story 6.4), aux côtés de météo/tortues, **visible en permanence**, réutilisant la structure `TurtleTile`/`BinTile` (radius, `backdrop-blur`, icône SVG locale)

**Given** l'état HA du compteur
**When** la tuile se rend
**Then** son **fond se remplit de bas en haut** — **vide** (0 = à arroser) → **plein** (1 = arrosé) — avec l'**icône plante** lisible par-dessus ; l'état est **jamais porté par la couleur seule** (UX-DR14/UX-DR22), **pas de texte de statut**, `aria-label` = « Arrosage : à faire / fait »

**Given** l'arrosage du jour **pas encore fait** et l'entité **non obsolète**
**When** je tape la tuile (cible **≥ 56px**, geste enfant NFR2)
**Then** un **service HA** est appelé (`counter.increment` sur `counter.plantes_arrosees`, ou bascule `input_boolean`) et la tuile **reflète** le compteur en **reflect-only** (pattern des tortues — écho HA < 1 s, **pas d'optimiste local**)

**Given** le compteur au **quota (plein, = 1)**
**When** la tuile se rend
**Then** le geste est **désactivé** (`disabled`) et la tuile **reste visible pleine** jusqu'au **reset minuit** (automation HA — l'**app ne planifie rien**, FR-8)

**Given** l'entité `unavailable`/`unknown`/déconnectée
**When** la tuile se rend
**Then** elle passe **non interactive** (via `useEntityValue`/`isStale`) selon le pattern d'obsolescence (AD-6) — jamais de blanc

## Epic 8: Courses — coordination au kiosque (surface NutriClaude)

Le kiosque devient la vitre read-write de la liste de courses du foyer. Ce contexte borné (nutrition) vit dans NutriClaude/Supabase — un 2ᵉ système de vérité, consommé directement via un seam isolé `src/nutriclaude/`, jamais fusionné avec la couche HA. Les stories procèdent en tranches verticales : fonder le seam + auth + lecture (tuile), puis la page détail en lecture, puis l'écriture (pointer), puis l'action destructive (vider le panier).

> **Task 0 (hors-repo, préalable à cet epic) :** activer Realtime sur `grocery_list_items` (publication `supabase_realtime`) ; créer + onboarder le compte « cuisine » dans le foyer ; fournir au kiosque `SUPABASE_URL` + `anon key` + identifiants cuisine (secret runtime gitignoré).

### Story 8.1: Seam NutriClaude & tuile Courses (lecture)

_Tracer bullet : établit le seam isolé, l'auth compte « cuisine », le chemin de lecture Realtime, et la tuile d'accueil. Livre le coup d'œil (FR-1) et le reflet multi-canaux (FR-5) sur la tuile. Fonde AD-12/AD-13/AD-14._

As a Florian,
I want une tuile Courses sur l'accueil qui reflète en quasi-temps réel le nombre d'Articles à acheter du foyer et les derniers ajouts,
So that je vois d'un coup d'œil ce qu'il reste à acheter sans rouvrir mon téléphone.

**Acceptance Criteria:**

**Given** un seam isolé `src/nutriclaude/` (client `@supabase/supabase-js`) **jamais fusionné** avec `src/hakit/` (AD-2, 2ᵉ exception) et le **compte « cuisine »** onboardé dans le foyer (Task 0 NutriClaude)
**When** l'app démarre
**Then** le client Supabase s'authentifie **une fois** (email+password), persiste la **session (refresh token)** depuis un **secret runtime gitignoré, non bundlé** (AD-13/AD-8), en **`anon key` + URL uniquement** (jamais `service_role`)
**And** aucun secret n'apparaît dans le bundle ni dans le dépôt

**Given** la RLS foyer active (`grocery_all`, `household_id = current_household_id()`)
**When** la tuile lit l'état
**Then** elle affiche un **grand compteur N** d'Articles `pending` (`{typography.numeric-lg}`, tabular-nums) + label « à acheter », borné au foyer par la RLS

**Given** des Articles présents
**When** la tuile se rend
**Then** elle est **teintée `accent-courses` (#ff6faf)** si la liste est non vide (neutre si vide), montre l'**icône panier**, un **aperçu des derniers Articles** (ex. « Poivrons, Lait, Café +9 ») et la **provenance de la dernière maj** = *qui* (`added_by`, prénom) + horodatage relatif
**And** un **chevron** ouvre la page détail (AD-10)

**Given** un Article ajouté **hors kiosque** (Siri, Google Home, iOS/Shortcut, Claude/MCP, app web NutriClaude)
**When** l'écho **Realtime** arrive (abonnement sur `grocery_list_items` ; **fallback polling 15-30 s** si Realtime indisponible)
**Then** le compteur et l'aperçu se mettent à jour en **quasi-temps réel** avec la provenance — **sans** que l'app implémente aucun de ces canaux (FR-5)

**Given** NutriClaude **injoignable** (réseau coupé, JWT expiré, perte de l'abonnement Realtime)
**When** la tuile se rend
**Then** elle applique `{components.device-tile-stale}` — **dernier compteur connu** + **pill « Hors ligne »** primaire, **jamais de blanc ni de spinner** (équivalent AD-6 pour source non-HA, AD-14)

### Story 8.2: Page détail « Courses » — liste par Rayon (lecture)

_Page profonde (AD-10) en lecture seule : tous les Articles groupés par Rayon, section panier pour les pris. Reflète les ajouts multi-canaux (FR-5) sur la page._

As a Florian,
I want une page détail qui liste tous les Articles groupés par Rayon,
So that je vois précisément ce qu'il reste à acheter, organisé comme mon parcours en magasin.

**Acceptance Criteria:**

**Given** la tuile Courses (Story 8.1) et le seam NutriClaude
**When** je tape la tuile
**Then** une **page détail `/courses`** s'ouvre (navigation un niveau, AD-10) avec un **en-tête** = fil d'Ariane « ‹ Accueil · Liste de courses » + **chip de progression** « N à acheter · M pris » (tabular-nums)
**And** un retour ramène à l'accueil

**Given** des Articles `pending`
**When** la page se rend
**Then** ils sont **groupés par Rayon** via la vue `grocery_list_by_aisle` (déjà triée), chaque groupe = **carte de rayon** (`{components.section-card}`) avec en-tête (icône + nom + **restant/total**)
**And** chaque **ligne** montre le libellé + **quantité/unité** si présentes (tabular-nums) + **provenance** = prénom (`added_by`, `display_name`) + **icône recette** si `recipe_id` (pas de badge canal, pas d'avatar — UX-DR21)

**Given** des Articles `bought`
**When** la page se rend
**Then** ils apparaissent **barrés**, atténués, regroupés en **section « panier »** en fin de groupe (lus sur `grocery_list_items` filtré `status='bought'`)

**Given** un Article dont le Rayon est inconnu
**When** la page se rend
**Then** il tombe dans un groupe **« Autres »** — pas d'erreur, pas de blanc

**Given** la liste dépasse 1024×768
**When** la page se rend
**Then** un **scroll vertical est toléré** sur cette page profonde (exception au no-scroll, qui reste strict sur l'accueil)

**Given** un ajout hors kiosque (Realtime) ou NutriClaude injoignable
**When** la page est ouverte
**Then** elle **reflète** les nouveaux Articles en quasi-temps réel (FR-5) ; si injoignable → état **stale** (dernier état + pill « Hors ligne »)

### Story 8.3: Pointer un Article (write optimiste + convergence)

_Introduit le chemin d'écriture et l'adapter optimiste hors-@hakit (AD-14). Réutilise la couche state d'Epic 2, transport Supabase._

As a Florian,
I want cocher un Article d'un tap depuis le kiosque pour le marquer pris,
So that je fais avancer la liste partagée du foyer sans rouvrir mon téléphone.

**Acceptance Criteria:**

**Given** la page détail `/courses` (Story 8.2) avec des Articles `pending`
**When** je tape un Article (ligne ou case, cible **≥ 48px**)
**Then** il passe **`bought`** en **optimiste** (retour visuel **< 200 ms**, NFR1) via l'adapter de la **couche state** (réutilise l'infra Epic 2, transport = Supabase, **pas @hakit** — AD-14)
**And** l'état **converge** ensuite sur l'écho **Realtime** / refetch

**Given** l'écriture `update({status:'bought'}).eq('id', …)` sous RLS foyer
**When** elle réussit
**Then** le changement est **partagé** — il apparaît sur les autres surfaces NutriClaude du foyer

**Given** l'écriture échoue (timeout, erreur réseau, ou ligne disparue suite à une régénération `generate_grocery_list_from_menu`)
**When** la convergence détecte l'échec
**Then** l'état optimiste est **rollback vers la vérité serveur** (pas d'assumption destructive) et l'échec est **signalé** ; un pointage visant une ligne supprimée converge sans casser

### Story 8.4: Vider le panier (action à fort impact + undo)

_Action destructive bornée foyer avec fenêtre d'undo, sur le pattern de la Story 2.2. Delete direct sous RLS (pas d'Edge Function côté NutriClaude)._

As a Florian,
I want retirer d'un geste tous les Articles pris,
So that je nettoie la liste après les courses sans cocher-supprimer un par un.

**Acceptance Criteria:**

**Given** la page détail avec des Articles `bought` (section panier)
**When** je tape **« Vider le panier »**
**Then** un **toast Undo 6-8 s** (`{components.undo-toast}`, « Annuler » ≥52px, compte à rebours — NFR6, Story 2.2) s'affiche et **couvre** l'action

**Given** la fenêtre d'undo **écoulée sans annulation**
**When** elle expire
**Then** l'écriture **`delete().eq('status','bought')`** bornée foyer part (delete direct sous RLS ; **pas d'Edge Function**) et supprime tous les Articles `bought`

**Given** je tape **« Annuler »** pendant la fenêtre
**When** l'undo se déclenche
**Then** l'état précédent est **restauré** (compensation côté couche state avant flush, ou snapshot local restauré) — **aucun delete n'est parti**

**Given** NutriClaude injoignable (page en état stale)
**When** la page se rend
**Then** l'action destructive « Vider le panier » est **désactivée** (interactions non destructives seules)

## Epic 9: Consommation — flux élec & eau (coup d'œil coûts)

Des micro-tuiles dans la barre supérieure reflètent en lecture seule la conso élec & eau depuis HA et en donnent le coût du dernier jour disponible — hier pour Linky (donnée J-1, statistiques HA, Story 9.4), le jour courant si un capteur temps réel existe — avec l'état heures creuses/pleines. Purement HA-natif read-only (Story 1.5 comme précédent), reflect-only, zéro nouveau backend si les capteurs HA existent. Les stories procèdent par tranches : fonder le patron « flux de consommation » (élec), ajouter la conscience tarifaire (HC/HP), puis cloner pour l'eau.

> **Task 0 (hors-repo, préalable à cet epic — amendée 2026-09-25) :** exposer côté HA la conso élec **et** eau : soit un capteur en **cumul journalier** (source temps réel, `utility_meter` daily), soit une **statistique à long terme** (ha-linky pour l'élec — **fait**, `linky:24305788525104`, J-1) ; la **période HC/HP courante** et les **deux prix** (**faits**, Story 9.2) ; pour le coût J-1, la config `costs` de l'add-on alimentée par un capteur template de prix courant (Story 9.4, Task 0). Repli seam read-only si une intégration est absente.
>
> **Réf. design :** `ux-designs/ux-home-dashboard-2026-07-20/inputs/mock-conso-topbar.html` — **variante B** retenue (coût héros + sous-ligne conso, lune/soleil sur pill neutre, popover tarifaire au tap). *Les teintes vertes « Creuses » du mock sont écartées (UX-DR24) — le spec gagne sur le mock.*

### Story 9.1: Micro-tuile Électricité (conso + prix + coût)

> **Livrée le 2026-07-23 sur placeholder `sensor.electricite_conso_jour`, clôturée `done` le 2026-09-25.** Sa Task 0 est **sans objet** : la source du foyer (ha-linky) est une statistique J-1, pas un capteur (voir `sprint-change-proposal-2026-09-25.md`). La tuile, la page et le patron sont **réutilisés tels quels** par la Story 9.4, qui remplace le chemin de lecture et le jour affiché.

_Tracer bullet : fonde le patron « flux de consommation » (lecture HA read-only + coût dérivé + prix config). Reflect-only, AD-16._

As a Florian,
I want une micro-tuile Électricité qui affiche le coût du jour et la conso reflétés depuis HA,
So that je vois d'un coup d'œil ce que l'électricité me coûte sans ouvrir d'app.

**Acceptance Criteria:**

**Given** un capteur HA de conso élec (Task 0)
**When** l'accueil s'affiche
**Then** une **micro-tuile Électricité** s'insère dans `TopBarSlots` (moule météo/tortue/plante, Story 6.4), **reflect-only** (AD-3), affichant la conso reflétée depuis HA — **pas d'optimiste local**

**Given** les prix définis (helper HA `input_number` ou config runtime)
**When** la tuile se rend
**Then** elle affiche (variante B, UX-DR23) le **coût du jour** (`conso × prix`, €, tabular-nums) en **valeur héros** + une **sous-ligne conso** (kWh) **sur la tuile** ; le **prix unitaire** vit **au tap** (popover), pas sur la tuile
**And** le coût est une **dérivation d'affichage**, jamais un état persisté (AD-1/AD-16)

**Given** le capteur `unavailable`/`unknown` ou le WebSocket perdu
**When** la tuile se rend
**Then** elle rend la **dernière valeur connue + indicateur d'obsolescence** (AD-6), **jamais de blanc ni de spinner**

### Story 9.2: Heures creuses / pleines

_Ajoute la conscience tarifaire au patron 9.1 : période courante depuis HA + tarif appliqué._

As a Florian,
I want voir si je suis en heures creuses ou pleines et que le coût suive le bon tarif,
So that je sais quand l'électricité est la moins chère et le coût affiché est juste.

**Acceptance Criteria:**

**Given** la période HC/HP courante exposée par HA (Task 0 — l'app **ne calcule pas** le planning tarifaire, AD-4)
**When** la micro-tuile Électricité se rend
**Then** un **indicateur de période** (pictogramme + libellé « Creuses » / « Pleines », **jamais la couleur seule**, UX-DR14/UX-DR24) montre l'état courant

**Given** deux prix (€/kWh Heures Creuses & Heures Pleines)
**When** le coût du jour se calcule
**Then** le **tarif appliqué suit la période courante** ; **au tap**, un **popover** montre les **deux prix**, le **tarif appliqué marqué**, et la **prochaine bascule** (« passage en pleines/creuses à HH:MM »)

**Given** la période HC/HP indisponible côté HA
**When** la tuile se rend
**Then** dégradation en obsolescence (AD-6) ; le coût est calculé sur le **dernier tarif connu**, jamais de blanc

### Story 9.4: Électricité — hier, depuis les statistiques Linky

_Remplace la source de 9.1 : la conso du foyer n'est pas un état d'entité mais une **statistique à long terme** importée **J-1** (ha-linky). Lecture par requête (AD-17, `recorder.get_statistics`), coût calculé par HA (AD-4), valeur datée (UX-DR30). Reflect-only, AD-16 amendé. Créée par `sprint-change-proposal-2026-09-25.md`._

As a Florian,
I want voir ce que l'électricité m'a coûté **hier**, avec la conso, au tarif HC/HP réel,
So that je garde un œil sur ma facture sans exiger une donnée temps réel que Linky ne fournit pas.

**Acceptance Criteria:**

**Given** les identifiants de statistiques relevés en Task 0 — conso `linky:24305788525104` et son pendant coût suffixé `(costs)` — inscrits dans `ElectricityConfig` (`src/entities/mapping.ts`, AD-7) à la place de `dailyKwhEntityId`
**When** la tuile ou la page lit sa source
**Then** l'appel est **`recorder.get_statistics`** via `callService` + `returnResponse: true` dans un seam `src/hakit/` (AD-17, moule `useCalendarEvents` : garde anti-course, `catch` journalisé), `period: "day"`, `types: ["change"]`, `units: { energy: "kWh" }`, sur une fenêtre couvrant **les deux derniers jours civils** ; **0 `entity_id`/statistic_id en dur** hors `src/entities/` ; **aucun appel websocket hors seam** (AD-2 intact)

**Given** la réponse
**When** la tuile se rend
**Then** elle affiche le **dernier jour complet disponible** : coût héros (€, tabular-nums), sous-ligne conso (kWh) **et le libellé daté** « Hier · mer. 24 » ou « Avant-hier · mar. 23 » (UX-DR30) — jamais une valeur sans date, jamais le jour courant
**And** le coût est **celui calculé par HA** (statistique de coût), l'app ne multiplie plus `conso × prix` pour cette valeur ; `electricity-cost.ts` garde `normalisePeriod` pour la tuile HC/HP de la page

**Given** aucun jour disponible dans la fenêtre (import jamais fait, statistiques vides)
**When** la tuile se rend
**Then** un **état rendu** « Pas encore de relevé », **même empreinte** (UX-DR27), jamais de blanc ni de spinner

**Given** la requête rejetée, ou la connexion perdue
**When** la tuile se rend
**Then** **dernière réponse connue + obsolescence** horodatée de la requête (AD-17), atténuée sur la chip, pill « Hors ligne · HH:MM » sur la page (règle de famille) ; `console.warn("électricité: recorder.get_statistics failed", err)` ; jamais de blanc

**Given** l'import ha-linky entre 6h et 10h30
**When** le jour civil change, la connexion revient, l'app repasse au premier plan, **ou une heure s'est écoulée** depuis la dernière réponse
**Then** la requête est relancée ; **pas de polling plus court** — la donnée change au plus une fois par jour

**Given** la page `/electricite`
**When** elle se rend
**Then** la tuile « Aujourd'hui » devient « **Hier · date** » (coût HA + conso), le graphe montre les **24 heures du jour affiché** (`period: "hour"`, `types: ["change"]`, barres horaires — la granularité des statistiques à long terme est l'heure), la tuile HC/HP de la 9.2 (période courante, deux prix, prochaine bascule) **reste** ; page **sans scroll**

**Given** la préférence de tarif
**When** le coût d'hier se calcule
**Then** il l'est **côté HA** par ha-linky, au prix du capteur template `sensor.prix_kwh_courant` à chaque demi-heure ; l'approximation aux frontières 01h08/06h08/12h38/15h38 (≈ 32 min/jour au tarif voisin, 1–2 % du coût) est **documentée et assumée**, interdiction de la compenser côté app

> **Task 0 (hors-repo, préalable au device-proof) :**
>
> 1. Créer le capteur template **`sensor.prix_kwh_courant`** (€/kWh) = `input_number.prix_kwh_creuses` si `binary_sensor.heures_creuses` est `on`, sinon `input_number.prix_kwh_pleines` — `state_class: measurement`, enregistré par le recorder (ha-linky lit **l'historique** du prix : le capteur doit exister **avant** le jour importé).
> 2. Dans ha-linky, onglet Configuration, encadré `costs` : `- entity_id: sensor.prix_kwh_courant` (aucun `after`/`before` : incompatibles avec `entity_id`, et de toute façon incapables de dire 01h08).
> 3. Attendre l'import du lendemain **ou** faire une « remise à zéro » de l'add-on pour que les coûts soient calculés sur l'historique.
> 4. Relever dans Outils de développement → Statistiques l'**identifiant exact** de la statistique de coût (suffixe `(costs)`) — **jamais deviné**, précédent 9.1/11.1.
> 5. Documenter le tout dans `docs/home-assistant.md` § Électricité (réécriture : contrat = deux identifiants de statistiques + capteur template ; le `utility_meter` et le placeholder disparaissent).
>
> **Porte de sortie :** si un capteur temps réel apparaît un jour (TIC, pince), AD-16 (a) s'applique et la 9.1 telle qu'écrite redevient possible ; 9.4 ne l'interdit pas.

### Story 9.5: Électricité — naviguer dans le passé et vue mensuelle

_Étend la 9.4 sans changer sa source, son seam ni son coût : la fenêtre demandée à HA se déplace (jour passé) et gagne une granularité (`month`, déjà servie par `recorder.get_statistics`). Navigation calquée sur `/agenda` (UX-DR29/UX-DR31). Rouvre l'option « cumuls mois / comparaisons » écartée le 2026-07-23 — décision Florian du 2026-09-27._

As a Florian,
I want revenir sur n'importe quel jour passé et voir un mois entier sur `/electricite` — conso, coût, et l'écart avec le mois précédent et le même mois l'an dernier,
So that je sais si ma consommation dérive, et de combien, sans ouvrir l'app Enedis.

**Acceptance Criteria:**

**Given** `/electricite` ouverte
**When** elle se rend
**Then** une **rangée de contrôle de 52px** (UX-DR31) porte la bascule **Jour / Mois**, les flèches **‹ ›**, le rappel de période et le bouton **« Dernier relevé »** ; état local à la page, réinitialisé à chaque visite (AD-1/AD-3) ; aucun contrôle `disabled`, la butée est idempotente

**Given** la page ouverte sans toucher aux contrôles
**When** elle se rend
**Then** le rendu et les requêtes sont **ceux de la 9.4 à l'identique** (dernier jour complet, 24 barres HC/HP, tuile HC/HP)

**Given** la vue Jour ancrée sur un jour passé **D**
**When** la page se rend
**Then** conso et coût **de D** (`period: "day"`, fenêtre `[D, D+1)`, chaque valeur pour ce jour exactement, « — » sinon) et ses **24 barres horaires** (`period: "hour"`), colorées HC/HP quand l'historique du `binary_sensor` couvre D, neutres sinon ; borne haute = **dernier jour complet**, jamais aujourd'hui (UX-DR30) ; jour sans ligne ⇒ « Pas de relevé ce jour-là », même empreinte (UX-DR27)

**Given** la vue Mois ancrée sur un mois **M**
**When** la page se rend
**Then** **coût de M** en héros et **conso de M** (`period: "month"`, `change`, statistiques de coût et de conso **calculées par HA**), puis deux lignes de **variation** signées, conso et coût, **vs le mois précédent** et **vs le même mois l'an dernier** ; référence absente ou nulle ⇒ « — », jamais 0 (AD-16) ; graphe = **conso par jour** de M, un créneau par jour civil, trous visibles

**Given** la vue Mois ancrée sur le **mois en cours**, dont les données s'arrêtent au jour **N** du mois
**When** les variations se calculent
**Then** les références sont demandées à HA sur des **fenêtres tronquées** `[M−1, M−1 + N j)` et `[M−12, M−12 + N j)` — HA rend le `change` de la portion, **l'app ne somme rien** (AD-17) ; le titre porte « à date (N j) » ; un mois clos compare mois entier à mois entier

**Given** la connexion perdue ou une requête rejetée
**When** la page se rend
**Then** dernière réponse conservée, atténuation, une seule pill « Hors ligne · HH:MM » horodatée de la requête (AD-17) — comportement de `useStatistics` **inchangé** ; la navigation relance la requête immédiatement, une réponse tardive n'écrase rien

**Given** l'ensemble du code
**When** les gates s'exécutent
**Then** `rg '01:08|06:08|12:38|15:38|0\.0890|0\.1491' src --glob '!*.test.*'` vide ; aucune somme de `change` côté app — la seule arithmétique ajoutée est `variation = (cur − ref) / ref`, pure et testée ; `useStatistics` ne change que par `"month"` dans `StatisticsPeriod` ; page **sans scroll** à 1024×748 sur l'iPad (WebKit)

> **Task 0 (hors-repo, Florian) :** relever dans Outils de développement → Statistiques le **premier jour disponible** de `linky:24305788525104` et de `linky:24305788525104_cost` (borne basse utile ; conditionne « vs an dernier », qui exige 13 mois). ha-linky importe **jusqu'à 1 an** de quotidien au premier lancement et ne recalcule les coûts passés qu'à une **remise à zéro** (`action: reset` → `sync`) — décision Florian si la comparaison de coût compte. Relever `recorder.purge_keep_days` (défaut 10) : profondeur de la couleur HC/HP des barres passées.
>
> **Dépendance :** la 9.4 doit être `done` (existence de `_cost`, preuve device) avant la preuve device de la 9.5 ; le code de 9.5 est codable et testable avant, sur les mêmes mocks.

### Story 9.6: Répartition heures creuses / pleines

_Ajoutée le 2026-11-27 (SCP). Maquette : `ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-details-meteo-elec-agenda.html`._

As a Florian,
I want voir quelle part de ma conso et de mon coût tombe en heures creuses ou pleines,
So that je sais si décaler des usages vaut le coup.

**Acceptance Criteria:**

**Given** la page `/electricite` en vue Jour ou Mois
**When** elle se rend
**Then** un **donut à 2 parts** (UX-DR40) donne, pour chaque période, les kWh, la part en % et le coût (kWh × prix de la période, `input_number` existants), avec une phrase de conclusion (« les heures pleines pèsent 69 % du coût pour 57 % de la conso »)
**And** le calcul part des barres horaires **déjà réparties par période** (9.4) : **aucune nouvelle source**
**And** une heure de période inconnue (historique purgé) est comptée à part (« période inconnue »), jamais attribuée d'office
**And** page toujours **sans scroll** à 1024×748 sur l'iPad (WebKit)

### Story 9.3: Micro-tuile Eau (SAUR)

_Clone du patron 9.1, transport HA/SAUR. Reflect-only, AD-16._

As a Florian,
I want une micro-tuile Eau qui affiche le coût du jour et la conso SAUR reflétés depuis HA,
So that je suis ma consommation d'eau d'un coup d'œil.

**Acceptance Criteria:**

**Given** un capteur HA de conso eau SAUR (Task 0)
**When** l'accueil s'affiche
**Then** une **micro-tuile Eau** s'insère dans `TopBarSlots`, **reflect-only** (AD-3), réutilisant le patron de la Story 9.1

**Given** le prix/m³ (helper HA `input_number` ou config runtime)
**When** la tuile se rend
**Then** elle affiche le **coût du jour** (`conso × prix/m³`, €, tabular-nums) comme valeur glanceable + le **prix unitaire** en ligne secondaire / au tap (dérivation d'affichage, AD-16)

**Given** le capteur `unavailable`/`unknown` ou WebSocket perdu
**When** la tuile se rend
**Then** dernière valeur connue + indicateur d'obsolescence (AD-6), **jamais de blanc**

> **Note granularité (SAUR) :** la conso eau est souvent **journalière ou plus grossière** → l'affichage peut montrer « hier » et se rafraîchir lentement ; le pattern d'obsolescence (AD-6) couvre ce décalage (pas un état d'erreur).

## Epic 10: Agenda — coup d'œil sur la journée

Les événements des calendriers Google du foyer, reflétés depuis HA. Les stories procèdent par tranches : fonder la **lecture par requête** (AD-17) et la surface « jour », puis la page profonde semaine/mois, puis le filtre. Lecture seule de bout en bout — aucune écriture d'événement dans cet epic.

> **Task 0 (hors-repo, préalable à cet epic) :** activer l'intégration **Google Calendar** dans HA (OAuth **côté HA**, jamais côté kiosque) ; vérifier que les calendriers voulus apparaissent en entités `calendar.*` ; relever leurs `entity_id` **et** leur libellé humain pour le mapping (AD-7) ; vérifier que **`calendar.get_events` répond** sur ces entités (HA ≥ 2023.8).
>
> **Réf. design :** `ux-designs/ux-home-dashboard-2026-07-27/inputs/mock-agenda-approches.html` (3 approches de placement, rendues dans l'accueil complet à 1024×748) et `mock-agenda-detail.html` (page `/agenda` : jour, semaine, mois, états). **Placement tranché le 2026-07-27 : approche A** — micro-tuile « prochain rendez-vous » en barre supérieure (**UX-DR28**). Structure de la page détail : **UX-DR29**. Toutes les cotes des maquettes ont été mesurées au navigateur, pas estimées.

### Story 10.1: Prochain rendez-vous (micro-tuile accueil)

_Tracer bullet : fonde la **lecture par requête** (AD-17) — le chemin `calendar.get_events` dans `src/hakit/`, le mapping des calendriers (AD-7), et la micro-tuile d'accueil. Lecture seule._

As a Florian,
I want voir mon prochain rendez-vous sur l'accueil,
So that je sais ce qui m'attend sans ouvrir mon téléphone.

**Acceptance Criteria:**

**Given** l'intégration Google Calendar activée côté HA et les `entity_id` relevés (Task 0), inscrits dans le **mapping central** (AD-7, jamais en dur)
**When** l'accueil s'affiche
**Then** une **micro-tuile** dans `TopBarSlots` (5ᵉ élément, moule des 4 existantes, **hauteur 52px** — UX-DR28) affiche le **prochain événement du jour** : libellé **PROCHAIN**, heure (tabular-nums), **délai relatif** (« dans 4h »), titre tronqué sur une ligne — en **lecture seule** (AD-3, aucun optimiste, aucune écriture)

**Given** AD-17
**When** la surface se monte
**Then** les événements viennent de **`calendar.get_events`** appelé via `src/hakit/` sur la plage `[aujourd'hui 00:00 → demain 00:00)`, **jamais** des attributs d'entité — qui n'exposent que l'événement **courant/suivant** ; l'app **ne déploie ni récurrences ni fuseaux** (AD-4)

**Given** une réponse obtenue
**When** la plage change, l'app **revient au premier plan**, ou la période de rafraîchissement s'écoule
**Then** la requête est **rejouée** — la fraîcheur n'est **pas** poussée par le WebSocket et **AD-6 ne couvre pas** cette donnée (AD-17)

**Given** la requête en échec ou HA injoignable
**When** la surface se rend
**Then** **dernière réponse connue + indicateur d'obsolescence**, **jamais** de blanc ni de spinner (AD-17/AD-6/NFR4)

**Given** plus aucun événement à venir aujourd'hui
**When** la micro-tuile se rend
**Then** un **état affiché** — « Rien aujourd'hui », ou la forme courte que la largeur de la puce permet — occupe **la même empreinte** que la version peuplée, pas de saut de mise en page (UX-DR27)

**Given** l'approche A actée (UX-DR28) et le budget de UX-DR25
**When** la micro-tuile est intégrée
**Then** **la grille de l'accueil ne bouge pas** — les 179px de mou vertical restent libres et la barre supérieure garde ses 52px de haut ; vérifié **sur l'iPad**, aucun test automatisé ne garde cet invariant (TD-9)

### Story 10.2: Page détail Agenda — jour / semaine / mois

_Page profonde (AD-10) sur le même chemin de lecture que 10.1 : seule la plage demandée change. La vue Jour porte la journée complète, que la micro-tuile ne montre pas._

As a Florian,
I want déplier ma journée, ma semaine ou mon mois depuis la micro-tuile,
So that je situe un rendez-vous dans la durée sans sortir le téléphone.

**Acceptance Criteria:**

**Given** la micro-tuile d'accueil (Story 10.1)
**When** je la tape
**Then** une **page `/agenda`** s'ouvre (un niveau, AD-10) **sur la vue Jour** — la journée complète, passé compris, que la micro-tuile ne montre pas — avec un **en-tête** = fil d'Ariane « ‹ Accueil · Agenda » + une **bascule Jour / Semaine / Mois** ; le retour ramène à l'accueil

**Given** la bascule et les filtres, **sur une seule rangée de 52px** (UX-DR29 — deux rangées ne laisseraient pas respirer le mois)
**When** je choisis une plage
**Then** **`calendar.get_events`** est rejoué sur cette plage (**jour courant**, **semaine courante** lun→dim, **mois courant**) et les événements sont **groupés par jour**, l'aujourd'hui distingué **pas seulement par la couleur** (UX-DR14)

**Given** le kiosque **1024×748 sans scroll** (invariant) et un mois chargé
**When** la vue mois se rend
**Then** elle tient dans la **grille 7×6 de cellules 134×79px** mesurée en UX-DR29 — numéro du jour + **2 puces** + « **+N** » au-delà — et **ne scrolle jamais**
**And** la **semaine se rend en 7 rangées**, pas 7 colonnes (UX-DR29)

**Given** une plage sans événement, ou la requête en échec
**When** la vue se rend
**Then** état affiché (UX-DR27) / dernière réponse connue + obsolescence (AD-17), jamais de blanc

### Story 10.3: Filtre par calendrier

_Petit périmètre : montrer/masquer des entités `calendar.*` dans la vue courante._

As a Florian,
I want masquer certains calendriers,
So that je ne vois que ce qui me concerne quand la semaine est chargée.

**Acceptance Criteria:**

**Given** plusieurs calendriers mappés (AD-7)
**When** la page `/agenda` se rend
**Then** une rangée de contrôles présente chaque calendrier par son **nom** (UX-DR26 — jamais une pastille de couleur seule), cibles **≥ 48px** (NFR2)

**Given** un calendrier masqué
**When** la vue se rend
**Then** ses événements disparaissent de la vue courante ; l'état du filtre est **local à la vue et non persisté** (FR-A3/AD-1)

**Given** tous les calendriers masqués
**When** la vue se rend
**Then** l'état vide s'affiche (UX-DR27) — jamais un écran blanc qui ressemblerait à une panne

## Epic 12: Tesla — état et préconditionnement

La Tesla Model 3 du foyer, HA-natif via l'intégration **Tesla Fleet** (52 entités, relevées par Florian le 2026-10-03, appareil « Tesla », zone « Parking »). Les stories procèdent par **risque croissant** : lire d'abord (aucun geste), puis les gestes réversibles de confort, puis la recharge, puis — en option — le verrouillage. TeslaMate (`tesla.florianmarin.me`) **n'est pas exposé dans HA** à ce jour : hors périmètre, piste ultérieure pour une lecture qui ne dépend pas du sommeil de la voiture.

> **Task 0 (hors-repo) :** aucune pour l'intégration (Fleet active, clé virtuelle appairée, commandes vérifiées par Florian le 2026-10-03). Les observations de comportement (sommeil, délai de réveil) sont des **Task 0 par story**, parce qu'elles conditionnent chacune un choix différent.
>
> **Décisions Florian (2026-10-03) :** ~~placement **B** (UX-DR32)~~ → **carte en colonne droite** (UX-DR38, refonte de l'accueil, SCP 2026-11-27) ; gestes exclus (FR-T5) ; parking privé avec borne.

### Story 12.1: Tesla en un coup d'œil (tuile + page, lecture)

_Tracer bullet : fonde la config dédiée (AD-19c), la lecture « endormie ≠ obsolète » (AD-19a), la tuile en 5ᵉ colonne et la page `/tesla`. Aucun geste._

As a Florian,
I want voir sur l'accueil si la Tesla est branchée et combien elle a de batterie,
So that je n'ouvre plus l'appli Tesla juste pour vérifier que j'ai pensé à la brancher.

**Acceptance Criteria:**

**Given** les `entity_id` réels relevés le 2026-10-03, inscrits dans une config dédiée `teslaConfig()` (AD-7, AD-19c)
**When** l'accueil s'affiche
**Then** une **carte Tesla** occupe la colonne droite de l'accueil (UX-DR38) et affiche niveau de batterie, autonomie en km entiers, état de recharge en mots (fin, limite, puissance) et la température de l'habitacle — **en lecture seule** (le −/+ et « Lancer la clim » arrivent en 12.2) _(amendé SCP 2026-11-27)_
**And** `climate()` renvoie toujours la clim de l'étage, et **aucune** entité Tesla n'est dans `ENTITIES`

**Given** la voiture endormie (`binary_sensor.parking_tesla_statut` = `off`)
**When** la tuile ou la page se rend
**Then** les dernières valeurs s'affichent **datées** — « Endormie · depuis HH:MM » — et **jamais** comme un relevé courant (AD-19a, UX-DR30)

**Given** un verrou ouvert, une portière, une vitre ou un coffre ouvert
**When** la tuile se rend
**Then** une ligne d'alerte le dit en mots ; **rien** ne s'affiche quand tout est normal (UX-DR32)

**Given** la tuile tapée
**When** la page `/tesla` s'ouvre
**Then** trois cartes Recharge / Confort / État tiennent **sans scroll** à 1024×748 (UX-DR33)

**Given** HA injoignable ou le niveau de batterie `unavailable`
**When** la surface se rend
**Then** dernière valeur connue + « Hors ligne » (AD-6), jamais de blanc ; un champ sans objet rend « — »

### Story 12.2: Préconditionner la voiture

_Premier geste : AD-5 avec l'état transitionnel « réveil » (AD-19b)._

As a Florian,
I want lancer la clim ou le dégivrage depuis la cuisine,
So that la voiture est chaude et le pare-brise dégagé quand je sors.

**Acceptance Criteria:**

**Given** la page `/tesla`
**When** je bascule climatisation, dégivrage, un siège ou le volant
**Then** retour visuel immédiat, puis un état **« Réveil de la voiture… »** tant que la voiture dort, puis convergence sur l'écho HA — le réveil n'est **jamais** affiché comme un échec (AD-19b)
**And** le délai d'expiration est celui **mesuré en Task 0** (réveil réel), pas le délai par défaut

**Given** le délai dépassé sans écho
**When** la surface se rend
**Then** retour à l'état confirmé + « Voiture injoignable » en mots (Nielsen 9)

**Given** la carte Tesla de l'accueil (UX-DR38)
**When** je règle −/+ puis touche « Lancer la clim à N° »
**Then** **un seul** envoi (consigne + marche), puis réveil → en marche → convergence ; le −/+ n'envoie rien tant que la clim est arrêtée (un cran = pas de réveil) _(ajouté SCP 2026-11-27)_

### Story 12.3: Régler la recharge

As a Florian,
I want régler la limite de recharge et lancer ou arrêter la charge,
So that je prépare un long trajet sans ouvrir l'appli Tesla.

**Acceptance Criteria:**

**Given** la carte Recharge
**When** je choisis une limite
**Then** elle se choisit **par paliers** (**80 / 100 %**, confirmés par Florian le 2026-11-29), cibles ≥ 48px, avec le même flux réveil → convergence que 12.2 ; l'**ampérage** se règle de 8 à 16 A par pas de 1 A (une commande après le dernier toucher), et le **planning de recharge** de la voiture s'affiche en lecture ; ces gestes vivent sur `/tesla` seulement (la carte de l'accueil reste en lecture de la recharge) et, tant qu'une commande de recharge attend la voiture, les trois commandes de recharge sont bloquées (décisions de Florian, 2026-11-29)

**Given** le câble débranché
**When** la carte se rend
**Then** le geste marche/arrêt n'est pas proposé — il n'aurait aucun effet

### Story 12.4 _(optionnelle)_: Verrouiller à distance

_Le geste qui rassure, sans celui qui expose : **verrouiller seulement**, jamais déverrouiller (FR-T5)._

As a Florian,
I want verrouiller la voiture depuis la cuisine si je vois qu'elle ne l'est pas,
So that je n'ai pas à redescendre au parking.

**Acceptance Criteria:**

**Given** `lock.parking_tesla_verrou` à `unlocked`
**When** la tuile ou la page se rend
**Then** un geste **« Verrouiller »** est proposé ; à `locked`, aucun geste n'est proposé — et **aucun chemin** ne mène à `lock.unlock`

## Epic 13: Accueil par domaine (direction B)

Refonte de l'accueil décidée par Florian le 2026-11-26 sur maquettes (`ux-designs/ux-home-dashboard-2026-11-26/`), actée par `sprint-change-proposal-2026-11-27.md`. L'accueil passe du regroupement par étage (TD-8) à trois colonnes par domaine (UX-DR11), pour accueillir caméras, Tesla, lumières, volets, scènes et automatisations sans scroll. Chaque story laisse l'accueil **complet et sans scroll** ; une carte sans source reste masquée.

> **Task 0 (hors-repo) :** 13.3 (liste réelle des `scene.*` / `script.*` / `automation.*` à afficher), 13.4 (entités `light.*` des 7 pièces), 13.5 (entités `cover.*` des 7 pièces). 13.1, 13.2 et 13.6 n'en ont pas. **Ne pas créer une story sur des identifiants supposés** (leçons 9.1 et 11.1).

### Story 13.1: Squelette de l'accueil par domaine

_Tracer bullet : gabarit 3 colonnes avec les contenus existants, arrosage dans « Maison », TD-9 payée._

As a Florian,
I want l'accueil organisé par domaine,
So that chaque nouvel appareil a une place sans casser l'écran.

**Acceptance Criteria:**

**Given** l'accueil
**When** il se rend à 1024×748
**Then** colonnes par domaine (UX-DR11) : **2 colonnes tant que la colonne centrale est vide** (13.3 non livrée) — gauche = clim compacte + 4 lignes de pièce (valeurs actuelles, sans tendance encore) ; droite = carte « Maison » (Aspirateur, Courses, la `LightTile` complète du Bureau jusqu'à 13.4, Arrosage) ; aucun scroll _(D1/D2 ratifiées par Florian le 2026-11-27 : la tuile de résumé Lumières sous l'Ambiance arrive avec sa page en 13.4)_
**And** `PlantTile` quitte `TopBarSlots` (la barre passe à 5 puces) et rejoint « Maison » (UX-DR22, FR-6)
**And** un **test** vérifie que chaque colonne tient dans ~630 px pour le contenu maximal connu (UX-DR25, TD-9)
**And** TD-8 est clos ; preuve iPad (WebKit) consignée

### Story 13.2: Ambiance à tendance

As a Florian,
I want voir si une chambre chauffe ou se refroidit, et si l'air se charge,
So that j'agis avant que ce soit inconfortable.

**Acceptance Criteria:**

**Given** une pièce de l'étage
**When** la ligne se rend
**Then** couleur + texte selon l'écart à la consigne de la clim (UX-DR34, FR-H1)

**Given** le Salon
**When** la ligne se rend
**Then** la référence est un **objectif fixe de 20°** (nouvelle constante ; la ligne de 26° de la courbe du détail est remplacée)

**Given** l'historique 24 h déjà chargé (`useHistory`)
**When** la ligne se rend
**Then** flèche de température (±0,3° sur 1 h) et de CO₂ (±100 ppm sur 1 h) ; tokens `t-warm` / `t-cool` ajoutés à `DESIGN.md` et `index.css`

### Story 13.3: Scènes & automatisations

_Absorbe la story 3.1. Livrée avec une config vide (décision de Florian, 2026-11-29) : la Task 0 la remplit, et l'accueil passe alors à 3 colonnes sans autre changement de code._

**Acceptance Criteria:**

**Given** la colonne centrale (UX-DR36)
**When** je touche une scène
**Then** l'app invoque la scène HA (AD-4), avec retours transitionnels et undo (Story 2.2) (FR-H2)

**Given** une automatisation affichée
**When** je touche sa pastille
**Then** elle passe Suspendue / Active (`automation.turn_off` / `turn_on`, contrôle optimiste AD-5), état en mots, dernière exécution en mots (FR-H3, D3 de la 13.3)
**And** la page `/automatisations` décrit chaque automatisation en une phrase et ce que fait chaque scène

### Story 13.4: Lumières — tuile de résumé et page `/lumieres`

_Livrée avec le Bureau seul (décision de Florian, 2026-11-30) ; Task 0 pour ajouter les autres `light.*`. Réutilise la logique de 2.3/2.4._

**Acceptance Criteria:**

**Given** la tuile de résumé (UX-DR35)
**When** je touche « Tout éteindre »
**Then** toutes les lumières s'éteignent avec undo ; le reste de la tuile ouvre `/lumieres` (FR-H4)
**And** la page présente les 7 pièces par étage ; paliers et teintes **seulement si** `supported_color_modes` le permet ; 56 px pour Gaspard et Nathan

### Story 13.5: Volets — tuile de résumé et page `/volets`

_Remplace la story 2.5. Bloquée par Task 0 (entités `cover.*`)._

**Acceptance Criteria:**

**Given** la tuile de résumé (UX-DR35)
**When** je touche « Tout fermer »
**Then** tous les volets se ferment avec undo ; `opening` / `closing` est un état légitime, pas une erreur (AD-5) (FR-H5)
**And** la page présente les 7 pièces par étage avec ▼ ■ ▲, position, commandes par étage et pour toute la maison ; « Mi-hauteur » / « Lamelles » seulement si le matériel les supporte

### Story 13.6: Pages de la barre dans la grammaire v3 (Météo, Agenda)

**Acceptance Criteria:**

**Given** `/meteo`
**When** elle se rend
**Then** min / max marqués sur la courbe 24 h, barre min→max par jour sur l'échelle de la semaine ; fonctions de 6.2 conservées

**Given** `/agenda`
**When** elle se rend
**Then** en-tête et événements selon `mock-details-meteo-elec-agenda.html`, **nom** du calendrier sur chaque événement, sans couleur (UX-DR26, décision 2026-07-29) ; fonctions de 10.2 conservées
