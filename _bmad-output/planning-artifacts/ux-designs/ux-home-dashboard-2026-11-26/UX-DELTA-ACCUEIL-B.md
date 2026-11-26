# UX delta — refonte de l'accueil, direction B « par domaine » (2026-11-26)

Séance avec Florian, le 2026-11-26. Le but est de faire tenir sur l'accueil les **volets**, les **lumières** et les **caméras**, en restant à 1024×748 sans scroll. Les heuristiques Nielsen/Krug et le Hook Model ont servi de grille de lecture.

Maquettes :

- [`inputs/mock-accueil-3-propositions.html`](inputs/mock-accueil-3-propositions.html) : A « pièce d'abord », B « par domaine », C « calme + scènes », et la prise d'écran caméra commune aux trois.
- [`inputs/mock-accueil-b-v2.html`](inputs/mock-accueil-b-v2.html) : B affinée, avec ambiance à tendance, carte Tesla détaillée, icônes et barre sans plantes.
- [`inputs/mock-accueil-v3-et-details.html`](inputs/mock-accueil-v3-et-details.html) : accueil v3 (scènes et automatisations au centre) et les pages de détail Lumières, Volets, Pièce, Tesla, Caméras, Scènes & automatisations.
- [`inputs/mock-details-meteo-elec-agenda.html`](inputs/mock-details-meteo-elec-agenda.html) : pages Météo extérieure (min/max, barres min→max), Électricité (camembert heures creuses/pleines) et Agenda (sans couleur par calendrier, filtres par nom), avec les fonctions déjà livrées conservées.

Ce delta **ne modifie pas encore** `DESIGN.md`, `EXPERIENCE.md` ni `epics.md`. Il consigne les décisions qui serviront à les amender, par correct-course ou create-story.

## Décisions de Florian

| # | Décision | Conséquence |
|---|---|---|
| 1 | **Direction B « par domaine »** retenue | Cartes Ambiance · Lumières · Volets · Tesla · Extérieur · Maison. Abandonne le regroupement par étage (TD-8) et les courbes de 24 h sur l'accueil, qui restent dans le détail de pièce. Retour à la structure en sections que décrivait déjà `DESIGN.md`. |
| 2 | **Ambiance à tendance** | Température colorée selon l'écart à la consigne de la clim : ±0,5° neutre, au-dessus orange, au-delà de +2° rouge, en dessous bleu lavande. Le texte « ±x° / clim » porte l'écart (UX-DR14). Flèche ↑→↓ calculée sur 1 h (±0,3°). CO₂ en pastille colorée (seuils existants 1000/2000 ppm) avec sa flèche (±100 ppm sur 1 h). |
| 3 | **Salon : objectif fixe de 20°** | Même échelle de couleur que les chambres, mais comparée à 20° faute de clim au RDC. Nouvelle constante, qui remplace le seuil de 26° utilisé pour la courbe. |
| 4 | **Tesla détaillée** : recharge + clim de l'habitacle | Carte qui agit sur l'accueil. La clim de l'habitacle relève de la **12.2**. Les −/+ ne transmettent rien avant « Lancer la clim à N° » (un seul réveil de la voiture). États : arrêtée, réveil, en marche, échec. |
| 5 | **Agir sur la recharge : oui** | Relève de la **12.3** (démarrer/arrêter, régler la limite). Pas encore dessiné : prévu pour la v3. |
| 6 | **Plantes retirées de la barre supérieure** | Seule la puce `PlantTile` quitte la barre. La fonction d'arrosage (story 7.1, compteur HA) n'est pas supprimée. Il reste 5 puces. |
| 7 | **Icônes au trait** à la place des emojis | SVG inline en `currentColor`, comme dans le code. Chaque icône garde son libellé : pas d'icône seule. |
| 8 | **Inventaire** : Bureau, Salon, Salle à manger, Cuisine, Parents, Gaspard, Nathan | 7 pièces. ASSUMPTION : la liste vaut pour les lumières **et** les volets, à confirmer. HA n'expose aujourd'hui qu'une lumière (`light.bureau_elgato`) et aucun volet (`cover.*`). |
| 9 | **Colonne centrale = scènes et automatisations complexes** | Lumières et volets quittent la colonne centrale. Sur l'accueil, ils deviennent deux tuiles de résumé (« 2 allumées · Tout éteindre », « 7 ouverts · Tout fermer ») qui ouvrent chacune leur page de détail. Cela résout le problème des 7 lumières + 7 volets. Les automatisations se suspendent ou se réactivent depuis le kiosque ; on ne les modifie que dans HA. |
| 10 | **Camembert heures creuses / pleines** sur la page Électricité | Part en kWh et en coût de chaque période, sur le jour ou le mois affiché. Calculé à partir des barres horaires déjà réparties par période (9.4). Couleurs `tariff-*` existantes, avec étiquettes directes. |

## Ouvert

- **Contenu réel des scènes et automatisations**, et **capacités du matériel** (intensité, teinte, position, lamelles, sièges) : la v3 les suppose.
- **Prise d'écran sur détection.** Règles proposées, pas encore validées :
  - déclencheur `_personne` seulement ;
  - bandeau plutôt que plein écran si l'écran a été touché il y a moins de 15 s ;
  - retour à l'accueil 30 s après la fin de la détection ;
  - anti-rafale de 2 min ;
  - le direct seulement : « revoir le passage » dépend de la 4.3.
  L'écran doit rester allumé, car une page web ne peut pas rallumer l'iPad (à vérifier).
- **Story 4.2** (caméras, `ready-for-dev`) : sa décision D1 (placement de la tuile au RDC) devient caduque avec B. Les caméras vont dans la carte « Extérieur ». À reprendre avant dev-story.
- **Nouveaux tokens de couleur** `t-warm` / `t-cool` à ajouter à `DESIGN.md`, sans reprendre le bleu des volets ni le cyan de la clim.
