import React, { createContext, useContext, useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { storage } from '../services/storage';
import { LocalAuthService } from '../services/localAuth';

interface Permissions {
  patients: string;
  appointments: string;
  hospitalization: string;
  pharmacy: string;
  laboratory: string;
  staff: string;
  billing: string;
  finance: string;
  inventory: string;
  audit: string;
  settings: string;
}

interface PermissionContextType {
  role: string | null;
  isAdmin: boolean;
  isMainAdmin: boolean;
  permissions: Permissions | null;
  approved: boolean;
  loading: boolean;
  hasPermission: (module: keyof Permissions, action: 'c' | 'r' | 'u' | 'd' | 'v') => boolean;
  storageMode: 'cloud' | 'local';
  userEmail: string | null;
}

const PermissionContext = createContext<PermissionContextType>({
  role: null,
  isAdmin: false,
  isMainAdmin: false,
  permissions: null,
  approved: false,
  loading: true,
  hasPermission: () => false,
  storageMode: 'cloud',
  userEmail: null
});

export const usePermissions = () => useContext(PermissionContext);

export const PermissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [role, setRole] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<Permissions | null>(null);
  const [approved, setApproved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isMainAdmin, setIsMainAdmin] = useState(false);
  const [storageMode, setStorageMode] = useState<'cloud' | 'local'>(storage.getMode());
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    if (storageMode === 'local') {
      const initLocal = async () => {
        await LocalAuthService.setupInitialAdmin();
        const user = LocalAuthService.getCurrentUser();
        if (user) {
          setRole(user.role);
          setApproved(user.approved);
          setUserEmail(user.email);
          // In local mode, the first user created is Admin. 
          // We'll consider the first Admin as Main Admin.
          setIsMainAdmin(user.role === 'Admin');
          
          if (user.role === 'Admin') {
            setPermissions({
              patients: 'crud', appointments: 'crud', hospitalization: 'crud',
              pharmacy: 'crud', laboratory: 'crud', staff: 'crud',
              billing: 'crud', finance: 'crud', inventory: 'crud', audit: 'crud',
              settings: 'crud'
            });
          } else {
             // Simplified default perms for local non-admin
             setPermissions({
               patients: 'cr', appointments: 'cr', hospitalization: 'cr',
               pharmacy: 'cr', laboratory: 'cr', staff: 'cr',
               billing: 'cr', finance: 'cr', inventory: 'cr', audit: 'cr',
               settings: 'r'
             });
          }
        } else {
          setRole(null);
          setApproved(false);
          setPermissions(null);
          setIsMainAdmin(false);
        }
        setLoading(false);
      };
      initLocal();
      return;
    }

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      console.log('PermissionContext: Auth state changed', user?.email);
      if (user) {
        setUserEmail(user.email);
        // Admin hardcoded check matches firestore.rules
        const MAIN_ADMIN_EMAILS = ['anges.gildas@clinique.com', 'anges.gildas@gmail.com'];
        const isMainAdminEmail = MAIN_ADMIN_EMAILS.includes(user.email?.toLowerCase() || '');
        
        setIsMainAdmin(isMainAdminEmail);

        if (isMainAdminEmail) {
          setRole('Admin');
          setPermissions({
            patients: 'crud', appointments: 'crud', hospitalization: 'crud',
            pharmacy: 'crud', laboratory: 'crud', staff: 'crud',
            billing: 'crud', finance: 'crud', inventory: 'crud', audit: 'crud',
            settings: 'crud'
          });
          setApproved(true);
          setLoading(false);
          return;
        }

        const fetchRole = () => {
          // Use subscribe for real-time updates on approval/role
          return storage.subscribe('user_roles', (allRoles) => {
            const data = allRoles.find(r => r.userId === user.uid);
            if (data) {
              setRole(data.role || 'Personnel');
              setPermissions(data.permissions);
              setApproved(data.approved || false);
            } else {
              setRole('Visiteur');
              setPermissions({
                patients: '', appointments: '', hospitalization: '',
                pharmacy: '', laboratory: '', staff: '',
                billing: '', finance: '', inventory: '',
                audit: '',
                settings: '',
              });
              setApproved(false);
            }
            setLoading(false);
          });
        };

        const unsubscribeRole = fetchRole();
        return () => unsubscribeRole();
      } else {
        setRole(null);
        setPermissions(null);
        setApproved(false);
        setIsMainAdmin(false);
        setUserEmail(null);
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, [storageMode]);

  const hasPermission = (module: keyof Permissions, action: 'c' | 'r' | 'u' | 'd' | 'v'): boolean => {
    // Only Main Admin can delete
    if (action === 'd') return isMainAdmin;
    
    if (role === 'Admin') return true;
    if (!approved || !permissions) return false;
    const modulePerms = permissions[module] || '';
    
    // If checking for read 'r' or visibility 'v', we also check the standard string
    return modulePerms.includes(action);
  };

  return (
    <PermissionContext.Provider value={{ role, isAdmin: role === 'Admin', isMainAdmin, permissions, approved, loading, hasPermission, storageMode, userEmail }}>
      {children}
    </PermissionContext.Provider>
  );
};
