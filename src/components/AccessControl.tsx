import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, User, CheckCircle, X, Save, AlertCircle, ChevronDown, Lock, UserPlus, Mail, Key, Eye, Trash2, Pencil } from 'lucide-react';
import ConfirmModal from './ConfirmModal';

import { logAction } from '../lib/auditUtils';
import { storage } from '../services/storage';
import { usePermissions } from '../contexts/PermissionContext';
import { LocalAuthService } from '../services/localAuth';
import { useNotifications } from '../contexts/NotificationContext';

interface UserRole {
  userId: string;
  email: string;
  role: string;
  approved: boolean;
  permissions: {
    patients: string;
    appointments: string;
    hospitalization: string;
    pharmacy: string;
    laboratory: string;
    staff: string;
    billing: string;
    finance: string;
    audit: string;
    inventory: string;
  };
}

export default function AccessControl() {
  const [users, setUsers] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<UserRole | null>(null);
  const [saving, setSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [newUser, setNewUser] = useState({ email: '', userId: '', role: 'Médecin', name: '', password: '' });
  const { storageMode } = usePermissions();
  const { addNotification } = useNotifications();

  const modules = [
    { id: 'patients', label: 'Patients' },
    { id: 'appointments', label: 'Rendez-vous' },
    { id: 'hospitalization', label: 'Hospitalisation' },
    { id: 'pharmacy', label: 'Pharmacie' },
    { id: 'laboratory', label: 'Laboratoire' },
    { id: 'staff', label: 'Personnel & RH' },
    { id: 'billing', label: 'Facturation' },
    { id: 'finance', label: 'Comptabilité' },
    { id: 'inventory', label: 'Pharmacie (Stock)' },
    { id: 'audit', label: 'Logs d\'Audit' },
  ];

  const roles = ["Admin", "Médecin", "Infirmier", "Réceptionniste", "Laborantin", "Pharmacien"];

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await storage.list('user_roles');
      setUsers(data as UserRole[]);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.email || (storageMode === 'cloud' && !newUser.userId)) return;

    try {
      setSaving(true);
      
      let finalUserId = newUser.userId;
      
      if (storageMode === 'local') {
        const localUser = await LocalAuthService.register({
          email: newUser.email,
          firstName: newUser.name.split(' ')[0] || 'User',
          lastName: newUser.name.split(' ').slice(1).join(' ') || 'Local',
          role: newUser.role as any,
          approved: true
        }, newUser.password || 'Gildas@00741');
        finalUserId = localUser.id;
      }

      const payload: Omit<UserRole, 'id'> = {
        userId: finalUserId,
        email: newUser.email,
        role: newUser.role,
        approved: true,
        permissions: {
          patients: 'rv',
          appointments: 'rv',
          hospitalization: 'rv',
          pharmacy: '',
          laboratory: '',
          staff: '',
          billing: '',
          finance: '',
          audit: '',
          inventory: ''
        }
      };

      await storage.set('user_roles', finalUserId, payload);
      
      await logAction('Security', 'CREATE', `Nouvel accès configuré pour ${newUser.email}`, finalUserId);
      setShowAddModal(false);
      setNewUser({ email: '', userId: '', role: 'Médecin', name: '', password: '' });
      fetchUsers();
    } catch (error: any) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePermission = (moduleId: string, actionChar: string, isChecked: boolean) => {
    if (!selectedUser) return;

    const currentPerms = selectedUser.permissions[moduleId as keyof UserRole['permissions']] || '';
    let newPerms = currentPerms;

    if (isChecked) {
      if (!newPerms.includes(actionChar)) newPerms += actionChar;
    } else {
      newPerms = newPerms.replace(actionChar, '');
    }

    setSelectedUser({
      ...selectedUser,
      permissions: {
        ...selectedUser.permissions,
        [moduleId]: newPerms
      }
    });
  };

  const savePermissions = async () => {
    if (!selectedUser) return;
    setSaving(true);
    try {
      const updatedUser = { ...selectedUser, approved: true };
      await storage.set('user_roles', updatedUser.userId, updatedUser);
      await logAction('Security', 'UPDATE', `Mise à jour des permissions et auto-approbation pour ${updatedUser.email}`, updatedUser.userId);
      addNotification({ title: 'Succès', message: 'paramètre activez.', type: 'success' });
      setSelectedUser(null);
      fetchUsers();
    } catch (error: any) {
       console.error(error);
       addNotification({ title: 'Erreur', message: 'Impossible d\'enregistrer les permissions.', type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApproval = async (user: UserRole) => {
    try {
      const newApproved = !user.approved;
      await storage.update('user_roles', user.userId, { approved: newApproved });
      
      // Also update in local users DB if in local mode
      if (storageMode === 'local') {
        await LocalAuthService.updateProfile(user.userId, { approved: newApproved });
      }

      await logAction('Security', 'UPDATE', `Statut d'approbation changé pour ${user.email} -> ${newApproved}`, user.userId);
      fetchUsers();
      if (selectedUser?.userId === user.userId) {
        setSelectedUser({...selectedUser, approved: newApproved});
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      setSaving(true);
      await storage.delete('user_roles', userId);
      
      // If in local mode, we should ideally delete from LocalAuthService too
      // But for now, deleting from user_roles hides them from the UI and prevents login if check is present
      
      await logAction('Security', 'DELETE', `Accès supprimé pour l'utilisateur ${userId}`, userId);
      addNotification({ title: 'Supprimé', message: 'L\'utilisateur a été supprimé.', type: 'success' });
      setShowDeleteConfirm(null);
      setSelectedUser(null);
      fetchUsers();
    } catch (error) {
      console.error(error);
      addNotification({ title: 'Erreur', message: 'Impossible de supprimer l\'utilisateur.', type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const PermissionCheckbox = ({ moduleId, actionChar, label, icon: Icon }: { moduleId: string, actionChar: string, label: string, icon?: any }) => {
    if (!selectedUser) return null;
    const isChecked = (selectedUser.permissions[moduleId as keyof UserRole['permissions']] || '').includes(actionChar);
    
    return (
      <label className="flex items-center gap-2 cursor-pointer group p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-all">
        <div 
          onClick={() => handleUpdatePermission(moduleId, actionChar, !isChecked)}
          className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
            isChecked ? 'bg-blue-600 border-blue-600' : 'border-slate-300 dark:border-slate-600'
          }`}
        >
          {isChecked && (Icon ? <Icon className="w-3 h-3 text-white" /> : <CheckCircle className="w-3 h-3 text-white" />)}
        </div>
        <span className={`text-xs font-bold transition-all ${isChecked ? 'text-blue-600' : 'text-slate-600 dark:text-slate-400'} group-hover:text-blue-600`}>{label}</span>
      </label>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-6 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 rounded-2xl">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold dark:text-white">Contrôle d'Accès</h2>
            <p className="text-sm text-slate-500">Gérez les rôles et permissions CRUD des utilisateurs.</p>
          </div>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 dark:bg-blue-600 text-white font-bold rounded-xl hover:scale-105 active:scale-95 transition-all shadow-lg"
        >
          <UserPlus className="w-4 h-4" />
          Nouvel Accès
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* User List */}
        <div className="lg:col-span-1 space-y-3">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Utilisateurs Configurés</h3>
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-14 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse"></div>)}
            </div>
          ) : users.length === 0 ? (
            <div className="p-6 text-center text-slate-400 bg-slate-50 dark:bg-slate-800 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
              Aucun utilisateur configuré.
            </div>
          ) : (
            users.map(user => (
              <div
                key={user.userId}
                className={`w-full p-4 rounded-2xl border-2 transition-all flex items-center justify-between group ${
                  selectedUser?.userId === user.userId 
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-900/10' 
                    : 'border-transparent bg-slate-50 dark:bg-slate-800 hover:border-slate-200'
                }`}
              >
                <div 
                  className="flex items-center gap-3 cursor-pointer flex-1"
                  onClick={() => setSelectedUser(user)}
                >
                  <div className="p-2 bg-white dark:bg-slate-700 rounded-xl shadow-sm">
                    <User className="w-4 h-4 text-slate-600" />
                  </div>
                  <div className="text-left overflow-hidden">
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate">{user.email}</p>
                    <p className="text-[10px] uppercase font-black tracking-widest text-blue-600">{user.role}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setSelectedUser(user)}
                    className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-all"
                    title="Modifier"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowDeleteConfirm(user.userId);
                    }}
                    className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                    title="Supprimer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}

          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800 mt-4">
            <div className="flex gap-2 text-amber-600">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <p className="text-[10px] font-bold leading-relaxed uppercase">
                L'administrateur principal a des permissions complètes par défaut.
              </p>
            </div>
          </div>
        </div>

        {/* Permission Editor */}
        <div className="lg:col-span-2">
          <AnimatePresence mode="wait">
            {selectedUser ? (
              <motion.div
                key="editor"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-xl"
              >
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div 
                      onClick={() => handleToggleApproval(selectedUser)}
                      className={`w-12 h-6 rounded-full relative transition-all cursor-pointer ${selectedUser.approved ? 'bg-emerald-500' : 'bg-slate-300'}`}
                    >
                      <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${selectedUser.approved ? 'left-7' : 'left-1'}`} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold dark:text-white flex items-center gap-2">
                        {selectedUser.email}
                        {selectedUser.approved ? 
                          <span className="text-[9px] bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded-full uppercase">Approuvé</span> : 
                          <span className="text-[9px] bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded-full uppercase">En Attente</span>
                        }
                      </h3>
                      <div className="flex gap-2 mt-1">
                        {roles.map(r => (
                          <button
                            key={r}
                            onClick={() => setSelectedUser({...selectedUser, role: r})}
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter ${
                              selectedUser.role === r 
                                ? 'bg-blue-600 text-white' 
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setShowDeleteConfirm(selectedUser.userId)}
                      className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"
                      title="Supprimer l'utilisateur"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                    <button onClick={() => setSelectedUser(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
                      <X className="w-5 h-5 text-slate-400" />
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
                  {modules.map(module => (
                    <div key={module.id} className="space-y-3 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400">{module.label}</h4>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        <PermissionCheckbox moduleId={module.id} actionChar="v" label="Visible" icon={Eye} />
                        <PermissionCheckbox moduleId={module.id} actionChar="r" label="Lecture" />
                        <PermissionCheckbox moduleId={module.id} actionChar="c" label="Création" />
                        <PermissionCheckbox moduleId={module.id} actionChar="u" label="Modif" />
                        <PermissionCheckbox moduleId={module.id} actionChar="d" label="Suppr" />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-6 bg-slate-50 dark:bg-slate-800/50 flex justify-end">
                  <button
                    onClick={savePermissions}
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50 shadow-lg shadow-blue-600/20"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Enregistrement...' : 'Enregistrer les permissions'}
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full flex flex-col items-center justify-center p-12 text-center text-slate-400 space-y-4 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-3xl"
              >
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-full">
                  <Shield className="w-8 h-8" />
                </div>
                <div>
                  <p className="font-bold">Sélectionnez un utilisateur</p>
                  <p className="text-sm">pour modifier ses autorisations d'accès.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-xl">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-black dark:text-white uppercase tracking-tight">Nouvel Accès</h3>
                </div>
                <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-full transition-colors">
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleAddUser} className="p-8 space-y-4">
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Nom Complet</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={newUser.name}
                        onChange={(e) => setNewUser({...newUser, name: e.target.value})}
                        className="w-full pl-11 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-blue-600 rounded-2xl text-sm font-bold transition-all outline-none"
                        placeholder="Dr. Jean Dupont"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Email de l'utilisateur</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={newUser.email}
                        onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                        className="w-full pl-11 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-blue-600 rounded-2xl text-sm font-bold transition-all outline-none"
                        placeholder="exemple@clinique.com"
                      />
                    </div>
                  </div>

                  {storageMode === 'cloud' ? (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">ID Utilisateur (UID)</label>
                      <div className="relative">
                        <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={newUser.userId}
                          onChange={(e) => setNewUser({...newUser, userId: e.target.value})}
                          className="w-full pl-11 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-blue-600 rounded-2xl text-sm font-bold transition-all outline-none"
                          placeholder="ID unique Firebase"
                        />
                      </div>
                      <p className="text-[9px] text-slate-400 px-1 italic">Vous trouverez cet ID dans la console Firebase Auth.</p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Mot de passe</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="password"
                          required
                          value={newUser.password}
                          onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                          className="w-full pl-11 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-blue-600 rounded-2xl text-sm font-bold transition-all outline-none"
                          placeholder="••••••••"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Rôle Principal</label>
                    <select
                      value={newUser.role}
                      onChange={(e) => setNewUser({...newUser, role: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-blue-600 rounded-2xl text-sm font-bold transition-all outline-none appearance-none"
                    >
                      {roles.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-4 bg-blue-600 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-600/20 hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {saving ? 'Création...' : 'Créer l\'accès'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={() => showDeleteConfirm && handleDeleteUser(showDeleteConfirm)}
        title="Supprimer l'utilisateur"
        message="Êtes-vous sûr de vouloir supprimer cet utilisateur ? Cette action est irréversible et révoquera tous ses accès."
        confirmText="Supprimer"
        type="danger"
      />
    </div>
  );
}
