import React, { createContext, useContext, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';

import { Bell, X, Info, AlertTriangle, CheckCircle, AlertCircle } from 'lucide-react';
import { storage } from '../services/storage';
import { LocalAuthService } from '../services/localAuth';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'danger';
  read: boolean;
  createdAt: any;
  userId?: string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Omit<Notification, 'id' | 'createdAt' | 'read'>, targetUserId?: string) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [toasts, setToasts] = useState<Notification[]>([]);

  const fetchNotifications = async (currentUser?: any) => {
    const isCloud = storage.getMode() === 'cloud';
    const user = currentUser || auth.currentUser;
    
    if (isCloud && (!user || !user.uid)) {
      setNotifications([]);
      return;
    }

    try {
      let uid: string;
      if (isCloud) {
        uid = user?.uid;
      } else {
        const localUser = LocalAuthService.getCurrentUser();
        uid = localUser?.id || localStorage.getItem('local_user_id') || 'local-user';
      }

      if (!uid) {
        setNotifications([]);
        return;
      }
      
      const userNotifs = await storage.list('notifications', [{ field: 'userId', operator: '==', value: uid }], 'createdAt');
      setNotifications(userNotifs);
    } catch (error) {
      console.error('NotificationContext: Failed to fetch notifications', error);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      fetchNotifications(user);
    });

    return () => unsubscribe();
  }, []);

  const addNotification = async (notif: Omit<Notification, 'id' | 'createdAt' | 'read'>, targetUserId?: string) => {
    const user = auth.currentUser;
    const localUserId = localStorage.getItem('local_user_id') || 'local-user';
    const uid = targetUserId || user?.uid || localUserId;

    try {
      const docId = await storage.create('notifications', {
        ...notif,
        userId: uid,
        read: false,
      });

      const newNotif = { id: docId, ...notif, userId: uid, read: false, createdAt: new Date().toISOString() } as Notification;
      
      // Show as toast only if it's for the current user
      const currentUserUid = user?.uid || localUserId;
      if (uid === currentUserUid) {
        setToasts(prev => [...prev, newNotif]);
        setTimeout(() => {
          setToasts(prev => prev.filter(t => t.id !== docId));
        }, 5000);
      }

      await fetchNotifications();
    } catch (error) {
      console.error(error);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await storage.update('notifications', id, { read: true });
      await fetchNotifications();
    } catch (error) {
      console.error(error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unread = notifications.filter(n => !n.read);
      const promises = unread.map(n => storage.update('notifications', n.id, { read: true }));
      await Promise.all(promises);
      await fetchNotifications();
    } catch (error) {
      console.error(error);
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, addNotification, markAsRead, markAllAsRead }}>
      {children}
      
      {/* Toast Container */}
      <div className="fixed bottom-6 right-6 z-[100] space-y-3 pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
              className={`pointer-events-auto p-4 rounded-2xl shadow-2xl border flex items-start gap-4 min-w-[300px] max-w-sm backdrop-blur-md ${
                toast.type === 'danger' ? 'bg-red-50/90 border-red-100 text-red-900' :
                toast.type === 'warning' ? 'bg-amber-50/90 border-amber-100 text-amber-900' :
                toast.type === 'success' ? 'bg-emerald-50/90 border-emerald-100 text-emerald-900' :
                'bg-blue-50/90 border-blue-100 text-blue-900'
              }`}
            >
              <div className={`p-2 rounded-xl flex-shrink-0 ${
                toast.type === 'danger' ? 'bg-red-100 text-red-600' :
                toast.type === 'warning' ? 'bg-amber-100 text-amber-600' :
                toast.type === 'success' ? 'bg-emerald-100 text-emerald-600' :
                'bg-blue-100 text-blue-600'
              }`}>
                {toast.type === 'danger' && <AlertCircle className="w-5 h-5" />}
                {toast.type === 'warning' && <AlertTriangle className="w-5 h-5" />}
                {toast.type === 'success' && <CheckCircle className="w-5 h-5" />}
                {toast.type === 'info' && <Info className="w-5 h-5" />}
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm mb-0.5">{toast.title}</p>
                <p className="text-xs opacity-80 leading-relaxed font-semibold italic">{toast.message}</p>
              </div>
              <button 
                onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
