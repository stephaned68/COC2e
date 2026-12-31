// src/workers/rolls.ts

import { isNoSubstitutionTemplateLiteral } from 'typescript';
import type { ModeDeValue } from '../data/coc2e';
import { inLineRolls, toBool, toInt, toStr } from './utils';

export interface RollOptions {
  /** subtitle */
  subtitle: string;
  /** Optional right-aligned text in the header (e.g., weapon range) */
  subtitleRight?: string;
  /** Optional base numeric modifier (null if no attack roll is needed, e.g., pure area damage) */
  baseBonus?: number | null;
  /** Optional bonus label for roll tooltip */
  bonusLabel?: string;
  /** Optional override for the d20 mode ('2d20kl1' | '1d20' | '2d20kh1') */
  diceModeOverride?: ModeDeValue;
  /** Optional penalty due to wounds */
  applyHealthPenalty?: boolean;
  /** Apply active condition test penalty (malus_etats_tests) to d20 roll (default: true) */
  applyConditionPenalty?: boolean;
  /** Optional condition modifier attribute (e.g., 'mod_conditions_att' | 'mod_conditions_man') */
  conditionModAttr?: 'mod_conditions_att' | 'mod_conditions_man';
  /** Critical success threshold on d20 (default: 20 -> cs>20) */
  critThreshold?: number;
  /** Critical failure threshold on d20 (default: 1 -> cf<1) */
  critFailThreshold?: number;
  /** Base damage formula (e.g., "1d8+2") */
  damage?: string;
  /** Bonus damage added automatically on a critical hit (e.g., 8 for 1d8) */
  critDamageBonus?: number;
  /** Optional special text displayed in the chat roll template */
  specialText?: string;
  /** Optional flag to send result to turn tracker */
  useTracker?: boolean;
  /** Optional flag to ask for a misc. bonus */
  askModifier?: boolean;
}

export function convertMod3d6(mod: number): number {
  if (mod === 0) 
    return 0;
  const sign = Math.sign(mod);
  const abs = Math.abs(mod);

  if (abs === 1)
    return sign * 1;
  if (abs === 2)
    return sign * 1;
  if (abs === 3)
    return sign * 2;
  if (abs === 5)
    return sign * 3;
  if (abs >= 10)
    return sign * 5;

  return mod;
  // Fallback linéaire pour les bonus personnalisés intermédiaires (ex: +4 -> +2, +6 -> +3)
  return sign * Math.max(1, Math.round(abs / 2));
}

function convertCritShift3d6(shift: number): number {
  if (shift <= 0)
    return 0;
  if (shift <= 2)
    return 1;
  if (shift <= 5)
    return 3;
  return Math.round(shift / 2);
}

/**
 * Executes a COC 2e d20 roll taking into account the global dice mode
 * (2d20kl1 / 1d20 / 2d20kh1) and the character's health state.
 */
