// src/workers/traits.ts

import {
  getAttrsAsync,
  getRepeatingRowsAsync,
  inLineRolls,
  repeatEvents,
  toInt
} from './utils';

const MAX_ADVANTAGE_POINTS = 5;

/**
 * Recalculates total positive advantage points (max 5) and overall balance (must equal 0).
 */
async function updateTraitsBalance(): Promise<void> {
  const rows = await getRepeatingRowsAsync('avantages', ['av-cout']);

  let positivePoints = 0;
  let netBalance = 0;

  for (const row of rows) {
    const cost = toInt(row['av-cout'], 0);
    if (cost > 0) {
      positivePoints += cost;
    }
    netBalance += cost;
  }

  let balanceStatus: 'ok' | 'desequilibre' | 'depassement' = 'ok';
  if (positivePoints > MAX_ADVANTAGE_POINTS) {
    balanceStatus = 'depassement';
  } else if (netBalance !== 0) {
    balanceStatus = 'desequilibre';
  }

  setAttrs({
    av_points_positifs: positivePoints,
    av_solde: netBalance,
    av_equilibre: balanceStatus,
  });
}

on(repeatEvents('avantages', [ 'av-cout' ], true), () => {
  void updateTraitsBalance();
});

on('sheet:opened', () => {
  void updateTraitsBalance();
});

/* ==========================================================================
   CHAT DISPLAY FOR A TRAIT
   ========================================================================== */
on('clicked:repeating_avantages:avantage-btn', async (eventInfo) => {
  const rowPrefix = eventInfo.sourceAttribute.replace(/_avantage-btn$/, '');
  const values = await getAttrsAsync([
    'character_name',
    `${rowPrefix}_av-nom`,
    `${rowPrefix}_av-cout`,
    `${rowPrefix}_av-effet`,
  ]);

  const charName = values.character_name || 'Personnage';
  const traitName = values[`${rowPrefix}_av-nom`] || 'Trait distinctif';
  const cost = toInt(values[`${rowPrefix}_av-cout`], 0);
  const effect = values[`${rowPrefix}_av-effet`] || '';

  const formattedCost = cost > 0 ? `+${cost}` : `${cost}`;
  const kindLabel = cost > 0 ? 'Avantage' : 'Désavantage';

  const rollFormula = 
    `&{template:coc2} {{title=${charName} }} {{subtitle=${kindLabel} (${formattedCost} pt) : ${traitName} }} {{desc=${ inLineRolls(effect) } }}`;

  startRoll(rollFormula, (results) => {
    finishRoll(results.rollId);
  });
});
