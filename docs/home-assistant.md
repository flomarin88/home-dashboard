# Configuration Home Assistant requise par le dashboard

Le dashboard est un **client mince** : Home Assistant est l'unique source de vérité
(AD-1) et **toute logique horaire / d'automatisation vit dans HA** (AD-4). Certaines
features ont donc besoin d'**entités HA** (helpers, capteurs template) créées côté HA.
Ce document liste ce setup, feature par feature.

> Après édition de `configuration.yaml` : **Outils de développement → YAML → Recharger**
> le domaine concerné (Template entities, Input datetime…), ou redémarrer HA. Les
> helpers créés via l'UI (Paramètres → Appareils et services → Helpers) ne nécessitent
> pas de rechargement.

---

## Poubelles — sortie jaune / noire (Story 6.1)

La tuile poubelle **reflète** un capteur template et **écrit un timestamp** au marquage
« sortie ». Le _schéma horaire, l'état « fait/oubli » et l'historique_ vivent **dans HA**.

### Créneaux

- **Jaune** (tri) : mardi **18h** → mercredi **7h**
- **Noire** (ordures) : jeudi **18h** → vendredi **7h**

### 1. Quatre helpers `input_datetime` (timestamps de sortie + d'acquittement)

Le plus simple via l'UI : **Paramètres → Appareils et services → Helpers → Créer un
helper → Date et/ou heure** → cocher **date ET heure**. Créer :

- **Poubelle jaune sortie** → `input_datetime.poubelle_jaune_sortie`
- **Poubelle noire sortie** → `input_datetime.poubelle_noire_sortie`
- **Poubelle jaune oubli ack** → `input_datetime.poubelle_jaune_oubli_ack`
- **Poubelle noire oubli ack** → `input_datetime.poubelle_noire_oubli_ack`

Équivalent YAML :

```yaml
input_datetime:
  poubelle_jaune_sortie:
    { name: Poubelle jaune sortie, has_date: true, has_time: true }
  poubelle_noire_sortie:
    { name: Poubelle noire sortie, has_date: true, has_time: true }
  poubelle_jaune_oubli_ack:
    { name: Poubelle jaune oubli ack, has_date: true, has_time: true }
  poubelle_noire_oubli_ack:
    { name: Poubelle noire oubli ack, has_date: true, has_time: true }
```

L'app écrit `now` (`input_datetime.set_datetime`) dans **`_sortie`** au tap « Sortie »
(poubelle sortie), et dans **`_oubli_ack`** quand on masque un oubli sans la sortir. Les
deux timestamps auto-expirent par comparaison à la fenêtre du cycle (voir template).
**L'historique HA de ces entités = le journal** récupérable (le dashboard n'a aucune
persistance propre).

### 2. Capteur template `sensor.poubelle_a_sortir`

Il calcule l'état à partir des créneaux + des quatre timestamps ci-dessus.

Le capteur suit, **par poubelle**, un cycle de phases `{couleur}_{phase}` :
`a_sortir → sortie` (si sortie à temps) ou `a_sortir → oubli → oubli_ack` (si oubliée
puis masquée). Chaque phase (hors `a_sortir`/`aucune`) est portée par un timestamp qui
auto-expire à la fin de la fenêtre de collecte. La fenêtre de visibilité (`_sortie` et
`_oubli*`) est bornée à **midi le jour de collecte** (mercredi pour jaune, vendredi pour
noire) — seuil ajustable.

```yaml
template:
  - sensor:
      - name: "Poubelle à sortir"
        unique_id: poubelle_a_sortir
        state: >
          {% set n = now() %}
          {% set monday = (n - timedelta(days=n.weekday())).replace(hour=0, minute=0, second=0, microsecond=0) %}
          {% set tue18 = monday + timedelta(days=1, hours=18) %}   {# jaune: début créneau #}
          {% set wed07 = monday + timedelta(days=2, hours=7)  %}   {# jaune: fin créneau  #}
          {% set wed12 = monday + timedelta(days=2, hours=12) %}   {# jaune: fin visibilité #}
          {% set thu18 = monday + timedelta(days=3, hours=18) %}   {# noire: début créneau #}
          {% set fri07 = monday + timedelta(days=4, hours=7)  %}   {# noire: fin créneau  #}
          {% set fri12 = monday + timedelta(days=4, hours=12) %}   {# noire: fin visibilité #}
          {% set j_sortie = as_timestamp(states('input_datetime.poubelle_jaune_sortie'), 0) %}
          {% set k_sortie = as_timestamp(states('input_datetime.poubelle_noire_sortie'), 0) %}
          {% set j_ack = as_timestamp(states('input_datetime.poubelle_jaune_oubli_ack'), 0) %}
          {% set k_ack = as_timestamp(states('input_datetime.poubelle_noire_oubli_ack'), 0) %}
          {% set j_done = j_sortie >= as_timestamp(tue18) %}  {# sortie faite ce cycle #}
          {% set k_done = k_sortie >= as_timestamp(thu18) %}
          {% set j_ackd = j_ack >= as_timestamp(tue18) %}     {# oubli acquitté ce cycle #}
          {% set k_ackd = k_ack >= as_timestamp(thu18) %}
          {% set r = namespace(v='aucune') %}
          {# ---- Jaune : fenêtre mardi 18h → mercredi midi ---- #}
          {% if tue18 <= n and n < wed12 %}
            {% if j_done %}{% set r.v = 'jaune_sortie' %}
            {% elif n < wed07 %}{% set r.v = 'jaune_a_sortir' %}
            {% elif j_ackd %}{% set r.v = 'jaune_oubli_ack' %}
            {% else %}{% set r.v = 'jaune_oubli' %}
            {% endif %}
          {# ---- Noire : fenêtre jeudi 18h → vendredi midi ---- #}
          {% elif thu18 <= n and n < fri12 %}
            {% if k_done %}{% set r.v = 'noire_sortie' %}
            {% elif n < fri07 %}{% set r.v = 'noire_a_sortir' %}
            {% elif k_ackd %}{% set r.v = 'noire_oubli_ack' %}
            {% else %}{% set r.v = 'noire_oubli' %}
            {% endif %}
          {% endif %}
          {{ r.v }}
```

Ré-évalué **chaque minute** (HA le fait pour les templates `now()`) **et** dès qu'un
`input_datetime` référencé change — donc un tap se reflète en < 1 s, les bascules horaires
en < 1 min.

### Contrat d'interface (⚠️ le code du dashboard en dépend)

`sensor.poubelle_a_sortir` — `state` ∈ (avec `{c}` ∈ `jaune` | `noire`) :

| state           | signification                            | tuile (`src/widgets/BinTile.tsx`)               |
| --------------- | ---------------------------------------- | ----------------------------------------------- |
| `aucune`        | rien à sortir                            | **cachée**                                      |
| `{c}_a_sortir`  | à sortir maintenant (créneau, pas faite) | icône couleur, tap → écrit `_sortie`            |
| `{c}_sortie`    | sortie faite ce cycle                    | icône atténuée + ✓, **désactivée**              |
| `{c}_oubli`     | non sortie, créneau passé                | bordure rouge épaisse, tap → écrit `_oubli_ack` |
| `{c}_oubli_ack` | oubli acquitté (masqué sans sortie)      | **cachée**                                      |

Le tap n'appelle **jamais** de service de logique : il écrit seulement un timestamp
(`_sortie` ou `_oubli_ack`) et **HA recalcule** l'état — le front ne fait que refléter.

Si tu changes ces valeurs d'état côté HA, il faut mettre à jour le mapping
(`src/entities/mapping.ts`) et `binView` (`src/widgets/bin-state.ts`) en conséquence.

### 3. Appliquer & tester

- **Recharger** : Outils de dév → YAML → **Recharger les entités Template** (+ **Recharger
  Input datetime** si helpers en YAML).
- **Tester la logique sans attendre mardi** : Outils de dév → **Template**, coller le bloc
  `state:` et remplacer `{% set n = now() %}` par une date forcée (ex. un mardi 19h →
  `jaune_a_sortir` ; un mercredi 8h sans sortie → `jaune_oubli`) pour voir la valeur.
- **Tester l'écriture** : Outils de dév → Actions → `input_datetime.set_datetime` sur
  `poubelle_jaune_sortie` avec l'heure courante → le capteur passe `jaune_a_sortir →
