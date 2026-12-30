// src/workers/combat.ts
import {
  MANOEUVRES_COMBAT,
  type ManoeuvreKey,
  type ModeDeValue
} from '../data/coc2e';
import { 
  changeEvent,
  getAttrsAsync,
  rptAttr,
  rptParse,
  toInt,
  toStr,
  inLineRolls,
  toBool,
  eventList,
  clickedEvent,
} from './utils';
import { convertMod3d6, rollDice } from './rolls';
import type { COC2Attributes } from '../types/coc2e';

/**
 * Recalculates Initiative (10 + INT + PER + init_buff),
 * ATC (FOR + atc_buff), ATD (AGI + atd_buff) and Defense (10 + AGI + PER + def_buff).
 */
async function updateCombatStats(): Promise<void> {
  const values = await getAttrsAsync([
    'pnj',
    'for',
    'agi',
    'int',
    'per',
    'init_buff',
    'atc_buff',
    'atd_buff',
    'def_buff',
    'malus_sante',
    'prm_3d6'
  ]);
  if (toBool(values.pnj))
    return;

  const use3d6 = toBool(values.prm_3d6);

  const str = toInt(values.for);
  const agi = toInt(values.agi);
  const int = toInt(values.int);
  const per = toInt(values.per);
  const healthMalus = use3d6 ? convertMod3d6(toInt(values.malus_sante)) : toInt(values.malus_sante);
  
  const baseVal = use3d6 ? 8 : 10;

  const initBase = baseVal + int + per;
  const initTotal = initBase + toInt(values.init_buff) + healthMalus;

  const atcBase = str;
  const atcTotal = atcBase + toInt(values.atc_buff) + healthMalus;

  const atdBase = agi;
  const atdTotal = atdBase + toInt(values.atd_buff) + healthMalus;

  const defBase = baseVal + agi + per;
  const defTotal = defBase + toInt(values.def_buff) + healthMalus;

  setAttrs({
    init_base: initBase,
    init: initTotal,
    atc_base: atcBase,
    atc: atcTotal,
    atd_base: atdBase,
    atd: atdTotal,
    def_base: defBase,
    def: defTotal,
    bdm: str,
  });
}

on(changeEvent([ 
  'agi',
  'for',
  'int',
  'per',
  'init_buff',
  'atc_buff',
  'atd_buff',
  'def_buff',
  'malus_sante',
  'prm_3d6',
]), () => {
    void updateCombatStats();
  }
);

on('sheet:opened', () => {
  void updateCombatStats();
});

/* ==========================================================================
   STATIC INITIATIVE & COMBAT ROLLS (ATC, ATD)
   ========================================================================== */
on(clickedEvent(['roll_init', 'pnj_roll_init']) as string, async () => {
  const values = await getAttrsAsync(['character_name', 'init', 'pnj', 'prm_3d6']);
  const charName = values.character_name || (toBool(values.pnj) ? 'PNJ' : 'Personnage');
  const initVal = toInt(values.init, (toBool(values.prm_3d6) ? 8 : 10));

  const rollFormula = `&{template:coc2} {{title=${charName}}} {{subtitle=Initiative}} {{roll=[[${initVal}[Initiative] &{tracker}]]}}`;

  startRoll(rollFormula, (results) => {
    finishRoll(results.rollId, { roll: 0 });
  });
});

on('clicked:roll_atc', async () => {
  const values = await getAttrsAsync(['atc']);
  rollDice({
    subtitle: 'Attaque au contact (ATC)',
    baseBonus: toInt(values.atc),
    bonusLabel: 'ATC',
    applyConditionPenalty: false
  });
});

on('clicked:roll_atd', async () => {
  const values = await getAttrsAsync(['atd']);
  rollDice({
    subtitle: 'Attaque à distance (ATD)',
    baseBonus: toInt(values.atd),
    bonusLabel: 'ATD',
    applyConditionPenalty: false
  });
});

