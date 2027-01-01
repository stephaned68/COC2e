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
  - `--color-success: #15803d;` | `--color-danger: #b91c1c;` | `--color-danger-bg: #fee2e2;`
- Régénération de `dist-roll20/sheet.json` et de `README.md` à partir de `src/README.md` et de CHANGELOG importé de `src/data/coc2e.ts`.

## 2. Conventions Roll20 & TypeScript
- **Spans dynamiques :** `<span name="attr_xxx"></span>` toujours **vides** à l'intérieur. Signe `+` visuel géré en CSS via `.signed-val:not([value="0"]):not([value^="0"]):not([value^="-"]) + span::before { content: "+"; }`.
- **Sections répétables & Typage (`coc2e.d.ts`) :**
  - Attributs et boutons nommés avec des tirets (`-`) et jamais d'underscores (`_`), ex. `arme-nom`, `arme-btn`, `arme-action`, `trait-nom`, `trait-cout`, `trait-effet`, `trait-stats`, `veh-nom`, `veh-stat`, `veh-manoeuvre-btn`, `pnjarme-nom`, `pnjarme-btn`, `pnjroll-nom`, `pnjroll-btn` (sauf `repeating_<section>`).
  - Attributs numériques globaux typés en `Roll20Number` (ex. `mod_conditions_att`, `mod_conditions_man`, `mod_conditions_man_defav`, `tai`).
  - Types structurés regroupés dans l'union `COC2Attributes` (incluant `COC2NpcAttributes`, `COC2NpcAttacks`, `COC2NpcRolls`, etc.).
- **Cases à cocher exclusives :** Deux `<input type="checkbox">` portant le même `name="attr_..."` avec des `value` distinctes (`2d20kh1` / `2d20kl1`) s'excluent mutuellement nativement dans Roll20 sans worker dédié.
- **Inputs cachés pilotant le CSS hors section répétable :** Les `<input type="hidden" value="...">` liés à des attributs globaux doivent être placés **en dehors** des `<fieldset class="repeating_...">` (ciblés via `~ .repcontainer` ou sélecteurs adjacents `~`) afin que Roll20 mette à jour leur attribut DOM `value`.
- **Syntaxe Dice Roller Roll20 :**
  - Seuils critiques et d'échec : **`cs>`** et **`cf<`** (qui signifient *supérieur ou égal* et *inférieur ou égal* dans la syntaxe Roll20).
  - Modificateurs potentiellement négatifs ajoutés après `+` : toujours encapsulés entre parenthèses, ex. `(${condMod})[Conditions]`, pour éviter les erreurs de parsing du dice roller.
  - Groupes de jets (`{..., ...}kh1` / `kl1`) : tous les éléments d'un groupe doivent être homogènes (contenir un jet de dé). Pour comparer un jet avec `0`, utiliser `0d0+0` (ex. `{${diceCount}d6 - ${vehRd}[RD], 0d0+0}kh1`) afin d'éviter l'erreur `Cannot mix sum and M rolls in a roll group`.
- **Boutons glissables dans la Macro Bar (`actbtns.ts`) :** Sur `repeating_armes` et `repeating_rolls`, bouton visible `type="roll"` (`value="@{...-action}"`) + `<input type="hidden" name="attr_...-action">` (`%{Nom|...}`) + bouton masqué `type="action" class="hidden"`. *(Non requis pour les sections PNJ `repeating_pnjarmes` et `repeating_pnjrolls`.)*
- **Contrôles répétables :** Bouton `+` à gauche (`&` en Pictos), cadenas fermé `(` / ouvert `)` à droite, bouton `+` masqué en mode édition (`.editmode`).
- **Workers & Helpers (`src/workers/utils/`) :**
  - Code et commentaires en anglais ; enregistrement direct des listeners `on(...)` au niveau racine des modules importés par `src/workers/index.ts`.
  - Utilisation systématique des helpers centralisés exportés par `utils/index.ts` :
    - `async.ts` : `getAttrsAsync`, `getSectionIDsAsync`, `getSectionIDsOrderedAsync`, `getRepeatingRowsAsync` (préservation de `activeCharacterId`).
    - `cast.ts` : `toInt`, `toNum`, `toBool`, `toStr`.
    - `chat.ts` : `sendChatCmd`, `sendChatCmdAsync`, `askask(askParams: string | string[], callback: GenericCallback)`, `askAsync(askParams: string | string[]): Promise<askResult>` (retourne `{ selected: number; choices: string[] }`).
    - `events.ts` : `eventList(eventName: string, attributes: string[], joinChar: string = ''): string | string[]`, `changeEvent(attributes: string[], section: string = ''): string`, `clickedEvent(buttons: string[], section: string = ''): string`, `repeatEvents(section: string, attributes: string[] = [], withRemove: boolean = true, withReorder: boolean = false): string`.
    - `repeat.ts` : `rptAttr(section, attrName, rowId?)`, `function rptParse(fullRepeating: string): ParsedRepeatingAttribute` (retourne `{ section, rowId, attribute }`), `getSectionIDsOrdered(sectionName: COC2RepeatingSection, callback: GenericCallback)`, `removeRepeatingAll(sectionName: COC2RepeatingSection)`.
    - `text.ts` : `inLineRolls` (sur toutes les descriptions envoyées au chat), `normalize`, `contains`, `toKebabCase`, `capitalize`.
