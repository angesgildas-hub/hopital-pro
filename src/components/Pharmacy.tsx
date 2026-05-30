import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Pill, Plus, Search, X, AlertTriangle, Package, FileText, ClipboardList, TrendingDown, Edit3, Trash2, CheckCircle, CalendarDays, Bell, Eye, Download, Printer, User, Stethoscope } from 'lucide-react';

import ConfirmModal from './ConfirmModal';
import { useNotifications } from '../contexts/NotificationContext';
import { differenceInDays, parseISO } from 'date-fns';
import { generatePrescriptionPDF } from '../lib/exportUtils';
import { storage } from '../services/storage';

import { logAction } from '../lib/auditUtils';

import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

type Tab = 'inventory' | 'prescriptions';

interface Medication {
  id: string;
  name: string;
  stock: number;
  minStock: number;
  unit: string;
  expiryDate?: string;
  price: number;
  description?: string;
  category?: string;
}

export default function Pharmacy() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<Tab>('inventory');
  const [medications, setMedications] = useState<Medication[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [establishment, setEstablishment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [showMedModal, setShowMedModal] = useState(false);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [showViewPrescription, setShowViewPrescription] = useState<any | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id: string; type: 'med' | 'pres' }>({ isOpen: false, id: '', type: 'med' });
  
  const { addNotification } = useNotifications();
  const { hasPermission, isAdmin, isMainAdmin, userEmail } = usePermissions();
  
  const [medFormData, setMedFormData] = useState({
    name: '',
    description: '',
    stock: 0,
    minStock: 5,
    price: 0,
    unit: 'Boîte',
    category: 'Général',
    expiryDate: ''
  });

  const [presFormData, setPresFormData] = useState({
    patientId: '',
    doctorName: '',
    items: [{ medicationId: '', medicationName: '', dosage: '', duration: '' }]
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const meds = await storage.list('medications', undefined, 'name');
      setMedications(meds as Medication[]);

      const pres = await storage.list('prescriptions', undefined, 'createdAt');
      setPrescriptions(pres);

      const pat = await storage.list('patients');
      setPatients(pat);

      const settings = await storage.get('settings', 'global');
      if (settings) setEstablishment(settings);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleMedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('pharmacy', 'c')) {
      alert(t('access_denied'));
      return;
    }
    try {
      const docRes = await storage.create('medications', {
        ...medFormData,
      });
      await logAction('Pharmacy', 'CREATE', `Ajout du médicament ${medFormData.name}`, docRes.id);
      addNotification({
        title: 'Médicament Ajouté',
        message: `${medFormData.name} a été ajouté à l'inventaire.`,
        type: 'success'
      });
      setShowMedModal(false);
      setMedFormData({ name: '', description: '', stock: 0, minStock: 5, price: 0, unit: 'Boîte', category: 'Général', expiryDate: '' });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handlePresSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('pharmacy', 'c')) {
      alert(t('access_denied'));
      return;
    }
    try {
      const patient = patients.find(p => p.id === presFormData.patientId);
      const payload = {
        ...presFormData,
        patientName: `${patient.firstName} ${patient.lastName}`,
        date: new Date().toISOString().split('T')[0],
        status: 'Active',
      };
      const docRes = await storage.create('prescriptions', payload);
      await logAction('Pharmacy', 'CREATE', `Nouvelle ordonnance pour ${payload.patientName}`, docRes.id);
      setShowPrescriptionModal(false);
      setPresFormData({ patientId: '', doctorName: '', items: [{ medicationId: '', medicationName: '', dosage: '', duration: '' }] });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const updateMedStock = async (id: string, newStock: number) => {
    if (!hasPermission('pharmacy', 'u')) {
      alert(t('access_denied'));
      return;
    }
    try {
      const med = medications.find(m => m.id === id);
      await storage.update('medications', id, { 
        stock: newStock
      });
      await logAction('Pharmacy', 'UPDATE', `Mise à jour stock ${med?.name}: ${med?.stock} -> ${newStock}`, id, { oldValue: med?.stock, newValue: newStock });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const deliverPrescription = async (prescription: any) => {
    if (!hasPermission('pharmacy', 'u')) {
      alert(t('access_denied'));
      return;
    }
    try {
      // Basic sequential update (Transaction-like behavior simplified for storage service)
      for (const item of prescription.items) {
        const med = medications.find(m => m.id === item.medicationId);
        if (!med) throw new Error(`${t('medication_not_found')} ${item.medicationName}`);
        
        const currentStock = med.stock;
        const quantityToDeduct = 1;
        
        if (currentStock < quantityToDeduct) {
          throw new Error(`${t('insufficient_stock_for')} ${med.name}`);
        }

        await storage.update('medications', item.medicationId, {
          stock: currentStock - quantityToDeduct
        });
      }

      await storage.update('prescriptions', prescription.id, { 
        status: 'Délivrée'
      });

      await logAction('Pharmacy', 'DELIVER', `Délivrance ordonnance pour ${prescription.patientName}`, prescription.id);

      addNotification({
        title: t('prescription_delivered'),
        message: `${t('medication_delivered_msg')} ${prescription.patientName}.`,
        type: 'success'
      });
      fetchData();
    } catch (error: any) {
      console.error(error);
      alert(error.message || t('delivery_error'));
    }
  };

  const handleDeleteMed = async (id: string) => {
    if (!isMainAdmin) {
      alert(t('rights_required'));
      return;
    }
    try {
      const med = medications.find(m => m.id === id);
      await storage.delete('medications', id);
      await logAction('Pharmacy', 'DELETE', `Suppression médicament ${med?.name}`, id);
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleDeletePres = async (id: string) => {
    if (!isMainAdmin) {
      alert(t('rights_required'));
      return;
    }
    try {
      const pres = prescriptions.find(p => p.id === id);
      await storage.delete('prescriptions', id);
      await logAction('Pharmacy', 'DELETE', `Suppression ordonnance de ${pres?.patientName}`, id);
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handlePrintPrescription = (pres: any) => {
    generatePrescriptionPDF(pres, establishment, userEmail || 'Inconnu');
  };

  const filteredMeds = medications.filter(m => m.name.toLowerCase().includes(searchTerm.toLowerCase()));
  const filteredPres = prescriptions.filter(p => p.patientName.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('pharmacy')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('pharmacy_subtitle')}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowMedModal(true)}
            className="flex items-center gap-2 bg-slate-900 dark:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg hover:bg-slate-800 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t('add_item')}
          </button>
          <button
            onClick={() => setShowPrescriptionModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-blue-200 dark:shadow-none hover:bg-blue-700 transition-all"
          >
            <ClipboardList className="w-4 h-4" />
            {t('prescriptions')}
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl w-fit">
        <button
          onClick={() => setActiveTab('inventory')}
          className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'inventory' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t('inventory')}
        </button>
        <button
          onClick={() => setActiveTab('prescriptions')}
          className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'prescriptions' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t('prescriptions')}
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
        <Search className="w-5 h-5 text-slate-400" />
        <input
          type="text"
          placeholder={t('search')}
          className="flex-1 bg-transparent border-none focus:ring-0 text-slate-700 dark:text-white outline-none placeholder:italic"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="space-y-4">
        {activeTab === 'inventory' ? (
          loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 animate-pulse"></div>
            ))
          ) : filteredMeds.length === 0 ? (
            <div className="py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 italic">
              {t('no_recent_records')}
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {filteredMeds.map((med) => (
                <motion.div
                  key={med.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:border-slate-300 transition-all group"
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${med.stock <= med.minStock ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-600'} transition-colors`}>
                      <Pill className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-slate-900">{med.name}</p>
                        {med.stock <= med.minStock && (
                          <span className="flex items-center gap-1 text-[9px] font-bold text-red-600 uppercase bg-red-50 px-1.5 py-0.5 rounded border border-red-100">
                            <AlertTriangle className="w-3 h-3" /> Rupture imminente
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 italic font-medium">{med.category} • {med.unit}</p>
                    </div>
                  </div>

                  <div className="hidden md:flex items-center gap-12">
                    <div className="text-left w-32">
                      <p className="text-[10px] text-slate-400 uppercase font-bold tracking-tight mb-0.5">Stock Actuel</p>
                      <div className="flex items-center gap-2">
                        <p className={`text-sm font-bold ${med.stock <= med.minStock ? 'text-red-600' : 'text-slate-900'}`}>{med.stock}</p>
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${med.stock <= med.minStock ? 'bg-red-500' : 'bg-blue-500'}`} 
                            style={{ width: `${Math.min(100, (med.stock / 50) * 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                    <div className="text-left w-24">
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-tight mb-0.5">Prix Unitaire</p>
                      <p className="text-sm font-black text-slate-900 dark:text-white uppercase">{med.price} F CFA</p>
                    </div>
                  </div>

                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => updateMedStock(med.id, med.stock + 10)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                        title="Ajouter 10 unités"
                      >
                        <Package className="w-5 h-5" />
                      </button>
                      {isMainAdmin && (
                        <button 
                          onClick={() => setConfirmDelete({ isOpen: true, id: med.id, type: 'med' })}
                          className="p-2 text-slate-300 hover:text-red-600 rounded-xl transition-all"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )
        ) : (
          loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 bg-white rounded-2xl border border-slate-100 animate-pulse"></div>
            ))
          ) : filteredPres.length === 0 ? (
            <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 italic font-medium">{t('no_prescriptions_found')}</div>
          ) : (
            <AnimatePresence mode="popLayout">
              {filteredPres.map((pres) => (
                <motion.div
                  key={pres.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:border-blue-200 transition-all group"
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${pres.status === 'Délivrée' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'}`}>
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{pres.patientName}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">
                        {t('prescribed_by')} Dr. {pres.doctorName} • {pres.items.length} {t('medications')}
                      </p>
                    </div>
                  </div>

                  <div className="hidden md:flex items-center gap-8">
                    <div className="text-left">
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-tight mb-0.5">{t('date')}</p>
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{pres.date}</p>
                    </div>
                    <div className="text-center w-28">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ring-1 ${
                        pres.status === 'Délivrée' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 ring-emerald-100 dark:ring-emerald-800' : 
                        'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 ring-blue-100 dark:ring-blue-800'
                      }`}>
                        {pres.status === 'Délivrée' && <CheckCircle className="w-3 h-3" />}
                        {pres.status === 'Délivrée' ? t('delivered') : t('active')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setShowViewPrescription(pres)}
                      className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                      title={t('view_prescription')}
                    >
                      <Eye className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => handlePrintPrescription(pres)}
                      className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all"
                      title={t('download_print')}
                    >
                      <Download className="w-5 h-5" />
                    </button>
                    {pres.status === 'Active' && (
                      <button 
                        onClick={() => deliverPrescription(pres)}
                        className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-lg text-xs font-bold hover:bg-emerald-100 transition-colors"
                      >
                        {t('deliver')}
                      </button>
                    )}
                    {isMainAdmin && (
                      <button 
                        onClick={() => setConfirmDelete({ isOpen: true, id: pres.id, type: 'pres' })}
                        className="p-2.5 text-slate-300 hover:text-red-600 rounded-xl transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )
        )}
      </div>

      {/* Medication Modal */}
      <AnimatePresence>
        {showMedModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden">
               <form onSubmit={handleMedSubmit}>
                  <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                    <h2 className="text-xl font-bold uppercase tracking-tight">{t('medication_stock')}</h2>
                    <button type="button" onClick={() => setShowMedModal(false)} className="hover:rotate-90 transition-transform"><X className="w-6 h-6" /></button>
                  </div>
                  <div className="p-6 md:p-8 space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('medication_name')}</label>
                      <input required type="text" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white" value={medFormData.name} onChange={e => setMedFormData({...medFormData, name: e.target.value})} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('initial_stock')}</label>
                        <input required type="number" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white" value={medFormData.stock} onChange={e => setMedFormData({...medFormData, stock: Number(e.target.value)})} />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('alert_threshold')}</label>
                        <input required type="number" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white" value={medFormData.minStock} onChange={e => setMedFormData({...medFormData, minStock: Number(e.target.value)})} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('unit_price')} ({establishment?.currency || 'F CFA'})</label>
                        <input required type="number" step="1" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white font-black" value={medFormData.price} onChange={e => setMedFormData({...medFormData, price: Number(e.target.value)})} />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('unit')}</label>
                        <select className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white" value={medFormData.unit} onChange={e => setMedFormData({...medFormData, unit: e.target.value})}>
                          <option value="Boîte">{t('box')}</option>
                          <option value="Flacon">{t('vial')}</option>
                          <option value="Ampoule">{t('ampoule')}</option>
                          <option value="Carton">{t('carton')}</option>
                          <option value="Plaquette">{t('tablet_strip')}</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('expiry_date')}</label>
                      <input type="date" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white" value={medFormData.expiryDate} onChange={e => setMedFormData({...medFormData, expiryDate: e.target.value})} />
                    </div>
                  </div>
                  <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3 text-sm">
                    <button type="button" onClick={() => setShowMedModal(false)} className="px-6 py-2.5 rounded-xl font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all">{t('cancel')}</button>
                    <button type="submit" className="px-10 py-2.5 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none transition-all text-xs tracking-widest uppercase">{t('save')}</button>
                  </div>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Prescription Modal */}
      <AnimatePresence>
        {showPrescriptionModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-xl shadow-2xl overflow-hidden shadow-indigo-500/10">
               <form onSubmit={handlePresSubmit}>
                  <div className="px-8 py-6 bg-blue-600 dark:bg-indigo-600 border-b border-blue-500 dark:border-indigo-500 flex items-center justify-between text-white">
                    <h2 className="text-xl font-bold uppercase tracking-tight">Nouvelle Ordonnance</h2>
                    <button type="button" onClick={() => setShowPrescriptionModal(false)} className="hover:rotate-90 transition-transform"><X className="w-6 h-6" /></button>
                  </div>
                  <div className="p-6 md:p-8 space-y-6 max-h-[60vh] overflow-y-auto">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">Patient</label>
                        <select required className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white" value={presFormData.patientId} onChange={e => setPresFormData({...presFormData, patientId: e.target.value})}>
                           <option value="">Sélectionner...</option>
                           {patients.map(p => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">Médecin Prescripteur</label>
                        <input required type="text" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white" value={presFormData.doctorName} onChange={e => setPresFormData({...presFormData, doctorName: e.target.value})} />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between px-1">
                         <label className="block text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-widest">Liste des Médicaments</label>
                         <button type="button" className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-tighter hover:underline" onClick={() => setPresFormData({...presFormData, items: [...presFormData.items, { medicationId: '', medicationName: '', dosage: '', duration: '' }]})}>+ Ajouter un item</button>
                      </div>
                      {presFormData.items.map((item, idx) => (
                        <div key={idx} className="p-5 bg-slate-50 dark:bg-slate-800/50 rounded-[1.5rem] border border-slate-100 dark:border-slate-700 space-y-3 relative overflow-hidden">
                           <div className="absolute top-0 right-0 p-2 opacity-10 font-black text-4xl select-none">#{idx + 1}</div>
                           <select required className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-white font-bold" value={item.medicationId} onChange={e => {
                              const newItems = [...presFormData.items];
                              const med = medications.find(m => m.id === e.target.value);
                              newItems[idx].medicationId = e.target.value;
                              newItems[idx].medicationName = med?.name || '';
                              setPresFormData({...presFormData, items: newItems});
                           }}>
                              <option value="">Choisir Médicament...</option>
                              {medications.map(m => <option key={m.id} value={m.id}>{m.name} (Stock: {m.stock})</option>)}
                           </select>
                           <div className="grid grid-cols-2 gap-3">
                              <input placeholder="Posologie (ex: 1 cp matin)" className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-600 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500" value={item.dosage} onChange={e => {
                                 const newItems = [...presFormData.items];
                                 newItems[idx].dosage = e.target.value;
                                 setPresFormData({...presFormData, items: newItems});
                              }} />
                              <input placeholder="Durée (ex: 7 jours)" className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-600 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500" value={item.duration} onChange={e => {
                                 const newItems = [...presFormData.items];
                                 newItems[idx].duration = e.target.value;
                                 setPresFormData({...presFormData, items: newItems});
                              }} />
                           </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
                    <button type="button" onClick={() => setShowPrescriptionModal(false)} className="px-6 py-2.5 rounded-xl font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-sm">Annuler</button>
                    <button type="submit" className="px-8 py-2.5 bg-indigo-600 text-white rounded-xl font-black shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all text-[10px] tracking-widest uppercase">Générer Ordonnance</button>
                  </div>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ ...confirmDelete, isOpen: false })}
        onConfirm={() => confirmDelete.type === 'med' ? handleDeleteMed(confirmDelete.id) : handleDeletePres(confirmDelete.id)}
        title={confirmDelete.type === 'med' ? 'Supprimer le médicament' : 'Supprimer l\'ordonnance'}
        message={confirmDelete.type === 'med' ? 'Voulez-vous supprimer ce médicament de l\'inventaire ?' : 'Voulez-vous supprimer cette ordonnance définitivement ?'}
        confirmText="Supprimer"
      />

      {/* View Prescription Modal */}
      <AnimatePresence>
        {showViewPrescription && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2rem] w-full max-md shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 text-left">
               <div className="px-6 py-4 bg-blue-600 border-b border-blue-500 flex items-center justify-between text-white print:hidden">
                  <h2 className="text-lg font-bold uppercase tracking-tight">Détails Ordonnance</h2>
                  <div className="flex items-center gap-2">
                    <button onClick={() => window.print()} className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"><Printer className="w-5 h-5" /></button>
                    <button onClick={() => setShowViewPrescription(null)} className="hover:rotate-90 transition-transform"><X className="w-5 h-5" /></button>
                  </div>
               </div>

               <div className="p-8 space-y-6 bg-white dark:bg-slate-900 print:p-0">
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                       <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Ordonnance</h3>
                       <div className="text-right">
                          <p className="text-[10px] text-slate-400 font-bold uppercase">Date</p>
                          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{showViewPrescription.date}</p>
                       </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-6 py-4 border-y border-slate-100 dark:border-slate-800">
                       <div>
                          <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-black mb-1.5 tracking-tighter">Patient</p>
                          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-black text-sm uppercase">
                             <User className="w-4 h-4 text-blue-500" />
                             {showViewPrescription.patientName}
                          </div>
                       </div>
                       <div>
                          <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-black mb-1.5 tracking-tighter">Médecin</p>
                          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-black text-sm uppercase">
                             <Stethoscope className="w-4 h-4 text-blue-500" />
                             Dr. {showViewPrescription.doctorName}
                          </div>
                       </div>
                    </div>

                    <div className="space-y-4">
                       <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-black tracking-widest px-1">Médications Prescrites</p>
                       <div className="space-y-2">
                          {showViewPrescription.items.map((item: any, idx: number) => (
                             <div key={idx} className="p-4 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl flex items-center justify-between">
                                <div>
                                   <p className="text-sm font-bold text-slate-900 dark:text-white">{item.medicationName}</p>
                                   <p className="text-[10px] text-slate-500 font-medium italic">{item.dosage}</p>
                                </div>
                                <div className="text-right">
                                   <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-full">{item.duration}</span>
                                </div>
                             </div>
                          ))}
                       </div>
                    </div>

                    <div className="pt-8 text-center text-slate-300 dark:text-slate-600 italic text-[10px]">
                       Document généré électroniquement par le système de gestion hospitalière.
                    </div>
                  </div>
               </div>

               <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end print:hidden">
                  <button onClick={() => setShowViewPrescription(null)} className="px-8 py-2 bg-blue-600 text-white rounded-xl font-bold uppercase text-[10px] shadow-lg shadow-blue-100 transition-all">Fermer</button>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