export function rollDice(options: RollOptions): void {
  const {
    subtitle,
    subtitleRight,
    baseBonus = 0,
    bonusLabel = 'Bonus',
    diceModeOverride,
    applyHealthPenalty = true,
    applyConditionPenalty = true,
    conditionModAttr, 
    critThreshold = 20,
    critFailThreshold = 1,
    damage,
    critDamageBonus = 0,
    specialText,
    useTracker = false,
    askModifier = true,
  } = options;
  
  const attrs = [
    'character_name',
    'pnj',
    'mode_de',
    'malus_sante',
    'malus_etats_tests',
    'demander_mod',
    'prm_whisper_mode',
    'prm_reset_mode_de',
    'prm_3d6',
    'prm_pnj_crit',
    'prm_dm_explosifs',
  ];

  if (conditionModAttr) {
    attrs.push(conditionModAttr);
  }

  getAttrs(attrs, (values) => {
    const charName = values.character_name || 'Personnage';
    const use3d6 = toBool(values.prm_3d6);
    const explode = toBool(values.prm_dm_explosifs) ? '!' : '';
    const rawMode = diceModeOverride ?? (values.mode_de || '1d20');
    const shouldAskMod = askModifier && toBool(values.demander_mod);
    const whisperPrefix = toStr(values.prm_whisper_mode);
    const shouldResetMode = toBool(values.prm_reset_mode_de);

    const rollMode: 'bonus' | 'malus' | 'normal' =
      rawMode === '2d20kh1' || rawMode === '4d6dl1'
        ? 'bonus'
        : rawMode === '2d20kl1' || rawMode === '4d6dh1'
          ? 'malus'
          : 'normal';

    const modeSuffix =
      rollMode === 'bonus'
        ? ' (Dé bonus)'
        : rollMode === 'malus'
          ? ' (Dé malus)'
          : '';

    let rollDiceExpr: string;
    let effectiveCritSuccess = critThreshold;
    let effectiveCritFail = critFailThreshold;

    if (use3d6) {
      rollDiceExpr =
        rollMode === 'bonus'
          ? '4d6dl1'
          : rollMode === 'malus'
            ? '4d6dh1'
            : '3d6';

      const successShift = convertCritShift3d6(20 - critThreshold);
      const failShift = convertCritShift3d6(critFailThreshold - 1);

      effectiveCritSuccess = 18 - successShift;
      effectiveCritFail = 3 + failShift;
    } else {
      rollDiceExpr =
        rollMode === 'bonus'
          ? '2d20kh1'
          : rollMode === 'malus'
            ? '2d20kl1'
            : '1d20';
    }

    if (toBool(values.pnj) && !toBool(values.prm_pnj_crit))
      effectiveCritSuccess = 99;

    // Apply Roll20 critical fail and critical success threshold
    const diceWithCrit = `${rollDiceExpr}cf<${effectiveCritFail}cs>${effectiveCritSuccess}`;

    const blocks: string[] = [
      `&{template:coc2}`,
      `{{title=${charName}}}`,
      `{{subtitle=${subtitle}${modeSuffix}}}`,
    ];

    if (subtitleRight && subtitleRight.trim() !== '') {
      blocks.push(`{{subright=${subtitleRight.trim()}}}`);
    }

    if (baseBonus !== null) {
      const terms: string[] = [diceWithCrit, `${baseBonus}[${bonusLabel}]`];

      if (applyHealthPenalty) {
        const rawHealth = toInt(values.malus_sante);
        const healthPenalty = use3d6 ? convertMod3d6(rawHealth) : rawHealth;
        if (healthPenalty !== 0) {
          terms.push(`${healthPenalty}[Santé]`);
        }
      }

      if (applyConditionPenalty) {
        const rawCondState = toInt(values.malus_etats_tests);
        const condPenalty = use3d6 ? convertMod3d6(rawCondState) : rawCondState;
        if (condPenalty !== 0) {
          terms.push(`${condPenalty}[État]`);
        }
      }
      
      if (conditionModAttr) {
        const rawCondMod = toInt(values[conditionModAttr]);
        const condMod = use3d6 ? convertMod3d6(rawCondMod) : rawCondMod;
        if (condMod !== 0) {
          terms.push(`(${condMod})[Conditions]`);
        }
      }

      if (shouldAskMod) {
        terms.push('?{Modificateur|0}[Mod.]');
      }

      const trackerSuffix = useTracker ? ' &{tracker}' : '';
      blocks.push(`{{roll=[[${terms.join(' + ')}${trackerSuffix}]]}}`);
    }

    if (damage) {
      let dmExpr = damage;
      if (explode !== '')
        dmExpr = dmExpr.includes('+') ? dmExpr.replace('+', '!+') : dmExpr + '!';
      blocks.push(`{{degats=[[${dmExpr}]]}}`);
      if (critDamageBonus > 0) {
        blocks.push(`{{critbonus=[[0]]}}`);
      }
    }

    if (specialText && specialText.trim() !== '') {
      blocks.push(`{{desc=${ inLineRolls(specialText.trim()) } }}`);
    }

    const rollFormula = `${whisperPrefix}${blocks.join(' ')}`;

    startRoll(rollFormula, (results) => {
      const rollData = results.results.roll;
      let isCrit = false;

      if (rollData && Array.isArray(rollData.dice) && rollData.dice.length > 0) {
        if (use3d6) {
          const sorted = [...rollData.dice].sort((a, b) => a - b);
          const keptDice =
            rollMode === 'bonus'
              ? sorted.slice(1) // 4d6dl1 : on retire le plus petit
              : rollMode === 'malus'
                ? sorted.slice(0, 3) // 4d6dh1 : on retire le plus grand
                : sorted; // 3d6
          const diceSum = keptDice.reduce((acc, val) => acc + val, 0);
          isCrit = diceSum >= effectiveCritSuccess;
        } else {
          const keptDie =
            rollMode === 'bonus'
              ? Math.max(...rollData.dice)
              : rollMode === 'malus'
                ? Math.min(...rollData.dice)
                : rollData.dice[0];
          isCrit = keptDie >= effectiveCritSuccess;
        }
      }

      const computed: Record<string, string> = {
        crit: isCrit ? '[[1]]' : '[[0]]',
      };

      if (damage && critDamageBonus > 0) {
        computed.critbonus = isCrit ? `[[${critDamageBonus}]]` : '[[0]]';
      }

      finishRoll(results.rollId, computed);

      if (shouldResetMode && values.mode_de !== '1d20') {
        setAttrs({ mode_de: '1d20' });
      }
    });

  });
}
