import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Receipt, Plus, Search, X, CheckCircle, Clock, AlertTriangle, FileText, Download, Trash2, Printer, Eye } from 'lucide-react';

import ConfirmModal from './ConfirmModal';
import { generateInvoicePDF } from '../lib/exportUtils';
import { logAction } from '../lib/auditUtils';
import { storage } from '../services/storage';
import { formatAmount } from '../lib/formatUtils';

import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function Billing() {
  const { t } = useLanguage();
  const { isAdmin, isMainAdmin, hasPermission, userEmail } = usePermissions();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id: string }>({ isOpen: false, id: '' });
  const [formData, setFormData] = useState({
    patientId: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    billingType: 'Standard' as 'Standard' | 'Assurance' | 'Entreprise',
    status: 'En attente',
    items: [{ description: '', price: '' }],
    discount: '0',
    amountTendered: '',
  });

  const fetchData = async () => {
    try {
      const iItems = await storage.list('invoices', undefined, 'createdAt');
      setInvoices(iItems);

      const pItems = await storage.list('patients');
      setPatients(pItems);
      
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

  const handleDelete = async (id: string) => {
    if (!isMainAdmin) {
      alert(t('rights_required'));
      return;
    }
    try {
      const invoice = invoices.find(i => i.id === id);
      await storage.delete('invoices', id);
      await logAction('Billing', 'DELETE', `Suppression facture #${id.slice(0, 5).toUpperCase()} de ${invoice?.patientName}`, id);
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleAddItem = () => {
    setFormData({ ...formData, items: [...formData.items, { description: '', price: '' }] });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('billing', 'c')) {
      alert(t('access_denied'));
      return;
    }
    try {
      const patient = patients.find(p => p.id === formData.patientId);
      const subtotal = formData.items.reduce((acc, item) => acc + Number(item.price || 0), 0);
      const discount = Number(formData.discount || 0);
      const totalAmount = Math.max(0, subtotal - discount);
      const amountTendered = Number(formData.amountTendered || 0);
      const change = amountTendered > 0 ? Math.max(0, amountTendered - totalAmount) : 0;
      
      const payload = {
        patientId: formData.patientId,
        patientName: `${patient.firstName} ${patient.lastName}`,
        patientMatricule: patient.matricule || 'N/A',
        patientPhone: patient.phone || 'N/A',
        amount: totalAmount,
        subtotal: subtotal,
        discount: discount,
        amountTendered: amountTendered,
        change: change,
        date: formData.date,
        billingType: formData.billingType,
        status: formData.status,
        items: formData.items,
      };
      const docRes = await storage.create('invoices', payload);
      await logAction('Billing', 'CREATE', `Émission facture #${docRes.id.slice(0, 5).toUpperCase()} pour ${payload.patientName}`, docRes.id);
      setShowModal(false);
      setFormData({
        patientId: '', 
        amount: '', 
        date: new Date().toISOString().split('T')[0], 
        billingType: 'Standard', 
        status: 'En attente', 
        items: [{ description: '', price: '' }],
        discount: '0',
        amountTendered: '',
      });
      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  const markAsPaid = async (id: any) => {
    if (!isAdmin) {
      alert(t('access_denied'));
      return;
    }
    try {
      const invoice = invoices.find(inv => inv.id === id);
      if (!invoice) return;

      await storage.update('invoices', id, { 
        status: 'Payé'
      });

      // Automatically log to local finance module
      await storage.create('financial_transactions', {
        type: 'Revenu',
        amount: Number(invoice.amount),
        category: 'Consultation / Soins',
        description: `Paiement Facture #FAC-${id.slice(0, 5).toUpperCase()} - ${invoice.patientName}`,
        date: new Date().toISOString().split('T')[0],
      });

      await logAction('Billing', 'PAID', `Encaissement facture #${id.slice(0, 5).toUpperCase()} (${invoice.amount} F CFA)`, id);

      fetchData();
    } catch (error: any) {
      console.error(error);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('billing_title')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('billing_subtitle')}</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all uppercase text-xs tracking-widest"
          id="add-invoice-btn"
        >
          <Plus className="w-5 h-5" />
          {t('new_invoice')}
        </button>
      </header>

      <div className="space-y-4">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 animate-pulse"></div>
          ))
        ) : invoices.length === 0 ? (
          <div className="py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400 italic">
            {t('no_recent_records')}
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {invoices.map((inv) => (
              <motion.div
                key={inv.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:border-indigo-200 dark:hover:border-indigo-800 transition-all group"
              >
              <div className="flex items-center gap-4">
                <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900/30 transition-colors">
                  <FileText className="w-5 h-5 text-slate-500 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">#FAC-{inv.id.slice(0, 5).toUpperCase()}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-bold tracking-wider">{inv.date}</p>
                </div>
              </div>

              <div className="hidden md:flex items-center gap-8">
                <div className="text-left w-40">
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-tight mb-0.5">{t('patient')}</p>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">{inv.patientName}</p>
                </div>
                <div className="text-left w-24">
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-tight mb-0.5">{t('amount')}</p>
                  <p className="text-sm font-black text-slate-900 dark:text-white uppercase">{formatAmount(inv.amount)}</p>
                </div>
                <div className="text-center w-28">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ring-1 ${
                    inv.status === 'Payé' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 ring-emerald-100 dark:ring-emerald-800' : 
                    inv.status === 'En retard' ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 ring-red-100 dark:ring-red-800' : 
                    'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 ring-amber-100 dark:ring-amber-800'
                  }`}>
                    {inv.status === 'Payé' ? t('paid') : inv.status === 'En retard' ? 'Late' : t('pending')}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {inv.status !== 'Payé' && isAdmin && (
                  <button 
                    onClick={() => markAsPaid(inv.id)}
                    className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-lg text-xs font-bold hover:bg-emerald-100 transition-colors"
                  >
                    {t('mark_all_read')}
                  </button>
                )}
                <button 
                  onClick={async () => await generateInvoicePDF(inv, settings || {}, userEmail || 'Inconnu')}
                  className="p-2.5 text-slate-300 dark:text-slate-600 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-xl transition-colors"
                  title={t('print')}
                >
                  <Download className="w-5 h-5" />
                </button>
                {isMainAdmin && (
                  <button 
                    onClick={() => setConfirmDelete({ isOpen: true, id: inv.id })}
                    className="p-2.5 text-slate-300 dark:text-slate-600 hover:text-red-600 rounded-xl transition-colors"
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

      {/* Creation Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden shadow-indigo-500/10 text-left"
            >
              <form onSubmit={handleSubmit}>
                <div className="px-6 py-4 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                  <h2 className="text-lg font-bold uppercase tracking-tight">{t('new_invoice')}</h2>
                  <button type="button" onClick={() => setShowModal(false)} className="hover:rotate-90 transition-transform">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                
                <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1 font-black">{t('patient')}</label>
                      <select 
                        required
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white"
                        value={formData.patientId}
                        onChange={(e) => setFormData({...formData, patientId: e.target.value})}
                      >
                        <option value="">{t('patient')}...</option>
                        {patients.map(p => (
                          <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1 font-black">{t('type')}</label>
                      <select 
                        required
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white font-bold cursor-pointer"
                        value={formData.billingType}
                        onChange={(e) => setFormData({...formData, billingType: e.target.value as any})}
                      >
                        <option value="Standard">{t('standard')}</option>
                        <option value="Assurance">{t('insurance')}</option>
                        <option value="Entreprise">{t('company')}</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <label className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{t('items')}</label>
                      <button 
                        type="button" 
                        onClick={handleAddItem}
                        className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-tight hover:underline"
                      >
                        + {t('add')}
                      </button>
                    </div>
                    {formData.items.map((item, idx) => (
                      <div key={idx} className="flex gap-2">
                        <input 
                          required
                          type="text" 
                          placeholder="Description"
                          className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white"
                          value={item.description}
                          onChange={(e) => {
                            const newItems = [...formData.items];
                            newItems[idx].description = e.target.value;
                            setFormData({...formData, items: newItems});
                          }}
                        />
                        <div className="relative">
                          <input 
                            required
                            type="number" 
                            placeholder={t('price')}
                            className="w-24 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900 dark:text-white font-bold text-right"
                            value={item.price}
                            onChange={(e) => {
                              const newItems = [...formData.items];
                              newItems[idx].price = e.target.value;
                              setFormData({...formData, items: newItems});
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-4 pb-4">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">{t('discount') || 'Remise'}</label>
                      <input 
                        type="number" 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white font-bold"
                        value={formData.discount}
                        placeholder="0"
                        onChange={(e) => setFormData({...formData, discount: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Montant Reçu</label>
                      <input 
                        type="number" 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white font-bold"
                        value={formData.amountTendered}
                        placeholder="0"
                        onChange={(e) => setFormData({...formData, amountTendered: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">{t('date')}</label>
                      <input 
                        required
                        type="date" 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white"
                        value={formData.date}
                        onChange={(e) => setFormData({...formData, date: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">{t('status')}</label>
                      <select 
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-white"
                        value={formData.status}
                        onChange={(e) => setFormData({...formData, status: e.target.value})}
                      >
                        <option value="En attente">{t('pending')}</option>
                        <option value="Payé">{t('paid')}</option>
                        <option value="En retard">{t('late')}</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex gap-4">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{t('total')}</p>
                      <p className="text-lg font-black text-indigo-600 italic">
                        {formatAmount(Math.max(0, formData.items.reduce((acc, item) => acc + Number(item.price || 0), 0) - Number(formData.discount || 0)))}
                      </p>
                    </div>
                    {Number(formData.amountTendered || 0) > 0 && (
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Monnaie</p>
                        <p className="text-lg font-black text-emerald-600 italic">
                          {formatAmount(Math.max(0, Number(formData.amountTendered || 0) - Math.max(0, formData.items.reduce((acc, item) => acc + Number(item.price || 0), 0) - Number(formData.discount || 0))))}
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      type="button" 
                      onClick={() => setShowModal(false)}
                      className="px-4 py-2 rounded-xl font-bold text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-xs"
                    >
                      {t('cancel')}
                    </button>
                    <button 
                      type="submit"
                      className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all uppercase text-[9px] tracking-widest shadow-lg shadow-indigo-600/20"
                    >
                      {t('confirm')}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* View Modal */}
      <AnimatePresence>
        {showViewModal && selectedInvoice && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-md shadow-2xl overflow-hidden text-left m-4">
               <div className="px-6 py-4 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                 <h2 className="text-lg font-bold uppercase tracking-tight">{t('invoice_details')}</h2>
                 <button onClick={() => setShowViewModal(false)} className="hover:rotate-90 transition-transform"><X className="w-5 h-5" /></button>
               </div>
               <div className="p-6 space-y-4">
                 {/* Clinic Header Info */}
                 <div className="pb-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-start">
                   <div>
                     <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">{settings?.establishmentName || t('clinic')}</h3>
                     <p className="text-[10px] text-slate-500 font-medium">{settings?.address}</p>
                     <p className="text-[10px] text-slate-500 font-medium">Tél: {settings?.phone} | Email: {settings?.email}</p>
                   </div>
                   <div className="text-right">
                     <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest mb-1">Facture N°</p>
                     <p className="text-sm font-mono font-bold text-indigo-600 tracking-tighter">#{selectedInvoice.id.slice(-6).toUpperCase()}</p>
                   </div>
                 </div>

                 {/* Patient Info */}
                  <div className="grid grid-cols-2 gap-6 text-[11px]">
                   <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <p className="text-slate-400 uppercase font-bold mb-1.5 tracking-widest text-[9px]">{t('client_details')}</p>
                      <p className="font-bold text-slate-900 dark:text-white text-md uppercase">{selectedInvoice.patientName}</p>
                      <div className="mt-1 space-y-0.5">
                        <p className="text-slate-500 font-medium">{t('matricule')}: <span className="font-mono text-indigo-600">{selectedInvoice.patientMatricule || 'N/A'}</span></p>
                        <p className="text-slate-500 font-medium">{t('contact')}: {selectedInvoice.patientPhone || 'N/A'}</p>
                      </div>
                   </div>
                   <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 text-right flex flex-col justify-center">
                      <p className="text-slate-400 uppercase font-bold mb-1.5 tracking-widest text-[9px]">{t('metadata')}</p>
                      <p className="text-slate-700 dark:text-slate-300 font-bold tracking-tight">{t('issued_at')} {selectedInvoice.date}</p>
                      <p className="text-slate-500 font-medium mt-1 uppercase text-[10px]">{t('type')}: <span className="font-black text-indigo-600">{selectedInvoice.billingType || t('standard')}</span></p>
                   </div>
                 </div>

                 <div className="space-y-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border-2 border-slate-50 dark:border-slate-800 shadow-inner">
                    <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2 mb-2">{t('designation')}</p>
                    {(selectedInvoice.items || []).map((item: any, i: number) => (
                      <div key={i} className="flex justify-between items-center text-sm">
                         <span className="text-slate-600 dark:text-slate-400 font-bold">{item.description}</span>
                         <span className="text-slate-900 dark:text-white font-black">{formatAmount(item.price)}</span>
                      </div>
                    ))}
                    <div className="pt-4 mt-2 space-y-1">
                      {selectedInvoice.discount > 0 && (
                        <div className="flex justify-between items-center text-xs text-slate-500 italic">
                          <span>Remise:</span>
                          <span>- {formatAmount(selectedInvoice.discount)}</span>
                        </div>
                      )}
                      
                      <div className="flex justify-between items-center pt-2 border-t-2 border-dashed border-slate-100 dark:border-slate-800">
                         <span className="text-xs font-black uppercase text-slate-400 tracking-widest">{t('net_to_pay')}</span>
                         <span className="text-3xl font-black text-indigo-600 italic tracking-tighter">{formatAmount(selectedInvoice.amount)}</span>
                      </div>

                      {selectedInvoice.amountTendered > 0 && (
                        <div className="flex justify-between items-center text-xs text-slate-500 pt-1">
                          <span>Montant reçu:</span>
                          <span>{formatAmount(selectedInvoice.amountTendered)}</span>
                        </div>
                      )}
                      
                      {selectedInvoice.change > 0 && (
                        <div className="flex justify-between items-center text-xs font-bold text-emerald-600">
                          <span>Monnaie à rendre:</span>
                          <span>{formatAmount(selectedInvoice.change)}</span>
                        </div>
                      )}
                    </div>
                 </div>

                 {/* Signature & Stamp Areas */}
                 <div className="grid grid-cols-2 gap-12 pt-8 pb-4">
                    <div className="text-center">
                       <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-14">{t('client_signature')}</p>
                       <div className="border-t border-slate-200 dark:border-slate-700 w-full opacity-50"></div>
                    </div>
                    <div className="text-center">
                       <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-14">{t('clinic_signature')}</p>
                       <div className="border-t border-slate-200 dark:border-slate-700 w-full opacity-50"></div>
                    </div>
                 </div>

                 <div className="flex gap-4 pt-4">
                    <button onClick={() => setShowViewModal(false)} className="flex-1 py-3.5 font-bold text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-2xl transition-all uppercase text-[10px] tracking-widest">{t('close')}</button>
                    <button onClick={async () => await generateInvoicePDF(selectedInvoice, settings || {}, userEmail || 'Inconnu')} className="flex-1 bg-indigo-600 text-white font-black py-3.5 rounded-2xl shadow-xl shadow-indigo-100 dark:shadow-none flex items-center justify-center gap-3 uppercase text-[10px] tracking-[0.2em] hover:bg-indigo-700 transition-all">
                       <Download className="w-4 h-4" /> {t('print')}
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
        onConfirm={() => handleDelete(confirmDelete.id)}
        title={t('delete')}
        message={t('confirm_delete')}
        confirmText={t('delete')}
      />
    </div>
  );
}
