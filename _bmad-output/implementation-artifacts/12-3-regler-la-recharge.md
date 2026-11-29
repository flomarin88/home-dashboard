---
baseline_commit: 4346a9c8c9f08bf17e94082beacd33d919e69947
---

# Story 12.3: Régler la recharge (limite, ampérage, marche / arrêt, planning)

Status: review

<!-- Contextualisée le 2026-11-29 (create-story), sur demande de Florian (« passe à la story suivante
     pour tesla »), juste après 12.2 (commit 4346a9c). -->

## Story

As a Florian,
I want régler la limite de recharge et lancer ou arrêter la charge depuis le kiosque,
so that je prépare un long trajet sans ouvrir l'appli Tesla.

## Contexte & valeur

12.1 a livré la Tesla en lecture ; 12.2 les commandes de l'habitacle, avec l'état « Réveil de la voiture… » (AD-19b), le délai propre au véhicule (`TESLA_COMMAND_TIMEOUT_MS`), le hook partagé `useTeslaControls` et le blocage des commandes pendant une commande en attente. 12.3 ajoute les deux gestes de **recharge** (FR-T4) : la **limite par paliers** et la **marche / arrêt**, sur la carte Recharge de `/tesla`, avec exactement le même flux réveil → convergence.

Où : **sur `/tesla` seulement** (FR-T4 : « depuis `/tesla` »). La carte de l'accueil garde la lecture de la recharge (niveau, barre, « Pleine à HH:MM · lim. N % ») ; elle n'a plus que **8 px** de marge (mesure de 12.2) et ne peut pas recevoir de rangée de plus. Le SCP du 2026-11-27 évoque « les actions de la recharge en 12.3 » à propos de l'accueil : voir D2.

**Ajouts de Florian à la ratification (2026-11-29)** : régler l'**ampérage** de charge (8 à 16 A, par pas de 1 A ; la borne délivre 16 A au plus) et **montrer le planning** de recharge de la voiture (la recharge programmée dans l'appli Tesla), en lecture. FR-T4 est élargi d'autant (amendement d'`epics.md` en Task 5).

Hors périmètre : la **modification** du planning (elle reste dans l'appli Tesla), le verrou du câble, la trappe (FR-T5), le verrouillage (12.4).

## Contrat d'interface HA ↔ app

| Rôle | entity_id | Service | Notes |
|---|---|---|---|
| Limite de recharge | `number.parking_tesla_limite_de_recharge` | `number.set_value` (`value`) | lue depuis 12.1 ; `min` 50 / `max` 100 relevés le 2026-10-03, pas (`step`) à relever en Task 0 |
| **Marche / arrêt de la charge** | `switch.parking_tesla_recharge` | `switch.turn_on` / `turn_off` | **nouvel id mappé** (réservé à 12.3 depuis 2026-10-03) |
| **Ampérage de charge** | `number.parking_tesla_courant_de_recharge` | `number.set_value` (`value`) | **nouvel id mappé** (ajout de Florian) ; bornes appliquées par l'app : **8 à 16 A**, pas de 1 A (et jamais au-delà des `min` / `max` de l'entité, relevés en Task 0) |
| **Planning de recharge** | **inconnu** — à trouver en Task 0.5 | — (lecture seule) | aucune entité du relevé du 2026-10-03 ne le porte ; partie **bloquée** tant que l'id et son format (heure, `timestamp`, `time.*`…) ne sont pas relevés |
| État de recharge | `sensor.parking_tesla_en_charge` | — (lecture) | décide si le geste marche / arrêt est proposé |
| Câble | `binary_sensor.parking_tesla_cable_de_charge` | — (lecture) | débranché → aucun geste marche / arrêt |
| En ligne / endormie | `binary_sensor.parking_tesla_statut` | — (lecture) | « Réveil de la voiture… » |

Toujours **non mappés** : `lock.parking_tesla_verrou_du_cable_de_recharge`, la commande de la trappe.

## Acceptance Criteria

