// src/workers/abilities.ts

import {
  CARACTERISTIQUES,
  CARACS_PHYSIQUES,
  RANGS_INDICES,
  VOIES_INDICES,
  type CaracteristiqueKey,
  type ModeDeValue,
} from '../data/coc2e';

import {
  askAsync,
  clickedEvent,
  getAttrsAsync,
  getRepeatingRowsAsync,
  inLineRolls,
  normalize,
  rptAttr,
  rptParse,
  toBool,
  toInt,
  toStr,
} from './utils';

import { rollDice } from './rolls';

interface ApplicableTraitBonus {
  traitName: string;
  bonus: number;
  label: string;
}

async function updateRanks(voieIdx?: number): Promise<void> {
  const rankAttrs: string[] = [];
  VOIES_INDICES.forEach((vi) => {
    if (toInt(voieIdx, 0) === 0 || vi === voieIdx)
      rankAttrs.push(...RANGS_INDICES.map(ri => `voie_${vi}_rang_${ri}`));
  });
  const values = await getAttrsAsync(rankAttrs);
  const ranksAttained = Object.keys(values).reduce((result, ownedAttr) => {
    const [ v ] = ownedAttr.split("_").slice(1);
    const rankPathAttr = `rang_voie_${v}`;
    const rank = toInt(result.get(rankPathAttr)) + (toBool(values[ownedAttr]) ? 1 : 0);
    result.set(rankPathAttr, rank);
    return result;
  }, new Map<string, number>());
  setAttrs(Object.fromEntries(ranksAttained));
}

interface ApplicableTraitBonus {
  traitName: string;
  bonus: number;
  label: string;
}

/**
 * Reads repeating_traits and returns traits whose `trait-stats` mentions `statKey`
 */
async function getApplicableTraitBonuses(statKey: string): Promise<ApplicableTraitBonus[]> {
  const targetStat = normalize(statKey).slice(0, 3);
  if (!targetStat || targetStat === '-')
    return [];

  const rows = await getRepeatingRowsAsync('traits', ['trait-nom', 'trait-stats']);
  const results: ApplicableTraitBonus[] = [];

  for (const row of rows) {
    const rawStats = toStr(row['trait-stats']).trim();
    if (!rawStats)
      continue;

    const traitName = toStr(row['trait-nom']).trim() || 'Trait';
    const entries = rawStats.split(/[\n,;]+/);

    for (const entry of entries) {
      // Matches "FOR +1", "agi -1", "Perception: +2", "int 1", etc.
      const match = entry.trim().match(/^([a-zA-ZÀ-ÿ]+)\s*:?\s*([+-]?\d+)([ ]+\(.*\))?$/);
      if (!match)
        continue;

      const parsedStat = normalize(match[1]).slice(0, 3);
      const bonus = toInt(match[2]);
      let circumstance = '';
      if (match.length > 2)
        circumstance = ' ' + match[3].trim().replace(/[()]/g, '');

      if (parsedStat === targetStat && bonus !== 0) {
        const formattedBonus = bonus > 0 ? `+${bonus}` : `${bonus}`;
        results.push({
          traitName: traitName + circumstance,
          bonus,
          label: `${traitName} (${formattedBonus}${circumstance})`,
        });
      }
    }
  }

  return results;
}

VOIES_INDICES.forEach((voieIdx) => {
  RANGS_INDICES.forEach((rangIdx) => {
    on(`clicked:voie_${voieIdx}_rang_${rangIdx}_btn`, async () => {
      const voieNameAttr = `voie_${voieIdx}_nom` as const;
      const titleAttr = `voie_${voieIdx}_titre_${rangIdx}` as const;
      const descAttr = `voie_${voieIdx}_desc_${rangIdx}` as const;

      const values = await getAttrsAsync([
        'character_name',
        voieNameAttr,
        titleAttr,
        descAttr,
      ]);

      const charName = toStr(values.character_name, 'Personnage');
      const voieName = toStr(values[voieNameAttr], `Voie ${voieIdx}`);
      const abilityTitle = toStr(values[titleAttr], `Capacité rang ${rangIdx}`);
      const abilityDesc = toStr(values[descAttr]).trim();

      const blocks: string[] = [
        `&{template:coc2}`,
        `{{title=${charName}}}`,
        `{{subtitle=${voieName} (Rang ${rangIdx})}}`,
        `{{capacite=${abilityTitle}}}`,
      ];

      if (abilityDesc !== '') {
        blocks.push(`{{desc=${ inLineRolls(abilityDesc) } }}`);
      }

      startRoll(blocks.join(' '), (results) => {
        finishRoll(results.rollId);
      });
    });

    on(`change:voie_${voieIdx}_rang_${rangIdx}`, async () => {
      void updateRanks(voieIdx);
    });
  });
});

function updateEvolutionScale(forcedValue?: number): void {
  if (forcedValue !== undefined) {
    setAttrs({ echelle_evolution: forcedValue });
    return;
  }

  getAttrs(['echelle_evolution'], (values) => {
    const clamped = Math.max(0, Math.min(20, toInt(values.echelle_evolution, 0)));
    setAttrs({ echelle_evolution: clamped });
  });
}

