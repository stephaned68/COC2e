// src/workers/utils/repeat.ts

import type { GenericCallback } from '.';
import type { COC2RepeatingSection } from '../../data/coc2e';
import { getAttrsAsync, getSectionIDsAsync } from './async';
import { toStr } from './cast';

export interface ParsedRepeatingAttribute {
  section: COC2RepeatingSection | '';
  rowId: string;
  attribute: string;
}

export type RepeatingRow<T extends string> = {
  rowId: string;
} & Record<Exclude<T, 'rowId'>, string>;

export function rptAttr(section: string, name: string, rowId = ''): string {
  const repeat = ['repeating', toStr(section), toStr(name)];
  if (toStr(rowId) !== '') {
    repeat.splice(2, 0, rowId);
  }
  if (!name) {
    repeat.pop();
  }
  return repeat.join('_');
}

export function rptParse(fullRepeating: string): ParsedRepeatingAttribute {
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

//type GenericCallback = <T>(item: T) => T;

export function getSectionIDsOrdered(sectionName: COC2RepeatingSection, callback: GenericCallback) {
  getAttrs([`_reporder_${sectionName}`], function (v) {
    getSectionIDs(sectionName, function (idArray) {
      let reporderArray = v[`_reporder_${sectionName}`]
      ? v[`_reporder_${sectionName}`].toLowerCase().split(',')
      : [],
      ids = [...new Set(reporderArray.filter(x => idArray.includes(x)).concat(idArray))];
      callback(ids);
    });
  });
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