1. **Mapping (AD-7, AD-19c).** `teslaConfig()` gagne `chargeSwitch: "switch.parking_tesla_recharge"` et `chargeCurrent: "number.parking_tesla_courant_de_recharge"`, ajoutés à `AUX_ENTITY_IDS` (et, une fois relevé en Task 0.5, l'id du planning). Le test FR-T5 de 12.1 **retire** ces deux ids de la liste des interdits (réservés → mappés : décision de l'epic pour le switch, de Florian pour l'ampérage) ; `lock.parking_tesla_verrou_du_cable_de_recharge` reste interdit.

2. **Modèles de commande (AD-5, AD-11, AD-19b).** `teslaNumberModel` (`number`, cible = valeur en texte, convergence **numérique** : `Number(state) === Number(target)`, `apply` = `setValue({ serviceData: { value } })`) et `teslaSwitchModel` réutilisé pour la marche / arrêt. Délai : `TESLA_COMMAND_TIMEOUT_MS`.

3. **Limite par paliers (FR-T4, décision D1).** Sur la carte Recharge de `/tesla`, la limite se choisit par **segments** `TESLA_CHARGE_LIMIT_STEPS` (`src/config.ts`, **80 · 100 %**, décision D1 de Florian), bornés par les `min` / `max` de l'entité ; cibles ≥ 48 px (NFR2) ; le palier actif est marqué par un contour plus épais **et** `aria-pressed` (jamais la couleur seule) ; le groupe porte `role="group"` + `aria-label="Limite de charge"`. Une limite actuelle **hors paliers** (ex. 85 % réglés dans l'appli) : aucun segment actif, la valeur réelle reste lue au-dessus (« Limite 85 % »). Toucher un palier = **une** commande ; même flux que 12.2 (optimiste, « Réveil de la voiture… », « Voiture injoignable »).

4. **Marche / arrêt (FR-T4, décision D3).** Un bouton de 52 px sous les paliers :
   - en charge (`charging`, `starting`) → « Arrêter la charge » (`switch.turn_off`) ;
   - branchée en pause (`stopped`) → « Lancer la charge » (`switch.turn_on`) ;
   - **câble débranché** (`disconnected` ou câble `off`) → **aucun bouton** : à la place, la ligne « Branchez la voiture pour charger » (Nielsen 9 : dire pourquoi, plutôt qu'un bouton mort) ;
   - `complete` → aucun bouton (« Charge terminée » est déjà lu ; relancer ne ferait rien sous la limite) ;
   - `no_power` → aucun bouton (« Branchée · pas de courant » : le problème est à la borne).
   États de l'AC 3 sur ce bouton.

4b. **Ampérage (ajout de Florian).** Sous les paliers : « Ampérage » + − **N A** + (cibles ≥ 48 px), de **8 à 16 A** par pas de 1 A, bornés aussi par les `min` / `max` de l'entité. Les touchers −/+ changent une valeur **locale** ; une seule commande `number.set_value` part **1,5 s après le dernier toucher** (`TESLA_CURRENT_COMMIT_MS`), pour ne pas réveiller la voiture à chaque cran. Même flux réveil → convergence (comparaison numérique), même blocage pendant l'attente (AC 5). La valeur réglée dans l'appli Tesla s'affiche dès qu'elle change (resynchronisation, leçon P2-1 de 12.2). Câble débranché : l'ampérage reste réglable (il s'appliquera à la prochaine charge).

4c. **Planning de recharge, en lecture (ajout de Florian).** Une ligne « Recharge programmée · HH:MM » (ou « Pas de recharge programmée ») dans la carte Recharge, lue sur l'entité trouvée en Task 0.5, formatée par une fonction pure testée. **Bloqué** tant que l'id et le format ne sont pas relevés : la ligne n'est pas rendue, rien n'est inventé.

5. **Une commande à la fois par geste (12.2).** Pendant qu'une commande de recharge attend, les segments de limite, l'ampérage et le bouton marche / arrêt sont **bloqués** (même règle que la clim en 12.2, validée par Florian le 2026-11-29 — D4). Hors ligne (socket perdu, héros hors ligne, entité `unavailable`) : tout est désactivé.

6. **Pas sur l'accueil (décision D2).** La carte de l'accueil ne change pas : aucun nouveau bouton, même hauteur (206,5 px), test WebKit de l'accueil vert sans modification de ses mesures.

7. **La page tient sans scroll (UX-DR25, TD-9).** `TeslaDetail.layout.test.tsx` rend la carte Recharge commandable dans son état le plus haut (paliers + ampérage + bouton + statut le plus long « Réveil de la voiture… » ; ligne du planning quand elle existera) à côté de la carte Habitacle de 12.2 ; pas de scroll, cartes entières, bord droit compris. Marges consignées.

8. **Pas d'undo toast** (même raison qu'en 12.2, D3 de 12.2) : l'inverse est visible tout de suite.

9. **Preuve sur l'iPad et sur la voiture (TD-9).** Florian valide : changer la limite sur voiture endormie (réveil puis convergence), lancer / arrêter une charge branchée, câble débranché → aucun bouton et la phrase. Délais consignés.

## Tasks / Subtasks

- [ ] **Task 0 — Observer la recharge sur la voiture (Florian + dev, hors repo) (AC : 1, 3, 4)**
  - [ ] 0.1 Confirmer l'id `switch.parking_tesla_recharge` et son état selon la charge (`on` = charge demandée ?).
  - [ ] 0.2 Relever `min`, `max`, `step` de `number.parking_tesla_limite_de_recharge`.
  - [ ] 0.3 Voiture endormie : `number.set_value` (90) puis `switch.turn_on` câble branché ; chronométrer l'écho. Confirmer que le délai de 12.2 (`TESLA_COMMAND_TIMEOUT_MS`) couvre aussi ces commandes.
  - [ ] 0.4 `switch.turn_on` quand l'état est `complete` : que se passe-t-il ? (Confirme le choix de l'AC 4.)
  - [ ] 0.5 **Planning** : Outils de développement → États, filtre `parking_tesla` (et l'appareil « Tesla ») : une entité porte-t-elle la recharge programmée (heure de départ, `sensor.*_programm*`, `time.*`, `switch.*_recharge_programmee`…) ? Relever l'id, l'état et les attributs. Si aucune : 4c reste bloqué, remonter à Florian (pistes : activer une entité désactivée de l'intégration, ou une autre intégration).
  - [ ] 0.6 Ampérage : relever `min`, `max`, `step` de `number.parking_tesla_courant_de_recharge` ; un `set_value` à 10 A sur voiture endormie converge-t-il dans le délai ?
