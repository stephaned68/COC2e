import { CONDITIONS_SCORE_TO_MOD, type ModeDeValue } from '../data/coc2e';
import { convertMod3d6, rollDice } from './rolls';
import {
  askAsync,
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

function getTaiDiceMod(diffTai: number): number {
  if (diffTai <= -3) return -4;
  if (diffTai === -2) return -2;
  if (diffTai === -1) return -1;
  if (diffTai === 0) return 0;
  if (diffTai === 1) return 1;
  if (diffTai === 2) return 2;
  return 4; // >= 3
}

function getVitDiceMod(diffVit: number): number {
  if (diffVit <= 0) return 0;
  if (diffVit === 1) return 1;
  if (diffVit === 2) return 2;
  return 4; // >= 3
}

on(clickedEvent(['veh-collision-btn'], 'vehicules') as string, async (eventInfo) => {
  const { rowId } = rptParse(eventInfo.sourceAttribute);
  if (!rowId)
    return;

  const nomAttr = rptAttr('vehicules', 'veh-nom', rowId);
  const taiAttr = rptAttr('vehicules', 'veh-tai', rowId);
  const vitAttr = rptAttr('vehicules', 'veh-vit', rowId);
  const rdAttr = rptAttr('vehicules', 'veh-rd', rowId);

  const values = await getAttrsAsync([nomAttr, taiAttr, vitAttr, rdAttr]);
  const vehName = toStr(values[nomAttr], 'Véhicule');
  const vehTai = toInt(values[taiAttr], 1);
  const vehVit = toInt(values[vitAttr], 1);
  const vehRd = toInt(values[rdAttr], 0);

  // Prompt directly for opponent/obstacle TAI and VIT via a single startRoll query
  const promptCmd =
    `! {{tai=[[?{TAI de l'adversaire/obstacle|${vehTai}}]]}} ` +
    `{{vit=[[?{VIT relative de l'adversaire|${vehVit}}]]}}`;

  const queryRoll = await startRoll(promptCmd);
  const otherTai = toInt(queryRoll.results.tai?.result, vehTai);
  const otherVit = toInt(queryRoll.results.vit?.result, vehVit);
  finishRoll(queryRoll.rollId);

  const diffTai = otherTai - vehTai;
  const diffVit = otherVit - vehVit;

  const taiMod = getTaiDiceMod(diffTai);
  const vitMod = getVitDiceMod(diffVit);
  const totalDice = 1 + taiMod + vitMod;

  const detailParts = [
    `Base 1`,
    `TAI ${otherTai} vs ${vehTai} (${taiMod >= 0 ? `+${taiMod}` : taiMod})`,
    `VIT ${otherVit} vs ${vehVit} (+${vitMod})`,
  ];
  if (vehRd > 0) {
    //detailParts.push(`Blindage RD ${vehRd}`);
  }

  rollDice({
    subtitle: `Collision — ${vehName}`,
    //subtitleRight: vehRd > 0 ? `RD ${vehRd}` : undefined,
    baseBonus: null,
    damage: totalDice > 0 ? `${totalDice}d6` : '0',
    specialText: detailParts.join(' | '),
    askModifier: false,
  });
});

on(clickedEvent(['veh-passagers-btn'], 'vehicules') as string, async (eventInfo) => {
  const { rowId } = rptParse(eventInfo.sourceAttribute);
  if (!rowId)
    return;

  const nomAttr = rptAttr('vehicules', 'veh-nom', rowId);
  const vitAttr = rptAttr('vehicules', 'veh-vit', rowId);
  const rdAttr = rptAttr('vehicules', 'veh-rd', rowId);

  const values = await getAttrsAsync([nomAttr, vitAttr, rdAttr]);
  const vehName = toStr(values[nomAttr], 'Véhicule');
  const vehVit = toInt(values[vitAttr], 1);
  const vehRd = toInt(values[rdAttr], 0);

  const safetyQuery = await askAsync("Ceinture, harnais, airbag... ?");
  if (!safetyQuery.selected) 
    return;

  const hasSafety = safetyQuery.selected === 2;
  const diceCount = Math.max(0, vehVit - (hasSafety ? 1 : 0));

  let damageFormula = '0';
  if (diceCount > 0) {
    damageFormula = vehRd > 0 ? `{${diceCount}d6 - ${vehRd}[RD], 0d0+0}kh1` : `${diceCount}d6`;
  }

  const detailParts = [`Base ${vehVit} (VIT)`];
  if (hasSafety) 
    detailParts.push('Sécurité (-1)');
  if (vehRd > 0) 
    detailParts.push(`Blindage (-${vehRd} RD)`);

  rollDice({
    subtitle: `Dégâts passagers — ${vehName}`,
    subtitleRight: vehRd > 0 ? `RD ${vehRd}` : undefined,
    baseBonus: null,
    damage: damageFormula,
    specialText: detailParts.join(' | '),
    askModifier: false,
  });
});
