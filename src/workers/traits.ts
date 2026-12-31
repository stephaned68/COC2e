// src/workers/traits.ts

import {
  clickedEvent,
  getAttrsAsync,
  getRepeatingRowsAsync,
  inLineRolls,
  repeatEvents,
  toInt
} from './utils';

const MAX_TRAITS_POINTS = 5;

/**
 * Recalculates total positive advantage points (max 5) and overall balance (must equal 0).
 */
async function updateTraitsBalance(): Promise<void> {
  const rows = await getRepeatingRowsAsync('traits', ['trait-cout']);

  let positivePoints = 0;
  let netBalance = 0;

  for (const row of rows) {
    const cost = toInt(row['trait-cout'], 0);
    if (cost > 0) {
      positivePoints += cost;
    }
    netBalance += cost;
  }

  let balanceStatus: 'ok' | 'desequilibre' | 'depassement' = 'ok';
  if (positivePoints > MAX_TRAITS_POINTS) {
    balanceStatus = 'depassement';
  } else if (netBalance !== 0) {
    balanceStatus = 'desequilibre';
  }

  setAttrs({
    traits_points_positifs: positivePoints,
    traits_solde: netBalance,
    traits_equilibre: balanceStatus,
  });
}

on(repeatEvents('avantages', [ 'trait-cout' ], true), () => {
  void updateTraitsBalance();
});

on('sheet:opened', () => {
  void updateTraitsBalance();
});

/* ==========================================================================
   CHAT DISPLAY FOR A TRAIT
   ========================================================================== */
on(clickedEvent(['trait-btn'], 'traits') as string, async (eventInfo) => {
  const rowPrefix = eventInfo.sourceAttribute.replace(/_trait-btn$/, '');
  const values = await getAttrsAsync([
    'character_name',
    `${rowPrefix}_trait-nom`,
    `${rowPrefix}_trait-cout`,
    `${rowPrefix}_trait-effet`,
  ]);

  const charName = values.character_name || 'Personnage';
  const traitName = values[`${rowPrefix}_trait-nom`] || 'Trait distinctif';
  const cost = toInt(values[`${rowPrefix}_trait-cout`], 0);
  const effect = values[`${rowPrefix}_trait-effet`] || '';

  const formattedCost = cost > 0 ? `+${cost}` : `${cost}`;
  const kindLabel = cost > 0 ? 'Avantage' : 'Désavantage';

  const rollFormula = 
    `&{template:coc2} {{title=${charName} }} {{subtitle=${kindLabel} (${formattedCost} pt) : ${traitName} }} {{desc=${ inLineRolls(effect) } }}`;

  startRoll(rollFormula, (results) => {
    finishRoll(results.rollId);
  });
});