jaune_sortie` (bouton « Sortie ») ; sur `poubelle_jaune_oubli_ack` → `jaune_oubli →
jaune_oubli_ack` (masquage d'un oubli).

### Réglages possibles

- **Fin de visibilité `_sortie`/`_oubli*`** : bornée à midi le jour de collecte
  (`wed12`/`fri12`). Élargir/réduire en changeant ces seuils.
- **Acquittement d'oubli** : le tap sur `_oubli` écrit `_oubli_ack` (masque sans logger de
  sortie) ; l'ack auto-expire au cycle suivant. Une **sortie tardive** reste possible tant
  qu'on est en `_oubli` (avant acquittement) — pour la rétablir, câbler le tap `_oubli` sur
  `_sortie` plutôt que `_oubli_ack` côté app.

---

## Tortues — nourrissage 2×/jour (Story 6.3)

La tuile tortue **reflète** un compteur HA (0..2 repas donnés aujourd'hui) et
**incrémente** ce compteur au tap. Le _schéma « 2×/jour » et la remise à zéro
quotidienne_ vivent **dans HA** (AD-4). L'app n'a **aucune persistance propre**.

### 1. Un helper `counter`

**Paramètres → Appareils et services → Helpers → Créer un helper → Compteur** :

- **Tortues repas** → `counter.tortues_repas` — **minimum 0**, **maximum 2**, **pas 1**,
  valeur initiale **0**.

Équivalent YAML :

```yaml
counter:
  tortues_repas:
    name: Tortues repas
    minimum: 0
    maximum: 2
    step: 1
    initial: 0
```

Le `maximum: 2` fait qu'un `counter.increment` au-delà de 2 est un **no-op** (HA clampe) —
garde-fou même si le bouton désactivé de l'app échouait.

### 2. Une automation « Reset tortues minuit »

Remet le compteur à 0 chaque nuit (le « schéma horaire » côté HA, AD-4) :

```yaml
automation:
  - alias: Reset tortues minuit
    trigger:
      - platform: time
        at: "00:00:00"
    action:
      - service: counter.reset
        target:
          entity_id: counter.tortues_repas
```

### Contrat d'interface (⚠️ le code du dashboard en dépend)

`counter.tortues_repas` — `state` ∈ :

| state           | tuile (`src/widgets/TurtleTile.tsx`)                     |
| --------------- | -------------------------------------------------------- |
| `"0"`           | fond vide ; tap → `counter.increment`                    |
| `"1"`           | fond à moitié ; tap → `counter.increment`                |
| `"2"`           | fond plein, **désactivée** (repas faits, jusqu'au reset) |
| `unavailable`/… | obsolescence (atténuée, non interactive — AD-6)          |

Le tap n'appelle **que** `counter.increment` (service HA, AD-4) ; **HA recalcule** l'état,
le front ne fait que refléter. Si tu changes l'`entity_id`, mets à jour le mapping
(`src/entities/mapping.ts`, `turtlesConfig()`).

### 3. Appliquer & tester

- **Recharger** : Outils de dév → YAML → **Recharger Compteur** et **Recharger Automation**
  (ou redémarrer HA) ; helpers créés via l'UI : pas de rechargement.
- **Tester** : Outils de dév → Actions → `counter.increment` sur `counter.tortues_repas` →
  l'état passe `0 → 1 → 2` (la tuile se remplit) ; `counter.reset` → retour à `0`.

### 4. Hibernation (l'hiver)

Quand les tortues hibernent, on ne les nourrit plus : la tuile passe en **bleu glace**, affiche
**« zzz »**, et ne réagit plus au toucher (VoiceOver : « Tortues : en hibernation »). C'est un
interrupteur HA, basculé **à la main** à l'automne et au printemps (les dates suivent la météo,
pas le calendrier) : aucun redéploiement de l'app.

**Paramètres → Appareils et services → Helpers → Créer un helper → Interrupteur** :

- **Tortues hibernation** → `input_boolean.tortues_hibernation`, icône `mdi:sleep`.

Équivalent YAML :

```yaml
input_boolean:
  tortues_hibernation:
    name: Tortues hibernation
    icon: mdi:sleep
```

| état de `input_boolean.tortues_hibernation` | tuile                                          |
| ------------------------------------------- | ---------------------------------------------- |
| `on`                                        | bleu glace, « zzz », **désactivée**            |
| `off`                                       | tuile de nourrissage normale (§ contrat)       |
| absent / `unavailable` / `unknown`          | tuile de nourrissage normale (jamais atténuée) |

Optionnel, côté HA : ajouter la condition `input_boolean.tortues_hibernation` = `off` au rituel
vocal (`script.rituel_fait`, branche tortues) pour qu'un « tortues nourries » dit en hiver ne
fasse rien. Le kiosque, lui, bloque déjà le toucher.

---

## Arrosage — plantes 1×/jour (Story 7.1)

La tuile plante **reflète** un compteur HA (0 = à arroser, 1 = arrosé aujourd'hui) et
**incrémente** ce compteur au tap. Le _rituel « 1×/jour » et la remise à zéro
quotidienne_ vivent **dans HA** (AD-4). L'app n'a **aucune persistance propre** et
**ne planifie rien** (FR-8). Même moule que les Tortues, avec `maximum: 1`.

### 1. Un helper `counter`

**Paramètres → Appareils et services → Helpers → Créer un helper → Compteur** :

- **Plantes arrosées** → `counter.plantes_arrosees` — **minimum 0**, **maximum 1**, **pas 1**,
  valeur initiale **0**.

Équivalent YAML :

```yaml
counter:
  plantes_arrosees:
    name: Plantes arrosées
    minimum: 0
    maximum: 1
    step: 1
    initial: 0
```

Le `maximum: 1` fait qu'un `counter.increment` au-delà de 1 est un **no-op** (HA clampe) —
garde-fou même si le bouton désactivé de l'app échouait.

> Alternative : un `input_boolean.plantes_arrosees` (`off`/`on`) convient aussi ; le tap
> bascule `on` et le reset repasse `off`. Le `counter` est retenu pour rester homogène
> avec les Tortues. Si tu choisis l'`input_boolean`, adapte le contrat d'interface et le
> mapping en conséquence.

### 2. Une automation « Reset arrosage minuit »

Remet le compteur à 0 chaque nuit (le « schéma horaire » côté HA, AD-4) :

```yaml
automation:
  - alias: Reset arrosage minuit
    trigger:
      - platform: time
        at: "00:00:00"
    action:
      - service: counter.reset
        target:
          entity_id: counter.plantes_arrosees
```

### Contrat d'interface (⚠️ le code du dashboard en dépend)

`counter.plantes_arrosees` — `state` ∈ :

| state           | tuile (`src/widgets/` — clone `TurtleTile`, `maximum: 1`)  |
| --------------- | ---------------------------------------------------------- |
| `"0"`           | fond vide (à arroser) ; tap → `counter.increment`          |
| `"1"`           | fond plein, **désactivée** (arrosé, jusqu'au reset minuit) |
| `unavailable`/… | obsolescence (atténuée, non interactive — AD-6)            |

Le tap n'appelle **que** `counter.increment` (service HA, AD-4) ; **HA recalcule** l'état,
le front ne fait que refléter (reflect-only, pas d'optimiste). Si tu changes l'`entity_id`,
mets à jour le mapping (`src/entities/mapping.ts`).

### 3. Appliquer & tester

- **Recharger** : Outils de dév → YAML → **Recharger Compteur** et **Recharger Automation**
  (ou redémarrer HA) ; helpers créés via l'UI : pas de rechargement.
- **Tester** : Outils de dév → Actions → `counter.increment` sur `counter.plantes_arrosees` →
  l'état passe `0 → 1` (la tuile se remplit, puis se désactive) ; `counter.reset` → retour à `0`.

---

## Électricité — conso & coût d'hier (Stories 9.1 → 9.4)

La micro-tuile Électricité et la page `/electricite` affichent la **conso et le coût du
dernier jour complet** — **hier**, une fois l'import du matin passé — lus dans les
**statistiques à long terme** de HA que l'add-on **ha-linky** alimente. Il n'y a **aucune
entité** à créer, **aucun `utility_meter`**, aucun placeholder : la source est une
statistique (`linky:<PRM>`), lue par le service `recorder.get_statistics` (AD-17). Le
**coût est calculé par HA** (ha-linky, section `costs`), demi-heure par demi-heure, au
prix d'un capteur template qui reflète les tarifs de la section HC/HP ci-dessous — l'app
ne multiplie plus rien (AD-4). La valeur affichée porte **toujours sa date** (UX-DR30).

### Pourquoi « hier », et jamais « aujourd'hui »

Enedis ne livre la consommation d'une journée que **le lendemain**. ha-linky l'importe
**entre 6h et 7h30** (repli 9h–10h30) : avant l'import, le dernier jour complet est
**avant-hier**, et la tuile le dit (« mer. 23 · 6,1 kWh »). Ce n'est pas une panne.

### 1. L'add-on ha-linky (déjà en place)

Il écrit deux statistiques externes, agrégées **à l'heure** :

| identifiant                 | unité | contenu                                                    |
| --------------------------- | ----- | ---------------------------------------------------------- |
| `linky:24305788525104`      | Wh    | conso (l'app demande la conversion en kWh à HA)            |
| `linky:24305788525104_cost` | €     | coût, produit par la section `costs` (libellé « (costs) ») |

### 2. Capteur template `sensor.prix_kwh_courant` (prix instantané pour ha-linky)

Le prix en vigueur **maintenant**, dérivé du `binary_sensor.heures_creuses` et des deux
helpers de prix de la section HC/HP. **Une seule source** des horaires et des prix : rien
n'est recopié dans l'add-on. **L'app ne lit jamais ce capteur** — seul ha-linky le lit,
et il lit son **historique** : le capteur doit exister **avant** la journée importée.

```yaml
template:
  - sensor:
      - name: "Prix kWh courant"
        unique_id: prix_kwh_courant
        unit_of_measurement: "€/kWh"
        state_class: measurement
        state: >-
          {{ states('input_number.prix_kwh_creuses')
             if is_state('binary_sensor.heures_creuses', 'on')
             else states('input_number.prix_kwh_pleines') }}
