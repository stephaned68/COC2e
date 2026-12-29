import { CONDITIONS_SCORE_TO_MOD, type ModeDeValue } from '../data/coc2e';
import { convertMod3d6, rollDice } from './rolls';
import {
  changeEvent,
  clickedEvent,
  getAttrsAsync,
  rptAttr,
  rptParse,
  toBool,
  toInt,
  toStr,
} from './utils';

// Update damaged structure indicator (str >= ceil(strmax / 2))
on(changeEvent(['veh-str', 'veh-strmax'], 'vehicules'), async (eventInfo) => {
  const { rowId } = rptParse(eventInfo.sourceAttribute);
  if (!rowId) return;

  const strAttr = rptAttr('vehicules', 'veh-str', rowId);
  const strMaxAttr = rptAttr('vehicules', 'veh-strmax', rowId);
  const attrs = await getAttrsAsync([strAttr, strMaxAttr]);

  const str = toInt(attrs[strAttr]);
  const strMax = toInt(attrs[strMaxAttr]);
  const isDamaged = strMax > 0 && str >= Math.ceil(strMax / 2) ? '1' : '0';

  setAttrs({ [rptAttr('vehicules', 'veh-str-damaged', rowId)]: isDamaged });
});

// Automatically uncheck brave checkboxes if net unfavorable conditions drop below required count
on(changeEvent(['mod_conditions_man_defav']), async (eventInfo) => {
  const netDefav = toInt(eventInfo.newValue);
  if (netDefav >= 2) return;

  // Clear invalid brave boxes across rows if needed
  getSectionIDs('vehicules', (ids) => {
    const updates: Record<string, number> = {};
    for (const id of ids) {
      if (netDefav < 1) updates[rptAttr('vehicules', 'veh-brave-1', id)] = 0;
      if (netDefav < 2) updates[rptAttr('vehicules', 'veh-brave-2', id)] = 0;
    }
    if (Object.keys(updates).length > 0) {
      setAttrs(updates);
    }
  });
});

// Vehicle maneuver roll
on(clickedEvent([
  'veh-manoeuvre-btn',
  'veh-peril1-btn',
  'veh-peril2-btn'
], 'vehicules') as string, async (eventInfo) => {
  const { rowId, attribute: clickedBtn } = rptParse(eventInfo.sourceAttribute);
  if (!rowId) return;

  const rowAttrs = [
    rptAttr('vehicules', 'veh-nom', rowId),
    rptAttr('vehicules', 'veh-stat', rowId),
    rptAttr('vehicules', 'veh-mode', rowId),
    rptAttr('vehicules', 'veh-voie', rowId),
    rptAttr('vehicules', 'veh-str', rowId),
    rptAttr('vehicules', 'veh-strmax', rowId),
    rptAttr('vehicules', 'veh-brave-1', rowId),
    rptAttr('vehicules', 'veh-brave-2', rowId),
  ];

  const charAttrs = [
    'agi',
    'for',
    'rang_voie_1',
    'rang_voie_2',
    'rang_voie_3',
    'rang_voie_4',
    'rang_voie_5',
    'rang_voie_6',
    'mod_conditions_man',
    'mod_conditions_man_defav',
    'prm_3d6',
  ];

  const values = await getAttrsAsync([...rowAttrs, ...charAttrs]);

  const use3d6 = toBool(values.prm_3d6);
  const vehName = toStr(values[rptAttr('vehicules', 'veh-nom', rowId)], 'Véhicule');
  const statKey = toStr(values[rptAttr('vehicules', 'veh-stat', rowId)], 'agi');
  const statVal = toInt(values[statKey]);
  const statLabel = statKey.toUpperCase();

  const voieKey = toStr(values[rptAttr('vehicules', 'veh-voie', rowId)], 'none');
  let voieRank = voieKey !== 'none' ? toInt(values[`rang_voie_${voieKey}`]) : 0;
  if (use3d6 && voieRank > 0) {
    voieRank = Math.ceil(voieRank / 2);
  }

  const str = toInt(values[rptAttr('vehicules', 'veh-str', rowId)]);
  const strMax = toInt(values[rptAttr('vehicules', 'veh-strmax', rowId)]);
  const rawPenalty = strMax > 0 && str >= Math.ceil(strMax / 2) ? -5 : 0;
  const structurePenalty = toBool(values.prm_3d6) ? convertMod3d6(rawPenalty) : rawPenalty;

  const defav = toInt(values.mod_conditions_man_defav);
  const wantedBraved =
    (toBool(values[rptAttr('vehicules', 'veh-brave-1', rowId)]) ? 1 : 0) +
    (toBool(values[rptAttr('vehicules', 'veh-brave-2', rowId)]) ? 1 : 0);
  const bravedCount = Math.min(defav, wantedBraved);
  const braveShift = bravedCount === 1 ? 2 : bravedCount >= 2 ? 5 : 0;

  const rawCondMod = toInt(values.mod_conditions_man);
  const remainingDefav = Math.max(0, defav - bravedCount);
  const effectiveCondMod = defav > 0 ? (CONDITIONS_SCORE_TO_MOD[-remainingDefav] ?? 0) : rawCondMod;
  const braveCompensation = toBool(values.prm_3d6)
  ? convertMod3d6(effectiveCondMod) - convertMod3d6(rawCondMod)
  : effectiveCondMod - rawCondMod;

  const perilShift =
      clickedBtn === 'veh-peril1-btn' ? 2 : clickedBtn === 'veh-peril2-btn' ? 5 : 0;

  const critFailThreshold = 1 + braveShift + perilShift;
  const critThreshold = Math.max(2, 20 - perilShift);

  const totalBonus = statVal + voieRank + structurePenalty + braveCompensation;
  const bonusParts = [statLabel];
  if (voieRank !== 0)
    bonusParts.push(`Voie ${voieKey}`);
  if (structurePenalty !== 0)
    bonusParts.push(`Structure ${structurePenalty}`);
  if (bravedCount > 0)
    bonusParts.push(`Bravé ×${bravedCount}`);

  const subtitleSuffix =
    clickedBtn === 'veh-peril1-btn'
      ? ' (Périlleuse)'
      : clickedBtn === 'veh-peril2-btn'
        ? ' (Très périlleuse)'
        : '';  

  const localMode = toStr(values[rptAttr('vehicules', 'veh-mode', rowId)]) as ModeDeValue | '';
  const diceModeOverride =
    localMode === '2d20kh1' || localMode === '2d20kl1' ? localMode : undefined;

  rollDice({
    subtitle: `Manœuvre${subtitleSuffix} — ${vehName}`,
    baseBonus: totalBonus,
    bonusLabel: bonusParts.join(' + '),
    diceModeOverride,
    conditionModAttr: 'mod_conditions_man',
    critThreshold,
    critFailThreshold,
  });
});
