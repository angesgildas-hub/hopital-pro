import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, auth } from '../firebase';
import { Settings as SettingsIcon, Building, Bell, Shield, User, Save, CheckCircle, Globe, CreditCard, LogOut, History, HardDrive, Download, Upload, Database, RefreshCw, AlertTriangle, Info } from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { useLanguage } from '../contexts/LanguageContext';

import { updateProfile } from 'firebase/auth';
import AuditLogs from './AuditLogs';
import AccessControl from './AccessControl';
import { usePermissions } from '../contexts/PermissionContext';
import { storage } from '../services/storage';
import { LocalAuthService } from '../services/localAuth';
import { licenseService } from '../services/licenseService';

export default function Settings() {
  const { hasPermission, role, storageMode } = usePermissions();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('establishment');
  const [loading, setLoading] = useState(true);
  const [saveLoading, setSaveLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  
  const [establishmentData, setEstablishmentData] = useState({
    establishmentName: 'CliniquePro d\'Abidjan',
    address: 'Abidjan, Côte d\'Ivoire',
    phone: '+225 01 02 03 04 05',
    email: 'contact@cliniquepro.ci',
    currency: 'F CFA',
    doctorChief: '',
    logoUrl: '',
    googleWorkspaceActive: false
  });

  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const { addNotification } = useNotifications();

  const [userData, setUserData] = useState({
    displayName: auth.currentUser?.displayName || '',
    email: auth.currentUser?.email || '',
    photoURL: auth.currentUser?.photoURL || ''
  });

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'logo' | 'profile') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500 * 1024) { // Limit to 500KB to ensure updateProfile works
        setMessage({ type: 'error', text: 'L\'image est trop volumineuse (max 500KB pour la performance).' });
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        if (target === 'logo') {
          setEstablishmentData(prev => ({ ...prev, logoUrl: base64 }));
        } else {
          setUserData(prev => ({ ...prev, photoURL: base64 }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const data = await storage.get('settings', 'global');
        if (data) {
          setEstablishmentData(prev => ({ ...prev, ...data }));
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSaveEstablishment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role !== 'Admin') {
      setMessage({ type: 'error', text: 'Seul un administrateur peut modifier les paramètres de l\'établissement.' });
      return;
    }
    setSaveLoading(true);
    setMessage(null);
    try {
      // Use set instead of update for global settings to ensure it works even if not exists
      await storage.set('settings', 'global', establishmentData);
      setMessage({ type: 'success', text: 'Paramètres de l\'établissement mis à jour.' });
      addNotification({
        title: 'Paramètres mis à jour',
        message: 'Les informations de l\'établissement ont été enregistrées.',
        type: 'success'
      });
    } catch (error: any) {
      console.error(error);
      setMessage({ type: 'error', text: 'Erreur lors de la mise à jour.' });
    } finally {
      setSaveLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await storage.exportData();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_clinique_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addNotification({
        title: 'Exportation réussie',
        message: 'Vos données ont été téléchargées avec succès.',
        type: 'success'
      });
    } catch (error) {
      console.error(error);
      addNotification({
        title: 'Erreur exportation',
        message: 'Impossible de générer la sauvegarde.',
        type: 'danger'
      });
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!window.confirm('Attention : L\'importation écrasera les données existantes pour les éléments présents dans la sauvegarde. Continuer ?')) {
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        await storage.importData(content);
        addNotification({
          title: 'Restauration terminée',
          message: 'Les données ont été importées avec succès. Rechargement...',
          type: 'success'
        });
        setTimeout(() => window.location.reload(), 2000);
      } catch (error) {
        console.error(error);
        addNotification({
          title: 'Erreur importation',
          message: 'Le fichier de sauvegarde est invalide.',
          type: 'danger'
        });
      }
    };
    reader.readAsText(file);
  };

  const handleReset = async () => {
    if (!window.confirm('ALERTE CRITIQUE : Cette action supprimera DÉFINITIVEMENT toutes les données de l\'application (patients, factures, personnel, etc.). Cette action est irréversible. Voulez vous continuer ?')) {
      return;
    }

    const code = prompt('Veuillez saisir le code de sécurité "RESET-2026" pour confirmer :');
    if (code !== 'RESET-2026') {
      alert('Code incorrect. Réinitialisation annulée.');
      return;
    }

    setSaveLoading(true);
    try {
      await storage.resetApplication();
      addNotification({
        title: 'Réinitialisation terminée',
        message: 'Toutes les données ont été supprimées. L\'application va redémarrer.',
        type: 'success'
      });
      setTimeout(() => window.location.reload(), 3000);
    } catch (error) {
      console.error(error);
      addNotification({
        title: 'Erreur',
        message: 'La réinitialisation a échoué.',
        type: 'danger'
      });
    } finally {
      setSaveLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);
    setMessage(null);
    try {
      if (storageMode === 'cloud' && auth.currentUser) {
        await updateProfile(auth.currentUser, {
          displayName: userData.displayName,
          photoURL: userData.photoURL
        });
        await storage.set('users', auth.currentUser.uid, {
          displayName: userData.displayName,
          photoURL: userData.photoURL,
          email: userData.email
        });
      } else {
        const localUser = LocalAuthService.getCurrentUser();
        if (localUser) {
          await LocalAuthService.updateProfile(localUser.id, {
            firstName: userData.displayName.split(' ')[0],
            lastName: userData.displayName.split(' ').slice(1).join(' '),
            photo: userData.photoURL
          });
        }
      }

      setMessage({ type: 'success', text: 'Profil mis à jour avec succès. Rechargement...' });
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (error) {
      console.error(error);
      setMessage({ type: 'error', text: 'Erreur lors de la mise à jour du profil.' });
    } finally {
      setSaveLoading(false);
    }
  };

  const tabs = [
    { id: 'establishment', label: t('establishment'), icon: Building },
    { id: 'profile', label: t('profile'), icon: User },
    { id: 'preferences', label: t('preferences'), icon: SettingsIcon },
    { id: 'backup', label: t('backup'), icon: Database, adminOnly: true },
    { id: 'storage', label: t('storage'), icon: HardDrive, adminOnly: true },
    { id: 'security', label: t('security'), icon: Shield, adminOnly: true },
    { id: 'audit', label: t('audit'), icon: History, module: 'audit' },
    { id: 'info', label: 'INFO', icon: Info },
  ].filter(tab => {
    if (tab.adminOnly) return role === 'Admin';
    if (tab.module) return hasPermission(tab.module as any, 'r');
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('settings')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('settings_subtitle')}</p>
        </div>
        <button 
          onClick={() => {
            const info = licenseService.getLicenseInfo();
            const maskedKey = info.key ? `${info.key.substring(0, 6)}...` : 'Non activée';
            alert(`SÉCURITÉ SYSTÈME\n\nVersion: GEST-PRO V2.5\nDéveloppeur: G-TECH-AKAO-GILDAS\nLicence: ${maskedKey}\nPropriété de: ${establishmentData.establishmentName}\n\nTout accès non autorisé est journalisé.`);
          }}
          className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-blue-600 transition-all shadow-sm"
          title="Informations Système"
        >
          <Info className="w-5 h-5" />
        </button>
      </header>

      {message && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl flex items-center gap-3 font-bold ${
            message.type === 'success' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' : 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400'
          }`}
        >
          {message.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
          {message.text}
        </motion.div>
      )}

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Tabs */}
        <aside className="w-full md:w-64 space-y-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setMessage(null); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${
                activeTab === tab.id 
                  ? 'bg-slate-900 text-white shadow-lg dark:bg-blue-600' 
                  : 'text-slate-500 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              {tab.label}
            </button>
          ))}
        </aside>

        {/* Content Area */}
        <div className="flex-1 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm min-h-[500px]">
          {activeTab === 'establishment' && (
            <form onSubmit={handleSaveEstablishment} className="space-y-6">
              <div className="flex items-center gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div className="p-3 bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 rounded-2xl"><Building className="w-6 h-6" /></div>
                <h2 className="text-xl font-bold dark:text-white">Informations de l'Établissement</h2>
              </div>

              <div className="grid grid-cols-1 gap-6">
                <div className="flex flex-col md:flex-row items-center gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center overflow-hidden group relative">
                    {establishmentData.logoUrl ? (
                      <img src={establishmentData.logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <Building className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                    )}
                    <label className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, 'logo')} />
                      <span className="text-[10px] font-bold text-white uppercase tracking-wider text-center px-2">Télécharger</span>
                    </label>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Logo de l'Établissement</h3>
                    <p className="text-xs text-slate-400 mt-1 font-medium italic">Format recommandé: Carré, fond blanc ou transparent.</p>
                    <div className="flex items-center gap-2 mt-3">
                       <label className="text-[10px] font-bold text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400 px-3 py-1.5 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/40 cursor-pointer">
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, 'logo')} />
                        Uploader
                      </label>
                      {establishmentData.logoUrl && (
                        <button 
                          type="button" 
                          onClick={() => setEstablishmentData({ ...establishmentData, logoUrl: '' })}
                          className="text-[10px] font-bold text-red-500 bg-red-50 dark:bg-red-900/20 dark:text-red-400 px-3 py-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40"
                        >
                          Supprimer
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Nom de l'Hôpital / Clinique</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-600 transition-all font-medium dark:text-white"
                    value={establishmentData.establishmentName}
                    onChange={e => setEstablishmentData({ ...establishmentData, establishmentName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Adresse</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-600 transition-all font-medium dark:text-white"
                    value={establishmentData.address}
                    onChange={e => setEstablishmentData({ ...establishmentData, address: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Téléphone</label>
                    <input
                      type="tel"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-600 transition-all font-medium dark:text-white"
                      value={establishmentData.phone}
                      onChange={e => setEstablishmentData({ ...establishmentData, phone: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Email de Contact</label>
                    <input
                      type="email"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-600 transition-all font-medium dark:text-white"
                      value={establishmentData.email}
                      onChange={e => setEstablishmentData({ ...establishmentData, email: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Médecin Chef de la Clinique</label>
                  <input
                    type="text"
                    placeholder="Dr. Nom Prénom"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-600 transition-all font-medium dark:text-white"
                    value={establishmentData.doctorChief}
                    onChange={e => setEstablishmentData({ ...establishmentData, doctorChief: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Devise du Système</label>
                  <select
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-600 transition-all font-bold text-slate-700 dark:text-white"
                    value={establishmentData.currency}
                    onChange={e => setEstablishmentData({ ...establishmentData, currency: e.target.value })}
                  >
                    <option value="F CFA">Franc CFA (F CFA)</option>
                    <option value="EUR">Euro (EUR)</option>
                    <option value="USD">Dollar (USD)</option>
                    <option value="XAF">Franc CFA (XAF)</option>
                  </select>
                </div>

                {role === 'Admin' && (
                  <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-slate-800/50 rounded-[2rem] border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-2xl ${establishmentData.googleWorkspaceActive ? 'bg-blue-600 text-white shadow-lg' : 'bg-slate-200 text-slate-400 dark:bg-slate-700 dark:text-slate-500'}`}>
                          <Globe className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Google Workspace Integration</h4>
                          <p className="text-[10px] text-slate-500 font-medium italic">Activer l'accès aux outils Google (Drive, Calendar, etc.)</p>
                        </div>
                      </div>
                      <button 
                        type="button"
                        onClick={() => setEstablishmentData({ ...establishmentData, googleWorkspaceActive: !establishmentData.googleWorkspaceActive })}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${establishmentData.googleWorkspaceActive ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                      >
                        <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${establishmentData.googleWorkspaceActive ? 'translate-x-5' : 'translate-x-0'}`} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="submit"
                  disabled={saveLoading}
                  className="flex items-center justify-center gap-3 w-full md:w-auto bg-blue-600 text-white px-10 py-4 rounded-2xl font-bold shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50"
                >
                  <Save className="w-5 h-5" />
                  {saveLoading ? 'Enregistrement...' : 'Enregistrer les modifications'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div className="flex items-center gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div className="p-3 bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400 rounded-2xl"><User className="w-6 h-6" /></div>
                <h2 className="text-xl font-bold dark:text-white">Mon Profil Utilisateur</h2>
              </div>

              <div className="flex flex-col items-center gap-4 py-6">
                <div className="w-24 h-24 rounded-full bg-slate-900 dark:bg-blue-600 flex items-center justify-center text-white text-3xl font-bold shadow-2xl relative group overflow-hidden">
                  {userData.photoURL ? (
                    <img src={userData.photoURL} alt="Profil" className="w-full h-full object-cover" />
                  ) : (
                    userData.displayName?.[0] || 'U'
                  )}
                  <label className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, 'profile')} />
                    <span className="text-[9px] font-bold uppercase text-white">Changer</span>
                  </label>
                </div>
                <label className="text-xs font-bold text-blue-600 uppercase tracking-wider hover:underline cursor-pointer">
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, 'profile')} />
                  Uploader une photo
                </label>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Nom d'affichage</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-600 transition-all font-medium dark:text-white"
                    value={userData.displayName}
                    onChange={e => setUserData({ ...userData, displayName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Email (non modifiable)</label>
                  <input
                    type="email"
                    disabled
                    className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-400 font-medium cursor-not-allowed"
                    value={userData.email}
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="submit"
                  disabled={saveLoading}
                  className="flex items-center justify-center gap-3 w-full md:w-auto bg-blue-600 text-white px-10 py-4 rounded-2xl font-bold shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50"
                >
                  <Save className="w-5 h-5" />
                  {saveLoading ? 'Enregistrement...' : 'Mettre à jour le profil'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'preferences' && (
            <div className="space-y-8">
              <div className="flex items-center gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div className="p-3 bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20 dark:text-indigo-400 rounded-2xl"><SettingsIcon className="w-6 h-6" /></div>
                <h2 className="text-xl font-bold dark:text-white">Préférences d'Affichage</h2>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Thème du Système</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      onClick={() => setTheme('light')}
                      className={`flex flex-col items-center gap-3 p-6 rounded-[2rem] border-2 transition-all ${
                        theme === 'light' ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20' : 'border-slate-100 dark:border-slate-800 hover:border-slate-200'
                      }`}
                    >
                      <div className="w-12 h-12 bg-white rounded-xl border border-slate-200 shadow-sm flex items-center justify-center">
                        <div className="w-6 h-6 bg-slate-100 rounded-full" />
                      </div>
                      <span className="font-bold text-sm">Mode Clair</span>
                    </button>
                    <button
                      onClick={() => setTheme('dark')}
                      className={`flex flex-col items-center gap-3 p-6 rounded-[2rem] border-2 transition-all ${
                        theme === 'dark' ? 'border-blue-600 bg-slate-800 text-white shadow-xl' : 'border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:text-slate-400'
                      }`}
                    >
                      <div className="w-12 h-12 bg-slate-900 rounded-xl border border-slate-700 shadow-sm flex items-center justify-center text-white font-black">?</div>
                      <span className="font-bold text-sm">Mode Sombre</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-8">
              <div className="flex items-center gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div className="p-3 bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20 dark:text-indigo-400 rounded-2xl"><Database className="w-6 h-6" /></div>
                <div>
                  <h2 className="text-xl font-bold dark:text-white">Système de Sauvegarde Intelligente</h2>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1 italic">Sécurisez vos données cliniques critiques</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <motion.div 
                  whileHover={{ y: -5 }}
                  className="p-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[2.5rem] text-white shadow-xl space-y-6 relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-8 opacity-10 bg-white rounded-full translate-x-1/2 -translate-y-1/2 w-48 h-48"></div>
                  <Download className="w-10 h-10 text-blue-200" />
                  <div>
                    <h3 className="text-xl font-black uppercase tracking-tight">Exporter les Données</h3>
                    <p className="text-sm text-blue-100/80 mt-2 leading-relaxed">
                      Générez une archive complète de votre base de données locale. 
                      Ce fichier contient les dossiers patients, l'imagerie, les prescriptions et la comptabilité.
                    </p>
                  </div>
                  <button
                    onClick={handleExport}
                    className="w-full flex items-center justify-center gap-3 bg-white text-blue-700 py-4 rounded-xl font-black uppercase text-xs tracking-widest hover:bg-blue-50 transition-all shadow-lg ring-4 ring-white/10"
                  >
                    <Download className="w-5 h-5" />
                    Télécharger la sauvegarde
                  </button>
                </motion.div>

                <motion.div 
                  whileHover={{ y: -5 }}
                  className="p-8 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-xl space-y-6"
                >
                  <Upload className="w-10 h-10 text-emerald-500" />
                  <div>
                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Restaurer le Système</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                      Restaurez l'état complet du système à partir d'un fichier .json précédemment exporté. 
                      <span className="text-red-500 font-bold"> Utilisation recommandée uniquement en cas de sinistre.</span>
                    </p>
                  </div>
                  <label className="w-full flex items-center justify-center gap-3 bg-slate-900 dark:bg-blue-600 text-white py-4 rounded-xl font-black uppercase text-xs tracking-widest hover:opacity-90 transition-all shadow-lg cursor-pointer">
                    <Upload className="w-5 h-5" />
                    <span>Choisir le Fichier</span>
                    <input type="file" accept=".json" className="hidden" onChange={handleImport} />
                  </label>
                </motion.div>
              </div>

              {/* Reset Section */}
              <div className="p-8 bg-red-50 dark:bg-red-900/10 border-2 border-dashed border-red-200 dark:border-red-800/50 rounded-[2.5rem] space-y-6">
                <div className="flex items-start gap-5">
                  <div className="p-3 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-2xl">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-lg font-black text-red-900 dark:text-red-400 uppercase tracking-tight">Zone de Danger : Réinitialisation</h4>
                    <p className="text-sm text-red-800 dark:text-red-500/80 mt-1 leading-relaxed">
                      La réinitialisation supprimera toutes les données de la base de données actuelle (Mode: <span className="font-black uppercase">{storageMode}</span>). 
                      Cette opération est définitive et ne peut pas être annulée.
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleReset}
                  className="w-full flex items-center justify-center gap-3 bg-red-600 text-white py-4 rounded-xl font-black uppercase text-xs tracking-widest hover:bg-red-700 transition-all shadow-lg"
                >
                  <RefreshCw className="w-5 h-5" />
                  Réinitialiser toute l'application
                </button>
              </div>

              <div className="bg-amber-50 dark:bg-amber-900/10 border-2 border-dashed border-amber-200 dark:border-amber-800/50 rounded-[2.5rem] p-8">
                <div className="flex items-start gap-5">
                  <div className="p-3 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-2xl">
                    <RefreshCw className="w-6 h-6 animate-spin-slow" />
                  </div>
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-lg font-black text-amber-900 dark:text-amber-400 uppercase tracking-tight">Planification des Sauvegardes</h4>
                      <p className="text-sm text-amber-800 dark:text-amber-500/80 mt-1 leading-relaxed">
                        L'application effectue une sauvegarde automatisée chaque jour à <span className="font-black">17h30</span>. 
                        Assurez vous qu'au moins un terminal Admin est allumé à cette heure pour garantir l'exportation.
                      </p>
                    </div>
                    
                    <div className="flex flex-wrap gap-4 pt-2">
                      <div className="px-4 py-2 bg-white/50 dark:bg-slate-800/50 rounded-xl border border-amber-200 dark:border-amber-800/30">
                        <span className="text-[10px] font-black text-slate-400 uppercase block">Dernière Sauvegarde</span>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          {localStorage.getItem('last_auto_backup_date') || 'Aucune'}
                        </span>
                      </div>
                      <div className="px-4 py-2 bg-white/50 dark:bg-slate-800/50 rounded-xl border border-amber-200 dark:border-amber-800/30">
                        <span className="text-[10px] font-black text-slate-400 uppercase block">Format supporté</span>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">JSON (V2.0)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-8 bg-slate-50 dark:bg-slate-800/30 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-6">
                  <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest">Guide de Sécurité des Données</h4>
                </div>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    "Sauvegardez vos données sur un disque dur externe hebdomadairement.",
                    "Ne modifiez jamais manuellement le contenu des fichiers .json.",
                    "Vérifiez l'espace disque disponible régulièrement.",
                    "Utilisez des mots de passe robustes pour protéger l'accès physique."
                  ].map((tip, i) => (
                    <li key={i} className="flex items-start gap-3 text-xs text-slate-500 dark:text-slate-400 italic">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'storage' && (
            <div className="space-y-8">
              <div className="flex items-center gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div className="p-3 bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400 rounded-2xl"><HardDrive className="w-6 h-6" /></div>
                <h2 className="text-xl font-bold dark:text-white">Mode de Déploiement</h2>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-slate-500 font-medium">Choisissez comment vos données sont stockées. Le changement redémarrera l'application.</p>
                
                <div className="grid grid-cols-1 gap-4 mt-6">
                  <button
                    onClick={() => storage.setMode('cloud')}
                    className={`flex items-center gap-6 p-6 rounded-[2rem] border-2 text-left transition-all ${
                      storageMode === 'cloud' ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20 shadow-lg' : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                      <Globe className={`w-8 h-8 ${storageMode === 'cloud' ? 'text-blue-600' : 'text-slate-300'}`} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white">Version Web / Cloud (Firebase)</h3>
                      <p className="text-xs text-slate-500 mt-1">Recommandé pour les cliniques avec une connexion internet stable. Accès partout, sauvegarde automatique.</p>
                    </div>
                    {storageMode === 'cloud' && <CheckCircle className="ml-auto w-6 h-6 text-blue-600" />}
                  </button>

                  <button
                    onClick={() => storage.setMode('local')}
                    className={`flex items-center gap-6 p-6 rounded-[2rem] border-2 text-left transition-all ${
                      storageMode === 'local' ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 shadow-lg' : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                      <HardDrive className={`w-8 h-8 ${storageMode === 'local' ? 'text-emerald-600' : 'text-slate-300'}`} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white">Version Locale / EXE (PouchDB/SQLite)</h3>
                      <p className="text-xs text-slate-500 mt-1">Recommandé pour une utilisation sans internet. Données stockées uniquement sur cet ordinateur.</p>
                    </div>
                    {storageMode === 'local' && <CheckCircle className="ml-auto w-6 h-6 text-emerald-600" />}
                  </button>
                </div>

                <div className="mt-8 p-6 bg-slate-900 text-white rounded-[2rem] shadow-xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-8 opacity-10"><Globe className="w-24 h-24" /></div>
                  <h4 className="text-sm font-black uppercase tracking-widest mb-2 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-400" />
                    Note sur la version .EXE
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Pour transformer ce projet en ficher .exe portable pour Windows, exportez le projet en ZIP (Paramètres -&gt; Export) et utilisez Electron.js. La base de données locale (PouchDB) garantit le fonctionnement en temps réel sans aucune connexion.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-8">
              <div className="flex items-center gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div className="p-3 bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 rounded-2xl"><Info className="w-6 h-6" /></div>
                <h2 className="text-xl font-bold dark:text-white">Informations Système</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">État de la Licence</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Statut</span>
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase ${licenseService.isActivated() ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30' : 'bg-red-100 text-red-700 dark:bg-red-900/30'}`}>
                        {licenseService.isActivated() ? 'Activé (PRO)' : 'Évaluation / Non Activé'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Clé d'activation</span>
                      <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                        {licenseService.getLicenseInfo().key 
                          ? `${licenseService.getLicenseInfo().key.substring(0, 6)} ****-****-****` 
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Durée de validité</span>
                      <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{licenseService.getLicenseInfo().validity}</span>
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">Version Logicielle</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Nom du système</span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">SANTÉ CONNECT - GEST-PRO</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Version</span>
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">V2.5.0-LATEST</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Développeur Principal</span>
                      <span className="text-[10px] font-bold text-slate-500">G-TECH-AKAO-GILDAS</span>
                    </div>
                  </div>
                </div>
              </div>

              {!licenseService.isActivated() && role === 'Admin' && (
                <div className="p-8 bg-indigo-600 rounded-[2.5rem] text-white shadow-xl shadow-indigo-200 dark:shadow-none">
                  <div className="flex items-start gap-4 mb-6">
                    <Shield className="w-8 h-8 text-indigo-200" />
                    <div>
                      <h3 className="text-xl font-black uppercase tracking-tight">Activation Professionnelle</h3>
                      <p className="text-sm text-indigo-100/80 mt-1 leading-relaxed">
                        Le système fonctionne actuellement en mode restreint. Entrez votre clé G-TECH pour débloquer l'intégralité des modules locaux.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <input 
                      type="text" 
                      id="lic-key-input"
                      placeholder="G-TECH-AKAO-1995-GILD"
                      className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-3 outline-none text-white focus:ring-2 focus:ring-white/50 font-mono text-sm"
                    />
                    <button 
                      onClick={() => {
                        const input = document.getElementById('lic-key-input') as HTMLInputElement;
                        if (licenseService.activate(input.value)) {
                          alert('Licence activée avec succès !');
                          window.location.reload();
                        } else {
                          alert('Clé de licence invalide.');
                        }
                      }}
                      className="bg-white text-indigo-600 px-6 py-3 rounded-xl font-black uppercase text-xs tracking-widest hover:bg-slate-50 transition-all"
                    >
                      Activer Maintenant
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'security' && <AccessControl />}

          {activeTab === 'audit' && <AuditLogs />}
        </div>
      </div>
    </div>
  );
}
