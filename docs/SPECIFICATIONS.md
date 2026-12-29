# Spécifications Techniques — Fiche Roll20 COC 2e (Astro + TypeScript)

## 1. Architecture & Build (`build.mjs`)
- **Stack :** Astro (HTML), SCSS (CSS), TypeScript compilé via `esbuild` en un unique `<script type="text/worker">`.
- **Styles Astro :** Chaque composant Astro embarque sa propre balise `<style lang="scss" is:global>` (nécessaire pour Roll20 afin d'éviter l'isolation par attributs `data-astro-cid-*`).
- **Format de sortie :** Fichiers `dist-roll20/coc2e.html` et `dist-roll20/coc2e.css` encodés en UTF-8 avec fins de ligne Unix **LF (`\n`)**.
- **Imports CSS Roll20 :** En tête de `coc2e.css` (`Montserrat` 400/600/700/800 et `Material Icons`).
- **Charte graphique (Variables CSS sur `.coc2` et `.sheet-rolltemplate-coc2`) :**
  - `--font-main: 'Montserrat', sans-serif;`
  - `--color-primary: #421d3c;` | `--color-primary-hover: #592851;` | `--color-primary-dark: #2a1126;`
  - `--color-bg-card: #ffffff;` | `--color-bg-subtle: #f5eff4;` | `--color-border: #c8b5c5;`
  - `--color-text: #2a1126;` | `--color-text-muted: #6b4c66;`
  - `--color-success: #15803d;` | `--color-danger: #b91c1c;`

## 2. Conventions Roll20 & TypeScript
- **Spans dynamiques :** `<span name="attr_xxx"></span>` toujours **vides** à l'intérieur. Signe `+` visuel géré en CSS via `.signed-val:not([value="0"]):not([value^="0"]):not([value^="-"]) + span::before { content: "+"; }`.
- **Sections répétables & Typage (`coc2e.d.ts`) :** Attributs et boutons nommés avec des tirets (`-`) et jamais d'underscores (`_`), ex. `arme-nom`, `arme-btn`, `arme-action`, `av-nom`, `av-cout`, `av-effet`, `veh-nom`, `veh-stat`, `veh-manoeuvre-btn` (sauf `repeating_<section>`). Attributs numériques globaux typés en `Roll20Number` (ex. `mod_conditions_att`, `mod_conditions_man`, `mod_conditions_man_defav`).
- **Cases à cocher exclusives :** Deux `<input type="checkbox">` portant le même `name="attr_..."` avec des `value` distinctes (`2d20kh1` / `2d20kl1`) s'excluent mutuellement nativement dans Roll20 sans worker dédié.
- **Inputs cachés pilotant le CSS hors section répétable :** Les `<input type="hidden" value="...">` liés à des attributs globaux doivent être placés **en dehors** des `<fieldset class="repeating_...">` (ciblés via `~ .repcontainer`) afin que Roll20 mette à jour leur attribut DOM `value`.
- **Syntaxe Dice Roller Roll20 :**
  - Seuils critiques et d'échec : **`cs>`** et **`cf<`** (qui signifient *supérieur ou égal* et *inférieur ou égal* dans la syntaxe Roll20).
  - Modificateurs potentiellement négatifs ajoutés après `+` : toujours encapsulés entre parenthèses, ex. `(${condMod})[Conditions]`, pour éviter les erreurs de parsing du dice roller.
  - Groupes de jets (`{..., ...}kh1` / `kl1`) : tous les éléments d'un groupe doivent être homogènes (contenir un jet de dé). Pour comparer un jet avec `0`, utiliser `0d0+0` (ex. `{${diceCount}d6 - ${vehRd}[RD], 0d0+0}kh1`) afin d'éviter l'erreur `Cannot mix sum and M rolls in a roll group`.
