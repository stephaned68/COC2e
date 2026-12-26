// src/data/coc2e.ts

/** 1. Les 7 caractéristiques de COC 2e */
export const CARACTERISTIQUES = [
  { key: 'agi', abbr: 'AGI', name: 'Agilité' },
  { key: 'con', abbr: 'CON', name: 'Constitution' },
  { key: 'for', abbr: 'FOR', name: 'Force' },
  { key: 'per', abbr: 'PER', name: 'Perception' },
  { key: 'cha', abbr: 'CHA', name: 'Charisme' },
  { key: 'int', abbr: 'INT', name: 'Intelligence' },
  { key: 'vol', abbr: 'VOL', name: 'Volonté' },
] as const;

// Type inféré automatiquement : 'agi' | 'con' | 'for' | 'per' | 'cha' | 'int' | 'vol'
export type CaracteristiqueKey = (typeof CARACTERISTIQUES)[number]['key'];

/** 2. Les onglets de la fiche */
export const TABS = [
  { key: 'caracteristiques', label: 'Caractéristiques', icon: '' },
  { key: 'capacites', label: 'Capacités', icon: '' },
  { key: 'equipement', label: 'Équipement', icon: '' },
  { key: 'parametres', label: 'Paramètres', icon: 'settings' },
] as const;

// Type inféré automatiquement : 'caracteristiques' | 'capacites' | 'equipement' | 'parametres'
export type TabKey = (typeof TABS)[number]['key'];

/** 3. Les paliers de l'échelle de santé */
/** Paliers de l'échelle de santé COC 2e (0 à 20) */
export const PALIERS_SANTE = [
  { key: 'indemne', threshold: 0, label: 'Indemne (0–4)', malus: 0 },
  { key: 'contusionne', threshold: 5, label: 'Contusionné (5–9)', malus: -1 },
  { key: 'affaibli', threshold: 10, label: 'Affaibli (10–14)', malus: -3 },
  { key: 'blesse', threshold: 15, label: 'Blessé (15–19)', malus: -5 },
  { key: 'mourant', threshold: 20, label: 'Mourant (20)', malus: -10 },
] as const;

export type EtatSanteKey = (typeof PALIERS_SANTE)[number]['key'];

/** Les 4 caractéristiques physiques affectées par les malus de blessure */
export const CARACS_PHYSIQUES: readonly CaracteristiqueKey[] = ['for', 'agi', 'con', 'per'];

/** 5. Constantes de structure (Voies, Rangs, Sections répétables) */
export const VOIES_INDICES = [1, 2, 3, 4, 5, 6] as const;
export const RANGS_INDICES = [1, 2, 3, 4, 5] as const;
export const REPEATING_SECTIONS = [
  'avantages',
  'armes',
  'rolls',
  'buffs',
  'equipement',
  'vehicules'
] as const;

export type VoieIndex = (typeof VOIES_INDICES)[number];
export type RangIndex = (typeof RANGS_INDICES)[number];
export type COC2RepeatingSection = (typeof REPEATING_SECTIONS)[number];

/** Modes de jet COC 2e (Dé malus / Normal / Dé bonus) */
export const MODES_DE = [
  { value: '2d20kl1', label: 'Dé malus' },
  { value: '1d20', label: 'Normal' },
  { value: '2d20kh1', label: 'Dé bonus' },
] as const;

export type ModeDeValue = (typeof MODES_DE)[number]['value'];

/** Cibles autorisées pour les buffs temporaires */
export const BUFF_TARGETS = [
  { key: 'for', label: 'Force (FOR)' },
  { key: 'agi', label: 'Agilité (AGI)' },
  { key: 'con', label: 'Constitution (CON)' },
  { key: 'per', label: 'Perception (PER)' },
  { key: 'int', label: 'Intelligence (INT)' },
  { key: 'vol', label: 'Volonté (VOL)' },
  { key: 'cha', label: 'Charisme (CHA)' },
  { key: 'init', label: 'Initiative' },
  { key: 'atc', label: 'ATC (Contact)' },
  { key: 'atd', label: 'ATD (Distance)' },
  { key: 'def', label: 'Défense (DEF)' },
] as const;

export type BuffTargetKey = (typeof BUFF_TARGETS)[number]['key'];

export interface EtatPrejudiciableDef {
  key: string;
  label: string;
  icon: string;
  penalties: Partial<Record<BuffTargetKey, number>>;
  description: string;
}

/** Les 6 états préjudiciables de COC 2e */
export const ETATS_PREJUDICIABLES: readonly EtatPrejudiciableDef[] = [
  {
    key: 'aveugle',
    label: 'Aveuglé',
    icon: 'visibility_off',
    penalties: { def: -5 },
    description:
      '-5 en DEF. -10 aux actions basées sur la vue (réduit à -5 sur un test de PER difficulté 15 réussi pour utiliser un autre sens).',
  },
  {
    key: 'ralenti',
    label: 'Ralenti',
    icon: 'hourglass_bottom',
    penalties: { init: -5, def: -5, atc: -5, atd: -5 },
    description:
      '-5 en Init., en DEF et aux attaques. Mouvements limités à 5 m OU une seule action par round (attaque ou mouvement).',
  },
  {
    key: 'immobilise',
    label: 'Immobilisé',
    icon: 'lock',
    penalties: { def: -5 },
    description:
      'Aucune action physique possible. Toute attaque au contact ou à bout portant contre le personnage est une réussite critique automatique. Sinon, -5 en DEF.',
  },
  {
    key: 'inconscient',
    label: 'Inconscient',
    icon: 'bedtime',
    penalties: { def: -5 },
    description:
      'Aucune action possible. Toute attaque au contact ou à bout portant contre le personnage est une réussite critique automatique. Sinon, -5 en DEF.',
  },
  {
    key: 'surpris',
    label: 'Surpris',
    icon: 'priority_high',
    penalties: { def: -5 },
    description: 'Aucune action possible. -5 en DEF.',
  },
  {
    key: 'renverse',
    label: 'Renversé',
    icon: 'person_off',
    penalties: { atc: -5, atd: -5, def: -5 },
    description:
      '-5 en attaque et en DEF. Nécessite une action d’attaque pour se relever.',
  },
] as const;

export type EtatPrejudiciableKey = (typeof ETATS_PREJUDICIABLES)[number]['key'];

/** Notes de version synthétiques de la fiche COC 2e */

export const CHANGELOG = [
  {
    version: '1.0.0',
    date: 'Décembre 2026',
    changes: [
      'Création de la fiche Chroniques Oubliées Contemporain 2e édition.',
      'Gestion des caractéristiques (Base + Buff), valeurs de combat (Initiative, ATC, ATD, Défense) et échelle de santé (0–20) avec malus automatiques.',
      'Support des jets normaux, avec dé bonus (2d20kh1) ou dé malus (2d20kl1) et modificateur circonstanciel optionnel.',
      'Grille de 6 Voies, jets de capacités personnalisables et système de buffs dynamiques.',
    ],
  },
] as const;

export const CURRENT_SHEET_VERSION = CHANGELOG[0].version;
