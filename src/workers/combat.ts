// src/workers/combat.ts
import { getAttrsAsync, toInt } from './utils';
import { rollDice } from './rolls';

/**
 * Recalculates Initiative (10 + INT + PER + init_buff),
 * ATC (FOR + atc_buff), ATD (AGI + atd_buff) and Defense (10 + AGI + PER + def_buff).
 */
async function updateCombatStats(): Promise<void> {
  const values = await getAttrsAsync([
    'for',
    'agi',
    'int',
    'per',
    'init_buff',
    'atc_buff',
    'atd_buff',
    'def_buff',
    "malus_sante"
  ]);

  const str = toInt(values.for);
  const agi = toInt(values.agi);
  const int = toInt(values.int);
  const per = toInt(values.per);
  const healthPenalty = toInt(values.malus_sante);

  const initBase = 10 + int + per;
  const initTotal = initBase + toInt(values.init_buff) + healthPenalty;

  const atcBase = str;
  const atcTotal = atcBase + toInt(values.atc_buff) + healthPenalty;

  const atdBase = agi;
  const atdTotal = atdBase + toInt(values.atd_buff) + healthPenalty;

  const defBase = 10 + agi + per;
  const defTotal = defBase + toInt(values.def_buff) + healthPenalty;

  setAttrs({
    init_base: initBase,
    init: initTotal,
    atc_base: atcBase,
    atc: atcTotal,
    atd_base: atdBase,
    atd: atdTotal,
    def_base: defBase,
    def: defTotal,
  });
}

on(
  'change:for change:agi change:int change:per change:init_buff change:atc_buff change:atd_buff change:def_buff change:malus_sante',
  () => {
    void updateCombatStats();
  }
);

on('sheet:opened', () => {
  void updateCombatStats();
});

/* ==========================================================================
   STATIC INITIATIVE & COMBAT ROLLS (ATC, ATD)
   ========================================================================== */
on('clicked:roll_init', async () => {
  const values = await getAttrsAsync(['character_name', 'init']);
  const charName = values.character_name || 'Personnage';
  const initVal = toInt(values.init, 10);

  const rollFormula = `&{template:coc2} {{title=${charName}}} {{subtitle=Initiative}} {{roll=[[${initVal}[Initiative] &{tracker}]]}}`;

  startRoll(rollFormula, (results) => {
    finishRoll(results.rollId);
  });
});

on('clicked:roll_atc', async () => {
  const values = await getAttrsAsync(['atc']);
  rollDice({
    subtitle: 'Attaque au contact (ATC)',
    baseBonus: toInt(values.atc),
    bonusLabel: 'ATC',
  });
});

on('clicked:roll_atd', async () => {
  const values = await getAttrsAsync(['atd']);
  rollDice({
    subtitle: 'Attaque à distance (ATD)',
    baseBonus: toInt(values.atd),
    bonusLabel: 'ATD',
  });
});
