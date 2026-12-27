// src/workers/buffs.ts
import {
  BUFF_TARGETS,
  CARACTERISTIQUES,
  ETATS_PREJUDICIABLES,
  VOIES_INDICES,
  type BuffTargetKey,
} from '../data/coc2e';
import type { COC2Attributes } from '../types/coc2e';

import {
  changeEvent,
  repeatEvents,
  getAttrsAsync,
  getRepeatingRowsAsync,
  rptParse,
  toBool,
  toInt,
  toStr 
} from './utils';

const VALID_TARGETS = new Set<string>(BUFF_TARGETS.map((t) => t.key));

/* ==========================================================================
   1. SUB-TABS NAVIGATION (BUFFS / ROLLS)
   ========================================================================== */
on('clicked:cap_subtab_rolls', () => {
  setAttrs({ cap_subtab: 'rolls' });
});

on('clicked:cap_subtab_buffs', () => {
  setAttrs({ cap_subtab: 'buffs' });
});

/* ==========================================================================
   REBUILD xxx_buff_list FROM repeating_buffs
   ========================================================================== */
async function rebuildBuffLists(specificTargets?: BuffTargetKey[]): Promise<void> {
  const conditionAttrs = ETATS_PREJUDICIABLES.map((e) => `etat_${e.key}`);
  const [ rows, conditionValues, others ] = await Promise.all([
    getRepeatingRowsAsync('buffs', [
      'buff-actif',
      'buff-nom',
      'buff-cible',
      'buff-valeur',
    ]),
    getAttrsAsync(conditionAttrs),
    getAttrsAsync([ 'equipement_malus' ]),
  ]);

  const targetsToUpdate: readonly BuffTargetKey[] =
    specificTargets && specificTargets.length > 0
      ? specificTargets
      : BUFF_TARGETS.map((t) => t.key);

  const listsByTarget: Record<string, string[]> = {};
  targetsToUpdate.forEach((target) => {
    listsByTarget[target] = [];
  });

  // 1. Buffs répétables de l'onglet Capacités
  for (const row of rows) {
    if (!toBool(row['buff-actif'])) continue;

    const target = toStr(row['buff-cible']).trim() as BuffTargetKey;
    if (!VALID_TARGETS.has(target) || !(target in listsByTarget)) continue;

    const rawVal = toStr(row['buff-valeur']).trim();
    if (rawVal === '') continue;

    const label = toStr(row['buff-nom'], 'Buff').trim();
    listsByTarget[target].push(`${label}: ${rawVal}`);
  }

  // 2. États préjudiciables actifs (NON CUMULATIFS : seul le pire malus par cible s'applique)
  const activeConditions = ETATS_PREJUDICIABLES.filter((e) =>
    toStr(conditionValues[e.attrName]) === e.checkedValue
  );

  targetsToUpdate.forEach((target) => {
    if (target !== 'init' && target !== 'def' && target !== 'atc' && target !== 'atd') 
      return;

    let worstPenalty = 0;
    let worstConditionLabel = '';

    for (const cond of activeConditions) {
      const penalty = cond.penalties[target] ?? 0;
      if (penalty < worstPenalty) {
        worstPenalty = penalty;
        worstConditionLabel = cond.label;
      }
    }

    if (worstPenalty !== 0) {
      listsByTarget[target].push(`État (${worstConditionLabel}): ${worstPenalty}`);
    }
  });

  let worstTestPenalty = 0;
  for (const cond of activeConditions) {
    const penalty = cond.testPenalty ?? 0;
    if (penalty < worstTestPenalty) {
      worstTestPenalty = penalty;
    }
  }

  const equipPenalty = toInt(others.equipement_malus);
  if (equipPenalty !== 0) {
    [ 'agi', 'atc', 'def', 'init' ].forEach(target => listsByTarget[target].push(`Protection: ${equipPenalty}`))
  }

  const updates: Partial<COC2Attributes> = {
    malus_etats_tests: worstTestPenalty,
  };
  targetsToUpdate.forEach((target) => {
    updates[`${target}_buff_list`] = listsByTarget[target].join('\n');
  });

  setAttrs(updates);
}


// Écouteurs sur les 6 états préjudiciables
const CONDITION_ATTRS = ETATS_PREJUDICIABLES.map((e) => `etat_${e.key}`);

