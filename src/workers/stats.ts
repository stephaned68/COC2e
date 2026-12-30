// src/workers/stats.ts
import { CARACTERISTIQUES, type CaracteristiqueKey } from '../data/coc2e';
import { toBool, toInt } from './utils';

/**
 * Recalculates total attribute score (xxx = xxx_base + xxx_buff) for a given stat.
 */
function updateStatTotal(statKey: CaracteristiqueKey): void {
  const baseAttr = `${statKey}_base` as const;
  const buffAttr = `${statKey}_buff` as const;

  getAttrs(['pnj', baseAttr, buffAttr], (values) => {
    if (toBool(values.pnj)) 
      return;
    const baseVal = toInt(values[baseAttr], 0);
    const buffVal = toInt(values[buffAttr], 0);
    
    setAttrs({
      [statKey]: baseVal + buffVal,
    });
  });
}

// Register change listeners for each of the 7 characteristics
CARACTERISTIQUES.forEach(({ key }) => {
  on(`change:${key}_base change:${key}_buff`, () => {
    updateStatTotal(key);
  });
});

// Ensure totals are synchronized when opening a sheet
on('sheet:opened', () => {
  CARACTERISTIQUES.forEach(({ key }) => {
    updateStatTotal(key);
  });
});
