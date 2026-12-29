import { CONDITIONS_SCORE_TO_MOD } from '../data/coc2e';
import { changeEvent, getAttrsAsync, toInt } from './utils';

const CONDITION_TARGETS = ['mod_conditions_att', 'mod_conditions_man'] as const;

for (const targetAttr of CONDITION_TARGETS) {
  const base = targetAttr.replace(/_/g, '-');
  const favAttrs = [`${base}-fav-1`, `${base}-fav-2`, `${base}-fav-3`];
  const defAttrs = [`${base}-def-1`, `${base}-def-2`, `${base}-def-3`];
  const allPipAttrs = [...favAttrs, ...defAttrs];

  on(changeEvent(allPipAttrs), async () => {
    const attrs = await getAttrsAsync(allPipAttrs);

    const favCount = favAttrs.reduce((sum, attr) => sum + toInt(attrs[attr]), 0);
    const defCount = defAttrs.reduce((sum, attr) => sum + toInt(attrs[attr]), 0);

    const balance = Math.max(-3, Math.min(3, favCount - defCount));
    const modifier = CONDITIONS_SCORE_TO_MOD[balance] ?? 0;
    const defav = balance < 0 ? Math.abs(balance) : 0;

    setAttrs({ 
      [targetAttr]: modifier,
      [`${targetAttr}_defav`]: defav
    });
  });
}