```

### 3. ha-linky → Configuration → `costs`

```yaml
costs:
  - entity_id: sensor.prix_kwh_courant
```

Pas de `after`/`before` : incompatibles avec `entity_id`, et de toute façon incapables de
dire « 01h08 ». Puis **attendre l'import du lendemain** ou faire une **remise à zéro** de
l'add-on : les coûts sont calculés **au moment de l'import**.

### Contrat d'interface (⚠️ le code du dashboard en dépend)

| identifiant                 | nature              | attendu                                                 |
| --------------------------- | ------------------- | ------------------------------------------------------- |
| `linky:24305788525104`      | statistique externe | `change` horaire/journalier en **Wh** (converti en kWh) |
| `linky:24305788525104_cost` | statistique externe | `change` horaire/journalier en **€**                    |

- Le dashboard appelle `recorder.get_statistics` avec `types: ["change"]` et
  `units: { energy: "kWh" }` sur les **deux derniers jours civils**, puis sur les
  **24 heures** du jour affiché pour le graphe. Il ne somme, ne découpe et ne convertit
  rien : c'est HA qui calcule.
- **Jamais aujourd'hui.** Un jour partiel serait lu comme un jour entier.
- **`change` absent ≠ 0.** La toute première ligne d'une statistique n'a pas de `change` ;
  l'app l'ignore au lieu d'afficher une journée gratuite.
- **Aucun jour disponible** ⇒ « Pas encore de relevé », même empreinte, jamais de blanc.
- **Échec ou HA injoignable** ⇒ dernière réponse conservée, tuile atténuée, pill
  « Hors ligne · HH:MM » sur la page, horodatée de la **dernière requête réussie**.
- Si tu changes un identifiant, mets à jour le mapping (`src/entities/mapping.ts`).

### ⚠️ Le compromis à connaître : la demi-heure

ha-linky calcule les coûts **à la demi-heure**. Les fenêtres HC du foyer commencent à
**01h08** et **12h38** : elles ne sont pas représentables. Environ **32 minutes par jour**
sont facturées au tarif voisin, soit **1 à 2 % du coût**. Assumé, documenté, **jamais
compensé côté app** — la correction, si elle vient un jour, se fera côté HA.

### 4. Appliquer & tester

- **Recharger** : Outils de dév → YAML → **Recharger les entités template** ; puis
  ha-linky → Configuration → `costs` → **Redémarrer** l'add-on (ou remise à zéro).
- **Vérifier** : Outils de développement → **Statistiques**, filtre `linky` : deux lignes,
  `linky:24305788525104` (Wh) et `linky:24305788525104_cost` (€), source `linky`.
- **Tester** : la tuile montre « Hier · X kWh » et un coût ≠ « — » ; tap → page « Hier ·
  <date> » + 24 barres + tuile HC/HP intacte, sans scroll. Un matin avant 7h30, la tuile
  montre la date d'avant-hier. Coupe le réseau ⇒ dernière valeur + « Hors ligne ».

### 5. Naviguer dans le passé et vue mensuelle (Story 9.5)

La page `/electricite` porte une rangée de contrôle **Jour / Mois**, des flèches **‹ ›**
et un bouton **« Dernier relevé »**. Rien à configurer côté HA : ce sont les **mêmes deux
statistiques**, demandées sur d'autres fenêtres et à la granularité `month` que
`recorder.get_statistics` sert déjà. Ce qui dépend de HA, c'est **jusqu'où** l'historique
remonte et **ce que « — » veut dire** :

| affichage                                   | d'où ça vient                                                         | « — » signifie                                                                                            |
| ------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| jour passé : conso, coût, 24 barres         | `day` + `hour` sur `[J, J+1)`                                         | ha-linky n'a pas de ligne pour ce jour (« Pas de relevé ce jour-là ») ou n'a pas calculé le coût          |
| couleur HC/HP des barres d'un jour passé    | historique du `binary_sensor.heures_creuses`                          | barres **neutres** au-delà de `recorder.purge_keep_days` (10 jours par défaut) — jamais un horaire deviné |
| mois : conso, coût                          | `month` sur `[M−13, M+1)` (M, M−1 et M−12 en une requête)             | pas de statistique pour ce mois                                                                           |
| variation vs mois précédent / vs an dernier | les mêmes buckets `month`                                             | référence absente **ou nulle** (pas de division par zéro maquillée)                                       |
| mois en cours « à date (N j) »              | deux requêtes `month` **tronquées** à N jours — HA calcule la portion | idem                                                                                                      |

**Profondeur.** Au premier lancement, ha-linky importe **jusqu'à 1 an** de données
**quotidiennes** (demi-heure sur les 7 derniers jours ; plus loin et à l'heure via un export
CSV). La variation « vs an dernier » exige donc **13 mois** : selon la date d'installation,
elle affiche « — » jusqu'à ce que l'historique y arrive.

**Coût des périodes passées.** ha-linky calcule le coût **au moment de l'import** et ne
recalcule pas l'existant. Si la section `costs` a été posée après l'import initial, les
mois antérieurs n'ont **pas de coût** — sauf **remise à zéro** de l'add-on (`action: reset`
puis `sync`), qui réimporte tout l'historique en calculant les coûts. C'est une décision à
prendre côté HA, pas un défaut de l'app.

**Relever avant la preuve device** : dans Outils de développement → Statistiques, le
**premier jour** disponible de `linky:24305788525104` et de `linky:24305788525104_cost`,
et la valeur de `recorder.purge_keep_days`.

---

## Électricité — heures creuses / pleines (Story 9.2)

Le dashboard affiche **dans quelle période tarifaire tu es** (pill HC/HP sur la tuile,
tuile « Heures creuses / pleines » sur la page). Depuis la Story 9.4, le **coût affiché est
celui d'hier, calculé par ha-linky** au prix du capteur `sensor.prix_kwh_courant` (section
précédente) — l'app n'applique plus elle-même un tarif. Comme toujours, elle ne **décide**
rien : les horaires vivent dans HA (AD-4), l'app ne fait que refléter deux capteurs et deux
helpers. **C'est ici — et nulle part ailleurs — que vivent les horaires et les prix.**

### Horaires et tarifs réels

|             | fenêtres                           | prix             |
| ----------- | ---------------------------------- | ---------------- |
| **Creuses** | **01h08–06h08** et **12h38–15h38** | **0,0890 €/kWh** |
| **Pleines** | le reste de la journée             | **0,1491 €/kWh** |

### 1. Capteur template `binary_sensor.heures_creuses`

Un **template qui s'auto-évalue** — pas une automation, pas un compteur. Il n'écrit
rien et ne déclenche rien.

```yaml
template:
  - binary_sensor:
      - name: "Heures creuses"
        unique_id: heures_creuses
        state: >
          {% set n = now() %}
          {% set m = n.hour * 60 + n.minute %}
          {{ (68 <= m and m < 368) or (758 <= m and m < 938) }}
```

_(68 = 01h08, 368 = 06h08, 758 = 12h38, 938 = 15h38 — en minutes depuis minuit.)_

### 2. Capteur template `sensor.hc_hp_prochaine_bascule`

La **prochaine borne** parmi les quatre, sinon 01h08 du lendemain. `device_class:
timestamp` ⇒ l'état est une **ISO 8601**, que l'app se contente de formater (même
chemin que `sensor.sun_next_rising` sur `/meteo`).

```yaml
template:
  - sensor:
      - name: "HC HP prochaine bascule"
        unique_id: hc_hp_prochaine_bascule
        device_class: timestamp
        state: >
          {% set n = now() %}
          {% set today = n.replace(hour=0, minute=0, second=0, microsecond=0) %}
          {% set bornes = [68, 368, 758, 938] %}
          {% set m = n.hour * 60 + n.minute %}
          {% set ns = namespace(next=none) %}
          {% for b in bornes %}
            {% if ns.next is none and b > m %}{% set ns.next = b %}{% endif %}
          {% endfor %}
          {% if ns.next is none %}
            {{ (today + timedelta(days=1, minutes=68)).isoformat() }}
          {% else %}
            {{ (today + timedelta(minutes=ns.next)).isoformat() }}
          {% endif %}
