// src/workers/index.ts

import { 
  CARACTERISTIQUES,
  CARACS_PHYSIQUES,
  TABS
} from '../data/coc2e';

import {
  askAsync,
  clickedEvent,
  getAttrsAsync,
  getRepeatingRowsAsync,
  rptAttr,
  sendChatCmd,
  toBool,
  toInt,
  toStr,
} from './utils';

import { rollDice } from './rolls';

import './actbtns';
import './conditions';
import './stats';
import './combat';
import './health';
import './traits';
import './abilities';
import './buffs';
import './gear';
import './vehicles';
import './import'
import './settings';
import './npc';

/* ==========================================================================
   OUVERTURE DE LA FICHE
   ========================================================================== */
on('sheet:opened', function() {
  getAttrs([ 'character_token' ], function(values) {
    const url = toStr(values.character_token);
    if (url !== "") {
      const [ token_url ] = url.split("?");
      if (token_url)
        setAttrs({ token_url });
    }
  });
});

/* ==========================================================================
   GESTION DES ONGLETS
   ========================================================================== */
TABS.forEach(({ key }) => {
  on(`clicked:tab_${key}`, () => {
    setAttrs({ tab: key });
  });
});

on('change:pnj', async () => {
  const attrs = await getAttrsAsync(['pnj', 'tab']);
  if (toBool(attrs.pnj) && (attrs.tab === 'capacites' || attrs.tab === 'equipement')) {
    setAttrs({ tab: 'caracteristiques' });
  }
});

/* ==========================================================================
   JETS DE CARACTÉRISTIQUES (AVEC MODE DE DÉ & ÉCHELLE DE SANTÉ)
   ========================================================================== */
CARACTERISTIQUES.forEach(({ key, abbr, name }) => {
  on(clickedEvent([`roll_${key}`]) as string, async () => {
    const [charValues, rollRows] = await Promise.all([
      getAttrsAsync(['character_name', key]),
      getRepeatingRowsAsync('rolls', ['roll-nom', 'roll-carac']),
    ]);

    const charName = toStr(charValues.character_name, 'Personnage');
    const caracScore = toInt(charValues[key], 0);
    const isPhysical = CARACS_PHYSIQUES.includes(key);

    // Filter custom ability rolls linked to this characteristic
    const matchingRolls = rollRows.filter((row) => row['roll-carac'] === key);

    const runRawCharacteristicRoll = () => {
      rollDice({
        subtitle: `Test de ${name}`,
        baseBonus: caracScore,
        bonusLabel: name,
        applyHealthPenalty: isPhysical,
      });
    };

    // If no custom roll uses this characteristic, roll directly
    if (matchingRolls.length === 0) {
      runRawCharacteristicRoll();
      return;
    }

    // Build Roll Query choices: 1 = Raw characteristic roll, 2..N = Linked ability rolls
    const choiceLabels = matchingRolls.map((row, idx) =>
      toStr(row['roll-nom'], `Capacité ${idx + 1}`).replace(/[|,{}]/g, '')
    );

    const { selected } = await askAsync([
      `Jet de ${name}`,
      `Test ${abbr}`,
      ...choiceLabels,
    ]);

    if (selected === 1) {
      runRawCharacteristicRoll();
    } else if (selected >= 2) {
      const chosenRow = matchingRolls[selected - 2];
      if (chosenRow) {
        const abilityCmd = `%{${charName}|${rptAttr('rolls', 'roll-btn', chosenRow.rowId)}}`;
        sendChatCmd(abilityCmd);
      }
    }
  });

  on(clickedEvent([`pnj_roll_${key}`]) as string, async () => {
    const attrs = await getAttrsAsync([key, 'malus_sante']);
    const caracScore = toInt(attrs[key], 0);
    const isPhysical = CARACS_PHYSIQUES.includes(key);

    rollDice({
      subtitle: `Test de ${name}`,
      baseBonus: caracScore,
      bonusLabel: name,
      applyHealthPenalty: isPhysical,
    });
  });
});
