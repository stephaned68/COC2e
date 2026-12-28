import type { ModeDeValue } from '../data/coc2e';
import { rollDice } from './rolls';
import {
  changeEvent,
  clickedEvent,
  getAttrsAsync,
  rptAttr,
  rptParse,
  toInt,
  toStr,
} from './utils';

const SECTION = 'vehicules';

// Update damaged structure indicator (str >= ceil(strmax / 2))
on(changeEvent(['veh-str', 'veh-strmax'], SECTION), async (eventInfo) => {
  const { rowId } = rptParse(eventInfo.sourceAttribute);
  if (!rowId) return;

  const strAttr = rptAttr(SECTION, 'veh-str', rowId);
  const strMaxAttr = rptAttr(SECTION, 'veh-strmax', rowId);
  const attrs = await getAttrsAsync([strAttr, strMaxAttr]);

  const str = toInt(attrs[strAttr]);
  const strMax = toInt(attrs[strMaxAttr]);
  const isDamaged = strMax > 0 && str >= Math.ceil(strMax / 2) ? '1' : '0';

  setAttrs({ [rptAttr(SECTION, 'veh-str-damaged', rowId)]: isDamaged });
});

// Vehicle maneuver roll
on(clickedEvent(['veh-manoeuvre-btn'], SECTION) as string, async (eventInfo) => {
  const { rowId } = rptParse(eventInfo.sourceAttribute);
  if (!rowId) return;

  const rowAttrs = [
    rptAttr(SECTION, 'veh-nom', rowId),
    rptAttr(SECTION, 'veh-stat', rowId),
    rptAttr(SECTION, 'veh-mode', rowId),
    rptAttr(SECTION, 'veh-voie', rowId),
    rptAttr(SECTION, 'veh-str', rowId),
    rptAttr(SECTION, 'veh-strmax', rowId),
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
  ];

  const values = await getAttrsAsync([...rowAttrs, ...charAttrs]);

  const vehName = toStr(values[rptAttr(SECTION, 'veh-nom', rowId)], 'Véhicule');
  const statKey = toStr(values[rptAttr(SECTION, 'veh-stat', rowId)], 'agi');
  const statVal = toInt(values[statKey]);
  const statLabel = statKey.toUpperCase();

  const voieKey = toStr(values[rptAttr(SECTION, 'veh-voie', rowId)], 'none');
  const voieRank = voieKey !== 'none' ? toInt(values[`rang_voie_${voieKey}`]) : 0;

  const str = toInt(values[rptAttr(SECTION, 'veh-str', rowId)]);
  const strMax = toInt(values[rptAttr(SECTION, 'veh-strmax', rowId)]);
  const structurePenalty = strMax > 0 && str >= Math.ceil(strMax / 2) ? -5 : 0;

  const totalBonus = statVal + voieRank + structurePenalty;
  const bonusParts = [`${statLabel}`];
  if (voieRank !== 0) bonusParts.push(`Voie ${voieKey}`);
  if (structurePenalty !== 0) bonusParts.push(`Structure ${structurePenalty}`);

  const localMode = toStr(values[rptAttr(SECTION, 'veh-mode', rowId)]) as ModeDeValue | '';
  const diceModeOverride =
    localMode === '2d20kh1' || localMode === '2d20kl1' ? localMode : undefined;

  rollDice({
    subtitle: `Manœuvre — ${vehName}`,
    baseBonus: totalBonus,
    bonusLabel: bonusParts.join(' + '),
    diceModeOverride,
    conditionModAttr: 'mod_conditions_man',
  });
});
