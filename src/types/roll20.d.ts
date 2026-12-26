// src/types/roll20.d.ts
import type { COC2Attributes, COC2RepeatingSection } from './coc2e';

declare global {
  interface Roll20EventInfo {
    sourceAttribute: string;
    sourceType: 'player' | 'sheetworker';
    triggerName: string;
    previousValue?: string;
    newValue?: string;
  }

  interface Roll20RollResult {
    rollId: string;
    results: Record<string, {
      result: number;
      dice: number[];
      expression: string;
    }>;
  }

  function on(
    eventString: string,
    callback: (eventInfo: Roll20EventInfo) => void
  ): void;

  function getAttrs<K extends keyof COC2Attributes>(
    attributeNames: K[],
    callback: (values: Pick<COC2Attributes, K>) => void
  ): void;

  function getAttrs(
    attributeNames: string[],
    callback: (values: Record<string, string>) => void
  ): void;

  function setAttrs(
    attributes: Partial<COC2Attributes>,
    options?: { silent?: boolean },
    callback?: () => void
  ): void;
  
  function setAttrs(
    attributes: Record<string, string | number>,
    options?: { silent?: boolean },
    callback?: () => void
  ): void;

  function getSectionIDs(
    sectionName: COC2RepeatingSection,
    callback: (idArray: string[]) => void
  ): void;

  function removeRepeatingRow(rowId: string): void;

  function startRoll(
    rollString: string,
    callback: (results: Roll20RollResult) => void
  ): void;

  function startRoll(
    rollString: string
  ): Promise<Roll20RollResult>;

  function finishRoll(
    rollId: string,
    computedResults?: Record<string, string | number>
  ): void;

  function getActiveCharacterId(): string;
}
