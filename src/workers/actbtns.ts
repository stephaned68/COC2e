// src/workers/macros.ts

import type { COC2Attributes } from '../types/coc2e';

import {
  changeEvent,
  getAttrsAsync,
  getSectionIDsAsync,
  rptAttr,
  rptParse,
  toStr,
} from './utils';

/**
 * Rebuilds draggable macro attributes (repeating_armes, repeating_rolls)
 * using the current character_name.
 */
async function syncAllMacros(): Promise<void> {
  const [charValues, weaponIds, rollIds] = await Promise.all([
    getAttrsAsync(['character_name']),
    getSectionIDsAsync('armes'),
    getSectionIDsAsync('rolls'),
  ]);

  const charName = toStr(charValues.character_name, 'Personnage');
  const updates: Partial<COC2Attributes> & Record<string, string> = {};

  // Repeating weapons macros
  weaponIds.forEach((rowId) => {
    updates[rptAttr('armes', 'arme-action', rowId)] =
      `%{${charName}|${rptAttr('armes', 'arme-btn', rowId)}}`;
  });

  // Repeating ability rolls macros
  rollIds.forEach((rowId) => {
    updates[rptAttr('rolls', 'roll-action', rowId)] =
      `%{${charName}|${rptAttr('rolls', 'roll-btn', rowId)}}`;
  });

  setAttrs(updates);
}

// Refresh all macros on sheet open or when character_name is renamed
on('sheet:opened change:character_name', () => {
  void syncAllMacros();
});

// Ensure newly created rows in repeating_armes get their macro immediately
on(changeEvent(['arme-nom', 'arme-type', 'arme-dm'], 'armes'), async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId) return;

  const macroAttr = rptAttr('armes', 'arme-action', rowId);
  const values = await getAttrsAsync(['character_name', macroAttr]);
  if (toStr(values[macroAttr]) !== '') return;

  const charName = toStr(values.character_name, 'Personnage');
  setAttrs({
    [macroAttr]: `%{${charName}|${rptAttr('armes', 'arme-btn', rowId)}}`,
  });
});

// Ensure newly created rows in repeating_rolls get their macro immediately
on(changeEvent(['roll-nom', 'roll-carac'], 'rolls'), async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId) return;

  const macroAttr = rptAttr('rolls', 'roll-macro', rowId);
  const values = await getAttrsAsync(['character_name', macroAttr]);
  if (toStr(values[macroAttr]) !== '') return;

  const charName = toStr(values.character_name, 'Personnage');
  setAttrs({
    [macroAttr]: `%{${charName}|${rptAttr('rolls', 'roll-btn', rowId)}}`,
  });
});