- [x] **Task 1 — Mapping (AC : 1)**
  - [x] 1.1 `chargeSwitch` et `chargeCurrent` dans `TeslaConfig` / `TESLA` (docstring : réservés depuis 2026-10-03, mappés en 12.3), dans `AUX_ENTITY_IDS`.
  - [x] 1.2 `mapping.test.ts` : appartenance à `auxEntityIds()` ; les deux ids retirés des interdits (changement d'exigence), le verrou du câble toujours interdit.
- [x] **Task 2 — Modèle + constantes (AC : 2, 3)**
  - [x] 2.1 `teslaNumberModel` dans `control-model.ts` (+ tests : convergence « 80 » / « 80.0 », `setValue` avec un nombre, délai).
  - [x] 2.2 Dans `src/config.ts` : `TESLA_CHARGE_LIMIT_STEPS = [80, 100]` (D1), `TESLA_CURRENT_MIN_A = 8`, `TESLA_CURRENT_MAX_A = 16` (borne de 16 A), `TESLA_CURRENT_COMMIT_MS = 1500` — commentaires « pourquoi ».
- [ ] **Task 3 — Hook (AC : 3, 4, 5)**
  - [x] 3.1 Étendre `useTeslaControls` : `chargeLimit` (valeur, paliers bornés par min / max, `select(step)`, statut, `disabled` = hors ligne ‖ stale ‖ en attente), `chargeCurrent` (valeur affichée = locale pendant la saisie sinon HA, `bump(±1)` local + une commande après `TESLA_CURRENT_COMMIT_MS`, bornes 8-16 et entité, resynchronisation, statut, `disabled`) et `charge` (`action: "start" | "stop" | null`, `reason: string | null` pour le cas débranché, `run()`, statut, `disabled`).
  - [x] 3.2 Règle pure de l'action dans `tesla-format.ts` : `chargeAction({ state, cable })` → `"start" | "stop" | null` + phrase (AC 4), testée sur chaque état.
  - [x] 3.3 Tests du hook : un palier = une commande `setValue` ; limite hors paliers = aucun actif ; ampérage : trois touchers = **une** commande avec la valeur finale, bornes 8 / 16, rien pendant la saisie, resynchronisation ; marche / arrêt selon l'état ; débranché = aucune action ; réveil / injoignable ; bloqué pendant l'attente ; rien hors ligne.
  - [ ] 3.4 **Bloqué (Task 0.5)** : planning — fonction pure de libellé + lecture de l'entité, une fois l'id et le format connus.
- [x] **Task 4 — Carte Recharge de `/tesla` (AC : 3, 4, 7)**
  - [x] 4.1 Segments de limite (moule `Heater` de 12.2 : contour + `aria-pressed`, `role="group"`), rangée Ampérage (−/+, valeur, statut), bouton marche / arrêt ou phrase, statut (`role="status"`) ; ligne du planning quand 3.4 sera débloqué.
  - [x] 4.2 `TeslaDetail.test.tsx` : chaque geste appelle le bon service ; débranché → phrase et aucun bouton ; `complete` / `no_power` → aucun bouton ; hors ligne → désactivé ; carte État toujours sans bouton.
  - [x] 4.3 `TeslaDetail.layout.test.tsx` : état le plus haut de l'AC 7, marges consignées.
- [ ] **Task 5 — Doc et validation**
  - [x] 5.1 `docs/home-assistant.md` (section Tesla) : services de recharge, paliers, ampérage (bornes, regroupement), règle de l'action, ids mappés, planning (état de la Task 0.5).
  - [x] 5.1b `epics.md` : FR-T4 élargi (ampérage 8-16 A, planning en lecture) et AC de la Story 12.3 (paliers 80 / 100), décisions de Florian du 2026-11-29.
  - [x] 5.2 `DESIGN.md` : carte Recharge de `/tesla` commandable.
  - [x] 5.3 `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:layout`, `VITE_HA_TOKEN= npm run build` : exit codes au Debug Log ; typecheck ponctuel des tests touchés.
  - [x] 5.4 `rg -n "verrou_du_cable|trappe" src --glob '!*.test.*'` → seulement la lecture de la trappe, aucun service ; `rg -n "courant_de_recharge" src --glob '!*.test.*'` → uniquement `mapping.ts`.
  - [x] 5.5 Mutations : bouton proposé câble débranché ; convergence par égalité de texte (« 80 » ≠ « 80.0 ») ; deux commandes pour un palier ; segments actifs sur une limite hors paliers ; une commande par cran d'ampérage ; ampérage au-delà de 16 A ; geste proposé hors ligne → au moins un test rouge chaque fois.
  - [x] 5.6 Revue en contexte frais avant review.
  - [ ] 5.7 Preuve iPad + voiture (AC 9) par Florian.

## Dev Notes

### Ce qui existe et qu'il faut réutiliser (ne pas réinventer)

- **`useTeslaControls`** (`src/widgets/useTeslaControls.ts`, 12.2) : clim, dégivrage, sièges, volant ; règle « bloqué pendant l'attente » ; `useSelectControl` comme modèle d'un geste à options.
- **`commandStatus`** (`tesla-format.ts`) ; **`teslaSwitchModel`**, **`makeTeslaClimateModel`** (`control-model.ts`) ; **`TESLA_COMMAND_TIMEOUT_MS`** (`config.ts`).
- **Composants de la page** (`src/pages/TeslaDetail.tsx`) : `Heater` (segments + `aria-pressed` + `role="group"`), `CommandLabel` (nom + statut / état), boutons de 48-52 px.
- **Lecture** : `useTesla()` (`chargingState`, `cable`, `chargeLimit`, `status`, `offline`), `chargingLabel`, `parseBattery` (pour lire la limite).
- **Harnais WebKit** : `TeslaDetail.layout.test.tsx` (mock avec `service` en `Proxy`, options des `select`).

### Pièges identifiés (à ne pas redécouvrir)

1. **Convergence d'un `number`** : HA peut renvoyer « 80.0 » pour une cible « 80 ». Comparer en nombres, sinon chaque palier finirait en « Voiture injoignable ».
2. **Le test FR-T5 de 12.1 interdit `switch.parking_tesla_recharge`** : le retirer de la liste est un **changement d'exigence** (réservé → mappé), pas un test affaibli ; le dire dans le message de commit.
3. **Bouton mort** : sur câble débranché, `complete` ou `no_power`, un bouton marche / arrêt n'aurait aucun effet (AC de l'epic). Ne pas le proposer.
4. **Limite hors paliers** : ne pas « arrondir » vers un palier actif ; la vraie valeur est lue au-dessus.
5. **`useEntity` lève sur une entité inconnue** sans `returnNullIfNotFound: true`.
6. **Hauteur de l'accueil** : 8 px de marge ; rien ne doit y être ajouté (AC 6).
7. Mock `@hakit/core` sensible à l'id, `entity.service` en `Proxy` ; logs WebKit avec `--reporter=verbose` ; `VITE_HA_TOKEN= npm run build` ; typecheck ponctuel des tests (le `typecheck` du dépôt ne les couvre pas).

