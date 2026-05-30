import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Microscope, Plus, Search, X, CheckCircle, Clock, FileText, FlaskConical, Clipboard, Beaker, User, Activity, Trash2, Eye, Download } from 'lucide-react';

import ConfirmModal from './ConfirmModal';
import { generateLabResultPDF } from '../lib/exportUtils';
import { logAction } from '../lib/auditUtils';
import { storage } from '../services/storage';

import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function Laboratory() {
  const { t } = useLanguage();
  const { hasPermission, isAdmin, isMainAdmin, userEmail } = usePermissions();
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id: string }>({ isOpen: false, id: '' });
  const [selectedAnalysis, setSelectedAnalysis] = useState<any>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [establishment, setEstablishment] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    patientId: '',
    testType: '',
    doctorName: '',
    notes: ''
  });

  const [resultData, setResultData] = useState({
    result: '',
    laboratinName: '',
    notes: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const aItems = await storage.list('lab_analyses', undefined, 'createdAt');
      setAnalyses(aItems);

      const pItems = await storage.list('patients');
      setPatients(pItems);

      const sData = await storage.get('settings', 'global');
      if (sData) setEstablishment(sData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('laboratory', 'c')) {
      alert(t('access_denied'));
      return;
    }
    try {
      const patient = patients.find(p => p.id === formData.patientId);
      const docId = await storage.create('lab_analyses', {
        ...formData,
        patientName: `${patient.firstName} ${patient.lastName}`,
        status: 'À faire',
      });
      await logAction('Laboratory', 'CREATE', `Nouvelle demande d'analyse pour ${patient.firstName} ${patient.lastName} (${formData.testType})`, docId);
      setShowModal(false);
      setFormData({ patientId: '', testType: '', doctorName: '', notes: '' });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleUpdateResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAnalysis) return;
    if (!hasPermission('laboratory', 'u')) {
      alert(t('access_denied'));
      return;
    }
    try {
      await storage.update('lab_analyses', selectedAnalysis.id, {
        ...resultData,
        status: 'Terminé',
      });
      await logAction('Laboratory', 'UPDATE', `Publication résultats pour ${selectedAnalysis.patientName} (${selectedAnalysis.testType})`, selectedAnalysis.id, { newValue: { result: resultData.result } });
      setShowResultModal(false);
      setSelectedAnalysis(null);
      setResultData({ result: '', laboratinName: '', notes: '' });
      fetchData();
    } catch (error: any) {
      console.error('Update Result Error:', error);
      alert(`Erreur de sauvegarde: ${error.message}`);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    if (!hasPermission('laboratory', 'u')) {
      alert(t('access_denied'));
      return;
    }
    try {
      const analysis = analyses.find(a => a.id === id);
      await storage.update('lab_analyses', id, { 
        status,
      });
      await logAction('Laboratory', 'UPDATE', `Changement statut analyse ${analysis?.testType} de ${analysis?.patientName}: -> ${status}`, id);
      fetchData();
    } catch (error: any) {
      console.error('Update Status Error:', error);
      alert(`Erreur: ${error.message}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isMainAdmin) {
      alert(t('rights_required'));
      return;
    }
    try {
      const analysis = analyses.find(a => a.id === id);
      await storage.delete('lab_analyses', id);
      await logAction('Laboratory', 'DELETE', `Suppression analyse ${analysis?.testType} pour ${analysis?.patientName}`, id);
      setConfirmDelete({ ...confirmDelete, isOpen: false });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const filteredAnalyses = analyses.filter(a => 
    (a.patientName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (a.testType || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('laboratory')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('laboratory_subtitle')}</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 transition-all uppercase text-[10px] tracking-widest"
        >
          <Plus className="w-5 h-5" />
          {t('new_analysis')}
        </button>
      </header>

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

      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 animate-pulse"></div>
          ))
        ) : filteredAnalyses.length === 0 ? (
          <div className="py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 italic">
            {t('no_recent_records')}
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {filteredAnalyses.map((analysis) => (
              <motion.div
                key={analysis.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex flex-col md:flex-row md:items-center justify-between p-5 bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-800 transition-all group"
              >
              <div className="flex items-center gap-4 flex-1">
                <div className={`p-4 rounded-2xl ${
                  analysis.status === 'Terminé' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' : 
                  analysis.status === 'En cours' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}>
                  <FlaskConical className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-900 dark:text-white text-lg">{analysis.patientName}</p>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ring-1 ${
                      analysis.status === 'Terminé' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 ring-emerald-100 dark:ring-emerald-800' : 
                      analysis.status === 'En cours' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 ring-amber-100 dark:ring-amber-800' : 'bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 ring-slate-100 dark:ring-slate-800'
                    }`}>
                      {analysis.status === 'Terminé' ? t('completed') : analysis.status === 'En cours' ? t('in_progress') : t('to_do')}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-tight">{analysis.testType}</p>
                </div>
              </div>

                <div className="flex items-center gap-4 lg:gap-12 mt-4 md:mt-0 px-4 text-slate-700 dark:text-slate-300">
                  <div className="text-left">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-tight mb-0.5">{t('prescribed_by')}</p>
                    <p className="text-xs font-bold font-mono">Dr. {analysis.doctorName || 'Juliette B.'}</p>
                  </div>
                  <div className="text-left w-32 hidden md:block text-slate-700 dark:text-white">
                     {analysis.result ? (
                       <>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-tight mb-0.5">{t('results')}</p>
                          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 truncate">{analysis.result}</p>
                       </>
                     ) : (
                       <p className="text-[10px] text-slate-300 dark:text-slate-600 italic font-medium">{t('pending')}</p>
                     )}
                  </div>
                </div>

              <div className="flex items-center gap-3 mt-4 md:mt-0">
                {analysis.status === 'À faire' && isAdmin && (
                  <button 
                    onClick={() => updateStatus(analysis.id, 'En cours')}
                    className="px-6 py-2.5 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl text-xs font-black hover:bg-amber-100 dark:hover:bg-amber-800 transition-all uppercase tracking-widest"
                  >
                    {t('start')}
                  </button>
                )}
                {analysis.status === 'En cours' && isAdmin && (
                  <button 
                    onClick={() => {
                        setSelectedAnalysis(analysis);
                        setShowResultModal(true);
                        setResultData({ 
                          result: analysis.result || '', 
                          laboratinName: analysis.laboratinName || '',
                          notes: analysis.notes || '' 
                        });
                    }}
                    className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all uppercase tracking-widest"
                  >
                    {t('results')}
                  </button>
                )}
                {analysis.status === 'Terminé' && (
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => {
                          setSelectedAnalysis(analysis);
                          setShowResultModal(true);
                          setResultData({ 
                            result: analysis.result || '', 
                            laboratinName: analysis.laboratinName || '',
                            notes: analysis.notes || '' 
                          });
                      }}
                      className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-black hover:bg-emerald-100 dark:hover:bg-emerald-800 transition-all uppercase tracking-widest flex items-center gap-2"
                    >
                      <Eye className="w-4 h-4" /> {t('details')}
                    </button>
                    <button 
                      onClick={() => generateLabResultPDF(analysis, establishment, userEmail || t('unknown'))}
                      className="p-2.5 bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-xl transition-all"
                      title={t('download_pdf')}
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {isMainAdmin && (
                  <button 
                    onClick={() => setConfirmDelete({ isOpen: true, id: analysis.id })}
                    className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      )}
      </div>

      {/* Result Modal */}
      <AnimatePresence>
        {showResultModal && selectedAnalysis && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden shadow-indigo-500/10 text-left">
               <form onSubmit={handleUpdateResult}>
                  <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                    <h2 className="text-xl font-bold uppercase tracking-tight">{t('enter_results')}</h2>
                    <button type="button" onClick={() => setShowResultModal(false)} className="hover:rotate-90 transition-transform"><X className="w-6 h-6" /></button>
                  </div>
                  <div className="p-6 md:p-8 space-y-5 text-left">
                    <div>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-black mb-1">{t('patient')}</p>
                      <p className="text-lg font-bold text-slate-900 dark:text-white uppercase leading-tight">{selectedAnalysis.patientName}</p>
                      <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400 mt-0.5 uppercase tracking-tighter italic">{selectedAnalysis.testType}</p>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">{t('observations_values')}</label>
                      <input required type="text" placeholder={t('obs_placeholder')} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-medium" value={resultData.result} onChange={e => setResultData({...resultData, result: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">{t('lab_tech_name')}</label>
                      <input required type="text" placeholder={t('full_name')} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-medium" value={resultData.laboratinName} onChange={e => setResultData({...resultData, laboratinName: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">{t('lab_report_notes')}</label>
                      <textarea rows={4} placeholder={t('additional_details_placeholder')} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white" value={resultData.notes} onChange={e => setResultData({...resultData, notes: e.target.value})} />
                    </div>
                  </div>
                  <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3 text-left">
                    <button type="button" onClick={() => setShowResultModal(false)} className="px-6 py-2.5 rounded-xl font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-sm">{t('cancel')}</button>
                    {selectedAnalysis.status === 'Terminé' && (
                      <button 
                        type="button" 
                        onClick={() => generateLabResultPDF(selectedAnalysis, establishment, userEmail || t('unknown'))}
                        className="px-6 py-2.5 bg-emerald-50 text-emerald-600 rounded-xl font-black text-[10px] tracking-widest uppercase hover:bg-emerald-100 flex items-center gap-2"
                      >
                        <Download className="w-4 h-4" /> PDF
                      </button>
                    )}
                    <button type="submit" className="px-10 py-3 bg-indigo-600 text-white rounded-xl font-black shadow-lg shadow-indigo-100 dark:shadow-none transition-all uppercase text-[10px] tracking-widest hover:bg-indigo-700">
                      {selectedAnalysis.status === 'Terminé' ? t('update') : t('publish_results')}
                    </button>
                  </div>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Request Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden shadow-indigo-500/10">
               <form onSubmit={handleSubmit}>
                  <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                    <h2 className="text-xl font-bold uppercase tracking-tight">{t('analysis_request')}</h2>
                    <button type="button" onClick={() => setShowModal(false)} className="hover:rotate-90 transition-transform"><X className="w-6 h-6" /></button>
                  </div>
                  <div className="p-6 md:p-8 space-y-5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 font-black text-left">{t('patient')}</label>
                      <select required className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-medium cursor-pointer" value={formData.patientId} onChange={e => setFormData({...formData, patientId: e.target.value})}>
                         <option value="">{t('select_patient')}</option>
                         {patients.map(p => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 font-black text-left">{t('test_type')}</label>
                      <input required type="text" placeholder={t('test_type_placeholder')} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-medium shadow-inner" value={formData.testType} onChange={e => setFormData({...formData, testType: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 font-black text-left">{t('prescribing_doctor')}</label>
                      <input required type="text" placeholder={t('dr_placeholder')} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-medium shadow-inner" value={formData.doctorName} onChange={e => setFormData({...formData, doctorName: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 font-black text-left">{t('special_instructions')}</label>
                      <textarea rows={2} placeholder={t('instructions_placeholder')} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-medium shadow-inner" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} />
                    </div>
                  </div>
                  <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3 text-left">
                    <button type="button" onClick={() => setShowModal(false)} className="px-6 py-2.5 rounded-xl font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-sm">{t('cancel')}</button>
                    <button type="submit" className="px-10 py-3 bg-indigo-600 text-white rounded-xl font-black shadow-lg shadow-indigo-100 dark:shadow-none transition-all text-[10px] tracking-widest uppercase">{t('send_to_lab')}</button>
                  </div>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ ...confirmDelete, isOpen: false })}
        onConfirm={() => handleDelete(confirmDelete.id)}
        title={t('delete_analysis')}
        message={t('delete_lab_msg')}
        confirmText={t('delete')}
      />
    </div>
  );
}
