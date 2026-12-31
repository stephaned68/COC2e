// src/types/coc2.d.ts

import type {
  CaracteristiqueKey,
  TabKey,
  EtatSanteKey,
  EtatPrejudiciableKey,
  ModeDeValue,
  VoieIndex,
  RangIndex,
  BuffTargetKey,
} from '../data/coc2e';

export type Roll20Number = number | string;

// src/types/coc2e.d.ts (extrait des caractéristiques)
type COC2CaracAttributes = {
  [K in CaracteristiqueKey]: Roll20Number;
} & {
  [K in `${CaracteristiqueKey}_base`]: Roll20Number;
} & {
  [K in `${CaracteristiqueKey}_buff`]: Roll20Number;
} & {
  [K in `${CaracteristiqueKey}_action`]: string;
};

interface COC2ConditionsAttributes {
  etat_aveugle: '0' | '1';
  etat_ralenti: '0' | '1';
  etat_immobilise: '0' | '1';
  etat_inconscient: '0' | '1';
  etat_surpris: '0' | '1';
  etat_renverse: '0' | '1';
  etat_essouffle: '0' | '1';
  etat_asphyxie: '0' | '1';
  etat_fatigue: '0' | 'fatigue' | 'epuise';
}

/** Génération dynamique des clés des 6 Voies × 5 rangs */
type COC2VoiesAttributes = {
  [K in `voie_${VoieIndex}_nom`]: string;
} & {
  [K in `rang_voie_${VoieIndex}`]: number;
} & {
  [K in `voie_${VoieIndex}_rang_${RangIndex}`]: '0' | '1';
} & {
  [K in `voie_${VoieIndex}_titre_${RangIndex}`]: string;
} & {
  [K in `voie_${VoieIndex}_desc_${RangIndex}`]: string;
};

type COC2RollVoieFlags = {
  [K in `roll-voie-${VoieIndex}`]: '0' | '1';
};

type COC2BuffListAttributes = {
  [K in `${BuffTargetKey}_buff_list`]: string;
};

export interface COC2StaticAttributes extends COC2CaracAttributes {
  tab: TabKey;
  mode_de: ModeDeValue;
  demander_mod: '0' | '1';
  character_name: string;
  character_token: string;
  age: string;
  genre: string;
  taille: string;
  poids: string;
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
  
  malus_etats_tests: Roll20Number;

  manoeuvre_active: ManoeuvreKey;
  manoeuvre_desc: string;

  traits_points_positifs: Roll20Number; // Somme des coûts > 0 (max 5)
  traits_solde: Roll20Number;           // Somme algébrique totale (doit être = 0)
  traits_equilibre: 'ok' | 'desequilibre' | 'depassement';

  mod_conditions_att: Roll20Number;
  mod_conditions_man: Roll20Number;
  mod_conditions_man_defav: Roll20Number;

  bdm: Roll20Number;
  
  cap_subtab: 'rolls' | 'buffs' | 'import';
  import_voie_cible: VoieIndex;
  import_voie_texte: string;
  import_voie_statut: string;
  
  rd_totale: Roll20Number;
  equipement_malus: Roll20Number;
  
  param_subtab: 'parametres' | 'univers' | 'version';
  prm_3d6: Roll20Number;
  prm_whisper_mode: '' | '/w gm ';
  prm_reset_mode_de: '0' | '1';
  prm_echelle_nom: string; // Ex: "du Héros", "du Blues"...
  echelle_evolution: Roll20Number; // 0 à 20
  prm_reset_manoeuvre: '0' | '1';
  prm_dm_explosifs: '0' | '1';

  version: string;
  version_fiche: string;
}

// Structure d'une ligne de repeating_traits
export interface COC2TraitRow {
  'trait-nom': string;
  'trait-cout': Roll20Number; // -3 à +3 (non nul)
  'trait-effet': string;
  'trait-stats': string;
}

// Structure d'une ligne de repeating_armes
export interface COC2ArmeRow {
  'arme-action': string;
  'arme-nom': string;
  'arme-type': 'none' | 'atc' | 'atd';
  'arme-mode': ModeDeValue | '0' | '';
  'arme-atk-bonus': Roll20Number;
  'arme-crit': Roll20Number;
  'arme-dm': string;
  'arme-dm-bonus': Roll20Number;
  'arme-crit-bonus': Roll20Number;
  'arme-portee': string;
  'arme-special': string;
  'arme-options-open': '0' | '1';
}

export interface COC2RollRow extends COC2RollVoieFlags {
  'roll-action': string;
  'roll-nom': string;
  'roll-carac': CaracteristiqueKey | 'none';
  'roll-mode': ModeDeValue | '0' | '';
  'roll-bonus': Roll20Number;
  'roll-desc': string;
  'roll-options-open': '0' | '1';
}

export interface COC2BuffRow {
  'buff-actif': '0' | '1';
  'buff-nom': string;
  'buff-cible': BuffTargetKey;
  'buff-valeur': string; // ex: "+2", "-1", "[cha]", "[rang_voie_2]"
}

export interface COC2EquipementRow {
  'eq-qte': Roll20Number;
  'eq-nom': string;
  'eq-porte': '0' | '1';
  'eq-desc': string;
  'eq-props': string;
  'eq-options-open': '0' | '1';
}

export interface COC2VehiculeRow {
  'veh-nom': string;
  'veh-desc': string;
  'veh-tai': string;
  'veh-vit': string;
  'veh-str': string;
  'veh-strmax': string;
  'veh-rd': string;
  'veh-stat': 'agi' | 'for';
  'veh-mode': string;
  'veh-voie': string;
}

export interface COC2NpcAttributes {
  pnj: '0' | '1';
  pnj_subtab: 'attaques' | 'capacites';
  tai: Roll20Number;
  sante_etat_label: string;
  prm_pnj_crit: '0' | '1';
}

export interface COC2NpcAttackRow {
  'pnjarme-nom': string;
  'pnjarme-att': Roll20Number;
  'pnjarme-dm': string;
  'pnjarme-critdm': Roll20Number;
  'pnjarme-special': string;
}

export interface COC2NpcRollRow {
  'pnjroll-nom': string;
  'pnjroll-special': string;
}

export type COC2Attributes = COC2StaticAttributes &
  COC2VoiesAttributes &
  COC2BuffListAttributes &
  COC2ConditionsAttributes &
  COC2NpcAttributes;

export const REPEATING_SECTIONS = [
  'traits',
  'armes',
  'rolls',
  'buffs',
  'equipement',
  'vehicules'
] as const;

export type COC2RepeatingSection = (typeof REPEATING_SECTIONS)[number];
