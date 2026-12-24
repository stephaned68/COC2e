// src/workers/index.ts

// Données et constantes typées
import { 
  CARACTERISTIQUES,
  CARACS_PHYSIQUES,
  TABS
} from '../data/coc2e';

// Utilitaires (conversions + wrappers async Roll20)
import { toInt, toStr } from './utils';

// Moteur de jets factorisé
import { rollDice } from './rolls';

// Modules contenant leurs propres écouteurs on(...)
import './stats';
import './combat';
import './health';
import './traits';
import './abilities';
import './buffs';
import './settings';

/* ==========================================================================
   OUVERTURE DE LA FICHE
   ========================================================================== */
on('sheet:opened', function() {
  getAttrs([ 'character_token' ], function(values) {
    const url = toStr(values.character_token);
    if (url !== "") {
      const [ token_url ] = url.split("?");
      if (token_url)
        setAttrs({ token_url });
    }
  });
});

/* ==========================================================================
   GESTION DES ONGLETS
   ========================================================================== */
TABS.forEach(({ key }) => {
  on(`clicked:tab_${key}`, () => {
    setAttrs({ tab: key });
  });
});

/* ==========================================================================
   JETS DE CARACTÉRISTIQUES (AVEC MODE DE DÉ & ÉCHELLE DE SANTÉ)
   ========================================================================== */
CARACTERISTIQUES.forEach(({ key, name }) => {
  on(`clicked:roll_${key}`, () => {
    getAttrs([key], (values) => {
      rollDice({
        subtitle: `Test de ${name}`,
        baseBonus: toInt(values[key]),
        bonusLabel: name,
        applyHealthPenalty: CARACS_PHYSIQUES.includes(key) 
      });
    });
  });
});
