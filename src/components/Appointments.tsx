import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Plus, Clock, Search, X, CheckCircle, Ban, User, Stethoscope, Trash2, LayoutGrid, List, Eye } from 'lucide-react';

import ConfirmModal from './ConfirmModal';
import CalendarView from './CalendarView';
import { storage } from '../services/storage';

import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function Appointments() {
  const { t } = useLanguage();
  const { isAdmin, isMainAdmin, hasPermission } = usePermissions();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id: string }>({ isOpen: false, id: '' });
  const [showViewModal, setShowViewModal] = useState<any>(null);
  const [formData, setFormData] = useState({
    patientId: '',
    doctorName: '',
    date: '',
    time: '',
    reason: '',
    notes: ''
  });

  const fetchData = async () => {
    try {
      const aItems = await storage.list('appointments', undefined, 'createdAt');
      setAppointments(aItems);

      const pItems = await storage.list('patients');
      setPatients(pItems);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const patient = patients.find(p => p.id === formData.patientId);
      const payload = {
        ...formData,
        patientName: `${patient.firstName} ${patient.lastName}`,
        status: 'Planifié',
      };
      await storage.create('appointments', payload);
      setShowModal(false);
      setFormData({
        patientId: '', doctorName: '', date: '', time: '', reason: '', notes: ''
      });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isMainAdmin) {
      alert(t('rights_required'));
      return;
    }
    try {
      await storage.delete('appointments', id);
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      setLoading(true);
      await storage.update('appointments', id, { status });
      await fetchData();
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('appointments')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('appointments_subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm mr-2">
            <button 
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
            >
              <List className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setViewMode('calendar')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'calendar' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
            >
              <LayoutGrid className="w-5 h-5" />
            </button>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 dark:shadow-none whitespace-nowrap uppercase tracking-widest text-[10px]"
            id="add-appointment-btn"
          >
            <Plus className="w-5 h-5" />
            {t('new_appointment')}
          </button>
        </div>
      </header>

      {viewMode === 'calendar' ? (
        <CalendarView />
      ) : (
        <div className="space-y-4">
          {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 animate-pulse"></div>
          ))
        ) : appointments.length === 0 ? (
          <div className="py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 italic">
            {t('no_recent_records')}
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {appointments.map((app) => (
              <motion.div
                key={app.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:border-indigo-200 transition-all group"
              >
              <div className="flex items-center gap-4">
                <span className="text-sm font-bold text-indigo-600 bg-white px-3 py-1.5 rounded-xl border border-indigo-100 shadow-sm">
                  {app.time}
                </span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{app.patientName}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">
                    {app.reason || t('general_consultation')} • <span className="text-indigo-500">Dr. {app.doctorName || t('to_be_defined')}</span>
                  </p>
                </div>
              </div>

              <div className="hidden md:flex items-center gap-8">
                <div className="text-left">
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-tight mb-0.5">{t('date')}</p>
                  <p className="text-xs font-bold text-slate-700 dark:text-white font-mono">{app.date}</p>
                </div>
                <div className="text-center w-24">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ring-1 ${
                    app.status === 'Planifié' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 ring-blue-100 dark:ring-blue-800' : 
                    app.status === 'Terminé' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 ring-emerald-100 dark:ring-emerald-800' : 
                    'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 ring-red-100 dark:ring-red-800'
                  }`}>
                    {app.status === 'Planifié' ? t('scheduled') : app.status === 'Terminé' ? t('completed') : t('cancelled')}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setShowViewModal(app)}
                  className="p-2 text-slate-300 dark:text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-xl transition-all"
                  title={t('view_details')}
                >
                  <Eye className="w-4 h-4" />
                </button>
                {isAdmin && app.status === 'Planifié' ? (
                  <>
                    <button 
                      onClick={() => updateStatus(app.id, 'Terminé')}
                      className="px-4 py-2 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl text-[10px] font-bold hover:bg-emerald-100 dark:hover:bg-emerald-800 transition-all flex items-center gap-1.5"
                      title={t('mark_as_completed')}
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> {t('complete_action')}
                    </button>
                    <button 
                      onClick={() => updateStatus(app.id, 'Annulé')}
                      className="px-4 py-2 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl text-[10px] font-bold hover:bg-red-100 dark:hover:bg-red-800 transition-all flex items-center gap-1.5"
                      title={t('cancel_appointment')}
                    >
                      <Ban className="w-3.5 h-3.5" /> {t('cancel')}
                    </button>
                  </>
                ) : app.status === 'Planifié' ? (
                  <span className="text-[10px] font-bold text-slate-300 dark:text-slate-600 italic px-4">{t('admin_only_edit')}</span>
                ) : (
                  <span className="text-[10px] font-bold text-slate-300 dark:text-slate-600 italic px-4">{t('impossible_action')}</span>
                )}
                {isAdmin && (
                  <button 
                    onClick={() => setConfirmDelete({ isOpen: true, id: app.id })}
                    className="p-2 text-slate-200 dark:text-slate-700 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all"
                    title={t('delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        )}
        </div>
      )}

      {/* Appointment Creation Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden"
            >
              <form onSubmit={handleSubmit}>
                <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white text-left">
                  <h2 className="text-xl font-bold uppercase tracking-tight">{t('schedule_appointment')}</h2>
                  <button type="button" onClick={() => setShowModal(false)} className="hover:rotate-90 transition-transform">
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <div className="p-6 md:p-8 space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('select_patient')}</label>
                    <select 
                      required
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white"
                      value={formData.patientId}
                      onChange={(e) => setFormData({...formData, patientId: e.target.value})}
                    >
                      <option value="">{t('choose_patient')}</option>
                      {patients.map(p => (
                        <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('doctor')}</label>
                    <input 
                      required
                      type="text" 
                      placeholder={t('doctor_name')}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white font-bold"
                      value={formData.doctorName}
                      onChange={(e) => setFormData({...formData, doctorName: e.target.value})}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('date')}</label>
                      <input 
                        required
                        type="date" 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white font-bold"
                        value={formData.date}
                        onChange={(e) => setFormData({...formData, date: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('time')}</label>
                      <input 
                        required
                        type="time" 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white font-bold"
                        value={formData.time}
                        onChange={(e) => setFormData({...formData, time: e.target.value})}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('visit_reason')}</label>
                    <input 
                      type="text" 
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white font-medium"
                      value={formData.reason}
                      onChange={(e) => setFormData({...formData, reason: e.target.value})}
                    />
                  </div>
                </div>

                <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-4">
                  <button 
                    type="button" 
                    onClick={() => setShowModal(false)}
                    className="px-6 py-3 rounded-xl font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-sm"
                  >
                    Annuler
                  </button>
                  <button 
                    type="submit"
                    className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all text-sm"
                  >
                    Confirmer le RDV
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* View Appointment Details Modal */}
      <AnimatePresence>
        {showViewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-sm shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                <div className="px-6 py-4 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                    <h2 className="text-lg font-bold uppercase tracking-tight">Détails du RDV</h2>
                    <button type="button" onClick={() => setShowViewModal(null)} className="hover:rotate-90 transition-transform"><X className="w-5 h-5" /></button>
                </div>
                <div className="p-6 space-y-4">
                    <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-black text-lg shadow-inner uppercase">
                            {showViewModal.patientName[0]}
                        </div>
                        <div>
                            <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-black tracking-widest">Patient</p>
                            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase leading-none">{showViewModal.patientName}</h3>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-black mb-1 tracking-tighter">Date & Heure</p>
                            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-bold text-xs">
                                <Calendar className="w-3.5 h-3.5 text-indigo-400" /> {showViewModal.date} à {showViewModal.time}
                            </div>
                        </div>
                        <div>
                            <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-black mb-1 tracking-tighter">Status</p>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ring-1 ${
                                showViewModal.status === 'Planifié' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 ring-blue-100' : 
                                showViewModal.status === 'Terminé' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 ring-emerald-100' : 
                                'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 ring-red-100'
                            }`}>
                                {showViewModal.status}
                            </span>
                        </div>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-black mb-1.5 tracking-tighter">Médecin assigné</p>
                        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-black text-sm">
                             <div className="p-1.5 bg-white dark:bg-slate-700 rounded-lg shadow-sm"><Stethoscope className="w-4 h-4 text-indigo-500" /></div>
                             Dr. {showViewModal.doctorName}
                        </div>
                    </div>

                    <div>
                        <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-black mb-1.5 tracking-tighter">Motif de la consultation</p>
                        <div className="p-4 bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-900/30 rounded-xl">
                            <p className="text-xs text-indigo-900 dark:text-indigo-400 font-medium italic leading-relaxed">
                                "{showViewModal.reason || 'S/O'}"
                            </p>
                        </div>
                    </div>
                </div>
                <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end">
                    <button onClick={() => setShowViewModal(null)} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-black shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all uppercase text-[10px]">Fermer</button>
                </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ ...confirmDelete, isOpen: false })}
        onConfirm={() => handleDelete(confirmDelete.id)}
        title="Supprimer le rendez-vous"
        message="Voulez-vous vraiment supprimer ce rendez-vous de l'agenda ?"
        confirmText="Supprimer"
      />
    </div>
  );
}
