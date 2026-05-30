import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bed, Plus, Search, X, CheckCircle, Clock, FileText, Home, LogIn, LogOut, Info, AlertCircle, Building, Trash2, Edit3, ChevronRight } from 'lucide-react';

import { useNotifications } from '../contexts/NotificationContext';
import { storage } from '../services/storage';
import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

import ConfirmModal from './ConfirmModal';

type Tab = 'hospitalizations' | 'rooms';

export default function Hospitalization() {
  const { t, language } = useLanguage();
  const { addNotification } = useNotifications();
  const { hasPermission, isAdmin } = usePermissions();
  const [activeTab, setActiveTab] = useState<Tab>('hospitalizations');
  const [hospitalizations, setHospitalizations] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [showAdmissionModal, setShowAdmissionModal] = useState(false);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<any | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ id: string, type: 'hosp' | 'room' } | null>(null);

  const [admissionForm, setAdmissionForm] = useState({
    patientId: '',
    roomId: '',
    reason: '',
    admissionDate: new Date().toISOString().slice(0, 16),
    dischargeDate: ''
  });

  const [roomForm, setRoomForm] = useState({
    roomNumber: '',
    type: 'Standard',
    floor: '1',
    status: 'Disponible'
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const hItems = await storage.list('hospitalizations', undefined, 'createdAt');
      setHospitalizations(hItems);

      const rItems = await storage.list('rooms');
      setRooms(rItems);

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

  const handleAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('hospitalization', 'c')) {
      alert(t('access_denied'));
      return;
    }
    try {
      const patient = patients.find(p => p.id === admissionForm.patientId);
      const room = rooms.find(r => r.id === admissionForm.roomId);
      
      // 1. Create hospitalization record
      await storage.create('hospitalizations', {
        ...admissionForm,
        patientName: `${patient.firstName} ${patient.lastName}`,
        roomNumber: room.roomNumber,
        status: 'Admis',
      });

      // 2. Update room status to Occupied
      await storage.update('rooms', room.id, { status: 'Occupée' });

      setShowAdmissionModal(false);
      setAdmissionForm({ patientId: '', roomId: '', reason: '', admissionDate: new Date().toISOString().slice(0, 16), dischargeDate: '' });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleDischarge = async (hosp: any) => {
    if (!hosp.id || !hosp.roomId) {
      console.error("Missing hospitalization ID or room ID");
      return;
    }
    if (!hasPermission('hospitalization', 'u')) {
      alert(t('access_denied'));
      return;
    }
    try {
      setLoading(true);
      // 1. Update hospitalization record
      await storage.update('hospitalizations', hosp.id, {
        status: 'Sorti',
        dischargeDate: new Date().toISOString(),
      });

      // 2. Update room status to Available
      await storage.update('rooms', hosp.roomId, { status: 'Disponible' });

      await fetchData();
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteHosp = async (id: string) => {
    try {
      setLoading(true);
      const hosp = hospitalizations.find(h => h.id === id);
      if (hosp && hosp.status === 'Admis') {
        // If admitted, free the room first
        await storage.update('rooms', hosp.roomId, { status: 'Disponible' });
      }
      await storage.delete('hospitalizations', id);
      addNotification({ title: 'Supprimé', message: 'Le suivi a été supprimé.', type: 'success' });
      setShowDeleteConfirm(null);
      fetchData();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRoom = async (id: string) => {
    try {
      setLoading(true);
      await storage.delete('rooms', id);
      addNotification({ title: 'Supprimé', message: 'La chambre a été supprimée.', type: 'success' });
      setShowDeleteConfirm(null);
      fetchData();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      alert(t('access_denied'));
      return;
    }
    try {
      if (editingRoom) {
        await storage.update('rooms', editingRoom.id, roomForm);
        addNotification({ title: 'Chambre Modifiée', message: `La chambre #${roomForm.roomNumber} a été mise à jour.`, type: 'success' });
      } else {
        await storage.create('rooms', roomForm);
        addNotification({ title: 'Chambre Créée', message: `La chambre #${roomForm.roomNumber} a été ajoutée.`, type: 'success' });
      }
      setShowRoomModal(false);
      setEditingRoom(null);
      setRoomForm({ roomNumber: '', type: 'Standard', floor: '1', status: 'Disponible' });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleEditRoom = (room: any) => {
    setEditingRoom(room);
    setRoomForm({
      roomNumber: room.roomNumber,
      type: room.type,
      floor: room.floor,
      status: room.status
    });
    setShowRoomModal(true);
  };

  const filteredHosp = hospitalizations.filter(h => h.patientName.toLowerCase().includes(searchTerm.toLowerCase()));
  const filteredRooms = rooms.filter(r => r.roomNumber.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('hospitalizations')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('hospitalization_subtitle')}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowRoomModal(true)}
            className="flex items-center gap-2 bg-slate-900 dark:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg hover:bg-slate-800 transition-all font-bold uppercase tracking-widest text-[10px]"
          >
            <Building className="w-4 h-4" />
            {t('add_room')}
          </button>
          <button
            onClick={() => setShowAdmissionModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-blue-200 dark:shadow-none hover:bg-blue-700 transition-all font-bold uppercase tracking-widest text-[10px]"
          >
            <LogIn className="w-4 h-4" />
            {t('admit_patient')}
          </button>
        </div>
      </header>

      <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl w-fit">
        <button onClick={() => setActiveTab('hospitalizations')} className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'hospitalizations' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>
          {t('admission_tracking')}
        </button>
        <button onClick={() => setActiveTab('rooms')} className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'rooms' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>
          {t('room_management')}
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
        {activeTab === 'hospitalizations' ? (
          loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 animate-pulse"></div>
            ))
          ) : filteredHosp.length === 0 ? (
            <div className="py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 italic">
               {t('no_recent_records')}
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {filteredHosp.map((hosp) => (
                <motion.div 
                  key={hosp.id} 
                  id={`hosp-${hosp.id}`}
                  initial={{ opacity: 0, y: 10 }} 
                  animate={{ opacity: 1, y: 0 }} 
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:border-blue-200 dark:hover:border-blue-800 transition-all group"
                >
                <div className="flex items-center gap-4">
                  <div className={`p-4 rounded-2xl ${hosp.status === 'Admis' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
                    {hosp.status === 'Admis' ? <LogIn className="w-6 h-6" /> : <LogOut className="w-6 h-6" />}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white text-lg">{hosp.patientName}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">
                      {t('rooms')} {hosp.roomNumber} • {hosp.status === 'Admis' ? t('admitted') : t('discharged')} {t('on')} {new Date(hosp.admissionDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="hidden md:flex items-center gap-12">
                   <div className="text-left w-40">
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-tight mb-0.5">{t('reason')}</p>
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">{hosp.reason || 'Observation'}</p>
                   </div>
                   <div className="text-center w-28">
                      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-bold uppercase ring-1 ${
                        hosp.status === 'Admis' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 ring-blue-100 dark:ring-blue-800' : 'bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 ring-slate-100 dark:ring-slate-800'
                      }`}>
                        {hosp.status === 'Admis' ? t('admitted') : t('discharged')}
                      </span>
                   </div>
                </div>

                <div className="flex items-center gap-2">
                  {hosp.status === 'Admis' && (
                    <>
                      <button 
                        onClick={() => handleDischarge(hosp)}
                        className="px-4 py-2 bg-emerald-600 dark:bg-emerald-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 dark:hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-200 dark:shadow-none"
                      >
                        {t('discharge')}
                      </button>
                      <button 
                        onClick={() => {
                          const currentIndex = filteredHosp.findIndex(h => h.id === hosp.id);
                          const nextHosp = filteredHosp[(currentIndex + 1) % filteredHosp.length];
                          if (nextHosp) {
                             const nextElement = document.getElementById(`hosp-${nextHosp.id}`);
                             if (nextElement) nextElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }
                        }}
                        className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-all group-hover:scale-110 active:scale-95"
                        title={t('next_patient')}
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                  <button 
                    onClick={() => {
                      const dateStr = hosp.admissionDate ? new Date(hosp.admissionDate).toLocaleString(language === 'fr' ? 'fr-FR' : 'en-US') : t('not_specified');
                      const dischargeStr = hosp.dischargeDate ? new Date(hosp.dischargeDate).toLocaleString(language === 'fr' ? 'fr-FR' : 'en-US') : t('not_planned');
                      alert(`${t('hospitalization_details').toUpperCase()}\n\n${t('patient')}: ${hosp.patientName}\n${t('rooms')}: ${hosp.roomNumber}\n${t('status')}: ${hosp.status === 'Admis' ? t('admitted') : t('discharged')}\n\n${t('admission_date')}: ${dateStr}\n${t('scheduled_discharge')}: ${dischargeStr}\n\n${t('reason')}: ${hosp.reason}`);
                    }}
                    className="p-2.5 text-slate-300 dark:text-slate-600 hover:text-slate-600 dark:hover:text-slate-400 rounded-xl transition-all"
                    title={t('info')}
                  >
                    <Info className="w-5 h-5" />
                  </button>
                  {hasPermission('hospitalization', 'd') && (
                    <button 
                      onClick={() => setShowDeleteConfirm({ id: hosp.id, type: 'hosp' })}
                      className="p-2.5 text-slate-300 dark:text-slate-600 hover:text-red-500 rounded-xl transition-all"
                      title={t('delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
            </AnimatePresence>
          )
        ) : (
          loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-40 bg-white rounded-2xl border border-slate-100 animate-pulse"></div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredRooms.map((room) => (
                <motion.div key={room.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between group overflow-hidden relative">
                  <div className={`absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full blur-2xl opacity-10 ${
                    room.status === 'Disponible' ? 'bg-emerald-500' : 
                    room.status === 'Occupée' ? 'bg-blue-500' : 'bg-amber-500'
                  }`}></div>
                  
                  <div className="text-left text-slate-900 dark:text-white">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-3xl font-black text-slate-100 dark:text-slate-800 group-hover:text-slate-200 dark:group-hover:text-slate-700 transition-colors uppercase">#{room.roomNumber}</span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ring-1 ${
                        room.status === 'Disponible' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 ring-emerald-100 dark:ring-emerald-800' : 
                        room.status === 'Occupée' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 ring-blue-100 dark:ring-blue-800' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 ring-amber-100 dark:ring-amber-800'
                      }`}>
                        {room.status === 'Disponible' ? t('available') : room.status === 'Occupée' ? t('occupied') : t('under_maintenance')}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-800 dark:text-white">{room.type}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{t('floor')} {room.floor}</p>
                  </div>

                  <div className="mt-6 flex items-center justify-between text-slate-300 dark:text-slate-600">
                    <div className="flex items-center gap-2">
                       <Bed className="w-5 h-5" />
                       <button 
                         onClick={() => handleEditRoom(room)}
                         className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                       >
                         Modifier
                       </button>
                    </div>
                    {isAdmin && (
                      <button 
                        onClick={() => setShowDeleteConfirm({ id: room.id, type: 'room' })}
                        className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-300 hover:text-red-500 rounded-lg transition-all"
                        title="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )
        )}
      </div>

      {/* Admission Modal */}
      <AnimatePresence>
        {showAdmissionModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden">
               <form onSubmit={handleAdmission}>
                  <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white text-left">
                    <h2 className="text-xl font-bold uppercase tracking-tight">{t('patient_admission')}</h2>
                    <button type="button" onClick={() => setShowAdmissionModal(false)} className="hover:rotate-90 transition-transform"><X className="w-6 h-6" /></button>
                  </div>
                  <div className="p-6 md:p-8 space-y-5 text-left">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('patient')}</label>
                      <select required className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white appearance-none cursor-pointer" value={admissionForm.patientId} onChange={e => setAdmissionForm({...admissionForm, patientId: e.target.value})}>
                         <option value="">{t('select_patient')}</option>
                         {patients.map(p => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('available_room')}</label>
                      <select required className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white appearance-none cursor-pointer" value={admissionForm.roomId} onChange={e => setAdmissionForm({...admissionForm, roomId: e.target.value})}>
                         <option value="">{t('select_room')}</option>
                         {rooms.filter(r => r.status === 'Disponible').map(r => <option key={r.id} value={r.id}>#{r.roomNumber} ({r.type})</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('reason_hint')}</label>
                      <textarea required rows={2} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white" value={admissionForm.reason} onChange={e => setAdmissionForm({...admissionForm, reason: e.target.value})} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('admission_date_time')}</label>
                        <input required type="datetime-local" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-bold" value={admissionForm.admissionDate} onChange={e => setAdmissionForm({...admissionForm, admissionDate: e.target.value})} />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('scheduled_discharge_date_time')}</label>
                        <input type="datetime-local" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-bold" value={admissionForm.dischargeDate} onChange={e => setAdmissionForm({...admissionForm, dischargeDate: e.target.value})} />
                      </div>
                    </div>
                  </div>
                  <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
                    <button type="button" onClick={() => setShowAdmissionModal(false)} className="px-6 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all">{t('cancel')}</button>
                    <button type="submit" className="px-10 py-2.5 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none transition-all uppercase text-[10px] tracking-widest">{t('confirm_admission')}</button>
                  </div>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Room Modal */}
      <AnimatePresence>
        {showRoomModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }} 
              className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden text-left"
            >
               <form onSubmit={handleAddRoom}>
                  <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                    <h2 className="text-xl font-bold uppercase tracking-tight">{editingRoom ? 'Modifier la Chambre' : 'Ajouter une Chambre'}</h2>
                    <button type="button" onClick={() => { setShowRoomModal(false); setEditingRoom(null); }} className="hover:rotate-90 transition-transform"><X className="w-6 h-6" /></button>
                  </div>
                  <div className="p-6 md:p-8 space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">Numéro</label>
                        <input required type="text" placeholder="Ex: 101" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white" value={roomForm.roomNumber} onChange={e => setRoomForm({...roomForm, roomNumber: e.target.value})} />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">Étage</label>
                        <input required type="text" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white" value={roomForm.floor} onChange={e => setRoomForm({...roomForm, floor: e.target.value})} />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">Type de chambre</label>
                      <select required className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-bold" value={roomForm.type} onChange={e => setRoomForm({...roomForm, type: e.target.value})}>
                         <option value="Standard">Standard</option>
                         <option value="Double">Double</option>
                         <option value="Privée">Privée</option>
                         <option value="VIP">VIP</option>
                         <option value="Soins Intensifs">Soins Intensifs</option>
                      </select>
                    </div>
                    {editingRoom && (
                       <div>
                       <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">Statut</label>
                       <select required className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-white font-bold" value={roomForm.status} onChange={e => setRoomForm({...roomForm, status: e.target.value})}>
                          <option value="Disponible">Disponible</option>
                          <option value="Occupée">Occupée</option>
                          <option value="Entretien">Entretien</option>
                       </select>
                     </div>
                    )}
                  </div>
                  <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3 text-left">
                    <button type="button" onClick={() => { setShowRoomModal(false); setEditingRoom(null); }} className="px-6 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-sm">Annuler</button>
                    <button type="submit" className="px-10 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none transition-all uppercase text-[10px] tracking-widest hover:bg-indigo-700">{editingRoom ? 'Mettre à jour' : 'Créer Chambre'}</button>
                  </div>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={() => {
          if (!showDeleteConfirm) return;
          if (showDeleteConfirm.type === 'hosp') handleDeleteHosp(showDeleteConfirm.id);
          else handleDeleteRoom(showDeleteConfirm.id);
        }}
        title={showDeleteConfirm?.type === 'hosp' ? "Supprimer le suivi" : "Supprimer la chambre"}
        message={showDeleteConfirm?.type === 'hosp' 
          ? "Êtes-vous sûr de vouloir supprimer cet enregistrement d'hospitalisation ?" 
          : "Êtes-vous sûr de vouloir supprimer cette chambre ?"}
        confirmText="Supprimer"
        type="danger"
      />
    </div>
  );
}
