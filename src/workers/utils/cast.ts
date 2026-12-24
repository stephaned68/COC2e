// src/workers/utils/cast.ts

export function toInt(val: string | number | undefined, fallback = 0): number {
  const parsed = parseInt(String(val ?? ''), 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function toNum(val: string | number | undefined, fallback = 0): number {
  const parsed = parseFloat(String(val ?? ''));
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function toBool(val: string | number | undefined): boolean {
  return toInt(val) === 1;
}

export function toStr(val: string | undefined | null, fallback = ''): string {
  return val || fallback;
}
