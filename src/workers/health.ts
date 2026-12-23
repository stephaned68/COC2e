// src/workers/health.ts
import { PALIERS_SANTE } from '../data/coc2e';
import { getAttrsAsync, toInt } from './utils';

async function syncHealthState(forcedWounds?: number): Promise<void> {
  const wounds =
    forcedWounds !== undefined
      ? forcedWounds
      : Math.max(0, Math.min(20, toInt((await getAttrsAsync(['blessures'])).blessures, 0)));

  let activeTier: (typeof PALIERS_SANTE)[number] = PALIERS_SANTE[0];
  for (const tier of PALIERS_SANTE) {
    if (wounds >= tier.threshold) {
      activeTier = tier;
    }
  }

  setAttrs({
    blessures: wounds,
    etat_sante: activeTier.key,
    malus_sante: activeTier.malus,
  });
}

// 1. Saisie directe dans le champ numérique attr_blessures
on('change:blessures', (eventInfo) => {
  if (eventInfo.sourceType === 'player') {
    void syncHealthState();
  }
});

// 2. Clic sur l'un des 21 crans (0 à 20) de la barre
Array.from({ length: 21 }, (_, idx) => {
  on(`clicked:set_wounds_${idx}`, () => {
    void syncHealthState(idx);
  });
});

// 3. Clic sur l'un des 5 badges d'état (Indemne, Contusionné, etc.)
PALIERS_SANTE.forEach((tier) => {
  on(`clicked:set_health_${tier.key}`, () => {
    void syncHealthState(tier.threshold);
  });
});

/**
 * Recalculates Capacité de Guérison (CG = 3 + CON).
 */
async function updateHealingCapacity(): Promise<void> {
  const values = await getAttrsAsync(['con']);
  const conVal = toInt(values.con, 0);
  setAttrs({
    cg: 3 + conVal,
  });
}

on('change:con', () => {
  void updateHealingCapacity();
});

on('sheet:opened', () => {
  void syncHealthState();
  void updateHealingCapacity();
});
