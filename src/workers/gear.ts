// src/workers/equipment.ts

import {
  clickedEvent,
  getAttrsAsync,
  getRepeatingRowsAsync,
  inLineRolls,
  normalize,
  repeatEvents,
  rptAttr,
  rptParse,
  toBool,
  toInt,
  toStr,
} from './utils';

/**
 * Parses a multi-line "key: value" property string into a normalized dictionary.
 */
export function parseEquipmentProperties(rawProps: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!rawProps) return result;

  const lines = rawProps.split(/\r?\n/);
  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const key = normalize(line.slice(0, colonIdx), false);
    const val = line.slice(colonIdx + 1).trim();
    if (key !== '' && val !== '') {
      result[key] = val;
    }
  }
  return result;
}

/**
 * Ensures at most one armor/protection item (any item defining `rd:`) is worn at a time,
 * and updates `rd_totale` and `equipement_malus`.
 */
async function syncWornProtection(newlyWornRowId?: string): Promise<void> {
  const rows = await getRepeatingRowsAsync('equipement', ['eq-porte', 'eq-props']);
  const updates: Record<string, string | number> = {};

  // Check if the newly checked item is a protection (has `rd` property)
  let newlyWornIsProtection = false;
  if (newlyWornRowId) {
    const targetRow = rows.find((r) => r.rowId === newlyWornRowId);
    if (targetRow && toBool(targetRow['eq-porte'])) {
      const targetProps = parseEquipmentProperties(targetRow['eq-props']);
      newlyWornIsProtection = targetProps.rd !== undefined;
    }
  }

  let activeRd = 0;
  let activePenalty = 0;

  for (const row of rows) {
    if (!toBool(row['eq-porte'])) continue;

    const props = parseEquipmentProperties(row['eq-props']);
    const isProtection = props.rd !== undefined;

    if (isProtection) {
      // Uncheck any previously worn protection if a new one was just equipped
      if (newlyWornIsProtection && row.rowId !== newlyWornRowId) {
        updates[rptAttr('equipement', 'eq-porte', row.rowId)] = '0';
      } else {
        activeRd = toInt(props.rd, 0);
        activePenalty = props.malus ? toInt(props.malus, 0) : 0;
      }
    }
  }

  updates.rd_totale = activeRd;
  updates.equipement_malus = activePenalty;

  setAttrs(updates);
}

// Listen to worn toggle, properties edits, or row removal
on(repeatEvents('equipement', ['eq-porte', 'eq-props']), (eventInfo) => {
  const { rowId, attribute } = rptParse(eventInfo.sourceAttribute);
  const newlyCheckedId =
    attribute === 'eq-porte' && eventInfo.newValue === '1' ? rowId : undefined;

  void syncWornProtection(newlyCheckedId);
});

on('sheet:opened', () => {
  void syncWornProtection();
});

// Toggle details row (description + properties)
on(clickedEvent(['eq-toggle-btn'], 'equipement') as string, async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId) return;

  const toggleAttr = rptAttr(section, 'eq-options-open', rowId);
  const values = await getAttrsAsync([toggleAttr]);
  const isOpen = toBool(values[toggleAttr]);

  setAttrs({
    [toggleAttr]: isOpen ? '0' : '1',
  });
});

// Display item details in chat
on(clickedEvent(['eq-chat-btn'], 'equipement') as string, async (eventInfo) => {
  const { section, rowId } = rptParse(eventInfo.sourceAttribute);
  if (!section || !rowId) return;

  const qtyAttr = rptAttr(section, 'eq-qte', rowId);
  const nameAttr = rptAttr(section, 'eq-nom', rowId);
  const descAttr = rptAttr(section, 'eq-desc', rowId);
  const propsAttr = rptAttr(section, 'eq-props', rowId);

  const values = await getAttrsAsync(['character_name', qtyAttr, nameAttr, descAttr, propsAttr]);
  const charName = toStr(values.character_name, 'Personnage');
  const qty = toInt(values[qtyAttr], 1);
  const itemName = toStr(values[nameAttr], 'Équipement');
  const desc = toStr(values[descAttr]).trim();
  const props = toStr(values[propsAttr]).trim();

  const subtitle = qty > 1 ? `${itemName} (×${qty})` : itemName;
  const descParts: string[] = [];
  if (desc !== '')
    descParts.push(desc);
  if (props !== '')
    descParts.push(props.replace(/\r?\n/g, ' | '));

  const blocks: string[] = [
    `&{template:coc2}`,
    `{{title=${charName}}}`,
    `{{subtitle=${subtitle}}}`,
  ];

  if (descParts.length > 0) {
    blocks.push(`{{desc=${ inLineRolls(descParts.join('\n'))} }}`);
  }

  startRoll(blocks.join(' '), (roll) => finishRoll(roll.rollId));
});
