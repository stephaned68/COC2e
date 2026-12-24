// src/workers/buffs.ts
import {
  BUFF_TARGETS,
  CARACTERISTIQUES,
  VOIES_INDICES,
  type BuffTargetKey,
} from '../data/coc2e';
import { getAttrsAsync, getRepeatingRowsAsync, rptParse, toBool, toInt, toStr } from './utils';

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
   2. STEP 1: REBUILD xxx_buff_list FROM repeating_buffs
   ========================================================================== */
async function rebuildBuffLists(specificTargets?: BuffTargetKey[]): Promise<void> {
  const rows = await getRepeatingRowsAsync('buffs', [
    'buff-actif',
    'buff-nom',
    'buff-cible',
    'buff-valeur',
  ]);

  const targetsToUpdate: readonly BuffTargetKey[] =
    specificTargets && specificTargets.length > 0
      ? specificTargets
      : BUFF_TARGETS.map((t) => t.key);

  const listsByTarget: Record<string, string[]> = {};
  targetsToUpdate.forEach((target) => {
    listsByTarget[target] = [];
  });

  for (const row of rows) {
    if (!toBool(row['buff-actif'])) continue;

    const target = toStr(row['buff-cible']).trim() as BuffTargetKey;
    if (!VALID_TARGETS.has(target) || !(target in listsByTarget)) continue;

    const rawVal = toStr(row['buff-valeur']).trim();
    if (rawVal === '') continue;

    const label = toStr(row['buff-nom'], 'Buff').trim();
    listsByTarget[target].push(`${label}: ${rawVal}`);
  }

  const updates: Record<string, string> = {};
  targetsToUpdate.forEach((target) => {
    updates[`${target}_buff_list`] = listsByTarget[target].join('\n');
  });

  setAttrs(updates);
}

// When active flag, name, or value changes on a row, rebuild only that row's target list
on(
  'change:repeating_buffs:buff-actif change:repeating_buffs:buff-nom change:repeating_buffs:buff-valeur',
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
on('change:repeating_buffs:buff-cible remove:repeating_buffs', () => {
  void rebuildBuffLists();
});

on('sheet:opened', () => {
  void rebuildBuffLists();
});

/* ==========================================================================
   3. STEP 2: PARSE xxx_buff_list AND COMPUTE FINAL xxx_buff VALUE
   ========================================================================== */
async function evaluateBuffList(target: BuffTargetKey): Promise<void> {
  const listAttr = `${target}_buff_list` as const;
  const listValues = await getAttrsAsync([listAttr]);
  const rawList = toStr(listValues[listAttr]).trim();

  if (rawList === '') {
    setAttrs({ [`${target}_buff`]: 0 });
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

  setAttrs({
    [`${target}_buff`]: totalBuff,
  });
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
  'change:niveau',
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
