import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Search, Plus, Trash2, Edit3, X, UserPlus, Info, CreditCard, Eye, Calendar, Phone, Mail, MapPin, Droplets, AlertTriangle, ChevronRight, ChevronLeft, Save } from 'lucide-react';

import { generateMatricule } from '../lib/matriculeUtils';
import ConfirmModal from './ConfirmModal';
import { logAction } from '../lib/auditUtils';
import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';
import { storage } from '../services/storage';

export default function Patients() {
  const { hasPermission, isAdmin, isMainAdmin } = usePermissions();
  const { t } = useLanguage();
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const PAGE_SIZE = 10;

  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState<any | null>(null);
  const [showViewModal, setShowViewModal] = useState<any | null>(null);
  const [activeViewTab, setActiveViewTab] = useState<'info' | 'history'>('info');
  const [patientHistory, setPatientHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showConsultationModal, setShowConsultationModal] = useState(false);
  const [consultationForm, setConsultationForm] = useState({
    date: new Date().toISOString().split('T')[0],
    symptoms: '',
    diagnosis: '',
    treatment: '',
    notes: '',
    vitals: {
      weight: '',
      temp: '',
      bp: '',
      heartRate: ''
    }
  });

  useEffect(() => {
    if (showViewModal) {
      fetchPatientHistory(showViewModal.id);
      setActiveViewTab('info');
    }
  }, [showViewModal]);

  const fetchPatientHistory = async (patientId: string) => {
    setLoadingHistory(true);
    try {
      const history: any[] = [];
      
      // Fetch Appointments
      const appointments = await storage.list('appointments', [{ field: 'patientId', operator: '==', value: patientId }]);
      appointments.forEach((d: any) => history.push({ ...d, type: 'appointment' }));

      // Fetch Billing
      const billing = await storage.list('billing', [{ field: 'patientId', operator: '==', value: patientId }]);
      billing.forEach((d: any) => history.push({ ...d, type: 'billing' }));

      // Fetch Lab
      const lab = await storage.list('lab_analyses', [{ field: 'patientId', operator: '==', value: patientId }]);
      lab.forEach((d: any) => history.push({ ...d, type: 'lab' }));

      // Fetch Consultations (Medical Records)
      const consultations = await storage.list('consultations', [{ field: 'patientId', operator: '==', value: patientId }]);
      consultations.forEach((d: any) => history.push({ ...d, type: 'consultation' }));

      // Sort by date desc
      history.sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setPatientHistory(history);
    } catch (error) {
      console.error("Timeline error:", error);
    } finally {
      setLoadingHistory(false);
    }
  };
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id: string }>({ isOpen: false, id: '' });
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    birthDate: '',
    gender: 'M',
    phone: '',
    email: '',
    address: '',
    bloodType: '',
    allergies: '',
    medicalHistory: ''
  });

  const fetchPatients = async (isMore = false) => {
    try {
      if (isMore) setLoadingMore(true);
      else setLoading(true);

      const allPatients = await storage.list('patients', undefined, 'createdAt');
      
      // Basic paging for demo (local) or direct for cloud
      setPatients(allPatients);
      setHasMore(false); // Simplified for local sync
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  const handleEdit = (p: any) => {
    setEditingPatient(p);
    setFormData({
      firstName: p.firstName || '',
      lastName: p.lastName || '',
      birthDate: p.birthDate || '',
      gender: p.gender || 'M',
      phone: p.phone || '',
      email: p.email || '',
      address: p.address || '',
      bloodType: p.bloodType || '',
      allergies: Array.isArray(p.allergies) ? p.allergies.join(', ') : '',
      medicalHistory: p.medicalHistory || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('patients', editingPatient ? 'u' : 'c')) {
      alert(t('access_denied'));
      return;
    }
    try {
      const payload = {
        ...formData,
        allergies: formData.allergies.split(',').map(a => a.trim()).filter(a => a),
      };

      if (editingPatient) {
        await storage.update('patients', editingPatient.id, payload);
        await logAction('Patients', 'UPDATE', `Mise à jour du patient ${payload.firstName} ${payload.lastName}`, editingPatient.id, { oldValue: editingPatient, newValue: payload });
      } else {
        const matricule = await generateMatricule('patient');
        const docRes = await storage.create('patients', {
          ...payload,
          matricule,
        });
        await logAction('Patients', 'CREATE', `Enregistrement du patient ${payload.firstName} ${payload.lastName}`, docRes.id);
      }

      setShowModal(false);
      setEditingPatient(null);
      setFormData({
        firstName: '', lastName: '', birthDate: '', gender: 'M',
        phone: '', email: '', address: '', bloodType: '',
        allergies: '', medicalHistory: ''
      });
      fetchPatients();
    } catch (error: any) {
      console.error("Submit error:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isMainAdmin) {
      alert(t('rights_required'));
      return;
    }
    try {
      const patient = patients.find(p => p.id === id);
      await storage.delete('patients', id);
      await logAction('Patients', 'DELETE', `Suppression du patient ${patient?.firstName} ${patient?.lastName}`, id);
      fetchPatients();
    } catch (error: any) {
      console.error("Delete error:", error);
    }
  };

  const filteredPatients = patients.filter(p => 
    `${p.firstName} ${p.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.matricule?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showViewModal) return;

    try {
      const payload = {
        patientId: showViewModal.id,
        patientName: `${showViewModal.firstName} ${showViewModal.lastName}`,
        ...consultationForm,
        userId: storage.getMode() === 'local' ? 'admin' : undefined // Basic ID for audit
      };

      const docRes = await storage.create('consultations', payload);
      await logAction('Patients', 'CREATE', `Nouvelle consultation pour ${payload.patientName}`, docRes.id);
      
      setShowConsultationModal(false);
      setConsultationForm({
        date: new Date().toISOString().split('T')[0],
        symptoms: '',
        diagnosis: '',
        treatment: '',
        notes: '',
        vitals: { weight: '', temp: '', bp: '', heartRate: '' }
      });
      fetchPatientHistory(showViewModal.id);
    } catch (error) {
      console.error("Error adding consultation:", error);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('patients')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('patients_subtitle')}</p>
        </div>
        {hasPermission('patients', 'c') && (
          <button
            onClick={() => { setEditingPatient(null); setFormData({ firstName: '', lastName: '', birthDate: '', gender: 'M', phone: '', email: '', address: '', bloodType: '', allergies: '', medicalHistory: '' }); setShowModal(true); }}
            className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl font-semibold shadow-lg shadow-blue-200 dark:shadow-none hover:bg-blue-700 transition-all"
            id="add-patient-btn"
          >
            <UserPlus className="w-5 h-5" />
            {t('add_patient')}
          </button>
        )}
      </header>

      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
        <Search className="w-5 h-5 text-slate-400" />
        <input
          type="text"
          placeholder={t('search')}
          className="flex-1 bg-transparent border-none focus:ring-0 text-slate-700 dark:text-white outline-none placeholder:italic"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          id="patient-search"
        />
      </div>

      <div className="space-y-4">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 animate-pulse"></div>
          ))
        ) : filteredPatients.length === 0 ? (
          <div className="py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 italic">
            {t('no_recent_records')}
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {filteredPatients.map((p) => (
              <motion.div
                key={p.id}
                id={`patient-${p.id}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:border-blue-200 dark:hover:border-blue-600 transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 font-bold group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shadow-sm">
                    {p.firstName[0]}{p.lastName[0]}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900 dark:text-white">{p.firstName} {p.lastName}</p>
                      <span className="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded font-mono font-bold tracking-tighter">
                        {p.matricule || 'Sans ID'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">
                      {p.gender === 'M' ? t('male') : p.gender === 'F' ? t('female') : t('other')} • {t('born_at')} {p.birthDate}
                    </p>
                  </div>
                </div>

                <div className="hidden md:flex items-center gap-8">
                  <div className="text-left w-32">
                    <p className="text-[10px] text-slate-400 uppercase font-bold tracking-tight mb-0.5">{t('contact')}</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">{p.phone}</p>
                  </div>
                  <div className="text-left w-20">
                    <p className="text-[10px] text-slate-400 uppercase font-bold tracking-tight mb-0.5">{t('blood_type')}</p>
                    <span className="px-2 py-0.5 rounded bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-[10px] font-bold ring-1 ring-red-100 dark:ring-red-900/40 uppercase text-center block">
                      {p.bloodType || 'N/A'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setShowViewModal(p)}
                    className="p-2.5 text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all"
                    title="Voir Détails"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  {isAdmin && hasPermission('patients', 'u') && (
                    <button 
                      onClick={() => handleEdit(p)}
                      className="p-2.5 text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all"
                      title="Modifier"
                    >
                      <Edit3 className="w-5 h-5" />
                    </button>
                  )}
                  {isAdmin && hasPermission('patients', 'd') && (
                    <button 
                      onClick={() => setConfirmDelete({ isOpen: true, id: p.id })}
                      className="p-2.5 text-slate-300 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"
                      title="Supprimer"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}

        {hasMore && !searchTerm && (
          <div className="flex justify-center pt-4">
            <button
              onClick={() => fetchPatients(true)}
              disabled={loadingMore}
              className="flex items-center gap-2 px-6 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition-all disabled:opacity-50"
            >
              {loadingMore ? 'Chargement...' : 'Voir plus'}
              {!loadingMore && <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showConsultationModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <form onSubmit={handleAddConsultation} className="flex flex-col h-full overflow-hidden">
                <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-500 text-white rounded-xl shadow-lg ring-1 ring-white/20">
                      <Plus className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold uppercase tracking-tight">Nouvelle Consultation</h2>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Saisie des observations cliniques</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setShowConsultationModal(false)} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="p-8 space-y-6 overflow-y-auto">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Date</label>
                      <input
                        type="date"
                        required
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                        value={consultationForm.date}
                        onChange={(e) => setConsultationForm({ ...consultationForm, date: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Paramètres Vitaux</p>
                    <div className="grid grid-cols-4 gap-4">
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Poids (kg)</label>
                        <input
                          type="text"
                          placeholder="75"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                          value={consultationForm.vitals.weight}
                          onChange={(e) => setConsultationForm({ ...consultationForm, vitals: { ...consultationForm.vitals, weight: e.target.value } })}
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">T° (°C)</label>
                        <input
                          type="text"
                          placeholder="37.5"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                          value={consultationForm.vitals.temp}
                          onChange={(e) => setConsultationForm({ ...consultationForm, vitals: { ...consultationForm.vitals, temp: e.target.value } })}
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Tension</label>
                        <input
                          type="text"
                          placeholder="12/8"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                          value={consultationForm.vitals.bp}
                          onChange={(e) => setConsultationForm({ ...consultationForm, vitals: { ...consultationForm.vitals, bp: e.target.value } })}
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Freq. Card.</label>
                        <input
                          type="text"
                          placeholder="80"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                          value={consultationForm.vitals.heartRate}
                          onChange={(e) => setConsultationForm({ ...consultationForm, vitals: { ...consultationForm.vitals, heartRate: e.target.value } })}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Motifs / Symptômes</label>
                      <textarea
                        rows={2}
                        required
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                        value={consultationForm.symptoms}
                        onChange={(e) => setConsultationForm({ ...consultationForm, symptoms: e.target.value })}
                        placeholder="Quels sont les plaintes du patient ?"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Diagnostic</label>
                      <textarea
                        rows={2}
                        required
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                        value={consultationForm.diagnosis}
                        onChange={(e) => setConsultationForm({ ...consultationForm, diagnosis: e.target.value })}
                        placeholder="Conclusions médicales"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Traitement / Ordonnance</label>
                      <textarea
                        rows={2}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                        value={consultationForm.treatment}
                        onChange={(e) => setConsultationForm({ ...consultationForm, treatment: e.target.value })}
                        placeholder="Médicaments, examens complémentaires, repos..."
                      />
                    </div>
                  </div>
                </div>

                <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowConsultationModal(false)}
                    className="px-6 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all text-xs uppercase"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-black shadow-lg shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 transition-all flex items-center gap-2 uppercase text-[10px] tracking-widest"
                  >
                    <Save className="w-5 h-5" />
                    Enregistrer le Dossier
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <form onSubmit={handleSubmit} className="flex flex-col h-full overflow-hidden">
              <div className="flex items-center justify-between gap-4">
                <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white flex-1">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-500 text-white rounded-xl shadow-lg ring-1 ring-white/20">
                      <Plus className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold uppercase tracking-tight">{editingPatient ? 'Modifier le Patient' : 'Nouveau Patient'}</h2>
                      <p className="text-[10px] font-bold uppercase tracking-widest opacity-80 italic">{editingPatient ? `ID: ${editingPatient.matricule}` : 'Enregistrement dossier médical'}</p>
                    </div>
                  </div>
                </div>
                <button type="button" onClick={() => setShowModal(false)} className="mr-6 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all">
                  <X className="w-6 h-6" />
                </button>
              </div>

                <div className="p-8 space-y-6 overflow-y-auto">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Prénom</label>
                      <input
                        type="text"
                        required
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        value={formData.firstName}
                        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Nom</label>
                      <input
                        type="text"
                        required
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        value={formData.lastName}
                        onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('birth_date')}</label>
                      <input
                        type="date"
                        required
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        value={formData.birthDate}
                        onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('gender')}</label>
                      <select
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        value={formData.gender}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      >
                        <option value="M">{t('male')}</option>
                        <option value="F">{t('female')}</option>
                        <option value="Autre">{t('other')}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('phone')}</label>
                      <input
                        type="tel"
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('email')}</label>
                      <input
                        type="email"
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('blood_type')}</label>
                    <select
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      value={formData.bloodType}
                      onChange={(e) => setFormData({ ...formData, bloodType: e.target.value })}
                    >
                      <option value="">{t('select')}</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('allergies_hint')}</label>
                    <input
                      type="text"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      value={formData.allergies}
                      onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('medical_history')}</label>
                    <textarea
                      rows={3}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-700 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
                      value={formData.medicalHistory}
                      onChange={(e) => setFormData({ ...formData, medicalHistory: e.target.value })}
                    />
                  </div>
                </div>

                <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-6 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 dark:shadow-none hover:bg-blue-700 transition-all flex items-center gap-2 uppercase text-[10px] tracking-widest"
                  >
                    <CreditCard className="w-5 h-5" />
                    {editingPatient ? t('update') : t('save')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {showViewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-4xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row h-[85vh] md:h-[600px]"
            >
              {/* Left Column: Profile Card */}
              <div className="w-full md:w-80 bg-slate-50 dark:bg-slate-800/50 border-r border-slate-100 dark:border-slate-800 flex flex-col">
                <div className="relative h-32 bg-gradient-to-br from-blue-600 to-indigo-700 shrink-0">
                  <button 
                    onClick={() => setShowViewModal(null)}
                    className="md:hidden absolute top-3 right-3 p-1.5 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-md transition-all"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="absolute -bottom-8 left-1/2 -translate-x-1/2">
                    <div className="w-20 h-20 rounded-2xl bg-white dark:bg-slate-900 p-1 shadow-xl border border-slate-100 dark:border-slate-700 flex items-center justify-center text-3xl font-black text-blue-600 uppercase">
                      {showViewModal.firstName[0]}{showViewModal.lastName[0]}
                    </div>
                  </div>
                </div>

                <div className="pt-12 px-6 pb-6 text-center space-y-1">
                  <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight truncate">
                    {showViewModal.firstName} {showViewModal.lastName}
                  </h2>
                  <p className="text-[10px] font-black uppercase tracking-widest text-blue-600 bg-blue-100 dark:bg-blue-900/30 px-3 py-1 rounded-full inline-block">
                    {showViewModal.matricule}
                  </p>
                </div>

                <div className="flex-1 px-6 space-y-3 overflow-y-auto custom-scrollbar pb-6">
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 bg-slate-50 dark:bg-slate-700 rounded-lg text-slate-400">
                        <Calendar className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{showViewModal.birthDate}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 bg-slate-50 dark:bg-slate-700 rounded-lg text-slate-400">
                        <Droplets className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{showViewModal.bloodType || 'N/A'}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center gap-3 transition-colors hover:border-blue-200">
                      <Phone className="w-4 h-4 text-emerald-500" />
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{showViewModal.phone}</span>
                    </div>
                    <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center gap-3 transition-colors hover:border-blue-200">
                      <Mail className="w-4 h-4 text-amber-500" />
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-400 truncate">{showViewModal.email}</span>
                    </div>
                  </div>

                  {showViewModal.allergies && showViewModal.allergies.length > 0 && (
                    <div className="p-4 bg-red-50 dark:bg-red-900/10 rounded-2xl border border-red-100 dark:border-red-900/20">
                      <p className="text-[9px] font-black uppercase text-red-500 tracking-widest mb-2 flex items-center gap-1.5">
                        <AlertTriangle className="w-3 h-3" /> Allergies
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {showViewModal.allergies.map((a: string, i: number) => (
                          <span key={i} className="bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg text-[9px] font-bold text-red-600 border border-red-100 uppercase">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Dynamic Content */}
              <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-slate-900">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                    <button 
                      onClick={() => setActiveViewTab('info')}
                      className={`px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                        activeViewTab === 'info' ? 'bg-white dark:bg-slate-700 text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      Détails
                    </button>
                    <button 
                      onClick={() => setActiveViewTab('history')}
                      className={`px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                        activeViewTab === 'history' ? 'bg-white dark:bg-slate-700 text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      L'Historique
                    </button>
                  </div>
                  <button 
                    onClick={() => setShowViewModal(null)}
                    className="hidden md:flex p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-slate-400 transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tight">
                      {activeViewTab === 'info' ? 'Dossier Administratif' : 'Journal des Soins'}
                    </h3>
                    {activeViewTab === 'history' && hasPermission('appointments', 'c') && (
                      <button 
                        onClick={() => setShowConsultationModal(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 dark:shadow-none"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Nouvelle Consultation
                      </button>
                    )}
                  </div>

                  {activeViewTab === 'info' ? (
                    <div className="space-y-8">
                      <section>
                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5" /> Résidence
                        </h4>
                        <div className="p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{showViewModal.address || 'Aucune adresse renseignée'}</p>
                        </div>
                      </section>

                      <section>
                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-2">
                          <Info className="w-3.5 h-3.5" /> Historique Médical & Notes
                        </h4>
                        <div className="p-6 bg-blue-50/50 dark:bg-blue-900/10 rounded-[2rem] border border-blue-100 dark:border-blue-900/20 italic">
                          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
                            {showViewModal.medicalHistory || "Aucun historique médical détaillé renseigné pour ce patient."}
                          </p>
                        </div>
                      </section>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {loadingHistory ? (
                        <div className="space-y-4">
                          {[1, 2, 3].map(i => <div key={i} className="h-20 bg-slate-50 dark:bg-slate-800 rounded-2xl animate-pulse" />)}
                        </div>
                      ) : patientHistory.length === 0 ? (
                        <div className="h-64 flex flex-col items-center justify-center text-slate-400 italic">
                          <Calendar className="w-12 h-12 opacity-10 mb-2" />
                          <p className="text-sm uppercase font-black tracking-widest">Dossier Vierge</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-4">
                          {patientHistory.map((item) => (
                            <motion.div 
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              key={item.id} 
                              className="p-5 bg-slate-50 dark:bg-slate-800/40 rounded-3xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 transition-all group"
                            >
                              <div className="flex justify-between items-start">
                                <div className="flex gap-4">
                                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform ${
                                    item.type === 'appointment' ? 'bg-blue-600 text-white' :
                                    item.type === 'billing' ? 'bg-emerald-600 text-white' :
                                    item.type === 'consultation' ? 'bg-indigo-600 text-white' : 'bg-purple-600 text-white'
                                  }`}>
                                    {item.type === 'appointment' ? <Calendar className="w-5 h-5" /> :
                                     item.type === 'billing' ? <CreditCard className="w-5 h-5" /> :
                                     item.type === 'consultation' ? <Info className="w-5 h-5" /> : <Droplets className="w-5 h-5" />}
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{item.date}</p>
                                    <h5 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                      {item.type === 'appointment' ? `RDV • ${item.reason}` :
                                       item.type === 'billing' ? `Facturation #${item.id.slice(-6).toUpperCase()}` :
                                       item.type === 'consultation' ? 'Clinical Record' :
                                       `Analyse Labo #${item.id.slice(-6).toUpperCase()}`}
                                    </h5>
                                    
                                    {item.type === 'consultation' && (
                                      <div className="mt-2 space-y-2">
                                        {(item.vitals.weight || item.vitals.bp || item.vitals.temp) && (
                                          <div className="flex flex-wrap gap-2">
                                            {item.vitals.weight && <span className="text-[9px] bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded font-bold">Poids: {item.vitals.weight}kg</span>}
                                            {item.vitals.bp && <span className="text-[9px] bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded font-bold">TA: {item.vitals.bp}</span>}
                                            {item.vitals.temp && <span className="text-[9px] bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded font-bold">Temp: {item.vitals.temp}°C</span>}
                                          </div>
                                        )}
                                        <div className="bg-white dark:bg-slate-700/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
                                          <p className="text-[10px] font-black text-blue-600 uppercase mb-1">Diagnostic</p>
                                          <p className="text-xs text-slate-700 dark:text-slate-300 font-bold">{item.diagnosis}</p>
                                          {item.treatment && (
                                            <>
                                              <p className="text-[10px] font-black text-indigo-600 uppercase mt-2 mb-1">Traitement</p>
                                              <p className="text-xs text-slate-600 dark:text-slate-400 font-medium italic">{item.treatment}</p>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    {item.type !== 'consultation' && (
                                      <p className="text-xs font-bold text-slate-500 mt-1 italic">
                                        {item.type === 'appointment' ? `Dr. ${item.doctorName}` :
                                         item.type === 'billing' ? `${item.amount.toLocaleString()} F CFA` :
                                         (item.testType || 'Analyse sanguine')}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {item.status && (
                                  <span className={`px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-widest ring-1 ${
                                    item.status === 'Payé' || item.status === 'Confirmé' || item.status === 'Terminé' 
                                      ? 'bg-emerald-50 text-emerald-600 ring-emerald-200' 
                                      : 'bg-amber-50 text-amber-600 ring-amber-200'
                                  }`}>
                                    {item.status}
                                  </span>
                                )}
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ ...confirmDelete, isOpen: false })}
        onConfirm={() => handleDelete(confirmDelete.id)}
        title="Supprimer le patient"
        message="Êtes-vous sûr de vouloir supprimer définitivement ce dossier patient ? Cette action est irréversible."
        confirmText="Supprimer"
      />
    </div>
  );
}