- **Moteur de jets (`src/workers/rolls.ts`) :**
  - Fonction synchrone centralisée `rollDice(options: RollOptions)` (ne nécessite pas `await`) et utilitaire `convertMod3d6(mod)` gérant `mode_de`, `prm_3d6` (`use3d6`), `malus_sante`, `malus_etats_tests`, `conditionModAttr`, `demander_mod`, `prm_whisper_mode`, `prm_reset_mode_de`, `prm_pnj_crit_autorise`, seuils critiques (`critThreshold` / `critFailThreshold`) et dégâts.
  - Signature `RollOptions` :
    ```ts
    export interface RollOptions {
      subtitle: string;
      subtitleRight?: string;
      baseBonus?: number | null;
      bonusLabel?: string;
      diceModeOverride?: ModeDeValue;
      applyHealthPenalty?: boolean;
      applyConditionPenalty?: boolean;
      conditionModAttr?: 'mod_conditions_att' | 'mod_conditions_man';
      critThreshold?: number;
      critFailThreshold?: number;
      damage?: string;
      critDamageBonus?: number;
      specialText?: string;
      useTracker?: boolean;
      askModifier?: boolean;
    }
    ```

## 3. Composants transverses & Règles Métiers COC 2e
- **Switch PJ / PNJ (`index.astro`) :**
  - Barre supérieure `.top-sheet-bar` au-dessus du header, alignée à droite, avec `<input type="checkbox" name="attr_pnj" value="1" />` et `<input type="hidden" class="pnj-state" name="attr_pnj" value="0" />`.
  - Lorsque `pnj="1"`, masque les onglets `Capacités` et `Équipement`, remplace `TabCaracs` par `TabCaracsPnj` et filtre les paramètres via `.pj-only` / `.pnj-only`.
- **Header (`Header.astro`) :** 3 colonnes — Logo (`logo_coc.webp`), Token (`character_token`), État-civil (Nom, Profil, Âge, Genre libre, Taille, Poids). Pas de niveau ni de Points de Chance.
- **Barre de jet globale (`DiceModeSelector.astro`) :** Conservée en mode PJ et PNJ — `mode_de` (`2d20kl1`, `1d20`, `2d20kh1`) + interrupteur `demander_mod` (`?{Modificateur|0}`).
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

