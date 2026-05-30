import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Plus, Search, X, UserCircle, Phone, Mail, Award, Shield, Trash2, Edit3, Pencil, Filter, Info, CalendarRange, Banknote, FileText, CheckCircle2, Clock, AlertCircle, Download, Eye, Camera, CreditCard as CardIcon, Printer } from 'lucide-react';

import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { generateMatricule } from '../lib/matriculeUtils';
import ConfirmModal from './ConfirmModal';
import { generatePayslipPDF, generateStaffCardPDF } from '../lib/exportUtils';
import { formatAmount } from '../lib/formatUtils';
import { storage } from '../services/storage';

import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

type StaffTab = 'list' | 'leave' | 'payroll';

export default function Staff() {
  const { isAdmin, isMainAdmin, hasPermission, userEmail } = usePermissions();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<StaffTab>('list');
  const [staff, setStaff] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [payslips, setPayslips] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('Tous');
  const [showAddModal, setShowAddModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCardModal, setShowCardModal] = useState(false);
  const [showLeaveInfo, setShowLeaveInfo] = useState<any>(null);
  const [selectedStaff, setSelectedStaff] = useState<any>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startCamera = async () => {
    try {
      setIsCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera Error:", err);
      alert(t('camera_error'));
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        setFormData({ ...formData, photo: dataUrl });
        stopCamera();
      }
    }
  };
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id: string }>({ isOpen: false, id: '' });
  
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    role: 'Médecin',
    specialty: '',
    phone: '',
    email: '',
    status: 'Actif',
    photo: ''
  });

  const [leaveFormData, setLeaveFormData] = useState({
    staffId: '',
    staffName: '',
    startDate: '',
    endDate: '',
    type: 'Payé' as any,
    reason: '',
    status: 'En attente'
  });

  const [payrollFormData, setPayrollFormData] = useState({
    staffId: '',
    staffName: '',
    period: format(new Date(), 'yyyy-MM'), // Changed to YYYY-MM for better period tracking
    baseSalary: '',
    bonuses: '0',
    deductions: '0',
    loan: '0', // New field
    cnss: '', // New field
    status: 'Brouillon' as any
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const sItems = await storage.list('staff', undefined, 'lastName');
      setStaff(sItems);

      const lItems = await storage.list('leave_requests', undefined, 'createdAt');
      setLeaveRequests(lItems);

      const pItems = await storage.list('payslips', undefined, 'createdAt');
      setPayslips(pItems);

      const sData = await storage.get('settings', 'global');
      if (sData) setSettings(sData);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      alert(t('access_denied'));
      return;
    }
    try {
      if (isEditing && editingId) {
        await storage.update('staff', editingId, formData);
      } else {
        const matricule = await generateMatricule('staff');
        await storage.create('staff', {
          ...formData,
          matricule,
        });
      }
      setShowAddModal(false);
      setIsEditing(false);
      setEditingId(null);
      setFormData({ firstName: '', lastName: '', role: 'Médecin', specialty: '', phone: '', email: '', status: 'Actif', photo: '' });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleEditClick = (member: any) => {
    setFormData({
      firstName: member.firstName || '',
      lastName: member.lastName || '',
      role: member.role || 'Médecin',
      specialty: member.specialty || '',
      phone: member.phone || '',
      email: member.email || '',
      status: member.status || 'Actif',
      photo: member.photo || ''
    });
    setEditingId(member.id);
    setIsEditing(true);
    setShowAddModal(true);
  };

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('staff', 'c')) {
      alert("Accès refusé. Veuillez contacter l'admin du système.");
      return;
    }
    const selectedStaff = staff.find(s => s.id === leaveFormData.staffId);
    try {
      await storage.create('leave_requests', {
        ...leaveFormData,
        staffName: selectedStaff ? `${selectedStaff.firstName} ${selectedStaff.lastName}` : 'Inconnu',
      });
      setShowAddModal(false);
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleAddPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      alert("Accès refusé. Veuillez contacter l'admin du système.");
      return;
    }
    
    // Check if payroll already exists for this staff and period
    const existing = payslips.find(p => p.staffId === payrollFormData.staffId && p.period === payrollFormData.period);
    if (existing) {
      alert(`Un bulletin de paie existe déjà pour cet employé pour la période ${payrollFormData.period}. La génération est limitée à une fois par mois.`);
      return;
    }

    const selectedStaff = staff.find(s => s.id === payrollFormData.staffId);
    
    // Calculate net pay with new fields
    const base = Number(payrollFormData.baseSalary);
    const bonuses = Number(payrollFormData.bonuses);
    const deductions = Number(payrollFormData.deductions);
    const loan = Number(payrollFormData.loan);
    const cnss_rate = 0.063; // Example rate
    const cnss_amount = base * cnss_rate;
    
    const net = base + bonuses - deductions - loan - cnss_amount;

    try {
      await storage.create('payslips', {
        ...payrollFormData,
        staffName: selectedStaff ? `${selectedStaff.firstName} ${selectedStaff.lastName}` : 'Inconnu',
        baseSalary: base,
        bonuses: bonuses,
        deductions: deductions,
        loan: loan,
        cnss: payrollFormData.cnss,
        cnss_amount: cnss_amount,
        loan_deduction: loan, // For PDF breakdown
        netPay: net,
      });
      setShowAddModal(false);
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const updateLeaveStatus = async (id: string, newStatus: string) => {
    if (!isAdmin) return;
    try {
      await storage.update('leave_requests', id, { status: newStatus });
      
      if (newStatus === 'Validé' || newStatus === 'Approuvé') {
        const leave = leaveRequests.find(l => l.id === id);
        const member = staff.find(s => s.id === leave.staffId);
        import('../lib/exportUtils').then(async utils => {
          await utils.generateLeavePDF(leave, member, settings, userEmail || 'Système');
        });
      }
      
      fetchData();
    } catch (error) {
      console.error(error);
    }
  };

  const updatePayrollStatus = async (id: string, newStatus: string) => {
    if (!isAdmin) return;
    try {
      await storage.update('payslips', id, { status: newStatus });
      
      if (newStatus === 'Validé') {
        const slip = payslips.find(s => s.id === id);
        const member = staff.find(s => s.id === slip?.staffId);
        await generatePayslipPDF(slip, member, settings || {}, userEmail || 'Système');
      }
      
      fetchData();
    } catch (error) {
      console.error(error);
    }
  };
  const handleDeleteStaff = async (id: string) => {
    if (!isMainAdmin) {
      alert("vous n'avez pas les droits requis veuillez contacter l'administrateur.");
      return;
    }
    try {
      await storage.delete('staff', id);
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500 * 1024) {
        alert("L'image est trop lourde (max 500KB)");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, photo: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const filteredStaff = staff.filter(s => {
    const searchLower = searchTerm.toLowerCase();
    const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
    const email = (s.email || '').toLowerCase();
    
    const matchesSearch = fullName.includes(searchLower) || email.includes(searchLower);
    const matchesRole = filterRole === 'Tous' || s.role === filterRole;
    return matchesSearch && matchesRole;
  });

  const roles = ['Tous', t('doctor'), t('nurse'), 'Technicien', 'Administratif', 'Autre'];

  const tabs: { id: StaffTab; label: string; icon: any }[] = [
    { id: 'list', label: t('members'), icon: Users },
    { id: 'leave', label: t('leave'), icon: CalendarRange },
    { id: 'payroll', label: t('payroll'), icon: Banknote }
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('staff')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('staff_subtitle')}</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
        >
          <Plus className="w-5 h-5" />
          {activeTab === 'list' 
            ? t('add_member') 
            : activeTab === 'leave' 
              ? t('request_leave') 
              : t('generate_payroll')}
        </button>
      </header>

      <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl w-fit">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${
              activeTab === tab.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'list' && (
        <>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
              <Search className="w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Rechercher un membre..."
                className="flex-1 bg-transparent border-none focus:ring-0 text-slate-700 dark:text-white outline-none"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
              {roles.map(role => (
                <button
                  key={role}
                  onClick={() => setFilterRole(role)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    filterRole === role ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {filteredStaff.map((member) => (
                <motion.div
                  key={member.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all group"
                >
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-0 rounded-2xl overflow-hidden border-2 border-slate-100 dark:border-slate-800 w-16 h-16 shrink-0`}>
                    {member.photo ? (
                      <img src={member.photo} alt={member.lastName} className="w-full h-full object-cover" />
                    ) : (
                      <div className={`w-full h-full flex items-center justify-center ${member.role === 'Médecin' ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-500'}`}>
                        <UserCircle className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${member.status === 'Actif' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'}`}>
                      {member.status === 'Actif' ? t('active') : t('inactive')}
                    </span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEditClick(member)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                        title={t('edit')}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => {
                          setSelectedStaff(member);
                          setShowCardModal(true);
                        }}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                        title={t('id_card')}
                      >
                        <CardIcon className="w-4 h-4" />
                      </button>
                      {isMainAdmin && (
                        <button 
                          onClick={() => setConfirmDelete({ isOpen: true, id: member.id })}
                          className="p-1.5 text-slate-300 dark:text-slate-700 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">{member.firstName} {member.lastName}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[9px] bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded font-mono font-bold tracking-tighter">
                    {member.matricule || 'Personnel ID'}
                  </span>
                  <p className="text-sm font-bold text-blue-600 dark:text-blue-400 uppercase tracking-tight">{member.role} {member.specialty && `• ${member.specialty}`}</p>
                </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-4 space-y-2">
                    <div className="flex items-center gap-2"><Phone className="w-3 h-3" /> {member.phone}</div>
                    <div className="flex items-center gap-2"><Mail className="w-3 h-3" /> {member.email}</div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </>
      )}

      {activeTab === 'leave' && (
        <div className="bg-white rounded-[3rem] border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="text-left p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('employee')}</th>
                <th className="text-left p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('period')}</th>
                <th className="text-left p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('type')}</th>
                <th className="text-left p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('status')}</th>
                <th className="text-right p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {leaveRequests.map(leave => (
                <tr key={leave.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-6 font-bold text-slate-700">{leave.staffName}</td>
                  <td className="p-6 text-sm text-slate-500 font-medium">{t('from')} {leave.startDate} {t('to')} {leave.endDate}</td>
                  <td className="p-6 text-sm font-bold text-slate-900">{leave.type}</td>
                  <td className="p-6">
                    <div className="flex items-center gap-2">
                    {isAdmin && leave.status !== 'Validé' ? (
                      <select 
                        value={leave.status}
                        onChange={(e) => updateLeaveStatus(leave.id, e.target.value)}
                        className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider outline-none cursor-pointer ${
                          leave.status === 'Validé' || leave.status === 'Approuvé' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 
                          leave.status === 'Refusé' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-amber-50 text-amber-600 border-amber-100'
                        } border`}
                      >
                        <option value="En attente">{t('pending')}</option>
                        <option value="Approuvé">{t('approved')}</option>
                        <option value="Validé">{t('validated')}</option>
                        <option value="Refusé">{t('rejected')}</option>
                      </select>
                    ) : (
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        leave.status === 'Approuvé' || leave.status === 'Validé' ? 'bg-emerald-50 text-emerald-600' : 
                        leave.status === 'Refusé' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
                      }`}>
                        {leave.status === 'Validé' ? t('validated') : leave.status === 'Approuvé' ? t('approved') : leave.status === 'Refusé' ? t('rejected') : t('pending')}
                      </span>
                    )}
                    </div>
                  </td>
                  <td className="p-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => setShowLeaveInfo(leave)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                        title="Détails"
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                      {(leave.status === 'Validé' || leave.status === 'Approuvé') && (
                        <button 
                          onClick={() => {
                            const member = staff.find(s => s.id === leave.staffId);
                            import('../lib/exportUtils').then(async utils => {
                              await utils.generateLeavePDF(leave, member, settings, userEmail || 'Système');
                            });
                          }}
                          className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                          title="Télécharger PDF"
                        >
                          <Download className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {leaveRequests.length === 0 && (
                <tr><td colSpan={5} className="p-20 text-center text-slate-400 italic">Aucune demande de congé.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'payroll' && (
        <div className="bg-white rounded-[3rem] border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="text-left p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Employé</th>
                <th className="text-left p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Période</th>
                <th className="text-left p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Salaire Net</th>
                <th className="text-left p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Statut</th>
                <th className="text-right p-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {payslips.map(slip => (
                <tr key={slip.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-6 font-bold text-slate-700">{slip.staffName}</td>
                  <td className="p-6 text-sm text-slate-500">{slip.period}</td>
                  <td className="p-6 font-bold text-slate-900">{formatAmount(slip.netPay)}</td>
                  <td className="p-6">
                    <div className="flex items-center gap-2">
                    {isAdmin && slip.status !== 'Validé' && slip.status !== 'Payé' ? (
                      <select 
                        value={slip.status}
                        onChange={(e) => updatePayrollStatus(slip.id, e.target.value)}
                        className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border outline-none cursor-pointer ${
                          slip.status === 'Payé' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 
                          slip.status === 'Validé' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                          'bg-blue-50 text-blue-600 border-blue-100'
                        }`}
                      >
                        <option value="Brouillon">Brouillon</option>
                        <option value="Validé">Validé</option>
                        <option value="Payé">Payé</option>
                        <option value="Refusé">Refusé</option>
                      </select>
                    ) : (
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        slip.status === 'Payé' ? 'bg-emerald-50 text-emerald-600' : 
                        slip.status === 'Validé' ? 'bg-indigo-50 text-indigo-600' :
                        'bg-blue-50 text-blue-600'
                      }`}>
                        {slip.status === 'Validé' ? 'Validé' : slip.status}
                      </span>
                    )}
                    </div>
                  </td>
                  <td className="p-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {(slip.status === 'Validé' || slip.status === 'Payé') && (
                        <button 
                          onClick={async () => {
                            const member = staff.find(s => s.id === slip.staffId);
                            await generatePayslipPDF(slip, member, settings || {}, userEmail || 'Inconnu');
                          }}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                          title="Voir Détails"
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                      )}
                      <button 
                        disabled={slip.status === 'Refusé' || slip.status === 'Brouillon'}
                        onClick={async () => {
                          const member = staff.find(s => s.id === slip.staffId);
                          await generatePayslipPDF(slip, member, settings || {}, userEmail || 'Inconnu');
                        }}
                        className={`p-2 rounded-lg transition-all ${
                          slip.status === 'Refusé' || slip.status === 'Brouillon' ? 'bg-slate-50 text-slate-300 cursor-not-allowed' : 'bg-slate-50 text-emerald-600 hover:bg-emerald-50'
                        }`}
                        title={slip.status === 'Refusé' ? "Refusé - Aucun PDF" : "Télécharger PDF"}
                      >
                        <Download className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {payslips.length === 0 && (
                <tr><td colSpan={5} className="p-20 text-center text-slate-400 italic">Aucun bulletin de paie généré.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden shadow-indigo-500/10">
              <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                <h2 className="text-xl font-bold uppercase tracking-tight">
                  {activeTab === 'list' 
                    ? (isEditing ? 'Modifier le Collaborateur' : 'Nouveau Collaborateur') 
                    : activeTab === 'leave' ? 'Nouvelle Demande de Congé' : 'Nouveau Bulletin de Paie'}
                </h2>
                <button type="button" onClick={() => {
                  setShowAddModal(false);
                  setIsEditing(false);
                  setEditingId(null);
                  setFormData({ firstName: '', lastName: '', role: 'Médecin', specialty: '', phone: '', email: '', status: 'Actif', photo: '' });
                }} className="hover:rotate-90 transition-transform">
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                {activeTab === 'list' && (
                  <form onSubmit={handleAddStaff} className="space-y-5">
                    <div className="flex flex-col items-center gap-4 mb-6">
                      <div className="relative group cursor-pointer">
                        <div 
                          className="w-32 h-32 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden border-2 border-dashed border-slate-300 dark:border-slate-700 group-hover:border-indigo-500 transition-colors"
                          onClick={() => !isCameraActive && document.getElementById('staff-photo-upload')?.click()}
                        >
                          {isCameraActive ? (
                            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover rounded-full" />
                          ) : formData.photo ? (
                            <img src={formData.photo} alt="Preview" className="w-full h-full object-cover" />
                          ) : (
                            <Camera className="w-10 h-10 text-slate-400 group-hover:text-indigo-500" />
                          )}
                        </div>
                        
                        <div className="flex gap-2 mt-4">
                          <button 
                            type="button" 
                            onClick={isCameraActive ? capturePhoto : startCamera}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                              isCameraActive ? 'bg-emerald-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                            }`}
                          >
                            <Camera className="w-3.5 h-3.5" />
                            {isCameraActive ? 'Capturer' : 'Prendre Photo'}
                          </button>
                          {isCameraActive ? (
                            <button 
                              type="button" 
                              onClick={stopCamera}
                              className="px-4 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-bold"
                            >
                              Annuler
                            </button>
                          ) : (
                            <button 
                              type="button" 
                              onClick={() => document.getElementById('staff-photo-upload')?.click()}
                              className="px-4 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold"
                            >
                              Upload
                            </button>
                          )}
                        </div>
                        
                        <canvas ref={canvasRef} style={{ display: 'none' }} />
                        <input id="staff-photo-upload" type="file" hidden accept="image/*" onChange={handlePhotoUpload} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Prénom</label>
                        <input required className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={formData.firstName} onChange={e => setFormData({...formData, firstName: e.target.value})} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Nom</label>
                        <input required className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={formData.lastName} onChange={e => setFormData({...formData, lastName: e.target.value})} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Téléphone</label>
                        <input required className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Rôle / Fonction</label>
                        <select className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none font-bold text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                          {roles.filter(r => r !== 'Tous').map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Email Professionnel</label>
                      <input required type="email" className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                    </div>
                    <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 font-bold text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300">Annuler</button>
                      <button type="submit" className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all uppercase text-xs tracking-widest">Enregistrer</button>
                    </div>
                  </form>
                )}

                {activeTab === 'leave' && (
                  <form onSubmit={handleAddLeave} className="space-y-5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Collaborateur</label>
                      <select required className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={leaveFormData.staffId} onChange={e => setLeaveFormData({...leaveFormData, staffId: e.target.value})}>
                        <option value="">Sélectionner l'employé</option>
                        {staff.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1.5 block tracking-widest ml-1">Date début</label>
                        <input required type="date" className="p-3 w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={leaveFormData.startDate} onChange={e => setLeaveFormData({...leaveFormData, startDate: e.target.value})} />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1.5 block tracking-widest ml-1">Date fin</label>
                        <input required type="date" className="p-3 w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={leaveFormData.endDate} onChange={e => setLeaveFormData({...leaveFormData, endDate: e.target.value})} />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Type de congé</label>
                      <select className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 p-3 rounded-xl font-bold text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={leaveFormData.type} onChange={e => setLeaveFormData({...leaveFormData, type: e.target.value as any})}>
                        <option>Payé</option><option>Maladie</option><option>Sans solde</option><option>Maternité</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Motif</label>
                      <textarea required placeholder="Précisez la raison de votre absence..." className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl h-24 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500 resize-none" value={leaveFormData.reason} onChange={e => setLeaveFormData({...leaveFormData, reason: e.target.value})} />
                    </div>
                    <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all uppercase text-xs tracking-widest">Envoyer la demande</button>
                  </form>
                )}

                {activeTab === 'payroll' && (
                  <form onSubmit={handleAddPayroll} className="space-y-5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Bénéficiaire</label>
                      <select required className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={payrollFormData.staffId} onChange={e => setPayrollFormData({...payrollFormData, staffId: e.target.value})}>
                        <option value="">Sélectionner l'employé</option>
                        {staff.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
                      </select>
                    </div>
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Période (Mois-Année)</label>
                        <input type="month" required className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500 font-bold" value={payrollFormData.period} onChange={e => setPayrollFormData({...payrollFormData, period: e.target.value})} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Salaire de base (F CFA)</label>
                        <input required placeholder="0" type="number" className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500 font-black" value={payrollFormData.baseSalary} onChange={e => setPayrollFormData({...payrollFormData, baseSalary: e.target.value})} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Primes</label>
                          <input placeholder="0" type="number" className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={payrollFormData.bonuses} onChange={e => setPayrollFormData({...payrollFormData, bonuses: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Retenues Diverses</label>
                          <input placeholder="0" type="number" className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={payrollFormData.deductions} onChange={e => setPayrollFormData({...payrollFormData, deductions: e.target.value})} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Prêt / Avance</label>
                          <input placeholder="0" type="number" className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={payrollFormData.loan} onChange={e => setPayrollFormData({...payrollFormData, loan: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Matricule CNSS</label>
                          <input placeholder="Numéro CNSS" type="text" className="w-full bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500" value={payrollFormData.cnss} onChange={e => setPayrollFormData({...payrollFormData, cnss: e.target.value})} />
                        </div>
                      </div>
                    </div>
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex justify-between items-center mb-6">
                        <span className="text-sm font-bold text-slate-400">Total Net estimé:</span>
                        <span className="text-xl font-black text-indigo-600">{formatAmount(Number(payrollFormData.baseSalary) + Number(payrollFormData.bonuses) - Number(payrollFormData.deductions))}</span>
                      </div>
                      <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all uppercase text-[10px] tracking-widest">Générer le bulletin</button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Service Card Modal */}
      <AnimatePresence>
        {showLeaveInfo && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
              <div className="p-8">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold dark:text-white uppercase tracking-tight">Détails du Congé</h3>
                  <button onClick={() => setShowLeaveInfo(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
                    <X className="w-5 h-5 text-slate-400" />
                  </button>
                </div>
                
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Employé</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{showLeaveInfo.staffName}</p>
                  </div>
                  
                  <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Motif / Raison</p>
                    <p className="text-sm text-slate-700 dark:text-slate-300 italic">"{showLeaveInfo.reason}"</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl">
                      <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-1">Début</p>
                      <p className="text-xs font-bold text-blue-700 dark:text-blue-400">{showLeaveInfo.startDate}</p>
                    </div>
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl">
                      <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-1">Fin</p>
                      <p className="text-xs font-bold text-blue-700 dark:text-blue-400">{showLeaveInfo.endDate}</p>
                    </div>
                  </div>
                </div>
                
                <button 
                  onClick={() => setShowLeaveInfo(null)}
                  className="w-full mt-8 py-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-white rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  Fermer
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showCardModal && selectedStaff && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-[2.5rem] w-full max-w-sm overflow-hidden shadow-2xl">
              <div className="p-8 space-y-6 flex flex-col items-center">
                 <div className="w-full bg-indigo-600 p-6 rounded-t-[2rem] flex flex-col items-center text-white -mt-8 -mx-8 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-3xl"></div>
                    <h3 className="font-bold uppercase tracking-widest text-[10px] opacity-70 mb-4">Carte de Service</h3>
                    <div className="w-24 h-24 rounded-2xl bg-white p-1 shadow-lg border-2 border-white/20 mb-3 overflow-hidden">
                       {selectedStaff.photo ? (
                         <img src={selectedStaff.photo} alt="P" className="w-full h-full object-cover rounded-xl" />
                       ) : <UserCircle className="w-full h-full text-indigo-100" />}
                    </div>
                    <h2 className="text-xl font-black uppercase tracking-tight">{selectedStaff.firstName} {selectedStaff.lastName}</h2>
                    <p className="text-sm font-bold opacity-80 uppercase tracking-tighter">{selectedStaff.role}</p>
                 </div>
                 
                 <div className="w-full space-y-4 py-6">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                       <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Matricule</span>
                       <span className="text-sm font-black text-slate-900 font-mono tracking-tighter">{selectedStaff.matricule}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                       <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Établissement</span>
                       <span className="text-sm font-black text-indigo-600 uppercase tracking-tighter italic">{settings?.establishmentName || 'CliniquePro'}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                       <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Téléphone</span>
                       <span className="text-sm font-bold text-slate-700">{selectedStaff.phone}</span>
                    </div>
                 </div>

                 <div className="w-full flex gap-3">
                   <button onClick={() => setShowCardModal(false)} className="flex-1 py-3 font-bold text-slate-400 hover:bg-slate-50 rounded-2xl transition-all">Fermer</button>
                   <button onClick={async () => await generateStaffCardPDF(selectedStaff, settings || {}, userEmail || 'Inconnu')} className="flex-1 bg-indigo-600 text-white font-bold py-3 rounded-2xl shadow-lg shadow-indigo-100 hover:bg-indigo-700 flex items-center justify-center gap-2">
                      <Download className="w-4 h-4" /> Télécharger PDF
                   </button>
                 </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ ...confirmDelete, isOpen: false })}
        onConfirm={() => handleDeleteStaff(confirmDelete.id)}
        title="Supprimer le membre"
        message="Voulez-vous vraiment retirer ce personnel de la base de données ? Cette action est irréversible."
        confirmText="Retirer"
      />
    </div>
  );
}