### Conformité architecture

- **AD-5 / AD-11 / AD-19b** : optimiste, une intention par entité, réveil ≠ échec, délai du véhicule. **AD-4** : services HA uniquement. **AD-6** : aucune commande hors ligne. **AD-7 / AD-19c** : id dans `teslaConfig()`. **FR-T4** ; **FR-T5** (verrou du câble, commande de la trappe et capteur `sensor.parking_tesla_courant_du_chargeur` toujours exclus ; le **réglage** de l'ampérage, `number.parking_tesla_courant_de_recharge`, est mappé à la demande de Florian). **NFR2**, **UX-DR14**, **UX-DR25**, **UX-DR33**.

### Heuristiques appliquées

- **Nielsen 5** : pas de bouton qui ne ferait rien ; un palier = une commande.
- **Nielsen 9** : « Branchez la voiture pour charger » plutôt qu'un bouton grisé muet ; « Voiture injoignable ».
- **Nielsen 4** : mêmes segments, mêmes états que la carte Habitacle de 12.2.

### Project Structure Notes

| Fichier | Statut |
|---|---|
| `src/entities/mapping.ts` (+ test) | UPDATE — `chargeSwitch` |
| `src/state/control-model.ts` (+ test) | UPDATE — `teslaNumberModel` |
| `src/config.ts` | UPDATE — `TESLA_CHARGE_LIMIT_STEPS` |
| `src/widgets/useTeslaControls.ts` (+ test) | UPDATE — `chargeLimit`, `charge` |
| `src/widgets/tesla-format.ts` (+ test) | UPDATE — `chargeAction` |
| `src/pages/TeslaDetail.tsx` (+ test, + layout test) | UPDATE — carte Recharge commandable |
| `docs/home-assistant.md`, `DESIGN.md` | UPDATE |

### Ce qui reste en place (ne pas casser)

- Carte d'accueil (lecture de la recharge, hauteur, tests WebKit) ; carte Habitacle et ses règles (12.2) ; carte État en lecture ; tous les tests 12.1 / 12.2.

### Previous story intelligence (12.2, 2026-11-28)

- La revue en contexte frais a trouvé deux vrais bugs que les tests de l'auteur laissaient passer (valeur affichée pendant le réveil, seconde commande) : la garder.
- Une commande de plus pendant le réveil = un second envoi à une voiture qui se réveille : d'où le blocage, à faire valider (D4).
- `/tesla` : carte Habitacle de 481 px, 120 px de marge sous la page ; la carte Recharge (274 px) peut grandir d'environ 130 px sans dépasser la carte Habitacle (grille à hauteur alignée).

### Décisions ratifiées par Florian le 2026-11-29

- **D1** : deux paliers seulement, **80 % et 100 %**.
- **Ajout** : régler l'**ampérage** de 8 à 16 A par pas de 1 A.
- **D2** : pas de recharge sur l'accueil.
- **D3** : oui, et **montrer le planning** de recharge de la voiture (sa recharge programmée — précisé par Florian : pas les heures creuses de HA).
- **D4** : oui, blocage pendant une commande en attente, pour la clim (12.2) comme pour la recharge.

### Décisions proposées (texte d'origine, pour mémoire)

- **D1 — Paliers de limite.** Défaut **80 · 90 · 100 %** (valeurs de l'epic). Alternative : 70 · 80 · 90 · 100 %.
- **D2 — Recharge sur l'accueil ?** Défaut : **non**, `/tesla` seulement (FR-T4, et 8 px de marge sur l'accueil). Alternative : une commande « Lancer / Arrêter la charge » sur la carte, qui impose de retirer autre chose (à définir).
- **D3 — Quand proposer marche / arrêt.** Défaut : « Arrêter » en charge, « Lancer » en pause (`stopped`), **rien** sinon (débranchée → phrase « Branchez la voiture pour charger » ; `complete`, `no_power` → rien, l'état est déjà lu).
- **D4 — Blocage pendant une commande en attente** (décision dérivée de la revue de 12.2, pas encore validée) : le garder pour la clim **et** l'appliquer à la recharge ? Défaut : oui.

### Recherche web

Non effectuée. Comportements à observer sur la voiture (Task 0), pas sur le web.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — FR-T4 (l. 593), AD-19b (l. 626), Story 12.3 (l. 1209-1223)]
- [Source: _bmad-output/planning-artifacts/sprint-change-proposal-2026-11-27.md — décisions 4-5 (l. 37-38), Epic 12 (l. 59)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-11-26/inputs/mock-accueil-v3-et-details.html — page Tesla, carte Recharge (l. 324-332)]
- [Source: src/widgets/useTeslaControls.ts ; src/state/control-model.ts ; src/widgets/tesla-format.ts ; src/pages/TeslaDetail.tsx ; src/entities/mapping.ts ; src/entities/mapping.test.ts]
- [Source: _bmad-output/implementation-artifacts/12-2-preconditionner-la-voiture.md — Debug Log, revue en contexte frais]
- [Source: _bmad-output/implementation-artifacts/12-1-tesla-coup-d-oeil-lecture.md — contrat d'interface (ids réservés à 12.3)]

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), dev-story du 2026-11-29.

### Debug Log References

**Validation finale (après corrections de la revue), toutes exit 0 :** `npx prettier --check .` ; `npm run typecheck` ; `npm run lint` (aucun avertissement) ; `npm test` → 69 fichiers, **815 tests** (786 avant la story) ; `npx vitest run -c vitest.layout.config.ts` → 5 fichiers, **22 tests** WebKit ; `VITE_HA_TOKEN= npm run build`. Typecheck ponctuel des fichiers de test touchés : 0 erreur.

**Mesures WebKit (desktop, 1024×748) :** `/tesla` — carte Recharge commandable **500 px** (paliers, ampérage, statut au-dessus du bouton), Habitacle 481 px, contenu le plus bas à 621,6 px (**102 px** de marge). Accueil inchangé : carte Tesla 206,5 px, colonne droite 8 px de marge.

**Écart assumé :** `number.set_value` reçoit la valeur en **texte** (« 12 ») et non en nombre comme le dit la Task 2.1 : le typage de `@hakit` l'impose, HA convertit lui-même (`vol.Coerce(float)`).

**Mutations (fichier restauré, `cmp`), toutes rouges :** M1 bouton proposé câble débranché → 3 ; M2 convergence par égalité de texte → 1 ; M3 deux commandes pour un palier → 3 ; M4 une commande par cran d'ampérage → 3 ; M5 ampérage au-delà de 16 A → 2 ; M6 recharge proposée hors ligne → 2 ; M7 limite non bloquée pendant l'attente → 1. Après la revue : R1 état « demandé » ignoré → 2 ; R2 pas de blocage croisé → 1 ; R3 pas d'envoi en quittant la page → 1.

**Revue en contexte frais (5.6)** — sous-agent, depuis les AC et le diff. Ni P0 ; **2 P1, corrigés** :

- **P1-1** : après un « Arrêter la charge » réussi, l'interrupteur répond avant le capteur d'état de charge (rafraîchi au passage suivant de l'intégration — ASSUMPTION à confirmer en Task 0) ; le bouton redevenait actif sans statut et invitait un second envoi. Correction : tant que l'interrupteur dit déjà ce que l'action demande, le bouton est bloqué avec « Arrêt demandé » / « Charge demandée ».
- **P1-2** : l'AC 5 demande de bloquer les **trois** commandes de recharge pendant qu'**une** attend ; le code ne bloquait que la commande touchée. Corrigé (`chargeBusy`).
- P2 corrigés : ampérage — la valeur de HA qui change pendant la saisie l'emporte (P2-2), la commande différée relit la valeur à jour et le blocage au moment de partir (P2-1, P2-4), quitter la page pendant la saisie envoie la valeur choisie (P2-3) ; bouton de charge qui gardait le statut à la place de son nom → nom conservé, statut au-dessus en région live (P2-5) ; tests manquants ou qui ne pouvaient pas échouer → ajoutés (bornes de l'entité, écho « 15.0 », saisie active pendant un changement de HA) (P2-6) ; ampérage affiché deux fois → une seule fois (P2-8) ; formulation FR-T5 de la story corrigée et décisions D2 / D4 consignées dans `epics.md` (P2-9).
- Non traités, signalés : P2-7 (depuis une valeur hors plage, ex. 32 A réglés ailleurs, un « − » ramène d'un coup dans 8-16 A — conforme à la borne voulue) ; P2-9 (le composant `Segments`, extrait de la carte Habitacle dans cette story plutôt que dans un commit séparé ; `num` dupliqué entre le hook et `tesla-format.ts`).

### Completion Notes List

- Contexte complet créé par create-story le 2026-11-29 : guide développeur prêt. Décisions D1-D4 à ratifier ; Task 0 (recharge sur la voiture) due.
- **Implémenté (dev-story 2026-11-29)** : `chargeSwitch` et `chargeCurrent` mappés ; `teslaNumberModel` (convergence numérique) ; constantes paliers / ampérage ; `chargeAction` ; `useTeslaControls` étendu (limite, ampérage avec saisie locale et une seule commande, marche / arrêt, blocage croisé, état « demandé ») ; carte Recharge de `/tesla` commandable ; composant `Segments` partagé ; doc, `DESIGN.md`, `epics.md` (FR-T4 élargi).
- **Partie bloquée : le planning de recharge (AC 4c, Task 3.4)** — aucune entité connue ne le porte. La ligne n'est pas rendue tant que Florian n'a pas trouvé l'entité (Task 0.5).
- **Task 0 non faite** (Florian) : ids, bornes, délais réels, comportement de l'interrupteur, et ordre de mise à jour interrupteur / capteur (base de la correction P1-1).

### File List

- `src/entities/mapping.ts`, `mapping.test.ts` (modifiés) — `chargeSwitch`, `chargeCurrent`
- `src/state/control-model.ts`, `control-model.test.ts` (modifiés) — `teslaNumberModel`
- `src/config.ts` (modifié) — `TESLA_CHARGE_LIMIT_STEPS`, `TESLA_CURRENT_MIN_A` / `MAX_A`, `TESLA_CURRENT_COMMIT_MS`
- `src/widgets/tesla-format.ts`, `tesla-format.test.ts` (modifiés) — `chargeAction`
- `src/widgets/useTeslaControls.ts`, `useTeslaControls.test.tsx` (modifiés) — limite, ampérage, marche / arrêt
- `src/pages/TeslaDetail.tsx`, `TeslaDetail.test.tsx`, `TeslaDetail.layout.test.tsx` (modifiés) — carte Recharge commandable, `Segments`
- `docs/home-assistant.md` (modifié — section Recharge)
- `_bmad-output/planning-artifacts/epics.md` (modifié — FR-T4, Story 12.3)
- `_bmad-output/planning-artifacts/ux-designs/ux-home-dashboard-2026-07-12/DESIGN.md` (modifié)
- `_bmad-output/implementation-artifacts/12-2-preconditionner-la-voiture.md` (modifié — validation du blocage)
- `_bmad-output/implementation-artifacts/sprint-status.yaml`, ce fichier

## Change Log

- 2026-11-29 — **dev-story** : limite 80 / 100 %, ampérage 8-16 A, marche / arrêt de la charge sur `/tesla`, tests unitaires et WebKit, doc, `epics.md` ; revue en contexte frais : 2 P1 et 6 P2 corrigés. Statut review ; planning bloqué (entité à trouver), Task 0 et preuve iPad + voiture dues.

- 2026-11-29 — Décisions ratifiées par Florian : paliers 80 / 100 %, ampérage 8-16 A ajouté, pas sur l'accueil, marche / arrêt selon D3 **et planning de recharge de la voiture** affiché (entité à trouver, partie bloquée), blocage pendant l'attente validé (aussi pour 12.2).

- 2026-11-29 — Story créée (create-story) : 12-3 de backlog à ready-for-dev. Décisions D1 (paliers), D2 (accueil ou non), D3 (quand proposer marche / arrêt), D4 (blocage pendant l'attente) à ratifier.