## 4. Onglets PJ
- **Onglet 1 — Caractéristiques (`TabCaracs.astro`, `stats.ts`, `combat.ts`, `health.ts`, `traits.ts`) :**
  - **7 Caractéristiques (`StatsGrid.astro`) :** `for`, `agi`, `con`, `per`, `int`, `vol`, `cha` (`Base` + `Buff` = `Total`, tooltip dynamique `xxx_buff_list` sur les buffs). Clic sur une carac (géré dans `stats.ts` / `index.ts`) : propose une *Roll Query* listant le test sec + les `repeating_rolls` liés à cette carac via `%{Nom|...}`.
  - **Combat & Défense :**
    - `init` = `(8 ou 10) + int + per + init_buff + malus_sante` (jet fixe envoyé au *Turn Tracker*, sans d20).
    - `atc` = `for + atc_buff + malus_sante`.
    - `atd` = `agi + atd_buff + malus_sante`.
    - `def` = `(8 ou 10) + agi + per + def_buff + malus_sante` (rappel `RD X` si `rd_totale > 0`).
  - **10 États préjudiciables (grille 5×2) :** *Aveuglé*, *Ralenti*, *Immobilisé*, *Inconscient*, *Surpris*, *Renversé*, *Essoufflé*, *Asphyxié*, et *Fatigué / Épuisé* (mutuellement exclusifs via `etat_fatigue`). Malus non cumulatifs (pire malus appliqué) : sur `init`/`def`/`atc`/`atd` via `buff_list` et sur les jets de caracs/capacités via `malus_etats_tests`. Chuchotement `/w` de la description à l'activation.
  - **Échelle de santé (0 à 20 crans) :** Seuils `0` (Indemne, `0`), `5` (Contusionné, `-1`), `10` (Affaibli, `-3`), `15` (Blessé, `-5`), `20` (Mourant, `-10`). Malus appliqué à `init`, `def`, `atc`, `atd` et aux 4 caracs physiques (`for`, `agi`, `con`, `per`). Inclut **CG** (`3 + con`).
  - **Traits — Avantages & Désavantages (`repeating_traits`) :**
    - Attributs `trait-nom`, `trait-cout` (`-3` à `+3`), `trait-effet` et `trait-stats` (classes CSS `.av-...` conservées) ; max `+5` en avantages, solde global devant égaler `0`.
    - Disposition en 2 lignes : ligne 1 (`trait-nom` + `trait-cout`), ligne 2 en grille `3fr 1fr` avec deux `<textarea rows="1">` extensibles au focus (`trait-effet` en 3/4 de largeur, `trait-stats` en 1/4 de largeur).
    - `trait-stats` : liste de caractéristiques suivies d'un bonus situationnel (ex. `FOR +1, AGI -1`). Ne modifie pas les buffs permanents ; lors d'un jet de capacité (`repeating_rolls`), les traits comportant la caractéristique du jet sont filtrés et proposés dans un popup via `askAsync` (sans conversion 3d6).
  - **Armes & Attaques (`repeating_armes`) :** Rappel `BDM` (`for`, ajouté auto aux attaques au contact), barre combinant sélecteur de **Manœuvres** à gauche (`-5` attaque ou `-3` en 3d6, pas de DM sauf *Double attaque* et *Tirs auto*, `+2` plage critique sur *Tir auto cible unique*) et `<ConditionsModifier attrName="mod_conditions_att" />` à droite + description dépliable dessous, bouton d20, sélecteur local `+`/`-` empilé, seuil critique (`cs>`), DM + bonus + bonus critique (affiché `+ X` à côté du jet via `computed::critbonus`), portée (en haut à droite du RollTemplate), ligne dépliable `Spécial`.
- **Onglet 2 — Capacités (`TabCapacites.astro`, `VoieCard.astro`, `abilities.ts`, `buffs.ts`, `importVoie.ts`) :**
  - **Grille 3×2 (6 Voies max, 5 rangs)** avec `<details>`/`<summary>`, calcul de `rang_voie_1..6` et bouton chat.
  - **Échelle d'évolution (0 à 20)** avec titre dynamique `Échelle <prm_echelle_nom>`.
  - **3 Sous-onglets :**
    1. *Jets de capacités (`repeating_rolls`)* : d20/3d6 (supprimé si carac = `-`), carac + `+`/`-` empilés, cases `V1..V6` (`rang_voie_N`), bonus libre, description dépliable, proposition des traits applicables (`trait-stats`) via `askAsync`.
    2. *Buffs (`repeating_buffs`)* : Actif, Nom, Cible, Valeur (`+X` ou `[attr]`), pipeline `repeating_buffs` -> `xxx_buff_list` -> `xxx_buff`.
    3. *Import PDF* : Parseur nettoyant les césures, glyphes ``, préfixes « Voie de/du/des » et l'équipement de départ.
