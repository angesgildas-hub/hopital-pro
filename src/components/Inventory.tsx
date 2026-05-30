import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Package, Plus, Search, Filter, Trash2, Edit3, AlertTriangle, ArrowUpDown, Download, X, Check } from 'lucide-react';

import ConfirmModal from './ConfirmModal';
import { useNotifications } from '../contexts/NotificationContext';
import { exportToExcel } from '../lib/exportUtils';
import { storage } from '../services/storage';

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  minLevel: number;
  unit: string;
  location: string;
  lastRestocked: string;
  status: 'En Stock' | 'Bas' | 'Rupture';
}

import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function Inventory() {
  const { t } = useLanguage();
  const { hasPermission, isAdmin, isMainAdmin } = usePermissions();
  const { addNotification } = useNotifications();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('Toutes');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id: string }>({ isOpen: false, id: '' });

  const categories = ['Toutes', 'Médical', 'Bureau', 'Entretien', 'Laboratoire'];

  const [formData, setFormData] = useState({
    name: '',
    category: 'Médical',
    quantity: 0,
    minLevel: 10,
    unit: 'Unités',
    location: '',
  });

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    try {
      const dataItems = await storage.list('inventory', undefined, 'name');
      const data = dataItems.map((item: any) => {
        const inventoryItem = { ...item } as InventoryItem;
        inventoryItem.status = inventoryItem.quantity <= 0 ? 'Rupture' : inventoryItem.quantity <= inventoryItem.minLevel ? 'Bas' : 'En Stock';
        return inventoryItem;
      });
      setItems(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('inventory', editingItem ? 'u' : 'c')) {
      alert(t('access_denied'));
      return;
    }
    try {
      if (editingItem) {
        await storage.update('inventory', editingItem.id, {
          ...formData,
        });
        addNotification({ title: 'Succès', message: 'Article mis à jour avec succès', type: 'success' });
      } else {
        await storage.create('inventory', {
          ...formData,
          lastRestocked: new Date().toISOString().split('T')[0]
        });
        addNotification({ title: 'Succès', message: 'Nouvel article ajouté', type: 'success' });
      }
      setShowModal(false);
      setEditingItem(null);
      setFormData({ name: '', category: 'Médical', quantity: 0, minLevel: 10, unit: 'Unités', location: '' });
      fetchItems();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async () => {
    if (!isMainAdmin) {
      alert(t('rights_required'));
      return;
    }
    try {
      await storage.delete('inventory', confirmDelete.id);
      addNotification({ title: 'Supprimé', message: 'L\'article a été retiré de l\'inventaire', type: 'success' });
      setConfirmDelete({ isOpen: false, id: '' });
      fetchItems();
    } catch (error) {
      console.error(error);
    }
  };

  const openEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      minLevel: item.minLevel,
      unit: item.unit,
      location: item.location,
    });
    setShowModal(true);
  };

  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === 'Toutes' || item.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-blue-600 rounded-2xl shadow-lg shadow-blue-200 dark:shadow-none">
              <Package className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('inventory')}</h1>
          </div>
          <p className="text-slate-500 font-medium ml-1">{t('inventory_subtitle')}</p>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={() => exportToExcel(items, 'Inventaire_Hospitalier')}
            className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm"
            title={t('export')}
          >
            <Download className="w-5 h-5" />
          </button>
          <button 
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-6 py-4 rounded-2xl font-bold shadow-lg shadow-blue-100 dark:shadow-none hover:bg-blue-700 transition-all uppercase text-[11px] tracking-widest"
          >
            <Plus className="w-4 h-4" /> {t('add_item')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-2 relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
          <input 
            type="text" 
            placeholder={t('search')} 
            className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/10 transition-all font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="relative">
          <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <select 
            className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] outline-none appearance-none font-medium cursor-pointer"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            {categories.map(c => <option key={c} value={c}>{c === 'Toutes' ? t('all') : c}</option>)}
          </select>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-[2rem] flex items-center justify-between">
          <span className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Total {t('inventory')}</span>
          <span className="text-2xl font-black text-slate-900 dark:text-white mr-2">{items.length}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <th className="p-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('item_name')}</th>
                <th className="p-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('category')}</th>
                <th className="p-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('quantity')}</th>
                <th className="p-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('location')}</th>
                <th className="p-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('status')}</th>
                <th className="p-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
              <AnimatePresence mode="popLayout">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-400">{t('loading')}</td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-400 italic">{t('no_recent_records')}</td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <motion.tr
                      layout
                      key={item.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="group hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all cursor-default"
                    >
                    <td className="p-6">
                      <p className="font-bold text-slate-900 dark:text-white text-sm uppercase tracking-tight">{item.name}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{t('updated_on')} {item.lastRestocked}</p>
                    </td>
                    <td className="p-6">
                      <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-full text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">
                        {item.category}
                      </span>
                    </td>
                    <td className="p-6">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-black ${
                          item.status === 'Rupture' ? 'text-red-600' : item.status === 'Bas' ? 'text-amber-600' : 'text-emerald-600'
                        }`}>
                          {item.quantity} {item.unit}
                        </span>
                        {item.status !== 'En Stock' && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                      </div>
                      <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter mt-0.5">{t('min_level')}: {item.minLevel}</p>
                    </td>
                    <td className="p-6 text-sm font-medium text-slate-500">{item.location || '-'}</td>
                    <td className="p-6">
                      <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        item.status === 'En Stock' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' : 
                        item.status === 'Bas' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' : 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400'
                      }`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${
                          item.status === 'En Stock' ? 'bg-emerald-500' : 
                          item.status === 'Bas' ? 'bg-amber-500' : 'bg-red-500'
                        }`} />
                        {item.status === 'En Stock' ? t('in_stock') : item.status === 'Bas' ? t('low_stock') : t('out_of_stock')}
                      </div>
                    </td>
                    <td className="p-6 text-right">
                      {isMainAdmin && (
                        <div className="flex items-center justify-end gap-2 group-hover:opacity-100 opacity-0 transition-opacity">
                          <button 
                            onClick={() => openEdit(item)}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => setConfirmDelete({ isOpen: true, id: item.id })}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </motion.tr>
                ))
              )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden border border-white dark:border-slate-800"
            >
              <form onSubmit={handleSubmit}>
                <div className="px-8 py-6 bg-blue-600 flex items-center justify-between text-white">
                  <h2 className="text-xl font-black uppercase tracking-tight">{editingItem ? 'Modifier l\'article' : 'Nouvel Article'}</h2>
                  <button type="button" onClick={() => setShowModal(false)} className="hover:rotate-90 transition-transform">
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Nom de l'article</label>
                    <input 
                      required 
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-4 focus:ring-4 focus:ring-blue-100 outline-none transition-all font-bold text-slate-700 dark:text-white"
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      placeholder="Ex: Compresses Stériles"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Catégorie</label>
                      <select 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-4 focus:ring-4 focus:ring-blue-100 outline-none transition-all font-bold text-slate-700 dark:text-white appearance-none cursor-pointer"
                        value={formData.category}
                        onChange={e => setFormData({...formData, category: e.target.value})}
                      >
                        {categories.filter(c => c !== 'Toutes').map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Unité</label>
                      <input 
                        required 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-4 focus:ring-4 focus:ring-blue-100 outline-none transition-all font-bold text-slate-700 dark:text-white"
                        value={formData.unit}
                        onChange={e => setFormData({...formData, unit: e.target.value})}
                        placeholder="Boîtes, Unités, Litres..."
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Quantité Actuelle</label>
                      <input 
                        type="number"
                        required 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-4 focus:ring-4 focus:ring-blue-100 outline-none transition-all font-black text-slate-700 dark:text-white"
                        value={formData.quantity}
                        onChange={e => setFormData({...formData, quantity: parseInt(e.target.value) || 0})}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Seuil Alerte</label>
                      <input 
                        type="number"
                        required 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-4 focus:ring-4 focus:ring-blue-100 outline-none transition-all font-black text-slate-700 dark:text-white"
                        value={formData.minLevel}
                        onChange={e => setFormData({...formData, minLevel: parseInt(e.target.value) || 0})}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Emplacement</label>
                    <input 
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-4 focus:ring-4 focus:ring-blue-100 outline-none transition-all font-bold text-slate-700 dark:text-white"
                      value={formData.location}
                      onChange={e => setFormData({...formData, location: e.target.value})}
                      placeholder="Ex: Étagère A-04"
                    />
                  </div>
                </div>

                <div className="p-8 bg-slate-50 dark:bg-slate-800/50 flex gap-4">
                  <button 
                    type="button" 
                    onClick={() => setShowModal(false)}
                    className="flex-1 px-6 py-4 rounded-2xl font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all uppercase text-[11px] tracking-widest"
                  >
                    Annuler
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 bg-blue-600 text-white px-6 py-4 rounded-2xl font-bold shadow-lg shadow-blue-100 dark:shadow-none hover:bg-blue-700 transition-all uppercase text-[11px] tracking-widest flex items-center justify-center gap-2"
                  >
                    <Check className="w-4 h-4" /> {editingItem ? 'Mettre à jour' : 'Confirmer l\'ajout'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal 
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ isOpen: false, id: '' })}
        onConfirm={handleDelete}
        title="Supprimer l'article ?"
        message="Cette action retirera définitivement cet article de l'inventaire. Êtes-vous sûr ?"
      />
    </div>
  );
}
