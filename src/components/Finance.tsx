import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Wallet, TrendingUp, TrendingDown, Plus, Search, Calendar, Filter, PieChart, ArrowUpRight, ArrowDownRight, CreditCard, Trash2, Download, X, Eye } from 'lucide-react';

import ConfirmModal from './ConfirmModal';
import { exportToExcel, generateTransactionPDF } from '../lib/exportUtils';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { storage } from '../services/storage';
import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

interface Transaction {
  id: string;
  type: 'Revenu' | 'Dépense';
  category: string;
  amount: number;
  date: string;
  description: string;
  createdAt: any;
}

export default function Finance() {
  const { t, language } = useLanguage();
  const { hasPermission, isAdmin, isMainAdmin, userEmail } = usePermissions();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [establishment, setEstablishment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id: string }>({ isOpen: false, id: '' });
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>(t('all'));

  const [formData, setFormData] = useState({
    type: 'Revenu' as 'Revenu' | 'Dépense',
    category: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    description: ''
  });

  const fetchTransactions = async () => {
    try {
      const dataItems = await storage.list('financial_transactions', undefined, 'date');
      setTransactions(dataItems as Transaction[]);

      const sData = await storage.get('settings', 'global');
      if (sData) setEstablishment(sData);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const handleDelete = async (id: string) => {
    if (!isMainAdmin) {
      alert(t('access_denied'));
      return;
    }
    try {
      const transaction = transactions.find(t => t.id === id);
      await storage.delete('financial_transactions', id);
      fetchTransactions();
    } catch (error) {
      console.error(error);
    }
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('finance', 'c')) {
      alert(t('access_denied'));
      return;
    }
    try {
      await storage.create('financial_transactions', {
        ...formData,
        amount: Number(formData.amount),
      });
      setShowAddModal(false);
      setFormData({
        type: 'Revenu',
        category: '',
        amount: '',
        date: new Date().toISOString().split('T')[0],
        description: ''
      });
      fetchTransactions();
    } catch (error) {
       console.error(error);
    }
  };

  const handleExport = () => {
    const dataForExport = filteredTransactions.map(t => ({
      Date: t.date,
      Type: t.type,
      Catégorie: t.category,
      Montant: t.amount,
      Description: t.description
    }));
    exportToExcel(dataForExport, `Transactions_Financieres_${new Date().toLocaleDateString()}`);
  };

  const totals = transactions.reduce((acc, curr) => {
    if (curr.type === 'Revenu') acc.revenues += curr.amount;
    else acc.expenses += curr.amount;
    return acc;
  }, { revenues: 0, expenses: 0 });

  const filteredTransactions = transactions.filter(trans => {
    const matchesSearch = trans.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         trans.category.toLowerCase().includes(searchTerm.toLowerCase());
    
    let typeMatch = false;
    if (filterType === t('all')) typeMatch = true;
    else if (filterType === t('revenue') && trans.type === 'Revenu') typeMatch = true;
    else if (filterType === t('expense') && trans.type === 'Dépense') typeMatch = true;
    
    return matchesSearch && typeMatch;
  });

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div></div>;
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">{t('finance_title')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('finance_subtitle')}</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all uppercase text-xs tracking-widest"
        >
          <Plus className="w-5 h-5" />
          {t('add')} {t('revenue')}/{t('expense')}
        </button>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="p-6 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl"><TrendingUp className="w-6 h-6" /></div>
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{t('total_revenues')}</span>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white leading-tight">{totals.revenues.toLocaleString()} <span className="text-sm font-medium text-slate-400">{establishment?.currency || 'F CFA'}</span></div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="p-6 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-2xl"><TrendingDown className="w-6 h-6" /></div>
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{t('total_expenses')}</span>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white leading-tight">{totals.expenses.toLocaleString()} <span className="text-sm font-medium text-slate-400">{establishment?.currency || 'F CFA'}</span></div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="p-6 bg-indigo-600 text-white rounded-[2.5rem] shadow-xl shadow-indigo-100 dark:shadow-none border border-indigo-500">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-white/20 text-white rounded-2xl"><Wallet className="w-6 h-6" /></div>
            <span className="text-xs font-bold text-white/70 uppercase tracking-widest">{t('net_balance')}</span>
          </div>
          <div className="text-3xl font-black italic">{(totals.revenues - totals.expenses).toLocaleString()} <span className="text-sm font-medium opacity-70">{establishment?.currency || 'F CFA'}</span></div>
        </motion.div>
      </div>

      {/* Filters & Table */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div className="flex items-center gap-4 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder={t('search_transaction')}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl pl-12 pr-4 py-3 outline-none focus:ring-2 focus:ring-slate-900 transition-all font-medium"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button 
              onClick={handleExport}
              className="p-3 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all group"
              title={t('export')}
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
            {[t('all'), t('revenue'), t('expense')].map((type) => (
              <button
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-6 py-2 rounded-xl text-xs font-bold transition-all ${
                  filterType === type ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <th className="text-left py-4 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('date')}</th>
                <th className="text-left py-4 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('category')}</th>
                <th className="text-left py-4 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('description')}</th>
                <th className="text-left py-4 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('type')}</th>
                <th className="text-right py-4 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('amount')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filteredTransactions.map((t_item) => (
                <tr key={t_item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-500"><Calendar className="w-4 h-4" /></div>
                      <span className="font-bold text-sm text-slate-700 dark:text-slate-300">{format(new Date(t_item.date), 'dd MMM yyyy', { locale: language === 'fr' ? fr : undefined })}</span>
                    </div>
                  </td>
                  <td className="py-4 px-4 font-bold text-slate-900 dark:text-white text-sm">{t_item.category}</td>
                  <td className="py-4 px-4 text-slate-500 dark:text-slate-400 text-sm italic">{t_item.description || '-'}</td>
                  <td className="py-4 px-4">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      t_item.type === 'Revenu' ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                    }`}>
                      {t_item.type === 'Revenu' ? t('revenue') : t('expense')}
                    </span>
                  </td>
                  <td className={`py-4 px-4 text-right font-bold text-sm ${
                    t_item.type === 'Revenu' ? 'text-emerald-600' : 'text-red-600'
                  }`}>
                    <div className="flex items-center justify-end gap-2">
                      <span className="mr-2">{t_item.amount.toLocaleString()} {establishment?.currency || 'F CFA'}</span>
                      <button 
                        onClick={() => {
                          setSelectedTransaction(t_item);
                          setShowViewModal(true);
                        }}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                        title={t('view')}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => generateTransactionPDF(t_item, establishment, userEmail || 'Inconnu')}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                        title={t('print')}
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      {isMainAdmin && (
                        <button 
                          onClick={() => setConfirmDelete({ isOpen: true, id: t_item.id })}
                          className="p-1.5 text-slate-200 dark:text-slate-700 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredTransactions.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-20 text-center text-slate-400 font-medium italic">{t('no_recent_records')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-sm overflow-hidden shadow-2xl">
            <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
              <h2 className="text-xl font-bold uppercase tracking-tight">{t('new_transaction')}</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="hover:rotate-90 transition-transform">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleAddTransaction} className="p-8 space-y-6">
              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
                {(['Revenu', 'Dépense'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFormData({ ...formData, type })}
                    className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${
                      formData.type === type ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {type === 'Revenu' ? t('revenue') : t('expense')}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('category')}</label>
                  <input
                    required
                    type="text"
                    placeholder="Consultation, Pharmacie, Salaire..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium text-slate-700 dark:text-white"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('amount')}</label>
                  <div className="relative">
                    <input
                      required
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-black text-slate-900 dark:text-white"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 dark:text-slate-500">{establishment?.currency || 'F CFA'}</span>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('date')}</label>
                  <input
                    required
                    type="date"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-bold text-slate-700 dark:text-white"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{t('description')} ({t('optional')})</label>
                  <textarea
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium min-h-[100px] text-slate-700 dark:text-white resize-none"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-6 py-3 rounded-2xl font-bold text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all uppercase text-xs tracking-widest"
                >
                  {t('confirm')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
        )}

        {showViewModal && selectedTransaction && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-sm overflow-hidden shadow-2xl">
              <div className="px-8 py-6 bg-indigo-600 border-b border-indigo-500 flex items-center justify-between text-white">
                <h2 className="text-xl font-bold uppercase tracking-tight">{t('transaction_details')}</h2>
                <button type="button" onClick={() => setShowViewModal(false)} className="hover:rotate-90 transition-transform">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-8 space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-widest mb-1">{t('category')}</p>
                    <p className="text-lg font-bold text-slate-900 dark:text-white uppercase tracking-tight">{selectedTransaction.category}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                    selectedTransaction.type === 'Revenu' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                  }`}>{selectedTransaction.type === 'Revenu' ? t('revenue') : t('expense')}</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4">
                  <div>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-black tracking-widest mb-1">{t('amount')}</p>
                    <p className={`text-2xl font-black italic tracking-tighter ${selectedTransaction.type === 'Revenu' ? 'text-emerald-600' : 'text-red-600'}`}>
                      {selectedTransaction.amount.toLocaleString()} {establishment?.currency || 'F CFA'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-black tracking-widest mb-1">{t('date')}</p>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      {format(new Date(selectedTransaction.date), 'dd MMMM yyyy', { locale: language === 'fr' ? fr : undefined })}
                    </p>
                  </div>
                  {selectedTransaction.description && (
                    <div>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-black tracking-widest mb-1">{t('description')}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium italic leading-relaxed">
                        {selectedTransaction.description}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex gap-4 pt-4">
                   <button onClick={() => setShowViewModal(false)} className="flex-1 py-3 font-bold text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-2xl transition-all uppercase text-[10px] tracking-widest">{t('cancel')}</button>
                   <button onClick={() => generateTransactionPDF(selectedTransaction, establishment, userEmail || 'Inconnu')} className="flex-1 bg-indigo-600 text-white font-black py-3 rounded-2xl shadow-lg shadow-indigo-100 dark:shadow-none flex items-center justify-center gap-2 uppercase text-[10px] tracking-widest">
                      <Download className="w-4 h-4" /> PDF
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
