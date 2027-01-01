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
  'traits',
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

export const CONDITIONS_SCORE_TO_MOD: Record<number, number> = {
  [-3]: -10,
  [-2]: -5,
  [-1]: -2,
  0: 0,
  1: 2,
  2: 5,
  3: 10,
};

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
  attrName: string;
  checkedValue: string;
  label: string;
  icon: string;
  penalties: Partial<Record<'init' | 'def' | 'atc' | 'atd', number>>;
  testPenalty?: number;
  description: string;
}

/** Les états préjudiciables de COC 2e */
export const ETATS_PREJUDICIABLES: readonly EtatPrejudiciableDef[] = [
  {
    key: 'aveugle',
    attrName: 'etat_aveugle',
    checkedValue: '1',
    label: 'Aveuglé',
    icon: 'visibility_off',
    penalties: { def: -5 },
    description:
      '-5 en DEF. -10 aux actions basées sur la vue (réduit à -5 sur un test de PER difficulté 15 réussi pour utiliser un autre sens).',
  },
  {
    key: 'ralenti',
    attrName: 'etat_ralenti',
    checkedValue: '1',
    label: 'Ralenti',
    icon: 'hourglass_bottom',
    penalties: { init: -5, def: -5, atc: -5, atd: -5 },
    description:
      '-5 en Init., en DEF et aux attaques. Mouvements limités à 5 m OU une seule action par round (attaque ou mouvement).',
  },
  {
    key: 'immobilise',
    attrName: 'etat_immobilise',
    checkedValue: '1',
    label: 'Immobilisé',
    icon: 'lock',
    penalties: { def: -5 },
    description:
      'Aucune action physique possible. Toute attaque au contact ou à bout portant contre le personnage est une réussite critique automatique. Sinon, -5 en DEF.',
  },
  {
    key: 'inconscient',
    attrName: 'etat_inconscient',
    checkedValue: '1',
    label: 'Inconscient',
    icon: 'bedtime',
    penalties: { def: -5 },
    description:
      'Aucune action possible. Toute attaque au contact ou à bout portant contre le personnage est une réussite critique automatique. Sinon, -5 en DEF.',
  },
  {
    key: 'surpris',
    attrName: 'etat_surpris',
    checkedValue: '1',
    label: 'Surpris',
    icon: 'priority_high',
    penalties: { def: -5 },
    description: 'Aucune action possible. -5 en DEF.',
  },
  {
    key: 'renverse',
    attrName: 'etat_renverse',
    checkedValue: '1',
    label: 'Renversé',
    icon: 'arrow_downward',
    penalties: { atc: -5, atd: -5, def: -5 },
    description:
      '-5 en attaque et en DEF. Nécessite une action d’attaque pour se relever.',
  },
  {
    key: 'essouffle',
    attrName: 'etat_essouffle',
    checkedValue: '1',
    label: 'Essoufflé',
    icon: 'air',
    penalties: { init: -2, def: -2 },
    description:
      'Déplacement limité à 5 m par action de mouvement. -2 en Init. et en DEF.',
  },
  {
    key: 'asphyxie',
    attrName: 'etat_asphyxie',
    checkedValue: '1',
    label: 'Asphyxié',
    icon: 'masks',
    penalties: { init: -5, def: -5, atc: -5, atd: -5 },
    testPenalty: -5,
    description:
      '1d4 DM par tour jusqu’à ce qu’il puisse de nouveau respirer. -5 en Init., en DEF et à toutes les actions.',
  },
  {
    key: 'fatigue',
    attrName: 'etat_fatigue',
    checkedValue: 'fatigue',
    label: 'Fatigué',
    icon: 'battery_3_bar',
    penalties: { atc: -2, atd: -2 },
    testPenalty: -2,
    description: '-2 à tous les tests tant que dure l’état.',
  },
  {
    key: 'epuise',
    attrName: 'etat_fatigue',
    checkedValue: 'epuise',
    label: 'Épuisé',
    icon: 'battery_alert',
    penalties: { atc: -5, atd: -5 },
    testPenalty: -5,
    description:
      '-5 à tous les tests tant que dure l’état. Le personnage est irascible. Il doit faire un test de VOL difficulté 15 chaque fois qu’il est contrarié. Un échec l’oblige à faire preuve d’agressivité verbale ou à fondre en larmes sans se soucier des conséquences que son manque de discrétion ou son état pourrait avoir.',
  },
] as const;

export type EtatPrejudiciableKey = (typeof ETATS_PREJUDICIABLES)[number]['key'];

export interface ManoeuvreCombatDef {
  key: string;
  label: string;
  weapons: string;
  attackPenalty: number;
  dealsDamage: boolean;
  critRangeBonus: number;
  description: string;
}

