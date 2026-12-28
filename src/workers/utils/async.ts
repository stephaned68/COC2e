// src/workers/utils/async.ts

import type { COC2Attributes } from '../../types/coc2e';
import type { COC2RepeatingSection } from '../../data/coc2e';
import { rptAttr, type RepeatingRow } from './repeat';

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

export function getSectionIDsAsync(
  sectionName: COC2RepeatingSection
): Promise<string[]> {
  const charId = getActiveCharacterId();
  let priorId = '';

  return new Promise<string[]>((resolve, reject) => {
    priorId = restoreCharId(charId);
    try {
      getSectionIDs(sectionName, resolve);
    } catch (err) {
      reject(err);
    }
  }).finally(() => restoreCharId(priorId));
}

export async function getSectionIDsOrderedAsync(
  sectionName: COC2RepeatingSection
): Promise<string[]> {
  const fullSectionName = sectionName.startsWith('repeating_')
  ? sectionName
  : `repeating_${sectionName}`;
  const values = await getAttrsAsync([`_reporder_${fullSectionName}`]);
  const idArray = await getSectionIDsAsync(
    fullSectionName.replace(/^repeating_/, '') as COC2RepeatingSection
  );
  const reporderArray = values[`_reporder_${fullSectionName}`]
  ? values[`_reporder_${fullSectionName}`].toLowerCase().split(',')
  : [];
  return [...new Set(reporderArray.filter(x => idArray.includes(x)).concat(idArray))];
}

export async function getRepeatingRowsAsync<T extends string>(
  sectionName: COC2RepeatingSection,
  fieldNames: T[]
): Promise<RepeatingRow<T>[]> {
  const rowIds = await getSectionIDsAsync(sectionName);
  if (rowIds.length === 0) return [];

  const allAttrs = rowIds.flatMap((id) =>
    fieldNames.map((field) => rptAttr(sectionName, field, id))
  );

  const values = await getAttrsAsync(allAttrs);

  return rowIds.map((rowId) => {
    const fieldsData = {} as Record<Exclude<T, 'rowId'>, string>;
    fieldNames.forEach((field) => {
      const key = field as Exclude<T, 'rowId'>;
      fieldsData[key] = values[rptAttr(sectionName, field, rowId)] ?? '';
    });
    return { rowId, ...fieldsData };
  });
}
