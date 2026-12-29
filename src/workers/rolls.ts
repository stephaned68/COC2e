// src/workers/rolls.ts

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
    'mode_de',
    'malus_sante',
    'malus_etats_tests',
    'demander_mod',
    'prm_whisper_mode',
    'prm_reset_mode_de',
  ];

  if (conditionModAttr) {
    attrs.push(conditionModAttr);
  }

  getAttrs(attrs, (values) => {
    const charName = values.character_name || 'Personnage';
    const baseDice = diceModeOverride ?? (values.mode_de || '1d20');
    const shouldAskMod = askModifier && toBool(values.demander_mod);
    const whisperPrefix = toStr(values.prm_whisper_mode);
    const shouldResetMode = toBool(values.prm_reset_mode_de);

    const modeSuffix =
      baseDice === '2d20kh1'
        ? ' (Dé bonus)'
        : baseDice === '2d20kl1'
          ? ' (Dé malus)'
          : '';

    // Apply Roll20 critical fail (1) and critical success threshold (cs>X)
    const diceWithCrit = `${baseDice}cf<${critFailThreshold}cs>${critThreshold}`;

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
        const healthPenalty = toInt(values.malus_sante);
        if (healthPenalty !== 0) {
          terms.push(`${healthPenalty}[Santé]`);
        }
      }

      if (applyConditionPenalty) {
        const condPenalty = toInt(values.malus_etats_tests);
        if (condPenalty !== 0) {
          terms.push(`${condPenalty}[État]`);
        }
      }
      
      if (conditionModAttr) {
        const condMod = toInt(values[conditionModAttr]);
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
      blocks.push(`{{degats=[[${damage}]]}}`);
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
        const keptDie =
          baseDice === '2d20kh1'
            ? Math.max(...rollData.dice)
            : baseDice === '2d20kl1'
              ? Math.min(...rollData.dice)
              : rollData.dice[0];
        isCrit = keptDie >= critThreshold;
      }

      const computed: Record<string, number> = {
        roll: isCrit ? 1 : 0,
      };

      if (damage && critDamageBonus > 0) {
        computed.critbonus = isCrit ? critDamageBonus : 0;
      }

      finishRoll(results.rollId, computed);

      if (shouldResetMode && values.mode_de !== '1d20') {
        setAttrs({ mode_de: '1d20' });
      }
    });

  });
}