on(changeEvent(CONDITION_ATTRS), async (eventInfo) => {
  // Recalcule uniquement les listes impactées par les états
  await rebuildBuffLists(['init', 'def', 'atc', 'atd']);

  // Si activé manuellement par le joueur, chuchote les effets dans le chat
  if (eventInfo.sourceType === 'player' && eventInfo.newValue === '1') {
    const condKey = eventInfo.sourceAttribute.replace(/^etat_/, '');
    const condDef = ETATS_PREJUDICIABLES.find((e) => e.key === condKey);
    if (!condDef) return;

    const { character_name } = await getAttrsAsync(['character_name']);
    const charName = toStr(character_name, 'Personnage');

    const whisperFormula = `/w "${charName}" &{template:coc2} {{title=${charName}}} {{subtitle=État préjudiciable : ${condDef.label}}} {{desc=${condDef.description}}}`;
    startRoll(whisperFormula, (roll) => finishRoll(roll.rollId));
  }
});

// When active flag, name, or value changes on a row, rebuild only that row's target list
on(changeEvent([ 'buff-actif', 'buff-nom', 'buff-valeur' ], 'buffs'),
  async (eventInfo) => {
    const { section, rowId } = rptParse(eventInfo.sourceAttribute);
    if (!section || !rowId) return;

    const targetAttr = `repeating_${section}_${rowId}_buff-cible`;
    const values = await getAttrsAsync([targetAttr]);
    const target = toStr(values[targetAttr]).trim() as BuffTargetKey;

    if (VALID_TARGETS.has(target)) {
      await rebuildBuffLists([target]);
    }
  }
);

// When target changes or a row is deleted, rebuild all target lists cleanly
on(repeatEvents('buffs', [ 'buff_cible' ], true), () => {
  void rebuildBuffLists();
});

on("change:equipement_malus", () => {
  void rebuildBuffLists(['agi', 'atc', 'def', 'init']);
});

on('sheet:opened', () => {
  void rebuildBuffLists();
});

/* ==========================================================================
   PARSE xxx_buff_list AND COMPUTE FINAL xxx_buff VALUE
   ========================================================================== */
async function evaluateBuffList(target: BuffTargetKey): Promise<void> {
  const listAttr = `${target}_buff_list` as const;
  const listValues = await getAttrsAsync([listAttr]);
  const rawList = toStr(listValues[listAttr]).trim();
  
  if (rawList === '') {
    const emptyUpdate: Partial<Record<`${BuffTargetKey}_buff`, number>> = {
      [`${target}_buff`]: 0,
    };
    setAttrs(emptyUpdate);
    return;
  }

  // Extract all bracketed attribute references (e.g., [cha], [rang_voie_2])
  const refMatches = [...rawList.matchAll(/\[([a-z0-9_-]+)\]/gi)];
  const referencedAttrs = Array.from(new Set(refMatches.map((m) => m[1])));

  const refValues =
    referencedAttrs.length > 0 ? await getAttrsAsync(referencedAttrs) : {};

  // Parse each entry formatted as "Name: expression;"
  const entries = rawList
    .split('\n')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');

  let totalBuff = 0;

  for (const entry of entries) {
    const colonIdx = entry.indexOf(':');
    if (colonIdx === -1) continue;

    let expr = entry.slice(colonIdx + 1).trim();

    // Replace [attr_name] with its numeric value
    expr = expr.replace(/\[([a-z0-9_-]+)\]/gi, (_match, attrName: string) => {
      return String(toInt(refValues[attrName], 0));
    });

    // Sum signed numbers in the expression (supports "+2", "-1", "+3 - 1", etc.)
    const normalized = expr.replace(/\s+/g, '');
    const tokens = normalized.match(/[+-]?\d+/g);
    if (tokens) {
      for (const token of tokens) {
        totalBuff += toInt(token, 0);
      }
    }
  }

  const buffUpdate: Partial<Record<`${BuffTargetKey}_buff`, number>> = {
    [`${target}_buff`]: totalBuff,
  };
  setAttrs(buffUpdate);
}

// Listen to changes on each xxx_buff_list attribute
BUFF_TARGETS.forEach(({ key }) => {
  on(`change:${key}_buff_list`, () => {
    void evaluateBuffList(key);
  });
});

// Re-evaluate any buff list containing bracket references when source attributes change
const DYNAMIC_SOURCE_EVENTS = [
  ...CARACTERISTIQUES.map((c) => `change:${c.key}`),
  ...VOIES_INDICES.map((v) => `change:rang_voie_${v}`),
].join(' ');

on(DYNAMIC_SOURCE_EVENTS, async () => {
  const listKeys = BUFF_TARGETS.map((t) => `${t.key}_buff_list` as const);
  const values = await getAttrsAsync(listKeys);

  for (const { key } of BUFF_TARGETS) {
    const listStr = toStr(values[`${key}_buff_list`]);
    if (listStr.includes('[')) {
      await evaluateBuffList(key);
    }
  }
});