on('change:echelle_univers', (eventInfo) => {
  if (eventInfo.sourceType === 'player') {
    updateEvolutionScale();
  }
});

Array.from({ length: 21 }, (_, idx) => {
  on(`clicked:set_evolution_${idx}`, () => {
    updateEvolutionScale(idx);
  });
});

// Toggle description textarea visibility via gear icon
on(clickedEvent(['roll-toggle-btn'], 'rolls') as string, async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId) return;

  const toggleAttr = rptAttr(section, 'roll-options-open', rowId);
  const values = await getAttrsAsync([toggleAttr]);
  const isOpen = toBool(values[toggleAttr]);

  setAttrs({
    [toggleAttr]: isOpen ? '0' : '1',
  });
});

// Execute custom ability roll
on(clickedEvent(['roll-btn'], 'rolls') as string, async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId)
    return;

  const nameAttr = rptAttr(section, 'roll-nom', rowId);
  const caracAttr = rptAttr(section, 'roll-carac', rowId);
  const modeAttr = rptAttr(section, 'roll-mode', rowId);
  const bonusAttr = rptAttr(section, 'roll-bonus', rowId);
  const descAttr = rptAttr(section, 'roll-desc', rowId);

  const voieCheckAttrs = VOIES_INDICES.map((v) => rptAttr(section, `roll-voie-${v}`, rowId));
  const voieRankAttrs = VOIES_INDICES.map((v) => `rang_voie_${v}`);
  const caracKeys = CARACTERISTIQUES.map((c) => c.key);

  const values = await getAttrsAsync([
    'prm_3d6',
    nameAttr,
    caracAttr,
    modeAttr,
    bonusAttr,
    descAttr,
    ...voieCheckAttrs,
    ...voieRankAttrs,
    ...caracKeys,
  ]);

  const use3d6 = toBool(values.prm_3d6);
  const rollName = toStr(values[nameAttr], 'Capacité');
  const selectedCarac = toStr(values[caracAttr], 'none') as CaracteristiqueKey | 'none';
  const rawMode = toStr(values[modeAttr]);
  const miscBonus = toInt(values[bonusAttr], 0);
  const descText = toStr(values[descAttr]).trim();

  // Determine dice mode: '-' (2d20kl1), '+' (2d20kh1), or normal (1d20)
  const diceMode: ModeDeValue =
    rawMode === '2d20kl1' || rawMode === '2d20kh1' ? rawMode : '1d20';

  // Sum characteristic bonus + checked voie ranks + free numeric bonus
  let totalBonus = miscBonus;
  const labelParts: string[] = [];

  if (selectedCarac !== 'none') {
    const caracDef = CARACTERISTIQUES.find((c) => c.key === selectedCarac);
    totalBonus += toInt(values[selectedCarac], 0);
    if (caracDef) labelParts.push(caracDef.abbr);
  }

  VOIES_INDICES.forEach((v) => {
    const isChecked = toBool(values[rptAttr(section, `roll-voie-${v}`, rowId)]);
    if (isChecked) {
      let ranksMod = toInt(values[`rang_voie_${v}`], 0);
      if (use3d6)
        ranksMod = ranksMod === 0 ? 0 : Math.ceil(ranksMod / 2);
      totalBonus += ranksMod;
      labelParts.push(`V${v} (+${ranksMod})`);
    }
  });

  if (miscBonus !== 0) {
    labelParts.push('Bonus');
  }

  const hasCharacteristic = selectedCarac !== 'none';
  const bonusLabel = labelParts.length > 0 ? labelParts.join('+') : 'Bonus';
  const isPhysical =
    hasCharacteristic && CARACS_PHYSIQUES.includes(selectedCarac);

  let subtitle = rollName;
  if (hasCharacteristic) {
    const signedBonus = totalBonus >= 0 ? `+${totalBonus}` : `${totalBonus}`;
    subtitle = `${rollName} (${signedBonus})`;
  }

  let traitBonus = 0;
  let traitLabel = '';
  const applicableTraits = await getApplicableTraitBonuses(selectedCarac);
  if (applicableTraits.length > 0) {
    const choices = [
      'Aucun,0',
      ...applicableTraits.map((t, idx) => `${t.label.replace(/[|,?}]/g, '')},${idx + 1}`),
    ];
    const { selected } = await askAsync([ 'Trait ?', ...choices ]);
    if (selected > 0 && applicableTraits[selected - 1]) {
      const chosen = applicableTraits[selected - 1];
      traitBonus = chosen.bonus;
      traitLabel = chosen.label;
    }
  }

  rollDice({
    subtitle,
    baseBonus: hasCharacteristic ? totalBonus + traitBonus : null,
    bonusLabel: traitLabel ? `${bonusLabel} + ${traitLabel}` : bonusLabel,
    diceModeOverride: diceMode,
    applyHealthPenalty: isPhysical,
    specialText: descText,
  });
});

on("sheet:opened", async() => {
  void updateRanks();
});