- **Onglet 3 — Équipement (`TabEquipement.astro`, `gear.ts`, `vehicles.ts`) :**
  - `repeating_equipement` : Qté, Nom, Porté (`eq-porte`, exclusion mutuelle automatique pour les protections avec `rd:`), ligne dépliable Notes + Propriétés (`clé: valeur` par ligne : `rd:`, `malus:`, `dm:`, `portee:`). Calcul de `rd_totale` et `equipement_malus`.
  - `repeating_vehicules` :
    - Barre globale `<ConditionsModifier attrName="mod_conditions_man" />` au-dessus de la section.
    - Chaque entrée affiche sur 4 lignes (sans engrenage) : `veh-nom`, `veh-desc`, grille `1fr 1fr 2fr 1fr` (`veh-tai`, `veh-vit`, `veh-str` / `veh-strmax`, `veh-rd`), et ligne de manœuvre (`veh-stat`, `veh-mode`, `veh-voie`, `veh-brave-1`, `veh-brave-2`, `veh-manoeuvre-btn`, `veh-peril1-btn`, `veh-peril2-btn`, `veh-collision-btn`, `veh-passagers-btn`).

## 5. Mode PNJ (`TabCaracsPnj.astro`, `PnjAttaques.astro`, `PnjCapacites.astro`, `pnj.ts`)
- **Onglet Caractéristiques PNJ (`TabCaracsPnj.astro`) :**
  - **Grille 4×2 :** Ligne 1 (`agi`, `con`, `for`, `per` avec bouton d20 `act_pnj_roll_xxx`), Ligne 2 (`cha`, `int`, `vol` avec bouton d20 `act_pnj_roll_xxx`, et `tai` de `1` à `9` en saisie directe). Jets secs gérés dans la boucle `CARACTERISTIQUES` de `index.ts`.
  - **Combat & Santé :**
    - `init` (valeur fixe, bouton `act_pnj_roll_init` utilisant le worker commun de `combat.ts`) et `def` (valeur fixe). Pas de gestion de buffs ni de calcul automatique d'`atc`/`atd`/`init`/`def` lorsque `pnj = 1`.
    - `sante` / `sante_max` : 4 paliers de malus calculés dynamiquement en divisant `sante_max` par 4 (`Indemne` `0`, `Contusionné` `-1`, `Affaibli` `-3`, `Blessé` `-5`, `Mourant` `-10` dès que `sante >= sante_max`).
  - **2 Sous-onglets :**
    1. *Attaques (`PnjAttaques.astro`, `repeating_pnjarmes`)* : bouton d20 (`act_pnjarme-btn`), `pnjarme-nom`, `pnjarme-att` (bonus d'attaque fixe), `pnjarme-dm` (expression de dés de dégâts), `pnjarme-critdm` (bonus critique) et `pnjarme-special`.
    2. *Capacités spéciales (`PnjCapacites.astro`, `repeating_pnjrolls`)* : bouton chat (`act_pnjroll-btn`), `pnjroll-nom` et `pnjroll-special` (envoyé au chat via `rollDice` avec `baseBonus: null` et `inLineRolls`).

## 6. Onglet Paramètres (`TabParametres.astro`, `settings.ts`)
- **Sous-onglet *Paramètres* (`.settings-list` contenant des `.setting-row`) :**
  - **Communs (PJ & PNJ) :** `prm_3d6` (*Utilisation des 3d6*), `prm_whisper_mode` (*Visibilité des jets*), `prm_reset_mode_de` (*Réinitialiser le mode de dés après un jet*).
  - **PJ uniquement (`.pj-only`) :** `prm_reset_manoeuvre`.
  - **PNJ uniquement (`.pnj-only`) :** `prm_pnj_crit_autorise` (*Réussite critique autorisée*, coché par défaut ; neutralise le seuil critique dans `rolls.ts` si décoché en mode PNJ).
- **Sous-onglet *Univers* (`.settings-list` contenant des `.setting-row`) :**
  - **PJ uniquement (`.pj-only`) :** `prm_echelle_nom`
  - **Communs (PJ & PNJ) :** `prm_dm_explosifs` (jets de dégâts explosifs, ajoute ! dans la formule de dés de dégâts pour relancer et ajouter en cas de maximum au dé ex: 1d8!)
- **Sous-onglet *Version* :** `CHANGELOG` (différenciation fiches PJ & PNJ + fonctionnalités communes) + routine de migration automatique au `sheet:opened` comparant `version` et `version_fiche`.