- **Boutons glissables dans la Macro Bar (`actbtns.ts`) :** Sur `repeating_armes` et `repeating_rolls`, bouton visible `type="roll"` (`value="@{...-action}"`) + `<input type="hidden" name="attr_...-action">` (`%{Nom|...}`) + bouton masqué `type="action" class="hidden"`.
- **Contrôles répétables :** Bouton `+` à gauche (`&` en Pictos), cadenas fermé `(` / ouvert `)` à droite, bouton `+` masqué en mode édition (`.editmode`).
- **Workers & Helpers (`src/workers/utils/`) :**
  - Code et commentaires en anglais ; enregistrement direct des listeners `on(...)` au niveau racine des modules importés par `src/workers/index.ts`.
  - Utilisation systématique des helpers centralisés :
    - `async.ts` : `getAttrsAsync`, `getSectionIDsAsync`, `getSectionIDsOrderedAsync`, `getRepeatingRowsAsync` (préservation de `activeCharacterId`).
    - `cast.ts` : `toInt`, `toNum`, `toBool`, `toStr`.
    - `chat.ts` : `sendChatCmd`, `sendChatCmdAsync`, `ask`, `askAsync`.
    - `events.ts` : `eventList`, `changeEvent`, `clickedEvent` (retourne `string | string[]`), `repeatEvents`.
    - `repeat.ts` : `rptAttr`, `rptParse`, `getSectionIDsOrdered`, `removeRepeatingAll`.
    - `text.ts` : `inLineRolls` (sur toutes les descriptions envoyées au chat), `normalize`, `contains`, `toKebabCase`, `capitalize`.
- **Moteur de jets (`src/workers/rolls.ts`) :** Fonction centralisée `rollDice(options: RollOptions)` et utilitaire `convertMod3d6(mod)` gérant `mode_de`, `prm_3d6` (`use3d6`), `malus_sante`, `malus_etats_tests`, `conditionModAttr` (`mod_conditions_att` / `mod_conditions_man`), `demander_mod`, `prm_whisper_mode`, `prm_reset_mode_de`, seuils critiques (`critThreshold` / `critFailThreshold`) et dégâts.

## 3. Composants transverses & Règles Métiers COC 2e
- **Header (`Header.astro`) :** 3 colonnes — Logo (`logo_coc.webp`), Token (`character_token`), État-civil (Nom, Profil, Âge, Genre libre, Taille, Poids). Pas de niveau ni de Points de Chance.
- **Barre de jet globale (`DiceModeSelector.astro`) :** `mode_de` (`2d20kl1`, `1d20`, `2d20kh1`) + interrupteur `demander_mod` (`?{Modificateur|0}`).
- **Modificateur de Conditions (`ConditionsModifier.astro`, `conditions.ts`, `CONDITIONS_SCORE_TO_MOD` dans `coc2e.ts`) :**
  - Composant réutilisable prenant `attrName` en prop (`mod_conditions_att`, `mod_conditions_man`, etc.).
  - 3 coches favorables (`+`) et 3 défavorables (`-`) s'annulant mutuellement 1 pour 1.
  - Table de conversion du solde (d20) : `±1 → ±2`, `±2 → ±5`, `±3 → ±10` (`0 → 0`). Met également à jour `<attrName>_defav` (nombre net de conditions défavorables de `0` à `3`).
- **Règle optionnelle 3d6 (`prm_3d6` / `use3d6`) :**
  - **Dés :** `3d6` (normal), `4d6dl1` (dé bonus), `4d6dh1` (dé malus).
  - **Critiques :** Réussite critique par défaut sur `18` (`cs>18`), échec critique sur `3` (`cf<3`). Les décalages de plage critique de `±2` et `±5` deviennent `±1` et `±3`.
  - **Base DEF et Initiative :** `8` au lieu de `10`.
  - **Bonus de rang de voie :** `rang_voie_1..6` conserve le nombre exact de rangs acquis (`0..5`), mais le bonus ajouté aux jets (`repeating_rolls`, `repeating_vehicules`) devient `+1` (rang 1–2), `+2` (rang 3–4), `+3` (rang 5), soit `Math.ceil(rang / 2)`.
  - **Conversion des modificateurs (`convertMod3d6`) :** Modificateurs standards `±2, ±5, ±10` → `±1, ±3, ±5` ; modificateurs d'échelles (santé, états) `±1, ±3, ±5, ±10` → `±1, ±2, ±3, ±5`.
