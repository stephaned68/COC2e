// src/workers/capacites.ts
import { RANGS_INDICES, VOIES_INDICES } from '../data/coc2e';
import { getAttrsAsync, toStr } from './utils';

VOIES_INDICES.forEach((voieIdx) => {
  RANGS_INDICES.forEach((rangIdx) => {
    on(`clicked:voie_${voieIdx}_rang_${rangIdx}_btn`, async () => {
      const voieNameAttr = `voie_${voieIdx}_nom` as const;
      const titleAttr = `voie_${voieIdx}_titre_${rangIdx}` as const;
      const descAttr = `voie_${voieIdx}_desc_${rangIdx}` as const;

      const values = await getAttrsAsync([
        'character_name',
        voieNameAttr,
        titleAttr,
        descAttr,
      ]);

      const charName = toStr(values.character_name, 'Personnage');
      const voieName = toStr(values[voieNameAttr], `Voie ${voieIdx}`);
      const abilityTitle = toStr(values[titleAttr], `Capacité rang ${rangIdx}`);
      const abilityDesc = toStr(values[descAttr]).trim();

      const blocks: string[] = [
        `&{template:coc2}`,
        `{{title=${charName}}}`,
        `{{subtitle=${voieName} (Rang ${rangIdx})}}`,
        `{{capacite=${abilityTitle}}}`,
      ];

      if (abilityDesc !== '') {
        blocks.push(`{{desc=${abilityDesc}}}`);
      }

      startRoll(blocks.join(' '), (results) => {
        finishRoll(results.rollId);
      });
    });
  });
});
