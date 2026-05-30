import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { auth } from '../firebase';
import { 
  Users, 
  Calendar, 
  Receipt, 
  LayoutDashboard, 
  LogOut, 
  Hospital,
  ChevronRight,
  Pill,
  Microscope,
  Bed,
  UserCheck,
  Settings as SettingsIcon,
  CreditCard,
  X,
  Languages,
  Package,
  MessageSquare
} from 'lucide-react';
import ProfessionalLogo from './ProfessionalLogo';


import { usePermissions } from '../contexts/PermissionContext';
import { useLanguage } from '../contexts/LanguageContext';
import { usePWA } from '../contexts/PWAContext';
import { useNotifications } from '../contexts/NotificationContext';
import { storage } from '../services/storage';
import { LocalAuthService } from '../services/localAuth';

interface LayoutProps {
  user: any;
}

export default function Layout({ user }: LayoutProps) {
  const { hasPermission, role, storageMode } = usePermissions();
  const { language, setLanguage, t } = useLanguage();
  const { isInstallable, handleInstall } = usePWA();
  const { notifications, unreadCount, markAllAsRead } = useNotifications();
  const navigate = useNavigate();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [clinicName, setClinicName] = useState('CliniquePro');
  const [showNotifications, setShowNotifications] = useState(false);

  const toggleLanguage = () => {
    setLanguage(language === 'fr' ? 'en' : 'fr');
  };

  useEffect(() => {
    const fetchLogo = async () => {
      try {
        const data = await storage.get('settings', 'global');
        if (data) {
          if (data.logoUrl) setLogoUrl(data.logoUrl);
          if (data.establishmentName) setClinicName(data.establishmentName);
        }
      } catch (e) {
        console.error("Erreur logo:", e);
      }
    };
    fetchLogo();
  }, []);

  const handleLogout = async () => {
    if (storageMode === 'local') {
      LocalAuthService.logout();
    } else {
      await signOut(auth);
    }
    navigate('/auth');
    window.location.reload(); // Ensure clean state
  };

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const navItems = [
    { to: '/', icon: LayoutDashboard, label: t('dashboard') },
    { to: '/patients', icon: Users, label: t('patients'), module: 'patients' },
    { to: '/appointments', icon: Calendar, label: t('appointments'), module: 'appointments' },
    { to: '/hospitalization', icon: Bed, label: t('hospitalization'), module: 'hospitalization' },
    { to: '/pharmacy', icon: Pill, label: t('pharmacy'), module: 'pharmacy' },
    { to: '/laboratory', icon: Microscope, label: t('laboratory'), module: 'laboratory' },
    { to: '/staff', icon: UserCheck, label: t('staff'), module: 'staff' },
    { to: '/billing', icon: Receipt, label: t('billing'), module: 'billing' },
    { to: '/finance', icon: CreditCard, label: t('finance'), module: 'finance' },
    { to: '/inventory', icon: Package, label: t('inventory'), module: 'inventory' },
    { to: '/messages', icon: MessageSquare, label: t('messages') },
    { to: '/settings', icon: SettingsIcon, label: t('settings') },
  ];

  const filteredNavItems = navItems.filter(item => {
    if (!item.module) return true;
    return hasPermission(item.module as any, 'v');
  });

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-800 font-sans dark:bg-slate-950 dark:text-slate-100 transition-colors duration-300">
      {/* Sidebar Mobile Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-300 transform
        lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center shadow-md shadow-slate-200 border border-slate-100 dark:border-slate-700 dark:shadow-none overflow-hidden">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <ProfessionalLogo size={32} />
              )}
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-900 uppercase dark:text-white truncate max-w-[140px]">{clinicName}</span>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-1 mt-4 overflow-y-auto custom-scrollbar">
          {filteredNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setIsSidebarOpen(false)}
              className={({ isActive }) => `
                flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all font-medium text-sm
                ${isActive 
                  ? 'bg-blue-50 text-blue-700 shadow-sm dark:bg-blue-900/30 dark:text-blue-400' 
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'}
              `}
            >
              <item.icon className="w-4.5 h-4.5" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        {isInstallable && (
          <div className="px-4 py-3">
            <button
              onClick={handleInstall}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md hover:bg-blue-700 transition-all border border-blue-500"
            >
              <Package className="w-4 h-4" />
              {t('install_app')}
            </button>
          </div>
        )}

        <div className="p-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 px-2 py-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
            <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-[9px] shrink-0 overflow-hidden border border-white dark:border-slate-700">
              {user.photoURL ? (
                <img src={user.photoURL} alt="User" className="w-full h-full object-cover" />
              ) : (
                user.displayName?.[0] || 'U'
              )}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-[9px] font-bold truncate text-slate-900 dark:text-white leading-tight">{user.displayName}</p>
              <p className="text-[7px] uppercase font-black tracking-widest text-blue-600 dark:text-blue-400">{t(role?.toLowerCase() || 'staff')}</p>
              <button 
                onClick={handleLogout}
                className="text-[8px] font-bold text-red-500 hover:text-red-700 uppercase tracking-widest flex items-center gap-1 mt-0.5"
              >
                {t('logout')} <LogOut className="w-2 h-2" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-auto">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-10 dark:bg-slate-900 dark:border-slate-800 shadow-sm transition-colors duration-300">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 text-slate-500 hover:bg-slate-100 rounded-lg dark:hover:bg-slate-800 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>
            <div className="hidden sm:flex-1 sm:max-w-xs lg:max-w-lg">
              <div className="relative group">
                <div className="absolute left-3 top-2.5 text-slate-400 transition-colors group-focus-within:text-blue-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeWidth="2.5"/></svg>
                </div>
                <input 
                  type="text" 
                  placeholder={t('search')} 
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border-none rounded-lg text-xs focus:ring-2 focus:ring-blue-100 transition-all outline-none dark:bg-slate-800 dark:focus:ring-blue-900/20 dark:text-white dark:placeholder:text-slate-500"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={toggleLanguage}
              className="p-2 text-slate-400 hover:text-blue-600 transition-colors flex items-center gap-2"
              title={language === 'fr' ? 'Switch to English' : 'Passer en Français'}
            >
              <Languages className="w-5 h-5" />
              <span className="text-[10px] font-black uppercase tracking-widest">{language}</span>
            </button>

            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className={`hidden sm:block p-2 rounded-xl transition-all relative ${
                  showNotifications ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white dark:border-slate-900 animate-pulse"></span>
                )}
              </button>

              <AnimatePresence>
                {showNotifications && (
                  <>
                    <div 
                      className="fixed inset-0 z-20" 
                      onClick={() => setShowNotifications(false)} 
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl z-30 overflow-hidden"
                    >
                      <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                        <h3 className="text-xs font-black uppercase tracking-widest text-slate-900 dark:text-white">{t('notifications')}</h3>
                        <span className="text-[10px] font-bold text-blue-600 bg-blue-50 dark:bg-blue-900/20 px-2 py-0.5 rounded-full">{unreadCount} {t('unread')}</span>
                      </div>
                      <div className="max-h-80 overflow-y-auto custom-scrollbar">
                        {notifications.length === 0 ? (
                          <div className="p-8 text-center">
                            <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3">
                              <svg className="w-6 h-6 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
                            </div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('no_notifications')}</p>
                          </div>
                        ) : (
                          notifications.map((notif: any) => (
                            <div key={notif.id} className={`p-4 border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors ${!notif.read ? 'bg-blue-50/30 dark:bg-blue-900/10' : ''}`}>
                              <div className="flex gap-3">
                                <div className={`w-2 h-2 mt-1 rounded-full shrink-0 ${
                                  notif.type === 'danger' ? 'bg-red-500' : notif.type === 'warning' ? 'bg-amber-500' : 'bg-blue-500'
                                } ${!notif.read ? 'ring-4 ring-blue-500/10 animate-pulse' : 'opacity-40'}`} />
                                <div className="flex-1">
                                  <p className={`text-[11px] font-black leading-tight mb-1 ${!notif.read ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}>{notif.title}</p>
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed">{notif.message}</p>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button 
                          onClick={() => markAllAsRead()}
                          className="w-full py-3 text-[10px] font-black uppercase tracking-widest text-blue-600 hover:text-blue-700 transition-colors bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800"
                        >
                          {t('mark_all_read')}
                        </button>
                      )}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
            
            <div className="flex items-center gap-2 lg:gap-3 border-l border-slate-200 dark:border-slate-800 pl-4 lg:pl-6">
              <div className="hidden xs:block text-right">
                <p className="text-xs font-bold text-slate-900 truncate max-w-[100px] dark:text-white">
                  {user.displayName?.split(' ')[1] ? `Dr. ${user.displayName.split(' ')[1]}` : user.displayName}
                </p>
                <p className="text-[9px] text-slate-500 uppercase font-bold tracking-tight dark:text-slate-400">{role || 'Personnel'}</p>
              </div>
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold shadow-lg shadow-blue-100 dark:shadow-none overflow-hidden border border-white dark:border-slate-800 relative">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  user.displayName?.[0] || 'U'
                )}
              </div>
            </div>
          </div>
        </header>
        
        <div className="p-8 max-w-7xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full"
          >
            <Outlet />
          </motion.div>
        </div>
      </main>
    </div>
  );
}
