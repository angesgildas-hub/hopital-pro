import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

import { Shield, Clock, User, HardDrive, ChevronRight } from 'lucide-react';
import { storage } from '../services/storage';
import { useLanguage } from '../contexts/LanguageContext';

export default function AuditLogs() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const PAGE_SIZE = 50; // Increased page size for flat list approach

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const data = await storage.list('audit_logs', undefined, 'createdAt');
        setLogs(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
        <div className="p-3 bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400 rounded-2xl">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold dark:text-white uppercase tracking-tight">{t('audit_logs')}</h2>
      </div>

      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 bg-slate-50 dark:bg-slate-800 rounded-xl animate-pulse"></div>
          ))
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-slate-400 italic font-medium">{t('no_recent_records')}</div>
        ) : (
          <AnimatePresence mode="popLayout">
            {logs.map((log) => (
              <motion.div
                key={log.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
              <div className="flex items-center gap-4">
                <div className={`p-2 rounded-lg ${
                  log.action === 'CREATE' ? 'bg-emerald-100 text-emerald-600' :
                  log.action === 'DELETE' ? 'bg-red-100 text-red-600' :
                  log.action === 'UPDATE' ? 'bg-blue-100 text-blue-600' :
                  'bg-slate-200 text-slate-600'
                }`}>
                  <HardDrive className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t(log.module?.toLowerCase() || 'system')}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 uppercase">{log.action}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{log.details}</p>
                </div>
              </div>

              <div className="flex items-center gap-6 text-[10px] font-medium text-slate-400 uppercase tracking-tight">
                <div className="flex items-center gap-1.5 font-bold">
                  <User className="w-3.5 h-3.5" />
                  <span>{log.userEmail}</span>
                </div>
                <div className="flex items-center gap-1.5 font-bold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{log.createdAt ? (log.createdAt.toDate ? log.createdAt.toDate().toLocaleString() : new Date(log.createdAt).toLocaleString()) : '...'}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        )}
      </div>
    </div>
  );
}