export const MANOEUVRES_COMBAT: readonly ManoeuvreCombatDef[] = [
  {
    key: 'none',
    label: 'Aucune manœuvre',
    weapons: '',
    attackPenalty: 0,
    dealsDamage: true,
    critRangeBonus: 0,
    description: '',
  },
  {
    key: 'aveugler',
    label: 'Aveugler',
    weapons: 'Mains nues',
    attackPenalty: -5,
    dealsDamage: false,
    critRangeBonus: 0,
    description:
      'Aveugle l’adversaire pendant 1 round (1d4+1 rounds sur une réussite critique).',
  },
  {
    key: 'cibler',
    label: 'Cibler',
    weapons: 'Mains nues, contact, distance',
    attackPenalty: -5,
    dealsDamage: false,
    critRangeBonus: 0,
    description:
      'Choisit la zone touchée : faire chuter (jambe), faire lâcher (bras).',
  },
  {
    key: 'cibler_prot',
    label: 'Cibler protection',
    weapons: 'Mains nues, contact, distance',
    attackPenalty: -5,
    dealsDamage: true,
    critRangeBonus: 0,
    description:
      'Choisit la zone touchée : ignorer la protection.',
  },
  {
    key: 'cibler_vital',
    label: 'Cibler point vital',
    weapons: 'Mains nues, contact, distance',
    attackPenalty: -5,
    dealsDamage: true,
    critRangeBonus: 2,
    description:
      'Choisit la zone touchée : organe vital (+2 à la plage critique, cumulable).',
  },
  {
    key: 'degainer',
    label: 'Dégainer / Changer d’arme / Se relever',
    weapons: 'Contact et distance',
    attackPenalty: -5,
    dealsDamage: false,
    critRangeBonus: 0,
    description:
      'Dégainer, changer d’arme ou se relever devient une action gratuite et permet d’attaquer dans la même action.',
  },
  {
    key: 'desarmer',
    label: 'Désarmement',
    weapons: 'Mains nues, contact contondantes',
    attackPenalty: -5,
    dealsDamage: false,
    critRangeBonus: 0,
    description:
      'Désarme l’adversaire (action de mouvement pour ramasser l’arme à 10 m). Critique : s’emparer de l’arme ou la projeter à 20 m.',
  },
  {
    key: 'feinter',
    label: 'Feinter',
    weapons: 'Toutes armes',
    attackPenalty: -5,
    dealsDamage: false,
    critRangeBonus: 0,
    description:
      'Confère un bonus de +5 à l’Initiative et au test d’attaque au round suivant.',
  },
  {
    key: 'double_attaque',
    label: 'Double attaque',
    weapons: 'Mains nues, contact, distance',
    attackPenalty: -5,
    dealsDamage: true,
    critRangeBonus: 0,
    description:
      'Effectue une seconde attaque durant le tour (-5 aux deux attaques). Incompatible avec les armes à rechargement après chaque tir.',
  },
  {
    key: 'renverser',
    label: 'Renverser / Projeter',
    weapons: 'Mains nues',
    attackPenalty: -5,
    dealsDamage: false,
    critRangeBonus: 0,
    description:
      'Fait tomber l’adversaire à ses pieds ou le projetter à (FOR + 3) m.',
  },
  {
    key: 'saisir',
    label: 'Saisir',
    weapons: 'Mains nues',
    attackPenalty: -5,
    dealsDamage: false,
    critRangeBonus: 0,
    description:
      'Immobilise l’adversaire. À son tour, il peut tenter de se dégager via un test opposé de FOR contre votre FOR ou AGI.',
  },
  {
    key: 'tir_auto_zone',
    label: 'Tir auto. sur plusieurs cibles',
    weapons: 'Armes à distance (auto)',
    attackPenalty: -5,
    dealsDamage: true,
    critRangeBonus: 0,
    description:
      'Arrose une zone de 5 m de large (toutes les cibles présentes, alliés inclus, subissent l’attaque). Vide le chargeur.',
  },
  {
    key: 'tir_auto_cible',
    label: 'Tir auto. sur une seule cible',
    weapons: 'Armes à distance (auto)',
    attackPenalty: -5,
    dealsDamage: true,
    critRangeBonus: 2,
    description:
      'Concentre le feu sur une cible : plage critique augmentée de +2 (cumulable). Vide le chargeur.',
  },
] as const;

export type ManoeuvreKey = (typeof MANOEUVRES_COMBAT)[number]['key'];

export const PNJ_HEALTH_TIERS = [
  { label: 'Indemne', malus: 0 },
  { label: 'Contusionné', malus: -1 },
  { label: 'Affaibli', malus: -3 },
  { label: 'Blessé', malus: -5 },
  { label: 'Mourant', malus: -10 },
] as const;

/** Notes de version synthétiques de la fiche COC 2e */

export const CHANGELOG = [
  {
    version: '1.0.0',
    date: '04/01/2027',
    changes: {
      all: [
        'Moteur de résolution des jets avec d20 ou 3d6.',
      ],
      pc: [
        'Création de la fiche Chroniques Oubliées Contemporain 2e édition.',
        'Gestion des caractéristiques (Base + Buff), valeurs de combat (Initiative, ATC, ATD, Défense) et échelle de santé (0-20) avec malus automatiques.',
        'Support des jets normaux, avec dé bonus ou dé malus et modificateur circonstanciel optionnel.',
        'Grille de 6 Voies, jets de capacités personnalisables et système de buffs dynamiques.',
        'Liste des équipements avec gestion des protections et des propriétés des objets.',
        'Liste des véhicules avec jets de manoeuvre et de collision.',
      ],
      npc: [
        'Création d’une fiche simplifiée.',
        'Caractéristiques avec jets, Initiative, Défense et Santé',
        'Jets d’attaques et de capacités simplifiés',
      ]
    }
  },
] as const;

export const CURRENT_SHEET_VERSION = CHANGELOG[0].version;
