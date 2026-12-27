// src/workers/utils/text.ts

import { toStr } from "./cast";

export function capitalize(txt: string, forceLower: boolean = true): string {
  if (txt && txt !== '')
    return txt.charAt(0).toUpperCase() + (forceLower ? txt.substring(1).toLowerCase() : txt.substring(1));
  return txt;
}

export function capitalizeAll(txt: string): string {
  if (txt && txt !== '')
    if (txt.includes(' ')) 
      return txt.split(' ').map(word => capitalize(word)).join(' ');
  return txt;
}

export function toKebabCase(str: string): string {
  return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

export function stripNonPrintable(txt: string, stripSurrogatesAndFormats: boolean): string {
    // strip control chars. optionally, keep surrogates and formats
    if(stripSurrogatesAndFormats) {
      txt = txt.replace(/\p{C}/gu, '');
    } else {
      txt = txt.replace(/\p{Cc}/gu, '');
      txt = txt.replace(/\p{Co}/gu, '');
      txt = txt.replace(/\p{Cn}/gu, '');
    }

    // normalize newline
    txt = txt.replace(/\n\r/g, '\n');
    txt = txt.replace(/\p{Zl}/gu, '\n');
    txt = txt.replace(/\p{Zp}/gu, '\n');

    // normalize space
    txt = txt.replace(/\p{Zs}/gu, ' ');

    return txt;
}

export function singleSpace(str: string): string {
  return str.replace(/\s\s+/g, ' ');
}

export function splitOnSpace(str: string): string[] {
  return singleSpace(str).split(' ');
}

export function normalize(txt: string, clearTags: boolean = true): string {
  txt = toStr(txt).toLowerCase();
  txt = singleSpace(txt);
  txt = txt.replace(/[àâä]/g,   'a');
  txt = txt.replace(/[éèêë]/g,  'e');
  txt = txt.replace(/[îï]/g,    'i');
  txt = txt.replace(/[ôö]/g,    'o');
  txt = txt.replace(/[ùûü]/g,   'u');
  txt = txt.replace(/ÿ/g,       'y');
  txt = txt.replace(/ç/g,       'c');
  txt = txt.replace(/œ/g,       'oe');
  txt = txt.replace(/æ/g,       'ae');
  txt = txt.replace(/’/g,       "'");
  if (clearTags) {
    txt = txt.replace(/\(g\)/,  '');
    txt = txt.replace(/\(m\)/,  '');
    txt = txt.replace(/\(a\)/,  '');
    txt = txt.replace(/\(l\)/,  '');
    txt = txt.replace(/\(e\)/,  '');
    txt = txt.replace(/\*/,     '');
  }
  return txt.trim();
}

export function contains(searchIn: string, searchFor: string): boolean {
  return normalize(searchIn).includes(normalize(searchFor));
}

export function inLineRolls(txt: string): string {
  const matched = txt.match(/(\d+[dD]\d+[ ]*[+-][ ]*\d)/);
  if (matched) {
    const [ diceExpr ] = matched.slice(1);
    txt = txt.replace(diceExpr, `[[${diceExpr.trim()}]]`);
  }
  return txt;
}