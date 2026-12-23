// src/workers/rolls.ts
import { toInt } from './utils';

export interface RollOptions {
  /** Subtitle displayed in the chat template (e.g., "Test de Force") */
  subtitle: string;
  /** Base numeric modifier (e.g., FOR, ATC, ATD, or Initiative) */
  baseBonus: number;
  /** Label shown on hover in the Roll20 inline roll (e.g., "Force", "ATC") */
  bonusLabel: string;
  /** Apply the health scale penalty automatically (default: true) */
  applyHealthPenalty?: boolean;
  /** Optional damage formula (e.g., "1d8+2") */
  damage?: string;
  /** Send result to the Roll20 Turn Tracker (default: false) */
  useTracker?: boolean;
  /** Prompt for a situational modifier via ?{Modificateur|0} (default: true) */
  askModifier?: boolean;
}

/**
 * Executes a COC 2e d20 roll taking into account the global dice mode
 * (2d20kl1 / 1d20 / 2d20kh1) and the character's health state.
 */
export function rollDice(options: RollOptions): void {
  const {
    subtitle,
    baseBonus,
    bonusLabel,
    applyHealthPenalty = true,
    damage,
    useTracker = false,
    askModifier = true,
  } = options;

  getAttrs(['character_name', 'mode_de', 'malus_sante'], (values) => {
    const charName = values.character_name || 'Personnage';
    const diceExpr = values.mode_de || '1d20';

    const modeSuffix =
      diceExpr === '2d20kh1'
        ? ' (Dé bonus)'
        : diceExpr === '2d20kl1'
          ? ' (Dé malus)'
          : '';

    const terms: string[] = [diceExpr, `${baseBonus}[${bonusLabel}]`];

    if (applyHealthPenalty) {
      const healthPenalty = toInt(values.malus_sante);
      if (healthPenalty !== 0) {
        terms.push(`${healthPenalty}[Santé]`);
      }
    }

    if (askModifier) {
      terms.push('?{Modificateur|0}[Mod.]');
    }

    const trackerSuffix = useTracker ? ' &{tracker}' : '';
    const damageBlock = damage ? ` {{degats=[[${damage}]]}}` : '';

    const rollFormula = `&{template:coc2} {{title=${charName}}} {{subtitle=${subtitle}${modeSuffix}}} {{roll=[[${terms.join(' + ')}${trackerSuffix}]]}}${damageBlock}`;

    startRoll(rollFormula, (results) => {
      finishRoll(results.rollId);
    });
  });
}
