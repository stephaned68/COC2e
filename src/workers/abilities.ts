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
  clickedEvent,
  getAttrsAsync,
  inLineRolls,
  rptAttr,
  rptParse,
  toBool,
  toInt,
  toStr,
} from './utils';

import { rollDice } from './rolls';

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
  if (!section || !rowId) return;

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
  
  rollDice({
    subtitle: rollName,
    baseBonus: hasCharacteristic ? totalBonus : null,
    bonusLabel,
    diceModeOverride: diceMode,
    applyHealthPenalty: isPhysical,
    specialText: descText,
  });
});

on("sheet:opened", async() => {
  void updateRanks();
});