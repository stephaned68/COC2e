// src/workers/settings.ts

import { CURRENT_SHEET_VERSION } from '../data/coc2e';
import { getAttrsAsync, toStr } from './utils';

/* ==========================================================================
   1. SUB-TABS NAVIGATION (PARAMÈTRES / VERSION)
   ========================================================================== */
on('clicked:param_subtab_parametres', () => {
  setAttrs({ param_subtab: 'parametres' });
});

on('clicked:param_subtab_univers', () => {
  setAttrs({ param_subtab: 'univers' });
});

on('clicked:param_subtab_version', () => {
  setAttrs({ param_subtab: 'version' });
});

/* ==========================================================================
   2. SHEET VERSIONING & MIGRATION PIPELINE
   ========================================================================== */

/**
 * Compares two semver strings (e.g., "1.0.0" vs "1.1.0").
 * Returns -1 if a < b, 0 if a === b, 1 if a > b.
 */
function compareVersions(a: string, b: string): number {
  const partsA = a.split('.').map((n) => parseInt(n, 10) || 0);
  const partsB = b.split('.').map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(partsA.length, partsB.length);

  for (let i = 0; i < maxLen; i++) {
    const numA = partsA[i] ?? 0;
    const numB = partsB[i] ?? 0;
    if (numA < numB) return -1;
    if (numA > numB) return 1;
  }
  return 0;
}

/**
 * Runs sequential data migrations when a character sheet is opened on a newer sheet version.
 */
async function checkAndMigrateSheet(): Promise<void> {
  const values = await getAttrsAsync(['version_fiche']);
  const sheetVersion = toStr(values.version_fiche).trim();

  if (sheetVersion === CURRENT_SHEET_VERSION) {
    return;
  }

  console.log(
    `[COC2e] Migration de la fiche : "${sheetVersion || 'initiale'}" -> "${CURRENT_SHEET_VERSION}"`
  );

  // Example future migration step:
  // if (sheetVersion === '' || compareVersions(sheetVersion, '1.1.0') < 0) {
  //   await migrateTo1_1_0();
  // }

  setAttrs({
    version: CURRENT_SHEET_VERSION,
    version_fiche: CURRENT_SHEET_VERSION,
  });
}

on('sheet:opened', () => {
  void checkAndMigrateSheet();
});
