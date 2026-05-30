import { storage } from './storage';

// Service de gestion de la licence logicielle
const LICENSE_KEY_STORAGE = 'app_license_key';
const ACTIVATED_STORAGE = 'app_activated';

// Algorithme de validation simple
const validateKey = (key: string): boolean => {
  // Clé spécifique demandée par l'utilisateur
  if (key === 'G-TECH-AKAO-1995-GILD') return true;
  
  const parts = key.split('-');
  if (parts.length !== 4 || parts[0] !== 'GEST') return false;
  return /^[A-Z0-9]{4}$/.test(parts[3]);
};

export const licenseService = {
  isActivated: (): boolean => {
    try {
      // Pour le mode démo ou test, on peut bypasser, mais l'utilisateur veut forcer l'installation de la clé
      // On force l'activation si on est en mode Cloud (Web) pour la démo ais,
      // mais en mode Local (EXE), on demande la clé.
      const storageMode = storage.getMode();
      
      if (storageMode === 'cloud') {
        return true; 
      }
    } catch (e) {}
    
    return localStorage.getItem(ACTIVATED_STORAGE) === 'true';
  },

  activate: (key: string): boolean => {
    const cleanKey = key.toUpperCase().trim();
    if (validateKey(cleanKey)) {
      localStorage.setItem(LICENSE_KEY_STORAGE, cleanKey);
      localStorage.setItem(ACTIVATED_STORAGE, 'true');
      localStorage.setItem('license_validity', '1an');
      localStorage.setItem('license_start_date', new Date().toISOString());
      return true;
    }
    return false;
  },

  getLicenseInfo: () => {
    return {
      key: localStorage.getItem(LICENSE_KEY_STORAGE),
      activated: localStorage.getItem(ACTIVATED_STORAGE) === 'true',
      validity: "valable pour un An (1)"
    };
  },

  deactivate: () => {
    localStorage.removeItem(LICENSE_KEY_STORAGE);
    localStorage.removeItem(ACTIVATED_STORAGE);
  }
};
