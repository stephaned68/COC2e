// src/workers/utils.ts
import type { COC2Attributes, COC2RepeatingSection } from '../types/coc2e';

function restoreCharId(targetId: string): string {
  const previousId = getActiveCharacterId();
  const payload = { id: '0', type: 'setActiveCharacter', data: targetId };
  if (typeof self.dispatchEvent === 'function') {
    const evt = new CustomEvent('message');
    (evt as unknown as { data: unknown }).data = payload;
    self.dispatchEvent(evt);
  } else if (typeof self.onmessage === 'function') {
    self.onmessage({ data: payload } as MessageEvent);
  }
  return previousId;
}

export function getAttrsAsync<K extends keyof COC2Attributes>(
  keys: K[]
): Promise<Pick<COC2Attributes, K>>;
export function getAttrsAsync(keys: string[]): Promise<Record<string, string>>;
export function getAttrsAsync(keys: string[]): Promise<Record<string, string>> {
  const charId = getActiveCharacterId();
  let priorId = '';
  return new Promise<Record<string, string>>((resolve, reject) => {
    priorId = restoreCharId(charId);
    try {
      getAttrs(keys, resolve);
    } catch (err) {
      reject(err);
    }
  }).finally(() => restoreCharId(priorId));
}

/**
 * Promisified getSectionIDs with activeCharacterId preservation.
 */
export function getSectionIDsAsync(
  sectionName: COC2RepeatingSection
): Promise<string[]> {
  const charId = getActiveCharacterId();
  let priorId = '';

  return new Promise<string[]>((resolve, reject) => {
    priorId = restoreCharId(charId);
    try {
      getSectionIDs(sectionName, (idArray) => {
        resolve(idArray);
      });
    } catch (err) {
      reject(err);
    }
  }).finally(() => {
    restoreCharId(priorId);
  });
}

/**
 * Safely parses a Roll20 attribute value (string | number | undefined) into an integer.
 */
export function toInt(val: string | number | undefined, fallback = 0): number {
  const parsed = parseInt(String(val ?? ''), 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

/**
 * Safely parses a Roll20 attribute value (string | number | undefined) into a float.
 */
export function toNum(val: string | number | undefined, fallback = 0): number {
  const parsed = parseFloat(String(val ?? ''));
  return Number.isNaN(parsed) ? fallback : parsed;
}

/**
 * Safely parses a Roll20 attribute value (string | number | undefined) into a boolean.
 */
export function toBool(val: string | number | undefined, fallback = false): boolean {
  return (toInt(val) === 1);
}

/**
 * Safely parses a Roll20 attribute value (string | undefined | null) into a string or empty.
 */
export function toStr(val: string | undefined | null, fallback = ""): string {
  return val || fallback;
}

/**
 * Build a repeating item field name
 * @param section - name of repeating section
 * @param name - attribute name
 * @param [rowId=""] - repeating item row id
 * @returns {string}
 */
export function rptAttr(section: string, name: string, rowId = ""): string {
  const repeat = [ "repeating", toStr(section), toStr(name) ];
    if (toStr(rowId) !== "")
      repeat.splice(2, 0, rowId);
    if (!name)
      repeat.pop();
    return repeat.join("_");
}

export interface ParsedRepeatingAttribute {
  section: COC2RepeatingSection | '';
  rowId: string;
  attribute: string;
}

/**
 * Return repeating attribute information
 * @param {string} fullRepeating - fully qualified repeating attribute name
 * @returns {ParsedRepeatingAttribute}
 */ 
export function rptParse(fullRepeating: string) : ParsedRepeatingAttribute {
  let section = '';
  let rowId = '';
  let attribute = '';

  if (toStr(fullRepeating) !== '') {
    [section, rowId, attribute] = fullRepeating
      .split('_')
      .slice(1)
      .map((v) => toStr(v));
  }

  return {
    section: section as COC2RepeatingSection | '',
    rowId,
    attribute,
  };
}

/**
 * Fetches all row IDs and requested field values for a repeating section.
 */
export async function getRepeatingRowsAsync<T extends string>(
  sectionName: COC2RepeatingSection,
  fieldNames: T[]
): Promise<Array<{ rowId: string } & Record<T, string>>> {
  const rowIds = await getSectionIDsAsync(sectionName);
  if (rowIds.length === 0) return [];

  const allAttrs = rowIds.flatMap((id) =>
    fieldNames.map((field) => rptAttr(sectionName, field, id))
  );

  const values = await getAttrsAsync(allAttrs);

  return rowIds.map((rowId) => {
    const fieldsData = {} as Record<T, string>;
    fieldNames.forEach((field) => {
      fieldsData[field] = values[rptAttr(sectionName, field, rowId)] ?? '';
    });
    return { rowId, ...fieldsData };
  });
}
