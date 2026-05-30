import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Key, ShieldCheck, AlertCircle, Info } from 'lucide-react';
import { licenseService } from '../services/licenseService';

interface LicenseActivationProps {
  onActivated: () => void;
}

const LicenseActivation: React.FC<LicenseActivationProps> = ({ onActivated }) => {
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [isActivating, setIsActivating] = useState(false);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsActivating(true);

    // Simulation d'un délai
    setTimeout(() => {
      const success = licenseService.activate(key.toUpperCase());
      if (success) {
        onActivated();
      } else {
        setError('Clé de licence invalide. Format requis: GEST-XXXX-XXXX-XXXX');
      }
      setIsActivating(false);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden"
      >
        <div className="bg-indigo-600 p-8 text-center text-white">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 rounded-full mb-4">
            <Key className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold">Activation du Logiciel</h1>
          <p className="text-indigo-100 mt-2">Veuillez entrer votre clé de licence pour continuer</p>
        </div>

        <form onSubmit={handleActivate} className="p-8 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Clé de Licence
            </label>
            <div className="relative">
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="GEST-XXXX-XXXX-XXXX"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all uppercase"
                required
              />
              <ShieldCheck className="absolute right-3 top-3.5 text-gray-400 w-5 h-5" />
            </div>
          </div>

          <div className="text-center py-2">
            <span className="px-3 py-1 bg-amber-100 text-amber-700 text-[10px] font-black uppercase rounded-full">
              Licence valable pour un An (1)
            </span>
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <p>{error}</p>
            </motion.div>
          )}

          <button
            type="submit"
            disabled={isActivating}
            className={`w-full py-3 bg-indigo-600 text-white rounded-lg font-semibold shadow-lg hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 ${
              isActivating ? 'opacity-70 cursor-not-allowed' : ''
            }`}
          >
            {isActivating ? 'Vérification...' : 'Activer le Logiciel'}
          </button>

          <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-lg text-blue-800 text-xs">
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <p>
              Pour toute assistance ou pour obtenir une clé de licence, veuillez contacter votre administrateur système ou le support technique.
            </p>
          </div>
        </form>

        <div className="p-4 bg-gray-50 border-t border-gray-100 text-center text-xs text-gray-500">
          Système de Gestion Hospitalière v2.0 - Offline Edition
        </div>
      </motion.div>
    </div>
  );
};

export default LicenseActivation;