/* ==========================================================================
   REPEATING WEAPONS / ATTACKS
   ========================================================================== */

// Toggle "Spécial" second row via gear button
on('clicked:repeating_armes:arme-toggle-btn', async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId) return;

  const toggleAttr = rptAttr(section, 'arme-options-open', rowId);
  const values = await getAttrsAsync([toggleAttr]);
  const isOpen = toInt(values[toggleAttr], 0) === 1;

  setAttrs({
    [toggleAttr]: isOpen ? '0' : '1',
  });
});

// Auto-suggest max die value as critical bonus when typing damage dice (e.g. "1d8" -> 8, "2d6" -> 12)
on('change:repeating_armes:arme-dm', async (eventInfo) => {
  if (eventInfo.sourceType !== 'player') return;
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId) return;

  const dmgAttr = rptAttr(section, 'arme-dm', rowId);
  const critBonusAttr = rptAttr(section, 'arme-crit-bonus', rowId);
  const values = await getAttrsAsync([dmgAttr]);
  const formula = toStr(values[dmgAttr]).trim();

  const match = formula.match(/^(\d+)d(\d+)([ ]*\+[ ]*\d+)?/i);
  if (match) {
    const diceCount = toInt(match[1], 1);
    const dieFaces = toInt(match[2], 0);
    const plus = toInt(match[3], 0);
    setAttrs({
      [critBonusAttr]: plus + diceCount * dieFaces,
    });
  }
});

/* ==========================================================================
   COMBAT MANEUVERS
   ========================================================================== */
async function updateManeuverDescription(): Promise<void> {
  const { manoeuvre_active } = await getAttrsAsync(['manoeuvre_active']);
  const key = (toStr(manoeuvre_active, 'none') || 'none') as ManoeuvreKey;
  const maneuver = MANOEUVRES_COMBAT.find((m) => m.key === key) ?? MANOEUVRES_COMBAT[0];

  setAttrs({
    manoeuvre_desc: maneuver.description,
  });
}

on('change:manoeuvre_active', () => {
  void updateManeuverDescription();
});

on('clicked:reset_manoeuvre', () => {
  setAttrs({
    manoeuvre_active: 'none',
    manoeuvre_desc: '',
  });
});

