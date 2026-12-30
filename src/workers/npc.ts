// src/workers/npc.ts

import { rollDice } from "./rolls";
import {
  clickedEvent,
  getAttrsAsync,
  inLineRolls,
  rptAttr,
  rptParse,
  toInt,
  toStr
} from "./utils";

on(clickedEvent(['pnj_subtab_attaques', 'pnj_subtab_capacites']) as string, (eventInfo) => {
  const target = eventInfo.triggerName.replace('clicked:pnj_subtab_', '');
  setAttrs({ pnj_subtab: target });
});

on(clickedEvent(['pnjarme-btn'], 'pnjarmes') as string, async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.triggerName);
  if (!section || !rowId)
    return;

  const attrNom = rptAttr(section, 'pnjarme-nom', rowId);
  const attrAtt = rptAttr(section, 'pnjarme-att', rowId);
  const attrDm = rptAttr(section, 'pnjarme-dm', rowId);
  const attrCritDm = rptAttr(section, 'pnjarme-critdm', rowId);
  const attrSpecial = rptAttr(section, 'pnjarme-special', rowId);

  const attrs = await getAttrsAsync([
    attrNom,
    attrAtt,
    attrDm,
    attrCritDm,
    attrSpecial,
  ]);

  const weaponName = toStr(attrs[attrNom]).trim() || 'Attaque';
  const attackBonus = toInt(attrs[attrAtt]);
  const damageExpr = toStr(attrs[attrDm]).trim();
  const critDamageBonus = toInt(attrs[attrCritDm]);
  const specialText = toStr(attrs[attrSpecial]).trim();

  rollDice({
    subtitle: weaponName,
    baseBonus: attackBonus,
    bonusLabel: 'Attaque',
    applyHealthPenalty: true,
    damage: damageExpr || undefined,
    critDamageBonus: critDamageBonus > 0 ? critDamageBonus : undefined,
    specialText: specialText !== "" ? inLineRolls(specialText) : undefined,
  });
});

on(clickedEvent(['pnjroll-btn'], 'pnjrolls') as string, async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.triggerName);
  if (!section || !rowId)
    return;

  const attrNom = rptAttr(section, 'pnjroll-nom', rowId);
  const attrSpecial = rptAttr(section, 'pnjroll-special', rowId);

  const attrs = await getAttrsAsync([attrNom, attrSpecial]);

  const abilityName = toStr(attrs[attrNom]).trim() || 'Capacité spéciale';
  const specialText = toStr(attrs[attrSpecial]).trim();

  rollDice({
    subtitle: abilityName,
    baseBonus: null,
    applyHealthPenalty: false,
    applyConditionPenalty: false,
    specialText: specialText ? inLineRolls(specialText) : undefined,
  });
});