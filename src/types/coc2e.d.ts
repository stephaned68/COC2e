// src/types/coc2.d.ts
import type {
  CaracteristiqueKey,
  TabKey,
  EtatSanteKey,
  VoieIndex,
  RangIndex,
} from '../data/coc2e';

export type Roll20Number = number | string;

// src/types/coc2e.d.ts (extrait des caractéristiques)
type COC2CaracAttributes = {
  [K in CaracteristiqueKey]: Roll20Number;
} & {
  [K in `${CaracteristiqueKey}_base`]: Roll20Number;
} & {
  [K in `${CaracteristiqueKey}_buff`]: Roll20Number;
};


/** Génération dynamique des clés des 9 Voies × 5 rangs */
type COC2VoiesAttributes = {
  [K in `voie_${VoieIndex}_nom`]: string;
} & {
  [K in `voie_${VoieIndex}_rang_${RangIndex}`]: '0' | '1';
} & {
  [K in `voie_${VoieIndex}_titre_${RangIndex}`]: string;
} & {
  [K in `voie_${VoieIndex}_desc_${RangIndex}`]: string;
};

export interface COC2StaticAttributes extends COC2CaracAttributes {
  tab: TabKey;
  mode_de: ModeDeValue;
  character_name: string;
  character_token: string;
  profil: string;
  
  init: Roll20Number;
  init_base: Roll20Number;
  init_buff: Roll20Number;

  atc: Roll20Number;
  atc_base: Roll20Number;
  atc_buff: Roll20Number;

  atd: Roll20Number;
  atd_base: Roll20Number;
  atd_buff: Roll20Number;

  def: Roll20Number;
  def_base: Roll20Number;
  def_buff: Roll20Number;

  blessures: Roll20Number;
  etat_sante: EtatSanteKey;
  malus_sante: Roll20Number;
  cg: Roll20Number;

  av_points_positifs: Roll20Number; // Somme des coûts > 0 (max 5)
  av_solde: Roll20Number;           // Somme algébrique totale (doit être = 0)
  av_equilibre: 'ok' | 'desequilibre' | 'depassement';

  bdm: Roll20Number;
}

// Structure d'une ligne de repeating_avantages
export interface COC2AvantageRow {
  av_nom: string;
  av_cout: Roll20Number; // -3 à +3 (non nul)
  av_effet: string;
}

// Structure d'une ligne de repeating_armes
export interface COC2ArmeRow {
  'arme-nom': string;
  'arme-type': 'none' | 'atc' | 'atd';
  'arme-atk-bonus': Roll20Number;
  'arme-crit': Roll20Number;
  'arme-dm': string;
  'arme-dm-bonus': Roll20Number;
  'arme-crit-bonus': Roll20Number;
  'arme-portee': string;
  'arme-special': string;
  'arme-options-open': '0' | '1';
}

export type COC2Attributes = COC2StaticAttributes & COC2VoiesAttributes;

export const REPEATING_SECTIONS = ['avantages', 'armes', 'equipement'] as const;

export type COC2RepeatingSection = (typeof REPEATING_SECTIONS)[number];
