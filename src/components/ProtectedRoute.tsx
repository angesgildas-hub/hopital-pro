import React from 'react';
import { usePermissions } from '../contexts/PermissionContext';
import { ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';


interface ProtectedRouteProps {
  module: 'patients' | 'appointments' | 'hospitalization' | 'pharmacy' | 'laboratory' | 'staff' | 'billing' | 'finance' | 'audit' | 'inventory' | 'settings';
  children: React.ReactNode;
}

export default function ProtectedRoute({ module, children }: ProtectedRouteProps) {
  const { hasPermission, loading } = usePermissions();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Check for at least read permission
  if (!hasPermission(module, 'r')) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center min-h-[400px] text-center space-y-4 p-8 bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-red-100 dark:border-red-900/30 shadow-xl shadow-red-500/5"
      >
        <div className="p-6 bg-red-50 dark:bg-red-900/20 rounded-full text-red-600 dark:text-red-400">
          <ShieldAlert className="w-12 h-12" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Accès Non Autorisé</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-2 max-w-sm mx-auto">
            Vous n'avez pas les permissions nécessaires pour accéder au module <span className="font-bold text-red-600 uppercase">{module}</span>. 
            Veuillez contacter votre administrateur.
          </p>
        </div>
      </motion.div>
    );
  }

  return <>{children}</>;
}
