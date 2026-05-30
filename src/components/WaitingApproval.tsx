import React from 'react';

import { Clock, ShieldAlert, LogOut } from 'lucide-react';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { storage } from '../services/storage';
import { LocalAuthService } from '../services/localAuth';

import { motion } from 'framer-motion';

export default function WaitingApproval() {
  const handleLogout = async () => {
    if (storage.getMode() === 'local') {
      LocalAuthService.logout();
      window.location.reload();
    } else {
      await signOut(auth);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white dark:bg-slate-900 p-10 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 text-center"
      >
        <div className="relative inline-block mb-8">
          <div className="w-24 h-24 bg-amber-100 dark:bg-amber-900/20 rounded-[2rem] rotate-12 flex items-center justify-center">
            <Clock className="w-12 h-12 text-amber-600 dark:text-amber-400 -rotate-12" />
          </div>
          <div className="absolute -bottom-2 -right-2 bg-white dark:bg-slate-900 p-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-800">
            <ShieldAlert className="w-6 h-6 text-amber-500" />
          </div>
        </div>

        <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight mb-4 uppercase">
          Compte en Attente
        </h1>
        
        <p className="text-slate-500 dark:text-slate-400 mb-8 font-medium leading-relaxed">
          Merci pour votre inscription. Votre compte a été créé avec succès mais nécessite une validation par l'administration avant de pouvoir accéder aux données de la clinique.
        </p>

        <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl mb-8 border-2 border-dashed border-slate-200 dark:border-slate-700">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300 italic">
            "Veuillez patienter pendant que nous vérifions vos informations professionnelles."
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-center gap-2 text-xs font-black text-slate-400 uppercase tracking-widest">
            <div className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse" />
            Statut: Vérification en cours
          </div>
          
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-4 px-6 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
          >
            <LogOut className="w-4 h-4" />
            Se déconnecter
          </button>
        </div>
      </motion.div>
    </div>
  );
}
