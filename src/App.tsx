import { HashRouter, BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { AnimatePresence } from 'framer-motion';
import { motion } from 'motion/react';
import PageTransition from './components/PageTransition';
import ErrorBoundary from './components/ErrorBoundary';

import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Patients from './components/Patients';
import Appointments from './components/Appointments';
import Pharmacy from './components/Pharmacy';
import Laboratory from './components/Laboratory';
import Hospitalization from './components/Hospitalization';
import Staff from './components/Staff';
import Settings from './components/Settings';
import Finance from './components/Finance';
import Billing from './components/Billing';
import Inventory from './components/Inventory';
import Messages from './components/Messages';
import Auth from './components/Auth';

import { NotificationProvider, useNotifications } from './contexts/NotificationContext';
import { PermissionProvider, usePermissions } from './contexts/PermissionContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { PWAProvider } from './contexts/PWAContext';
import ProtectedRoute from './components/ProtectedRoute';
import WaitingApproval from './components/WaitingApproval';
import { LocalAuthService } from './services/localAuth';
import { storage } from './services/storage';
import { licenseService } from './services/licenseService';
import LicenseActivation from './components/LicenseActivation';

function AnimatedRoutes({ user }: { user: any }) {
  const location = useLocation();
  const { approved, loading: permissionsLoading } = usePermissions();

  if (user && permissionsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }
  
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Routes location={location}>
          <Route path="/auth" element={!user ? <Auth /> : <Navigate to="/" />} />
          
          <Route element={user ? (
            approved ? <Layout user={user} /> : <WaitingApproval />
          ) : <Navigate to="/auth" />}>
            <Route path="/" element={<PageTransition><Dashboard /></PageTransition>} />
            <Route path="/patients" element={<PageTransition><ProtectedRoute module="patients"><Patients /></ProtectedRoute></PageTransition>} />
            <Route path="/appointments" element={<PageTransition><ProtectedRoute module="appointments"><Appointments /></ProtectedRoute></PageTransition>} />
            <Route path="/pharmacy" element={<PageTransition><ProtectedRoute module="pharmacy"><Pharmacy /></ProtectedRoute></PageTransition>} />
            <Route path="/laboratory" element={<PageTransition><ProtectedRoute module="laboratory"><Laboratory /></ProtectedRoute></PageTransition>} />
            <Route path="/hospitalization" element={<PageTransition><ProtectedRoute module="hospitalization"><Hospitalization /></ProtectedRoute></PageTransition>} />
            <Route path="/staff" element={<PageTransition><ProtectedRoute module="staff"><Staff /></ProtectedRoute></PageTransition>} />
            <Route path="/settings" element={<PageTransition><Settings /></PageTransition>} />
            <Route path="/finance" element={<PageTransition><ProtectedRoute module="finance"><Finance /></ProtectedRoute></PageTransition>} />
            <Route path="/billing" element={<PageTransition><ProtectedRoute module="billing"><Billing /></ProtectedRoute></PageTransition>} />
            <Route path="/inventory" element={<PageTransition><ProtectedRoute module="inventory"><Inventory /></ProtectedRoute></PageTransition>} />
            <Route path="/messages" element={<PageTransition><Messages /></PageTransition>} />
          </Route>

          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

import { useAutoBackup } from './hooks/useAutoBackup';

function AppContent({ user }: { user: any }) {
  const { addNotification } = useNotifications();
  useAutoBackup();

  useEffect(() => {
    // Inactivity timer (15 minutes)
    let inactivityTimeout: NodeJS.Timeout;

    const resetTimer = () => {
      if (inactivityTimeout) clearTimeout(inactivityTimeout);
      if (user) {
        inactivityTimeout = setTimeout(() => {
          console.log('User inactive for 15 minutes, logging out...');
          if (storage.getMode() === 'local') {
            LocalAuthService.logout();
            window.location.reload();
          } else {
            auth.signOut();
          }
        }, 15 * 60 * 1000);
      }
    };

    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach(event => document.addEventListener(event, resetTimer));

    resetTimer();

    return () => {
      if (inactivityTimeout) clearTimeout(inactivityTimeout);
      events.forEach(event => document.removeEventListener(event, resetTimer));
    };
  }, [user]);

  useEffect(() => {
    // Daily backup check at 17:30
    const checkBackupTime = async () => {
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      const today = now.toISOString().split('T')[0];
      const lastBackupDate = localStorage.getItem('last_auto_backup_date');

      // If it's exactly 17:30 (or between 17:30 and 17:35 to account for interval) and not done today
      if (currentHour === 17 && currentMinute >= 30 && currentMinute < 35 && lastBackupDate !== today) {
        try {
          console.log('Starting daily auto-backup at 17:30...');
          const data = await storage.exportData();
          const blob = new Blob([data], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `backup_auto_${today}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          
          localStorage.setItem('last_auto_backup_date', today);
          addNotification({
            title: 'Sauvegarde Automatique',
            message: 'La sauvegarde quotidienne de 17:30 a été effectuée avec succès.',
            type: 'success'
          });
        } catch (error) {
          console.error('Auto-backup failed:', error);
          addNotification({
            title: 'Erreur Sauvegarde',
            message: 'La sauvegarde automatique a échoué.',
            type: 'danger'
          });
        }
      }
    };

    const interval = setInterval(checkBackupTime, 60000); // Check every minute
    return () => clearInterval(interval);
  }, [addNotification]);

  return <AnimatedRoutes user={user} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}

function MainApp() {
  console.log('App component rendering...');
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Simulation de l'activation en mode développement ou web pour éviter les blocages
  const [activated, setActivated] = useState(() => {
    try {
      return licenseService.isActivated();
    } catch (e) {
      return true; // Fallback sécurisé pour ne pas bloquer l'interface
    }
  });

  const isElectron = useMemo(() => {
    return typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('electron');
  }, []);

  const Router = isElectron ? HashRouter : BrowserRouter;

  useEffect(() => {
    // Theme initialization
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark' || !savedTheme) {
      document.documentElement.classList.add('dark');
      if (!savedTheme) localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    try {
      const storageMode = storage.getMode();

      if (storageMode === 'local') {
        // En mode local, on force la déconnexion à chaque ouverture (session unique par onglet/fenêtre)
        if (!sessionStorage.getItem('session_active')) {
          LocalAuthService.logout();
          sessionStorage.setItem('session_active', 'true');
        }
        
        LocalAuthService.setupInitialAdmin().catch(console.error);
        const localUser = LocalAuthService.getCurrentUser();
        if (localUser) {
          setUser({
            uid: localUser.id,
            displayName: `${localUser.firstName} ${localUser.lastName}`,
            email: localUser.email,
            photoURL: localUser.photo,
          });
        }
        setLoading(false);
      } else {
        const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
          setUser(fbUser);
          setLoading(false);
        }, (err) => {
          console.error("Auth error:", err);
          setLoading(false);
        });
        return () => unsubscribe();
      }
    } catch (error) {
      console.error("Initialization error:", error);
      setLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!activated) {
    return <LicenseActivation onActivated={() => setActivated(true)} />;
  }

  return (
    <Router>
      <PWAProvider>
        <NotificationProvider>
          <LanguageProvider>
            <PermissionProvider>
              <AppContent user={user} />
            </PermissionProvider>
          </LanguageProvider>
        </NotificationProvider>
      </PWAProvider>
    </Router>
  );
}
