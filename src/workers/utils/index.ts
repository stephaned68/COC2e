// src/workers/utils/index.ts

export type GenericCallback<
  TArgs extends unknown[] = unknown[],
  TReturn = unknown
> = (...args: TArgs) => TReturn;

export * from './async';
export * from './cast';
export * from './chat';
export * from './events'
export * from './repeat';
export * from './text';