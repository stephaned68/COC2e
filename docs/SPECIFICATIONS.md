# Spécifications Techniques — Fiche Roll20 COC 2e (Astro + TypeScript)

## 1. Architecture & Build (`build.mjs`)
- **Stack :** Astro (HTML), SCSS (CSS), TypeScript compilé via `esbuild` en un unique `<script type="text/worker">`.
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
- **Sections répétables :** Attributs et boutons nommés avec des tirets (`-`) et jamais d'underscores (`_`), ex. `arme-nom`, `arme-btn`, `arme-action` (sauf `repeating_<section>`).
- **Boutons glissables dans la Macro Bar (`actbtns.ts`) :** Sur `repeating_armes` et `repeating_rolls`, bouton visible `type="roll"` (`value="@{...-action}"`) + `<input type="hidden" name="attr_...-action">` + bouton masqué `type="action" class="hidden"`.
- **Contrôles répétables :** Bouton `+` à gauche (`&` en Pictos), cadenas fermé `(` / ouvert `)` à droite, bouton `+` masqué en mode édition (`.editmode`).
- **Workers :** Code et commentaires en anglais ; utilisation de `getAttrsAsync` / `getSectionIDsAsync` (avec préservation de `activeCharacterId` façon `orcsAsync`) et `setAttrs()` natif. Utilisation de `inLineRolls()` sur toutes les descriptions envoyées au chat.

## 3. Modules & Règles Métiers COC 2e
- **Header (`Header.astro`) :** 3 colonnes — Logo (`logo_coc.webp`), Token (`character_token`), État-civil (Nom, Profil, Âge, Genre libre, Taille, Poids). Pas de niveau ni de Points de Chance.
- **Barre de jet globale (`DiceModeSelector.astro`) :** `mode_de` (`2d20kl1`, `1d20`, `2d20kh1`) + interrupteur `demander_mod` (`?{Modificateur|0}`).
- **Onglet 1 — Caractéristiques (`TabCaracteristiques.astro`, `stats.ts`, `combat.ts`, `health.ts`, `traits.ts`) :**
  - **7 Caractéristiques (`StatsGrid.astro`) :** `for`, `agi`, `con`, `per`, `int`, `vol`, `cha` (`Base` + `Buff` = `Total`, tooltip dynamique `xxx_buff_list` sur les buffs). Clic sur une carac : propose une *Roll Query* listant le test sec + les `repeating_rolls` liés à cette carac via `%{Nom|...}`.
  - **Combat & Défense :**
    - `init` = `10 + int + per + init_buff + malus_sante` (jet fixe envoyé au *Turn Tracker*, sans d20).
    - `atc` = `for + atc_buff + malus_sante`.
    - `atd` = `agi + atd_buff + malus_sante`.
    - `def` = `10 + agi + per + def_buff + malus_sante` (rappel `RD X` si `rd_totale > 0`).
  - **10 États préjudiciables (grille 5×2) :** *Aveuglé*, *Ralenti*, *Immobilisé*, *Inconscient*, *Surpris*, *Renversé*, *Essoufflé*, *Asphyxié*, et *Fatigué / Épuisé* (mutuellement exclusifs via `etat_fatigue`). Malus non cumulatifs (pire malus appliqué) : sur `init`/`def`/`atc`/`atd` via `buff_list` et sur les jets de caracs/capacités via `malus_etats_tests`. Chuchotement `/w` de la description à l'activation.
  - **Échelle de santé (0 à 20 crans) :** Seuils `0` (Indemne, `0`), `5` (Contusionné, `-1`), `10` (Affaibli, `-3`), `15` (Blessé, `-5`), `20` (Mourant, `-10`). Malus appliqué à `init`, `def`, `atc`, `atd` et aux 4 caracs physiques (`for`, `agi`, `con`, `per`). Inclut **CG** (`3 + con`).
  - **Avantages & Désavantages (`repeating_avantages`) :** Coût `-3` à `+3`, max `+5` en avantages, solde global devant égaler `0`.
  - **Armes & Attaques (`repeating_armes`) :** Rappel `BDM` (`for`, ajouté auto aux attaques au contact), sélecteur de **Manœuvres** (`-5` attaque, pas de DM sauf *Double attaque* et *Tirs auto*, `+2` plage critique sur *Tir auto cible unique*), bouton d20, sélecteur local `+`/`-` empilé, seuil critique (`cs>=`), DM + bonus + bonus critique (affiché `+ X` à côté du jet via `computed::critbonus`), portée (en haut à droite du RollTemplate), ligne dépliable `Spécial`.
- **Onglet 2 — Capacités (`TabCapacites.astro`, `VoieCard.astro`, `abilities.ts`, `buffs.ts`, `importVoie.ts`) :**
  - **Grille 3×2 (6 Voies max, 5 rangs)** avec `<details>`/`<summary>`, calcul de `rang_voie_1..6` et bouton chat.
  - **Échelle d'évolution (0 à 20)** avec titre dynamique `Échelle <prm_echelle_nom>`.
  - **3 Sous-onglets :**
    1. *Jets de capacités (`repeating_rolls`)* : d20 (supprimé si carac = `-`), carac + `+`/`-` empilés, cases `V1..V6` (`rang_voie_N`), bonus libre, description dépliable.
    2. *Buffs (`repeating_buffs`)* : Actif, Nom, Cible, Valeur (`+X` ou `[attr]`), pipeline `repeating_buffs` -> `xxx_buff_list` -> `xxx_buff`.
    3. *Import PDF* : Parseur nettoyant les césures, glyphes `\uFFFD`, préfixes « Voie de/du/des » et l'équipement de départ.
- **Onglet 3 — Équipement (`TabEquipement.astro`, `gear.ts`) :**
  - `repeating_equipement` : Qté, Nom, Porté (`eq-porte`, exclusion mutuelle automatique pour les protections avec `rd:`), ligne dépliable Notes + Propriétés (`clé: valeur` par ligne : `rd:`, `malus:`, `dm:`, `portee:`). Calcul de `rd_totale` et `equipement_malus`.
  - `repeating_vehicules` : Réservé pour développement ultérieur.
- **Onglet 4 — Paramètres (`TabParametres.astro`, `settings.ts`) :**
  - Sous-onglet *Paramètres* : `prm_whisper_mode`, `prm_reset_mode_de`, `prm_reset_manoeuvre`, `prm_echelle_nom`.
  - Sous-onglet *Version* : `CHANGELOG` + routine de migration automatique au `sheet:opened` comparant `version` et `version_fiche`.