- **Onglet 1 — Caractéristiques (`TabCaracteristiques.astro`, `stats.ts`, `combat.ts`, `health.ts`, `traits.ts`) :**
  - **7 Caractéristiques (`StatsGrid.astro`) :** `for`, `agi`, `con`, `per`, `int`, `vol`, `cha` (`Base` + `Buff` = `Total`, tooltip dynamique `xxx_buff_list` sur les buffs). Clic sur une carac (géré dans `stats.ts`) : propose une *Roll Query* listant le test sec + les `repeating_rolls` liés à cette carac via `%{Nom|...}`.
  - **Combat & Défense :**
    - `init` = `(8 ou 10) + int + per + init_buff + malus_sante` (jet fixe envoyé au *Turn Tracker*, sans d20).
    - `atc` = `for + atc_buff + malus_sante`.
    - `atd` = `agi + atd_buff + malus_sante`.
    - `def` = `(8 ou 10) + agi + per + def_buff + malus_sante` (rappel `RD X` si `rd_totale > 0`).
  - **10 États préjudiciables (grille 5×2) :** *Aveuglé*, *Ralenti*, *Immobilisé*, *Inconscient*, *Surpris*, *Renversé*, *Essoufflé*, *Asphyxié*, et *Fatigué / Épuisé* (mutuellement exclusifs via `etat_fatigue`). Malus non cumulatifs (pire malus appliqué) : sur `init`/`def`/`atc`/`atd` via `buff_list` et sur les jets de caracs/capacités via `malus_etats_tests`. Chuchotement `/w` de la description à l'activation.
  - **Échelle de santé (0 à 20 crans) :** Seuils `0` (Indemne, `0`), `5` (Contusionné, `-1`), `10` (Affaibli, `-3`), `15` (Blessé, `-5`), `20` (Mourant, `-10`). Malus appliqué à `init`, `def`, `atc`, `atd` et aux 4 caracs physiques (`for`, `agi`, `con`, `per`). Inclut **CG** (`3 + con`).
  - **Avantages & Désavantages (`repeating_avantages`) :** Attributs `av-nom`, `av-cout` (`-3` à `+3`), `av-effet` ; max `+5` en avantages, solde global devant égaler `0`.
  - **Armes & Attaques (`repeating_armes`) :** Rappel `BDM` (`for`, ajouté auto aux attaques au contact), barre combinant sélecteur de **Manœuvres** à gauche (`-5` attaque ou `-3` en 3d6, pas de DM sauf *Double attaque* et *Tirs auto*, `+2` plage critique sur *Tir auto cible unique*) et `<ConditionsModifier attrName="mod_conditions_att" />` à droite + description dépliable dessous, bouton d20, sélecteur local `+`/`-` empilé, seuil critique (`cs>`), DM + bonus + bonus critique (affiché `+ X` à côté du jet via `computed::critbonus`), portée (en haut à droite du RollTemplate), ligne dépliable `Spécial`.