```

### 3. Deux helpers `input_number` (les prix)

**Paramètres → Appareils et services → Helpers → Créer un helper → Nombre.** Équivalent
YAML :

```yaml
input_number:
  prix_kwh_creuses:
    name: Prix kWh creuses
    min: 0
    max: 1
    step: 0.0001
    unit_of_measurement: "€/kWh"
  prix_kwh_pleines:
    name: Prix kWh pleines
    min: 0
    max: 1
    step: 0.0001
    unit_of_measurement: "€/kWh"
```

Puis renseigne **0,0890** et **0,1491**. Modifiables **sans redeploy** : le dashboard
les lit à chaque rendu.

### Contrat d'interface (⚠️ le code du dashboard en dépend)

| entité                           | rôle                 | état attendu                             |
| -------------------------------- | -------------------- | ---------------------------------------- |
| `binary_sensor.heures_creuses`   | période courante     | **`on` = creuses**, **`off` = pleines**  |
| `input_number.prix_kwh_creuses`  | prix HC              | nombre en **€/kWh**                      |
| `input_number.prix_kwh_pleines`  | prix HP              | nombre en **€/kWh**                      |
| `sensor.hc_hp_prochaine_bascule` | prochaine transition | **ISO 8601** (`device_class: timestamp`) |

- **`on` = creuses est le contrat.** L'app ne reconnaît que `on` et `off` (casse et
  espaces tolérés). **Toute autre valeur** — `unavailable`, `unknown`, absente — donne
  une période **inconnue** : la tuile affiche « Période — » et la page ne marque **aucun tarif**.
- **Aucun prix par défaut, jamais.** Si le prix de la période en cours manque, aucun tarif
  n'est marqué « Appliqué », même si l'autre prix est disponible. Marquer le tarif plein
  pendant les heures creuses serait une erreur de **+68 %** : mieux vaut ne rien dire.
- **Période déjà vue puis perdue** ⇒ le **dernier tarif connu** reste marqué, tuile
  atténuée (AD-6). Rien ne disparaît parce que la socket a hoqueté.
- **L'historique de `binary_sensor.heures_creuses` colore le graphe horaire** de
  `/electricite` (Story 9.4) : chaque barre d'hier prend la couleur de la période où HA
  était, arrondie à l'heure par majorité. Le recorder doit donc garder **au moins 3 jours**
  d'historique (défaut : 10). Une heure sans historique reste neutre.
- **Aucun horaire ni prix dans le bundle.** `01:08 / 06:08 / 12:38 / 15:38` et
  `0.0890 / 0.1491` n'existent que dans ce fichier et dans HA. Un
  `rg '01:08|12:38|0\.0890|0\.1491' src/` doit rester **vide** — c'est un gate de la story.

### Le coût ne saute plus : il est calculé par HA (Story 9.4)

En 9.2, le coût affiché valait `conso_du_jour × prix(période courante)` et **sautait de
+68 %** à chaque bascule, faute de compteurs par tarif — compromis assumé à l'époque.
Depuis la Story 9.4, **le coût affiché est celui d'hier, calculé par ha-linky** demi-heure
par demi-heure au prix de `sensor.prix_kwh_courant` : le saut n'existe plus, et l'app ne
multiplie plus rien (AD-4). Le seul compromis restant est celui de la **demi-heure**
(section précédente). `utility_meter` et `tariffs:` n'ont plus d'objet ici.

### 4. Appliquer & tester

- **Recharger** : Outils de dév → YAML → **Recharger les entités Template** (+ **Recharger
  Input number** si les helpers sont en YAML).
- **Tester la bascule sans attendre 06h08** : Outils de dév → **Template**, coller le bloc
  `state:` du `binary_sensor` en remplaçant `{% set n = now() %}` par une heure forcée.
  Ou, plus direct : Outils de dév → **États** → forcer `binary_sensor.heures_creuses` à
  `off` et vérifier que la pill passe **HC → HP** et que le marqueur « Appliqué » change de
  ligne sur `/electricite`. Le coût d'hier, lui, **ne bouge pas** (Story 9.4).
- **Tester la dégradation** : forcer la période à `unavailable` **après** l'avoir vue ⇒ le
  dernier tarif reste marqué, la tuile s'atténue. Recharger la page dans cet état ⇒
  « Période — » et aucun marqueur (jamais vue).
- **Vérifier le coût d'hier à la main** : Outils de dév → **Statistiques** → ligne
  `linky:24305788525104_cost`, somme des `change` de la journée = le chiffre de la tuile.
  S'ils divergent, c'est l'import ou la config `costs`, pas le dashboard.

---

## Agenda — calendriers Google (Story 10.1)

La micro-tuile Agenda affiche **ce qui arrive ensuite aujourd'hui**. Contrairement à
toutes les autres tuiles, elle ne **reflète pas un état d'entité** : elle **interroge**
Home Assistant. C'est le point à comprendre avant de toucher à quoi que ce soit ici.

### 1. L'intégration Google Calendar (déjà en place)

**Paramètres → Appareils et services → Ajouter une intégration → Google Calendar.**
L'OAuth se fait **côté HA**, jamais côté kiosque : le dashboard ne détient **aucun
secret Google**. Chaque calendrier partagé apparaît ensuite comme une entité `calendar.*`.

### 2. Les quatre calendriers lus par le dashboard

| `entity_id`                                       | libellé dans l'app | contenu                                 |
| ------------------------------------------------- | ------------------ | --------------------------------------- |
| `calendar.chats`                                  | Chats              | rendez-vous **avec heure**              |
| `calendar.anniversaires`                          | Anniversaires      | **journée entière**, récurrents annuels |
| `calendar.calendrier_scolaire_zone_c`             | Vacances scolaires | **journée entière, multi-jours**        |
| `calendar.jours_feries_et_autres_fetes_en_france` | Jours fériés       | **journée entière**                     |

> **Ajouter un calendrier ne suffit pas côté HA** : le dashboard lit une **liste
> explicite** (`CALENDARS` dans `src/entities/mapping.ts`, AD-7). Un calendrier absent
> de cette liste est ignoré, même s'il existe dans HA. L'**ordre** de la liste est
> significatif : il départage deux événements qui commencent au même instant.

### Contrat d'interface (⚠️ le code du dashboard en dépend)

> ✅ **Forme OBSERVÉE sur la vraie instance le 2026-07-29** (Florian a rejoué l'action et
> collé la réponse — la « Task 0 bis » de la story 10.1). Ce qui suit n'est plus une
> hypothèse. Deux surprises par rapport à ce qui était supposé : les événements horodatés
> sont en **ISO 8601 complet avec décalage** (`2026-07-01T08:45:00+02:00`) et non en forme
> à espace, et ils peuvent porter un champ **`description`** multi-lignes que le dashboard
> ignore.

Le dashboard appelle **`calendar.get_events`** — une action HA **qui retourne des
données** — sur la plage `[aujourd'hui 00:00 → demain 00:00)`, en **un seul appel**
ciblant les 4 entités. Il ne lit **jamais** les attributs d'une entité `calendar.*` :
celle-ci n'expose que l'événement **courant/suivant**, ce qui ne permet pas de répondre
« qu'y a-t-il aujourd'hui ».

La réponse est **keyée par `entity_id`**, chaque clé portant une liste `events` :

```yaml
calendar.chats:
  events:
    # Journée entière : dates SEULES, end EXCLUSIVE (le 1er dure un seul jour)
    - start: "2026-07-01"
      end: "2026-07-02"
      summary: Gaspard - Centre aéré toute la journée
    # Horodaté : ISO 8601 complet AVEC décalage — pas la forme à espace
    - start: "2026-07-01T08:45:00+02:00"
      end: "2026-07-01T09:15:00+02:00"
      summary: Enfants - Florian
      description: |- # champ réel, ignoré par le dashboard
        MARI
        5314
    # Multi-jours : un SEUL événement qui couvre trois semaines
    - start: "2026-07-27"
      end: "2026-08-17"
      summary: Enfants - Les croûtes
```

- **Journée entière** = `start`/`end` **sans partie horaire**. L'app le détecte à la
  **forme de chaque événement** — c'est le seul signal disponible, et c'est pourquoi le
  mapping ne porte **aucun** drapeau « ce calendrier est horodaté ». La réponse réelle a
  confirmé que ce choix était le bon : `calendar.chats` mélange les deux types (des
  rendez-vous à l'heure **et** des multi-jours comme « Enfants - Les croûtes »), donc un
  drapeau par calendrier aurait été faux.
- **Les titres réels sont souvent saisis avec une espace en fin** (« Florian @Paris »,
  « Cours tennis Audrey »). Le parseur les **rogne** — invisible sous `truncate`, mais ça
  fuirait dans l'`aria-label` et dans le filtre de la Story 10.3.
- **Champ `description`** : présent sur certains événements, multi-lignes. **Ignoré** par
  le dashboard. Si 10.2 veut l'afficher, il est déjà dans la charge utile.
- **`end` est exclusive** : un événement du 28 se termine `2026-07-29`.
- Une entrée illisible est **ignorée** ; les autres sont conservées. Jamais de
  « Invalid Date » à l'écran. Un `summary` vide est la **seule** tolérance : l'événement
  est gardé et affiché « (sans titre) », parce que ce sont les dates qui portent
  l'information.
- **Si AUCUNE entrée n'est lisible** alors que la réponse en contenait, la tuile affiche
  **« Indisponible »** (atténuée) et journalise la réponse. C'est la garde contre une
  dérive de format qui se déguiserait en journée vide.

**Quel événement s'affiche** — les calendriers étant surtout en journée entière, un tri
chronologique afficherait « Vacances de la Toussaint » pendant deux semaines. La règle
est donc à trois rangs : (1) un événement **horodaté encore à venir** aujourd'hui, sinon
(2) un événement **journée entière commençant aujourd'hui**, sinon (3) **ce qui est
encore en cours**, sinon « Rien aujourd'hui ». Au rang 3, le libellé suit la nature de
l'événement : **« Jusqu'au 3 nov. »** pour un multi-jours, **« Jusqu'à 18:00 »** pour un
rendez-vous horodaté commencé — la date de fin d'un journée entière étant exclusive, la
même arithmétique appliquée à une heure afficherait la veille.

**Trois plages, une seule action (Story 10.2).** La page `/agenda` rejoue **exactement** le même
appel pour ses vues Jour, Semaine et Mois : seuls `start_date_time` et `end_date_time` changent.
**Rien de nouveau à créer côté HA** — pas d'entité, pas de template, pas de helper.

| vue     | plage demandée                                             |
| ------- | ---------------------------------------------------------- |
| Jour    | `[aujourd'hui 00:00 → demain 00:00)`                       |
| Semaine | `[lundi 00:00 → lundi suivant 00:00)`, semaine courante    |
| Mois    | `[1er 00:00 → 1er du mois suivant 00:00)`, mois **strict** |

> La grille du mois dessine 6 semaines et déborde donc sur les mois voisins, mais la requête
> porte sur le **mois strict** (choix de Florian, 2026-07-29). Les cellules débordantes n'ont
> aucune donnée : elles n'affichent que leur numéro, estompées, et **ne prétendent rien** sur
> leur contenu. Un rendez-vous du 31 août n'apparaît donc pas sur la grille de septembre.

**Fraîcheur** — cette donnée **n'est pas poussée** par le WebSocket : une socket vivante
ne dit **rien** sur l'âge de la réponse. Le dashboard rejoue donc la requête au montage,
**toutes les 15 min**, au **retour au premier plan**, et au **changement de date locale**.
En cas d'échec : **dernière réponse connue + tuile atténuée**, jamais de blanc.

### 3. Appliquer & tester

- **Rejouer la requête à la main** : Outils de développement → **Actions** →
  `calendar.get_events`, cibler les 4 entités, `start_date_time` = aujourd'hui 00:00:00,
  `end_date_time` = demain 00:00:00 → **Exécuter**. La réponse affichée est exactement
  ce que lit le dashboard.
- **Tester la tuile** : un jour avec un rendez-vous `chats` (heure + « dans Xh »), un jour
  sans (repli « Aujourd'hui · Anniversaire de … »), pendant les vacances scolaires
  (« Jusqu'au … »), et en fin de journée (« Rien aujourd'hui »).
- **Tester l'obsolescence** : couper HA → la tuile s'atténue et **garde** la dernière
  réponse ; jamais de blanc ni de spinner.

---

## Tesla — état (Story 12.1)

La **Tesla Model 3** est reflétée par l'intégration **Tesla Fleet** de HA (appareil « Tesla »,
zone « Parking », clé virtuelle appairée). En 12.1, le kiosque **lit seulement** : une carte en
tête de la colonne droite de l'accueil et la page `/tesla` (Recharge · Habitacle · État). Les
commandes arrivent en 12.2 (clim, dégivrage, sièges) et 12.3 (recharge).

### Contrat d'interface (⚠️ le code du dashboard en dépend)

Ids relevés par Florian le 2026-10-03, centralisés dans `teslaConfig()`
(`src/entities/mapping.ts`), **hors `ENTITIES`** : la clim de la voiture
(`climate.parking_tesla_climatisation`) détournerait sinon la tuile Climatisation de l'étage.

- **Héros** : `sensor.parking_tesla_niveau_de_batterie`, le **seul** capteur qui fait passer la
  carte « Hors ligne ». Les autres peuvent être `unavailable` sans conséquence (la fin de charge
  `sensor.parking_tesla_temps_avant_la_charge_complete` l'est dès que la voiture ne charge pas).
- **En ligne / endormie** : `binary_sensor.parking_tesla_statut`. `off` → « Endormie · depuis
  HH:MM », l'heure étant son `last_changed` (≈ dernier relevé de la voiture).
- Recharge (`en_charge`, `autonomie_de_batterie`, `limite_de_recharge`, `puissance_du_chargeur`,
  `vitesse_de_charge`, `energie_de_charge_ajoutee` = **dernière session**, `cable_de_charge`),
  habitacle (`temperature_interieure` / `exterieure`, `climatisation`, `degivrage`, sièges,
  volant), état (`verrou`, `mode_sentinelle`, 4 portières, 4 vitres, `coffre`, `coffre_avant`,
  `trappe_de_charge`) et `device_tracker.parking_tesla_emplacement` (**son état seulement** :
  « À la maison » / « Hors de la maison », jamais les coordonnées).

**Volontairement non mappés (FR-T5, impossibles par construction)** : klaxon, appel de phares,
« faire péter », HomeLink, conduite sans clé, commande des vitres (`cover.parking_tesla_vitres`),
verrou du câble, lecteur multimédia, mise à jour, destination et arrivée. Le verrou, les coffres et
la trappe sont **lus** (pour l'alerte et la page) mais **jamais commandés** : aucun appel de service
dans 12.1, et le déverrouillage ne sera jamais proposé (12.4 ne fera que verrouiller). Raison :
écran mural partagé, à portée d'enfants, sans undo possible. Réservés à plus tard : le bouton
« réveiller » (12.2), l'interrupteur de recharge et l'écriture de la limite (12.3).

### Commandes de l'habitacle (Story 12.2)

Le kiosque **commande** la climatisation, le dégivrage, les sièges avant et le volant chauffants
(services HA uniquement, AD-4) :

| Geste                   | Service                                                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « Lancer la clim à N° » | `climate.set_temperature` avec `temperature: N` **et** `hvac_mode` (premier mode non `off` de `hvac_modes`, sinon `heat_cool`) : **un seul appel**, donc un seul réveil |
| « Arrêter la clim »     | `climate.set_hvac_mode: off`                                                                                                                                            |
| −/+ clim en marche      | `climate.set_temperature` (regroupé, 500 ms) ; **clim arrêtée, rien n'est envoyé**                                                                                      |
| Dégivrage               | `switch.turn_on` / `turn_off` sur `switch.parking_tesla_degivrage`                                                                                                      |
| Sièges, volant          | `select.select_option` (options lues dans l'attribut `options`)                                                                                                         |

Une commande sur une voiture **endormie** la réveille d'abord (10 à 30 s annoncés). Pendant ce
temps, la commande affiche « Réveil de la voiture… », jamais un échec. Sans écho au bout de
`TESLA_COMMAND_TIMEOUT_MS` (`src/config.ts`, **60 s provisoires**), elle revient à l'état confirmé
et affiche « Voiture injoignable ».

À relever (Task 0 de 12.2) : le délai réel jusqu'à l'écho sur voiture endormie (3 essais ; le pire
× 2 remplacera les 60 s), le réveil automatique par l'intégration, les attributs de la clim
(`hvac_modes`, `min_temp`, `max_temp`, `target_temp_step`) et les `options` des trois `select`.

### Recharge (Story 12.3)

Sur la carte Recharge de `/tesla` seulement (l'accueil reste en lecture) :

| Geste                                                                                                 | Entité                                     | Service                                                         |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------- |
| Limite **80 % / 100 %** (paliers, `TESLA_CHARGE_LIMIT_STEPS`)                                         | `number.parking_tesla_limite_de_recharge`  | `number.set_value`                                              |
| Ampérage **8 à 16 A**, pas de 1 A (`TESLA_CURRENT_MIN_A` / `MAX_A`, et les `min` / `max` de l'entité) | `number.parking_tesla_courant_de_recharge` | `number.set_value`, **une** commande 1,5 s après le dernier −/+ |
| « Lancer la charge » / « Arrêter la charge »                                                          | `switch.parking_tesla_recharge`            | `switch.turn_on` / `turn_off`                                   |

Le geste marche / arrêt n'est proposé que s'il a un effet : « Arrêter » en charge, « Lancer » branchée
en pause ; câble débranché → « Branchez la voiture pour charger » ; charge terminée ou borne sans
courant → rien (l'état est déjà lu). Même flux que 12.2 : « Réveil de la voiture… », « Voiture
injoignable », commandes bloquées pendant l'attente. Une limite réglée dans l'appli hors des paliers
(85 %) reste lue telle quelle, sans palier mis en avant.

Le verrou du câble (`lock.parking_tesla_verrou_du_cable_de_recharge`) et la commande de la trappe
restent **non mappés** (FR-T5).

**Planning de recharge (affichage demandé par Florian)** : bloqué. Aucune entité du relevé du
2026-10-03 ne porte la recharge programmée de la voiture. À chercher (Outils de développement →
États, filtre `parking_tesla`, entités désactivées de l'intégration comprises) ; une fois l'id et
son format connus, la carte Recharge l'affichera en lecture.

### Verrouiller — jamais déverrouiller (Story 12.4)

Sur la carte État de `/tesla` seulement : quand `lock.parking_tesla_verrou` est `unlocked` (ou
`open`), un bouton **« Verrouiller »** (`lock.lock`). Verrouillée : aucun geste. `locking` →
« Verrouillage… » (pas un échec), `jammed` → « Verrou bloqué ». Une portière ouverte n'empêche pas
le geste mais l'avertissement « la voiture peut refuser » s'affiche. Même flux que 12.2 (réveil,
« Voiture injoignable », bouton bloqué pendant l'attente). L'alerte « Non verrouillée » de l'accueil
mène à cette page.

**Aucun chemin de déverrouillage (FR-T5)**, gardé à deux niveaux : le modèle de commande n'admet
que la cible « verrouillé » (`teslaLockModel` ; l'élargir fait échouer `npm run typecheck`), et un
test (`src/state/no-unlock.test.ts`) lit toutes les sources de l'app et échoue sur tout mot
`unlock`, tout accès `.open`, toute poignée `useService("lock")` ou accès calculé à un service.
Ce n'est **pas** une impossibilité absolue : l'entité verrou de HA expose `unlock` et `open`, et le
jeton HA peut les appeler ; c'est une **détection** qui empêche de livrer un tel appel par erreur.

### Sommeil (Task 0 de la story 12.1, à observer)

- La **sentinelle** (`switch.parking_tesla_mode_sentinelle`, `on` aujourd'hui) empêche la voiture
  de dormir.
- À relever : sentinelle coupée, après 15-30 min sans usage, `binary_sensor.parking_tesla_statut`
  passe-t-il à `off` ? Les autres capteurs **gardent-ils leur valeur** (la carte affiche alors
  « Endormie · depuis HH:MM ») ou passent-ils `unavailable` (elle afficherait « Hors ligne »
  chaque nuit, à corriger) ?
- Limite connue : l'heure « Endormie · depuis HH:MM » est le `last_changed` du capteur `statut`.
  Après un redémarrage de HA (ou un passage `unavailable` → `off`), elle devient l'heure du
  redémarrage, pas celle de l'endormissement ; et elle ne dit pas le jour (un sommeil qui traverse
  minuit lit « depuis 22:42 »).

## Scènes & automatisations (Story 13.3)

La colonne centrale de l'accueil et la page `/automatisations`. **Livrées avec une config vide**
(décision de Florian, 2026-11-29) : tant que `SCENES` et `AUTOMATIONS` sont vides dans
`src/entities/mapping.ts`, l'accueil reste en 2 colonnes. Une seule entrée le fait passer en 3
colonnes (`312px · 1fr · 292px`), sans autre changement de code.

### Remplir la config (Task 0 de la story 13.3)

1. Dans HA : **Outils de développement → États**, filtrer `scene.`, `script.`, `automation.`.
   Relever les `entity_id` à afficher.
2. Pour chaque **scène** (≤ 6 sur l'accueil, dans l'ordre voulu ; les suivantes ne sont que sur
   la page) : `entityId` (`scene.*` ou `script.*`), `label` (nom en langage naturel,
   **≤ 20 caractères**), `icon` (`sun`, `moon`, `plate`, `film`, `door`, `home`, `star`, `snow`,
   `camera`, `plane`), `description` (ce qu'elle fait, une phrase courte, affichée sur la page).
3. Pour chaque **automatisation** (3 sur l'accueil, toutes sur la page) : `entityId`
   (`automation.*`), `label` (**≤ 20 caractères**), `icon`, `description`.
4. Une scène doit exposer `attributes.entity_id` (la liste des entités qu'elle touche) pour
   avoir un « Annuler ». Une scène d'intégration (Hue, par exemple) peut ne pas l'exposer : elle
   se lance, sans annulation.

5. Retirer le test « ships EMPTY » de `src/entities/mapping.test.ts`, qui garde la livraison
   vide et passera au rouge dès la première entrée.

La limite compte des caractères, pas une largeur : un nom de 20 caractères en capitales peut
encore être coupé. Écrire en minuscules, en mots courants.

Un mauvais domaine (un `light.*` dans les scènes) ou un nom trop long **lève une erreur au
démarrage en dev** et fait échouer `npm test` (`assertScenesConfig`) : les longueurs sont celles
qui tiennent sans coupure, mesurées dans WebKit.

### Contrat d'interface (⚠️ le code du dashboard en dépend)

| Rôle                                      | Service(s) appelé(s)                                                                                                                                                                  | Lu dans l'état HA                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Scène (`scene.*`)                         | `scene.create` (photo avant, `scene_id: kiosque_avant_scene`, `snapshot_entities`), **attendu**, puis `scene.turn_on` ; « Annuler » = `scene.turn_on` sur `scene.kiosque_avant_scene` | `attributes.entity_id`                              |
| Script lancé comme une scène (`script.*`) | `script.turn_on` (pas d'annulation)                                                                                                                                                   | `state`                                             |
| Automatisation (`automation.*`)           | `automation.turn_off` (« Suspendre »), `automation.turn_on` (« Réactiver »)                                                                                                           | `state` (`on` / `off`), `attributes.last_triggered` |

- La photo d'avant est une scène **temporaire** de HA : chaque lancement l'écrase, et elle
  disparaît au redémarrage de HA (voulu). Elle est prise **avant** le lancement et l'app attend
  la réponse de HA (`sendMessagePromise`) : HA traite les messages en parallèle, envoyer les deux
  à la suite pourrait photographier l'état d'après.
- `automation.turn_off` arrête aussi une exécution en cours (`stop_actions: true` par défaut
  dans HA). C'est ce qu'attend un parent qui suspend.
- **Jamais appelés** : `automation.trigger` (exécuter sans les conditions n'est pas un geste de
  kiosque), `scene.apply`, `scene.reload`, `script.turn_off`, `automation.reload`.
- **Pas de « prochaine exécution »** : une entité `automation.*` n'expose que `last_triggered`.
  La ligne affiche « Dernière : 08:05 », « Dernière : hier 23:41 », « Dernière : 12 nov. » ou
  « Jamais déclenchée » (décision D3). Aucun horaire n'est calculé dans l'app (AD-4).
- Les créer et les modifier se fait dans HA ; le kiosque ne fait que lancer, suspendre et
  réactiver.

## Lumières (Story 13.4)

La tuile de résumé sous la carte Ambiance (« Lumières › · 1 allumée » + « Tout éteindre ») et la
page `/lumieres`. **Livrées avec une seule lumière**, le Bureau (`light.bureau_elgato`), sur
décision de Florian (2026-11-30). Chaque lumière ajoutée à `LIGHTS` (`src/entities/mapping.ts`)
apparaît dans le compte de la tuile et sur la page, sans autre changement de code.

### Ajouter une lumière (Task 0 de la story 13.4)

1. Dans HA : **Outils de développement → États**, filtrer `light.`. Relever l'`entity_id` et,
   dans ses attributs, `supported_color_modes`.
2. Ajouter une entrée à `LIGHTS` : `entityId`, `room: "salon"` (champ obligatoire, sans effet
   sur le placement), `domain: "light"`, `service: "light.toggle"`, `label` (le nom court de la
   pièce : « Cuisine »), `floor` (`"rdc"` ou `"etage1"`), `kid` (`true` pour Gaspard et Nathan :
   contrôles de 56 px, NFR2).
3. Un test exige `floor` et `kid` sur chaque lumière (`mapping.test.ts`).

La page range les lumières par étage, RDC puis Étage, 4 par rangée, dans l'ordre de la config.
Un étage qui a 2 ou 3 lumières reçoit « Tout l'étage » dans sa 4ᵉ case. Les paliers (25 / 50 /
75 / 100 %) n'apparaissent que si la lampe gère l'intensité, les teintes (« Chaude / Neutre /
Froide ») que si elle gère `color_temp`. Une prise on/off n'a que le grand bouton.

### Contrat d'interface (⚠️ le code du dashboard en dépend)

| Geste                                   | Service appelé                                                                      | Lu dans l'état HA                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| « Tout éteindre », « Éteindre l'étage » | **un** `light.turn_off` dont la cible est la liste des lumières allumées            | `state` de chaque lumière                                                               |
| « Annuler » (toast, ~7 s)               | **un** `light.turn_on` sur les lumières que l'action a éteintes, et seulement elles | —                                                                                       |
| Grand bouton d'une carte                | `light.turn_on` / `light.turn_off`                                                  | `state`                                                                                 |
| Paliers, teintes                        | `light.turn_on` + `brightness_pct` / `color_temp_kelvin`                            | `brightness`, `color_temp_kelvin`, `min/max_color_temp_kelvin`, `supported_color_modes` |

- L'annulation rallume sans repasser l'intensité : HA rallume une lampe à sa dernière intensité.
- La photo pour l'annulation reste dans l'app, quelques secondes : **aucune scène HA** n'est
  créée (au contraire des scènes de la 13.3, qui touchent des entités que l'app ne connaît pas).
- **Jamais appelé** : `light.toggle` pour une action groupée (une cible explicite converge de
  façon déterministe).

## Caméras — Extérieur et direct (Story 4.2)

Deux caméras **Reolink sur batterie**, « Entrée » et « Jardin », reliées à un **Home Hub Mini**
(intégration Reolink de HA). Elles dorment ; chaque flux live, et très probablement chaque
snapshot, les réveille. Tout le design découle de là : **aucune surface du kiosque ne tient un
flux ouvert sans geste explicite** (FR8).

### Contrat d'interface (⚠️ le code du dashboard en dépend)

Ids relevés par Florian le 2026-11-26, centralisés dans `camerasConfig()` (`src/entities/mapping.ts`).

| Rôle                                 | Entrée                          | Jardin                          | Lu par                                                     |
| ------------------------------------ | ------------------------------- | ------------------------------- | ---------------------------------------------------------- |
| Caméra (flux « Fluent », basse déf.) | `camera.entree_fluide`          | `camera.jardin_fluide`          | état → « Indisponible » ; média sur `/cameras` seulement   |
| Batterie (`%`)                       | `sensor.entree_batterie`        | `sensor.jardin_batterie`        | carte Extérieur, page                                      |
| Personne détectée                    | `binary_sensor.entree_personne` | `binary_sensor.jardin_personne` | carte Extérieur (« Personne détectée », « Calme · HH:MM ») |

Les deux `binary_sensor.*_personne` sont **déduits** du motif de la liste relevée : à confirmer
(Task 0.5 de la story 4.2). Un nom faux ne casse rien, la ligne affiche alors la batterie sans
état de passage.

**Volontairement non mappés** :

- sirènes (`siren.*`), boutons de pré-sirène, projecteurs (`light.*_projecteur`) : un effet
  physique qu'un enfant déclencherait depuis l'écran mural, sans undo possible ;
- tous les réglages (`number.*`, `select.*`, `switch.*`, `update.*`, tout `hub_mini_*`) : leur
  place est l'appli Reolink ;
- `binary_sensor.*_mouvement|animal|vehicule` : chats, vent et phares les déclenchent ; seul
  `_personne` compte (règle partagée avec la future prise d'écran, story 4.4).

### Politique batterie

- **Accueil (carte « Extérieur »)** : aucune image. Nom, état en mots, batterie, lus sur des
  capteurs HA poussés par le Hub, qui ne réveillent pas la caméra. Le « dernier passage » vient de
  l'historique du capteur de personne depuis minuit (pas de son `last_changed`, remis à l'heure de
  chaque redémarrage de HA).
- **Page `/cameras`** : **un** aperçu par caméra à l'ouverture (`camera_proxy` signé via
  `useCamera`, jamais `entity_picture`, dont le jeton tourne et rechargerait l'image toutes les
  ~5 min). Aucun rafraîchissement automatique.
- **Direct** : au toucher seulement, une caméra à la fois, HLS (natif sur le Safari du kiosque).
  Il s'arrête sur « Arrêter », en quittant la page, quand l'écran se met en veille, et au bout de
  **60 s** (`CAMERA_LIVE_MAX_MS`, compte à rebours affiché). Pas d'erreur avant 15 s
  (`CAMERA_CONNECT_TIMEOUT_MS`) : une caméra endormie met plusieurs secondes à se réveiller.
- **⚠️ Ce que la caméra voit vraiment** : l'app arrête de **lire** le flux au bout de 60 s, mais
  c'est HA qui ferme le flux, après son propre délai d'inactivité. Ce délai serait de l'ordre de
  5 min (valeur citée de mémoire en revue, **non vérifiée**). Si c'est le cas, chaque direct garde
  la caméra éveillée ~6 min, pas 1 min. À mesurer : l'état de `camera.entree_fluide` passe de
  `streaming` à `idle` combien de temps après « Arrêter » ? Vérifier aussi que l'option
  « Précharger le flux » de la caméra est **désactivée** dans HA.
- **Direct en échec** : retour à l'aperçu, « Direct indisponible », et un bouton « Nouvel aperçu »
  qui prend **un** snapshot par toucher.

### Observations à faire (Task 0 de la story 4.2)

À consigner ici une fois relevées :

- `camera/capabilities` → `frontend_stream_types` (le direct suppose `hls`). Console du tableau
  de bord HA :
  `await document.querySelector("home-assistant").hass.callWS({type: "camera/capabilities", entity_id: "camera.entree_fluide"})` ;
- délai jusqu'à la première image d'un direct (calibre les 15 s) ;
- coût batterie d'une journée normale, et si un aperçu réveille la caméra ou sort d'un cache du Hub ;
- état HA d'une caméra **endormie** (`idle` attendu : si c'est `unavailable`, la carte afficherait
  « Indisponible » presque en permanence) ;
- durée d'une détection `_personne` (passage `on` puis retour à `off`).
- délai entre « Arrêter » et le retour de la caméra à `idle` (fermeture du flux par HA) ;
  option « Précharger le flux » désactivée.

## Climatisation — étage (Story 2.6)

**Aucun setup HA custom requis** : contrairement aux poubelles/tortues, la clim est une
**entité native** de l'intégration **Daikin Onecta** (Paramètres → Appareils et services).
Le dashboard la pilote directement, aucun helper / template / automation à créer.

### Contrat d'interface (⚠️ le code du dashboard en dépend)

| Élément                      | Valeur                                                                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entité `climate`             | `climate.climatiseur_etage_room_temperature`                                                                                                                  |
| Capteur ambiant (repli)      | `sensor.climatiseur_etage_climatecontrol_room_temperature`                                                                                                    |
| Services appelés             | `climate.set_hvac_mode`, `climate.set_temperature`, `climate.set_fan_mode`, `climate.set_swing_mode`                                                          |
| Attributs lus                | `temperature` (consigne), `current_temperature`, `hvac_modes`, `fan_mode`/`fan_modes`, `swing_mode`/`swing_modes`, `min_temp`, `max_temp`, `target_temp_step` |
| Capacités (unité de Florian) | modes `heat_cool`(Auto)/`heat`/`cool`/`dry`/`fan_only`/`off` · fan `Auto/Quiet/1-5` · swing `on/off`                                                          |

Les `entity_id` vivent **uniquement** dans `src/entities/mapping.ts` (AD-7).

### ⚠️ Onecta = cloud à quota

L'intégration est **cloud, pollée** (pas push local), avec une **limite d'appels
journalière** (`sensor.climatiseur_etage_gateway_ratelimit_remaining_day`). Le dashboard :

- **debounce** les réglages de consigne (une rafale −/+ = un seul appel) ;
- garde l'affichage optimiste **jusqu'à l'écho** (l'écho tarde — poll cloud), sans
  retour arrière brutal ;
- n'ajoute **aucun** polling maison ; le `button.climatiseur_etage_refresh` reste manuel.

**Hors périmètre 2.6** (candidats à une future page « Détail climatisation ») :
température extérieure, capteurs de défaut/alerte, présets `boost`/`away`
(`climate.set_preset_mode`), planning (`select.*_schedule`).

---

## Voix — marquer un rituel « fait » (Google Nest + Siri)

Dire « **Ok Google / Dis Siri, j'ai sorti les poubelles / arrosé les plantes / nourri les
tortues** » écrit **les mêmes helpers HA** que les tuiles du dashboard. Le dashboard
**reflète** (AD-3) — **aucun changement d'app**. Réf. archi :
`planning-artifacts/architecture/architecture-voix-rituels-2026-07-23/ARCHITECTURE-SPINE.md`
(AD-V1…AD-V5).

**Principe** : Google et Siri convergent sur **un seul script HA `rituel_fait`** (le
« registre » = la seule logique, AD-V2/V3). Il **résout la cible**, **écrit le helper**, et
**renvoie un message parlé** `{ outcome, spoken }`. Le feedback est calculé **une fois** puis
dit par l'iPhone (Siri) ou poussé en TTS vers la Nest (Google) (AD-V4).

```mermaid
graph LR
  S["Siri / iPhone"] --> A["HA Assist (phrase FR)"] --> SC["script.rituel_fait (registre)"]
  G["Google Nest"] --> I["IFTTT (dumb)"] --> W["webhook HA"] --> SC
  SC --> H["helpers HA (input_datetime / counter)"]
  SC --> R["{outcome, spoken}"]
  R --> A
  R --> T["TTS → Nest"]
```

### 1. Le script central `rituel_fait` (registre + logique)

> **Un seul endroit qui « fait avancer » (AD-V2/V3).** Ajouter un rituel = **une entrée de
> `registre` + une phrase** (§2). La désambiguïsation « quelle poubelle » vit **ici**, pas dans
> l'assistant ni le relais (AD-4/AD-V5).

```yaml
script:
  rituel_fait:
    alias: "Rituel fait (voix)"
    fields:
      rituel:
        description: "Clé du rituel : poubelles | plantes | tortues"
    sequence:
      - variables:
          # ---- REGISTRE — ajouter un rituel = une clé ici (+ une phrase §2) ----
          registre:
            plantes:
              {
                type: counter,
                entity: counter.plantes_arrosees,
                nom: "les plantes",
              }
            tortues:
              {
                type: counter,
                entity: counter.tortues_nourries,
                nom: "les tortues",
              }
            poubelles: { type: poubelle, nom: "les poubelles" }
          def: "{{ registre.get(rituel) }}"
      - choose:
          # ---- clé inconnue → échec EXPLICITE (contrat de clés, AD-V2) ----
          - conditions: "{{ def is none }}"
            sequence:
              - variables:
                  resultat:
                    {
                      outcome: failure,
                      spoken: "Désolé, je ne connais pas ce rituel.",
                    }
          # ---- compteur (plantes / tortues) : clamp HA → déjà-fait = noop ----
          - conditions: "{{ def.type == 'counter' }}"
            sequence:
              - variables:
                  cur: "{{ states(def.entity) | int(0) }}"
                  mx: "{{ state_attr(def.entity, 'maximum') | int(1) }}"
              - if: "{{ cur >= mx }}"
                then:
                  - variables:
                      resultat:
                        {
                          outcome: noop,
                          spoken: "C'était déjà noté pour {{ def.nom }}.",
                        }
                else:
                  - service: counter.increment
                    target: { entity_id: "{{ def.entity }}" }
                  - variables:
                      resultat:
                        {
                          outcome: success,
                          spoken: "C'est noté, {{ def.nom }} !",
                        }
          # ---- poubelle : résout la poubelle DUE depuis le capteur (AD-V3) ----
          - conditions: "{{ def.type == 'poubelle' }}"
            sequence:
              - variables:
                  s: "{{ states('sensor.poubelle_a_sortir') }}"
                  couleur: "{{ s.split('_')[0] if '_' in s else '' }}"
                  due: "{{ couleur in ['jaune','noire'] and ('a_sortir' in s or s.endswith('oubli')) }}"
              - if: "{{ due }}"
                then:
                  # ⚠️ epoch, pas une heure locale (leçon 6.1 D1)
                  - service: input_datetime.set_datetime
                    target:
                      {
                        entity_id: "input_datetime.poubelle_{{ couleur }}_sortie",
                      }
                    data: { timestamp: "{{ now().timestamp() | int }}" }
                  - variables:
                      resultat:
                        {
                          outcome: success,
                          spoken: "C'est noté, poubelle {{ couleur }} sortie !",
                        }
                else:
                  - variables:
                      resultat:
                        {
                          outcome: noop,
                          spoken: "Aucune poubelle à sortir en ce moment.",
                        }
      - stop: "fait"
        response_variable: resultat
```

> ⚠️ **Syntaxe `stop` + `response_variable`** (script qui renvoie une réponse) : HA **2024.6+**.
> Sur une version antérieure, adapter (voir _Scripts → Responses_ dans la doc HA). Teste dans
> **Outils de dév → Actions** : appelle `script.rituel_fait` avec `rituel: plantes` et vérifie
> la réponse `{ outcome, spoken }`.

### 2. Phrases FR + intent Assist (chemin Siri)

`config/custom_sentences/fr/rituels.yaml` — **la clé du slug est le contrat** (AD-V2) : chaque
groupe de phrases fixe la clé exacte du registre.

```yaml
language: "fr"
intents:
  RituelFait:
    data:
      - sentences: ["j'ai sorti les poubelles", "les poubelles sont sorties"]
        slots: { rituel: "poubelles" }
      - sentences: ["j'ai arrosé les plantes", "j'ai arrosé"]
        slots: { rituel: "plantes" }
      - sentences: ["j'ai nourri les tortues"]
        slots: { rituel: "tortues" }
```

`configuration.yaml` — l'intent appelle le script et **parle** sa réponse :

```yaml
intent_script:
  RituelFait:
    action:
      - service: script.rituel_fait
        data: { rituel: "{{ rituel }}" }
        response_variable: r
    speech:
      text: "{{ r.spoken }}"
```

### 3. Le Raccourci Siri (iPhone)

App **Raccourcis** → un raccourci **par rituel** :

1. Action **« Assist »** (fournie par l'app **Home Assistant Companion**) → texte = la phrase
   (ex. `j'ai arrosé les plantes`).
2. Action **« Énoncer le texte »** → la **réponse** de l'action Assist (Siri dit le résultat).
3. **Nomme le raccourci avec la phrase** (« j'ai arrosé les plantes ») → « **Dis Siri, j'ai
   arrosé les plantes** » le déclenche.

Local / VPN : marche sans cloud (l'app Companion parle à HA directement).

### 4. Chemin Google (Nest) : phrase → webhook → script → TTS retour

> **Prérequis** : HA doit être **joignable depuis internet** pour recevoir le webhook (IFTTT/Google
> sont dans le cloud) — **webhook cloud Nabu Casa** recommandé, ou proxy inverse. (Siri, lui, n'en
> a pas besoin.)

`configuration.yaml` (ou l'éditeur d'automatisations) :

```yaml
automation:
  - alias: "Voix — rituel via webhook (Google)"
    trigger:
      - platform: webhook
        webhook_id: "<SECRET_LONG_ALEATOIRE>" # 🔒 l'URL = un secret, ne pas partager
        allowed_methods: [POST]
        local_only: false # le cloud IFTTT/Google l'appelle
    action:
      - service: script.rituel_fait
        data: { rituel: "{{ trigger.json.rituel }}" }
        response_variable: r
      # feedback dynamique côté Google : HA pousse le TTS vers la Nest (AD-V4)
      - service: tts.speak
        target: { entity_id: tts.google_translate_fr } # ton moteur TTS
        data:
          media_player_entity_id: media_player.<ta_enceinte_nest>
          message: "{{ r.spoken }}"
```

**Applet IFTTT** (une par rituel — le relais est bête, il ne fait que forwarder, AD-V5) :

- **If** : Google Assistant → _Say a simple phrase_ → « j'ai sorti les poubelles ».
- **Then** : Webhooks → _Make a web request_ → `POST` l'URL du webhook HA, `Content-Type:
application/json`, body `{"rituel":"poubelles"}`.

> ⚠️ **Vérifie au build** que le déclencheur IFTTT « Google Assistant » existe toujours (tiers
> volatil) ; sinon **Routine Google Home** (phrase perso) → appeler le webhook/script.
> n8n reste **optionnel** en coupure (IFTTT → n8n → webhook HA) si tu veux du logging — mais
> **aucune logique dedans** (AD-V5).

### 5. Ajouter un rituel plus tard

1. Une entrée dans `registre` (§1) : `{ type: counter|poubelle, entity: …, nom: … }`.
2. Un groupe de phrases dans `rituels.yaml` (§2) avec le **slug exact**.
3. (Google) une applet IFTTT qui poste `{"rituel":"<slug>"}`.

Aucun nouveau script, aucune ligne d'app.

### 6. Appliquer & tester

- **Recharger** : Outils de dév → YAML → **Recharger les scripts / automatisations / intents** ;
  `custom_sentences` : **redémarrage** HA (chargé au boot).
- **Tester le cœur** : Outils de dév → Actions → `script.rituel_fait` (`rituel: poubelles` un jour
  de collecte → `input_datetime.poubelle_*_sortie` écrit + la tuile passe « sortie » ; hors créneau
  → `outcome: noop`).
- **Tester Siri** : « Dis Siri, j'ai arrosé les plantes » → la tuile plante se remplit + Siri
  confirme. **Google** : dis la phrase → la Nest répond + la tuile bouge.
