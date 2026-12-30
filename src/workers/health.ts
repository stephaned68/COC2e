// src/workers/health.ts
import { PALIERS_SANTE, PNJ_HEALTH_TIERS } from '../data/coc2e';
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

on('change:sante change:sante_max change:pnj', async () => {
  const attrs = await getAttrsAsync(['pnj', 'sante', 'sante_max']);
  if (toInt(attrs.pnj) !== 1) return; // Laisser le comportement standard PJ s'exécuter ailleurs

  const santeMax = Math.max(1, toInt(attrs.sante_max) || 20);
  const sante = Math.max(0, toInt(attrs.sante));
  const step = santeMax / 4;

  // Détermine l'index de palier (0 à 4)
  // Ex. pour sante_max = 20 (step = 5) :
  // 0..4 -> 0 (Indemne, 0) | 5..9 -> 1 (-1) | 10..14 -> 2 (-3) | 15..19 -> 3 (-5) | >=20 -> 4 (-10)
  const tierIndex = sante >= santeMax
    ? 4
    : Math.min(3, Math.floor(sante / step));

  const tier = PNJ_HEALTH_TIERS[tierIndex];

  setAttrs({
    malus_sante: tier.malus,
    sante_etat_label: tier.label,
  });
});

on('change:con', () => {
  void updateHealingCapacity();
});

on('sheet:opened', () => {
  void syncHealthState();
  void updateHealingCapacity();
});