- **Onglet 2 — Capacités (`TabCapacites.astro`, `VoieCard.astro`, `abilities.ts`, `buffs.ts`, `importVoie.ts`) :**
  - **Grille 3×2 (6 Voies max, 5 rangs)** avec `<details>`/`<summary>`, calcul de `rang_voie_1..6` et bouton chat.
  - **Échelle d'évolution (0 à 20)** avec titre dynamique `Échelle <prm_echelle_nom>`.
  - **3 Sous-onglets :**
    1. *Jets de capacités (`repeating_rolls`)* : d20/3d6 (supprimé si carac = `-`), carac + `+`/`-` empilés, cases `V1..V6` (`rang_voie_N`), bonus libre, description dépliable.
    2. *Buffs (`repeating_buffs`)* : Actif, Nom, Cible, Valeur (`+X` ou `[attr]`), pipeline `repeating_buffs` -> `xxx_buff_list` -> `xxx_buff`.
    3. *Import PDF* : Parseur nettoyant les césures, glyphes `�`, préfixes « Voie de/du/des » et l'équipement de départ.
- **Onglet 3 — Équipement (`TabEquipement.astro`, `gear.ts`, `vehicles.ts`) :**
  - `repeating_equipement` : Qté, Nom, Porté (`eq-porte`, exclusion mutuelle automatique pour les protections avec `rd:`), ligne dépliable Notes + Propriétés (`clé: valeur` par ligne : `rd:`, `malus:`, `dm:`, `portee:`). Calcul de `rd_totale` et `equipement_malus`.
  - `repeating_vehicules` :
    - Barre globale `<ConditionsModifier attrName="mod_conditions_man" />` au-dessus de la section.
    - Chaque entrée affiche sur 4 lignes (sans engrenage) :
      1. `veh-nom` (Nom / Type).
      2. `veh-desc` (textarea 1 ligne s'agrandissant au focus).
      3. Grille `1fr 1fr 2fr 1fr` (labels au-dessus des champs) : `veh-tai` (1–9), `veh-vit` (1–9), `veh-str` / `veh-strmax` (0–30 ; malus `-5` ou `-3` en 3d6 aux manœuvres dès que `veh-str >= Math.ceil(veh-strmax / 2)`), `veh-rd`.
      4. Ligne de manœuvre :
         - Contrôles à gauche : `veh-stat` (`agi`/`for`), `veh-mode` (`+`/`-`), `veh-voie` (`1..6` ou `none`).
         - Au centre/droite : 2 cases à cocher **Braver** (`veh-brave-1`, `veh-brave-2`, activées uniquement selon `mod_conditions_man_defav` — annulent le malus de condition sur le jet via `CONDITIONS_SCORE_TO_MOD` et augmentent le seuil d'échec critique de `+2` / `+5` en d20 ou `+1` / `+3` en 3d6) et 3 boutons gérés par un worker unifié : `veh-manoeuvre-btn` (standard), `veh-peril1-btn` (manœuvre périlleuse : `+2` d20 / `+1` 3d6 aux deux seuils critiques), `veh-peril2-btn` (manœuvre très périlleuse : `+5` d20 / `+3` 3d6 aux deux seuils critiques).
         - À l'extrémité droite (`margin-left: auto`, passage en rouge au survol) :
           - `veh-collision-btn` : saisie directe de la TAI et de la VIT de l'obstacle/adversaire, calcul automatique des écarts relatifs (`-4d6`, `-2d6`, `-1d6`, `0`, `+1d6`, `+2d6`, `+4d6` pour la TAI ; `0`, `+1d6`, `+2d6`, `+4d6` pour la VIT) ajoutés à `1d6`.
           - `veh-passagers-btn` : demande via `askAsync` si l'occupant dispose d'un élément de sécurité (`-1d6`), lance `(VIT - sécurité)d6` et soustrait `veh-rd` via `{Xd6 - RD[RD], 0d0+0}kh1`.
- **Onglet 4 — Paramètres (`TabParametres.astro`, `settings.ts`) :**
  - Sous-onglet *Paramètres* : `prm_3d6` (en premier), `prm_whisper_mode`, `prm_reset_mode_de`, `prm_reset_manoeuvre`, `prm_echelle_nom`.
  - Sous-onglet *Version* : `CHANGELOG` + routine de migration automatique au `sheet:opened` comparant `version` et `version_fiche`.