// Execute weapon attack & damage roll
on('clicked:repeating_armes:arme-btn', async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId) return;

  const nameAttr = rptAttr(section, 'arme-nom', rowId);
  const typeAttr = rptAttr(section, 'arme-type', rowId);
  const modeAttr = rptAttr(section, 'arme-mode', rowId);
  const atkBonusAttr = rptAttr(section, 'arme-atk-bonus', rowId);
  const critThreshAttr = rptAttr(section, 'arme-crit', rowId);
  const dmgAttr = rptAttr(section, 'arme-dm', rowId);
  const dmgBonusAttr = rptAttr(section, 'arme-dm-bonus', rowId);
  const critBonusAttr = rptAttr(section, 'arme-crit-bonus', rowId);
  const rangeAttr = rptAttr(section, 'arme-portee', rowId);
  const specialAttr = rptAttr(section, 'arme-special', rowId);

  const values = await getAttrsAsync([
    nameAttr,
    typeAttr,
    modeAttr,
    atkBonusAttr,
    critThreshAttr,
    dmgAttr,
    dmgBonusAttr,
    critBonusAttr,
    rangeAttr,
    specialAttr,
    'atc',
    'atd',
    'bdm',
    'manoeuvre_active',
    'prm_3d6',
    'prm_reset_manoeuvre',
  ]);

  const weaponName = toStr(values[nameAttr], 'Attaque');
  const attackType = toStr(values[typeAttr], 'atc');
  const atkMisc = toInt(values[atkBonusAttr], 0);
  const critThreshold = toInt(values[critThreshAttr], 20);
  const baseDice = toStr(values[dmgAttr]).trim();
  const dmgMisc = toInt(values[dmgBonusAttr], 0);
  const critDamageBonus = toInt(values[critBonusAttr], 0);
  const rangeText = toStr(values[rangeAttr]).trim();
  const specialText = toStr(values[specialAttr]).trim();
  const maneuverKey = (toStr(values.manoeuvre_active, 'none') || 'none') as ManoeuvreKey;
  const maneuver =
    MANOEUVRES_COMBAT.find((m) => m.key === maneuverKey) ?? MANOEUVRES_COMBAT[0];
  const hasManeuver = maneuver.key !== 'none';

  // Attack bonus calculation (none / ATC / ATD)
  let baseBonus: number | null = null;
  let bonusLabel = 'Attaque';
  const rawPenalty = hasManeuver ? maneuver.attackPenalty : 0;
  const attackPenalty = toBool(values.prm_3d6) ? convertMod3d6(rawPenalty) : rawPenalty;

  if (attackType === 'atc') {
    baseBonus = toInt(values.atc) + atkMisc + attackPenalty;
    bonusLabel = hasManeuver ? 'ATC+Manœuvre' : 'ATC';
  } else if (attackType === 'atd') {
    baseBonus = toInt(values.atd) + atkMisc + attackPenalty;
    bonusLabel = hasManeuver ? 'ATD+Manœuvre' : 'ATD';
  }

  const rawMode = toStr(values[modeAttr]);
  const diceMode: ModeDeValue | undefined =
  rawMode === '2d20kh1' || rawMode === '2d20kl1' ? rawMode : undefined;

  const effectiveCritThreshold = Math.max(2, critThreshold - maneuver.critRangeBonus);

  // Damage formula construction (adds BDM only for melee 'atc')
  let damageFormula: string | undefined;
  if (baseDice !== '' && maneuver.dealsDamage) {
    const dmgParts: string[] = [baseDice];
    if (attackType === 'atc') {
      const bdm = toInt(values.bdm, 0);
      if (bdm !== 0) dmgParts.push(`${bdm}[BDM]`);
    }
    if (dmgMisc !== 0) {
      dmgParts.push(`${dmgMisc}[Bonus]`);
    }
    damageFormula = dmgParts.join(' + ');
  }

 // Format signed attack bonus next to weapon name (e.g. "Pistolet lourd (+3)")
  let subtitleLeft = weaponName;
  if (hasManeuver) {
    subtitleLeft = `${weaponName} — ${maneuver.label}`;
  }
  if (baseBonus !== null) {
    const signedBonus = baseBonus >= 0 ? `+${baseBonus}` : `${baseBonus}`;
    subtitleLeft = `${weaponName} (${signedBonus})`;
  }

  const descLines: string[] = [];
  if (hasManeuver && maneuver.description !== '') {
    maneuver.description = inLineRolls(maneuver.description);
    descLines.push(`*Manœuvre (${maneuver.label}) :* ${maneuver.description}`);
  }
  if (specialText !== '') {
    descLines.push(specialText);
  }

  // Range goes cleanly to the right side of the subtitle for ranged attacks
  const subtitleRight =
    attackType === 'atd' && rangeText !== '' ? `Portée : ${rangeText}` : undefined;

  rollDice({
    subtitle: subtitleLeft,
    subtitleRight,
    baseBonus,
    bonusLabel,
    diceModeOverride: diceMode,
    applyHealthPenalty: false,
    applyConditionPenalty: false,
    conditionModAttr: 'mod_conditions_att',
    critThreshold: effectiveCritThreshold,
    damage: damageFormula,
    critDamageBonus,
    specialText: descLines.join('\n'),
  });

  let updates: Partial<COC2Attributes> & Record<`repeating_${string}`, string | number> = {};

  if (hasManeuver && toBool(values.prm_reset_manoeuvre)) {
    updates = {
      ...updates,
      manoeuvre_active: 'none',
      manoeuvre_desc: '',
    };
  }

  if (Object.keys(updates).length > 0)
    setAttrs(updates);
});