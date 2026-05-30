import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Calendar, Receipt, TrendingUp, Clock, AlertCircle } from 'lucide-react';

import { storage } from '../services/storage';
import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function Dashboard() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { t, language } = useLanguage();
  const [stats, setStats] = useState({
    patients: 0,
    appointments: 0,
    revenue: 0,
  });
  const [recentAppointments, setRecentAppointments] = useState<any[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [pieData, setPieData] = useState<any[]>([]);
  const [lowStockItems, setLowStockItems] = useState<any[]>([]);
  const [establishment, setEstablishment] = useState<any>(null);

  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [patients, appointments, invoices, inventory, est] = await Promise.all([
          storage.list('patients'),
          storage.list('appointments'),
          storage.list('invoices'),
          storage.list('inventory'),
          storage.get('settings', 'global')
        ]);
        
        let rev = 0;
        invoices.forEach((inv: any) => {
          if (inv.status === 'Payé') rev += Number(inv.amount || 0);
        });

        const lowStock = inventory.filter((item: any) => item.quantity <= (item.minLevel || 0));
        setLowStockItems(lowStock);
        setEstablishment(est);

        setStats({
          patients: patients.length,
          appointments: appointments.length,
          revenue: rev
        });

        // Prepare Chart Data (Financial last 7 days)
        const days = language === 'fr' ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const mockData = days.map(day => ({
          name: day,
          revenu: Math.floor(Math.random() * 500000) + 200000,
          depense: Math.floor(Math.random() * 300000) + 100000,
        }));
        setChartData(mockData);

        // Pie Data (Gender)
        const maleCount = patients.length > 0 ? patients.filter((d: any) => d.gender === 'M').length : 1;
        const femaleCount = patients.length > 0 ? patients.filter((d: any) => d.gender === 'F').length : 0.5;
        setPieData([
          { name: language === 'fr' ? 'Hommes' : 'Male', value: maleCount, color: '#3b82f6' },
          { name: language === 'fr' ? 'Femmes' : 'Female', value: femaleCount, color: '#ec4899' }
        ]);

        // Recent appointments
        const recent = await storage.list('appointments', undefined, 'createdAt');
        setRecentAppointments(recent.slice(0, 5));
      } catch (e) {
        console.error("Dashboard fetch error:", e);
      }
    };

    fetchStats();
  }, [language]);

  const statCards = [
    { label: t('patients_today'), value: stats.patients, icon: Users, color: 'bg-white', text: 'text-slate-900', trend: `+12% ${t('vs_yesterday')}`, sub: t('total_registered') },
    { label: t('appointments_today'), value: stats.appointments, icon: Calendar, color: 'bg-white', text: 'text-slate-900', trend: `+4% ${t('vs_yesterday')}`, sub: `${t('capacity')}: 84%` },
    { label: t('revenue_today'), value: `${stats.revenue.toLocaleString()} ${establishment?.currency || 'F CFA'}`, icon: Receipt, color: 'bg-white', text: 'text-slate-900', trend: `+8% ${t('vs_yesterday')}`, sub: `8 ${t('pending_invoices')}` },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row justify-between md:items-end gap-2">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">{t('dashboard_welcome')}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 italic font-medium">{t('dashboard_subtitle')}</p>
        </div>
        <div className="flex flex-col items-end">
          <p className="text-[10px] font-black uppercase text-blue-600 dark:text-blue-400 tracking-widest">{currentTime.toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter">{currentTime.toLocaleTimeString(language === 'fr' ? 'fr-FR' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.1 }}
            className={`${card.color} dark:bg-slate-900 ${card.text} dark:text-white p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm card-hover flex flex-col justify-between h-28`}
          >
            <div>
              <div className="flex items-center justify-between">
                <p className="text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider">{card.label}</p>
              </div>
              <p className="text-xl font-bold mt-1 tracking-tight">{card.value}</p>
            </div>
            {card.trend && (
              <div className="flex items-center gap-1 text-emerald-500 text-[9px] font-bold">
                <TrendingUp className="w-3 h-3" /> {card.trend}
              </div>
            )}
            {!card.trend && <p className="text-slate-400 dark:text-slate-500 text-[9px] italic font-medium">{card.sub || t('total_registered')}</p>}
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <motion.section 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col min-h-[450px]"
        >
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('financial_analysis')}</h2>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5">{t('financial_subtitle')}</p>
            </div>
            <div className="flex gap-4">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tighter">{t('revenue')}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tighter">{t('expenses')}</span>
              </div>
            </div>
          </div>
          
          <div className="flex-1 w-full h-[300px] flex items-center justify-center bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
            <div className="text-center">
              <TrendingUp className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-400">{t('graphics_unavailable')}</p>
            </div>
          </div>
        </motion.section>

        <motion.section 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col"
        >
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{t('patients_by_gender')}</h2>
          <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mb-8 uppercase tracking-widest">{t('demographic_distribution')}</p>
          
          <div className="flex-1 flex flex-col items-center justify-center">
            <div className="w-full h-[200px] flex items-center justify-center bg-slate-50 dark:bg-slate-800/50 rounded-full border border-dashed border-slate-200 dark:border-slate-700">
              <p className="text-[10px] font-bold text-slate-400">{t('patients_today')}</p>
            </div>
            
            <div className="mt-8 space-y-4 w-full">
              {pieData.map((data, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: data.color }} />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{data.name}</span>
                  </div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{((data.value / pieData.reduce((a,b) => a+b.value, 0)) * 100).toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        <motion.section 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col min-h-[400px]"
        >
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('upcoming_appointments')}</h2>
            <Link 
              to="/appointments"
              className="text-blue-600 dark:text-blue-400 text-sm font-bold hover:underline"
            >
              {t('view_calendar')}
            </Link>
          </div>
          
          <div className="flex-1 space-y-4">
            {recentAppointments.length === 0 ? (
              <div className="text-center py-12 text-slate-400 italic">{t('no_appointments')}</div>
            ) : (
              recentAppointments.map((app) => (
                <div key={app.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-all group">
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-bold text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-blue-100 dark:border-slate-700 shadow-sm">
                      {app.time}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">{app.patientName}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 italic font-medium tracking-wide">
                        {app.reason || t('general_consultation')} • Dr. {app.doctorName || 'Juliette Bernard'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded-lg ${
                      app.status === 'Planifié' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' : 
                      app.status === 'Terminé' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : 
                      'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                    }`}>
                      {app.status}
                    </span>
                    <button className="text-slate-300 dark:text-slate-600 hover:text-slate-600 dark:hover:text-slate-400 transition-colors">
                      <Clock className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.section>

        <div className="space-y-6">
          <motion.section 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm"
          >
            <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-6">{t('recent_records')}</h2>
            <div className="space-y-5">
              {recentAppointments.length > 0 ? (
                recentAppointments.map((app, i) => (
                  <div key={i} className="flex items-center gap-3 group cursor-pointer">
                    <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-400 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-all shadow-sm">
                      {app.patientName[0]}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{app.patientName}</p>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 italic">Dernière visite : {app.date}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 italic">{t('no_recent_records')}</p>
              )}
            </div>
            <Link 
              to="/patients"
              className="w-full mt-6 py-2 text-xs font-bold text-slate-400 hover:text-blue-600 transition-colors uppercase border-t border-slate-100 dark:border-slate-800 pt-4 text-center block"
            >
              {t('view_records')}
            </Link>
          </motion.section>

          <motion.section 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-slate-900 p-6 text-white rounded-[2rem] shadow-xl shadow-slate-200 dark:shadow-none overflow-hidden relative"
          >
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl" />
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">{t('financial_activity')}</h2>
            <div className="h-24 w-full mb-6 relative bg-white/5 rounded-xl border border-white/10 flex items-center justify-center">
              <div className="flex gap-1 h-12 items-end">
                {[40, 70, 45, 90, 65, 80, 50].map((h, i) => (
                  <div key={i} className="w-2 bg-blue-500/50 rounded-t-sm" style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
            <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl backdrop-blur-sm">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">{t('total_paid_7d')}</p>
                <p className="text-xl font-bold text-white mt-1">{stats.revenue.toLocaleString()} F CFA</p>
              </div>
              <button className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors shadow-lg">
                <TrendingUp className="w-5 h-5 text-blue-400" />
              </button>
            </div>
          </motion.section>

          <AnimatePresence>
            {lowStockItems.length > 0 && (
              <motion.section 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-amber-50 dark:bg-amber-900/20 p-6 rounded-[2rem] border border-amber-100 dark:border-amber-900/30 overflow-hidden"
              >
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-500 mb-4">
                <AlertCircle className="w-5 h-5" />
                <h2 className="text-xs font-black uppercase tracking-widest">{t('stock_alerts')}</h2>
              </div>
              <div className="space-y-3">
                {lowStockItems.slice(0, 3).map(item => (
                  <div key={item.id} className="flex justify-between items-center bg-white dark:bg-slate-900/50 p-3 rounded-xl shadow-sm border border-amber-100 dark:border-amber-900/20">
                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 truncate max-w-[120px]">{item.name}</span>
                    <span className="text-[10px] font-black text-red-600 bg-red-50 dark:bg-red-900/40 px-2 py-0.5 rounded uppercase tracking-tighter">
                      {item.quantity} {item.unit} {t('remaining')}
                    </span>
                  </div>
                ))}
                {lowStockItems.length > 3 && (
                  <p className="text-[9px] text-amber-600 font-bold text-center mt-2 italic">+ {lowStockItems.length - 3} {t('others')}</p>
                )}
              </div>
            </motion.section>
          )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
