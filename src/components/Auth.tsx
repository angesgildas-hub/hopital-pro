import React, { useState, useEffect } from 'react';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  updateProfile 
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, Hospital, ShieldCheck, Activity, UserCircle, Mail, Lock, User, ArrowRight, AlertCircle, Globe, HardDrive, Eye, EyeOff } from 'lucide-react';
import ProfessionalLogo from './ProfessionalLogo';
import { storage } from '../services/storage';
import { LocalAuthService } from '../services/localAuth';
import { useNotifications } from '../contexts/NotificationContext';

import { useLanguage } from '../contexts/LanguageContext';
import { usePermissions } from '../contexts/PermissionContext';

export default function Auth() {
  console.log('Auth component rendering...');
  const { language, t } = useLanguage();
  const { storageMode } = usePermissions();
  const { addNotification } = useNotifications();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  const notifyAdmins = async (newUserEmail: string, newUserName: string) => {
    try {
      const admins = await storage.list('user_roles', [{ field: 'role', operator: '==', value: 'Admin' }]);
      for (const admin of admins) {
        await addNotification({
          title: 'Nouvelle Inscription',
          message: `L'utilisateur ${newUserName} (${newUserEmail}) s'est inscrit et attend votre approbation.`,
          type: 'info'
        }, admin.userId || admin.id);
      }
    } catch (e) {
      console.error("Failed to notify admins", e);
    }
  };
  const [clinicName, setClinicName] = useState('CliniquePro');
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const fetchLogo = async () => {
      try {
        if (storageMode === 'cloud') {
          const docSnap = await getDoc(doc(db, 'settings', 'global'));
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.logoUrl) setLogoUrl(data.logoUrl);
            if (data.establishmentName) setClinicName(data.establishmentName);
          }
        } else {
          const data = await storage.get('settings', 'global');
          if (data) {
            if (data.logoUrl) setLogoUrl(data.logoUrl);
            if (data.establishmentName) setClinicName(data.establishmentName);
          }
        }
      } catch (e) {
        console.error("Erreur logo:", e);
      }
    };
    fetchLogo();
  }, [storageMode]);

  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      setLoading(true);
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Check if role exists, if not create default
      const roleSnap = await storage.get('user_roles', user.uid);
      
      if (!roleSnap) {
        await storage.set('user_roles', user.uid, {
          email: user.email,
          userId: user.uid,
          role: 'Médecin',
          approved: false,
          permissions: {
            patients: 'r',
            appointments: 'r',
            hospitalization: 'r',
            pharmacy: '',
            laboratory: '',
            staff: '',
            billing: '',
            finance: '',
            audit: '',
            inventory: '',
            settings: ''
          }
        });
      }
    } catch (error: any) {
      console.error("Login failed", error);
      if (error.code === 'auth/popup-closed-by-user') {
        setError(language === 'fr' ? "La fenêtre de connexion a été fermée." : "Login window was closed.");
      } else {
        setError(language === 'fr' ? "La connexion avec Google a échoué." : "Google login failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (storageMode === 'local') {
        if (isLogin) {
          const user = await LocalAuthService.login(email, password);
          if (user) {
             window.location.reload(); // Refresh to apply context change
          } else {
             setError(language === 'fr' ? "Identifiants incorrects." : "Incorrect credentials.");
          }
        } else {
          const localUser = await LocalAuthService.register({
            email,
            firstName: displayName.split(' ')[0] || 'User',
            lastName: displayName.split(' ').slice(1).join(' ') || 'Local',
            role: 'Médecin',
            approved: true // Auto-approve in local mode
          }, password);

          // IMPORTANT: Create user_roles entry so they appear in settings
          await storage.set('user_roles', localUser.id, {
            email: localUser.email,
            userId: localUser.id,
            role: 'Médecin',
            approved: true, // Auto-approve in local mode
            permissions: {
              patients: 'r',
              appointments: 'r',
              hospitalization: 'r',
              pharmacy: '',
              laboratory: '',
              staff: '',
              billing: '',
              finance: '',
              audit: '',
              inventory: '',
              settings: ''
            }
          });

          await notifyAdmins(email, displayName || email);
          setIsLogin(true);
          setError(language === 'fr' ? "Compte créé ! Vous pouvez maintenant vous connecter." : "Account created! You can now log in.");
        }
      } else {
        if (isLogin) {
          await signInWithEmailAndPassword(auth, email, password);
        } else {
          const userCredential = await createUserWithEmailAndPassword(auth, email, password);
          const user = userCredential.user;
          if (displayName) {
            await updateProfile(user, { displayName });
          }

          // Create default unapproved role for email registration using storage abstraction
          await storage.set('user_roles', user.uid, {
            email: user.email,
            userId: user.uid,
            role: 'Médecin',
            approved: false,
            permissions: {
              patients: 'r',
              appointments: 'r',
              hospitalization: 'r',
              pharmacy: '',
              laboratory: '',
              staff: '',
              billing: '',
              finance: '',
              audit: '',
              inventory: '',
              settings: ''
            }
          });
          await notifyAdmins(email, displayName || email);
        }
      }
    } catch (error: any) {
      console.error("Auth error", error);
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        setError(language === 'fr' ? "Email ou mot de passe incorrect." : "Incorrect email or password.");
      } else if (error.code === 'auth/email-already-in-use') {
        setError(language === 'fr' ? "Cet email est déjà utilisé." : "Email already in use.");
      } else if (error.code === 'auth/weak-password') {
        setError(language === 'fr' ? "Le mot de passe doit contenir au moins 6 caractères." : "Password should be at least 6 characters.");
      } else {
        setError(error.message || (language === 'fr' ? "Une erreur est survenue lors de l'authentification." : "An error occurred during authentication."));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-row-reverse min-h-screen bg-[#F8FAFC] dark:bg-slate-950 overflow-hidden text-slate-800 dark:text-slate-100">
      {/* Decorative background elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-400/10 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-400/10 rounded-full blur-[120px]" />

      <div className="flex-1 flex flex-col items-center justify-center p-6 relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-[480px]"
        >
          {/* Logo Section */}
          <div className="flex flex-col items-center mb-8">
            <div className="relative mb-6">
              <div className="w-20 h-20 bg-white dark:bg-slate-800 rounded-[2rem] rotate-12 flex items-center justify-center shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-slate-700 overflow-hidden">
                {logoUrl ? (
                   <img src={logoUrl} alt="Logo" className="w-full h-full object-cover -rotate-12 scale-110" referrerPolicy="no-referrer" />
                ) : (
                   <div className="-rotate-12">
                     <ProfessionalLogo size={60} />
                   </div>
                )}
              </div>
              <div className="absolute -bottom-2 -right-2 bg-emerald-500 text-white p-2 rounded-xl shadow-lg ring-4 ring-[#F8FAFC] dark:ring-slate-950">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight text-center">
              {clinicName}
            </h1>
            <div className="flex items-center gap-2 mt-2 px-3 py-1 bg-white/50 dark:bg-slate-800/50 rounded-full border border-slate-100 dark:border-slate-700">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">HOPITAL MANAGER V2.0</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-8 shadow-2xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-slate-800">
            <div className="space-y-6">
              {/* Selector for Local vs SaaS Mode */}
              <div className="flex justify-center gap-1 p-1 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-700/50">
                <button
                  type="button"
                  onClick={() => {
                    if (storageMode !== 'local') {
                      storage.setMode('local');
                    }
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-300 cursor-pointer ${
                    storageMode === 'local'
                      ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-sm border border-slate-100/10 dark:border-slate-600'
                      : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                  }`}
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>Version Locale</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (storageMode !== 'cloud') {
                      storage.setMode('cloud');
                    }
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-300 cursor-pointer ${
                    storageMode === 'cloud'
                      ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-100/10 dark:border-slate-600'
                      : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Connexion SaaS</span>
                </button>
              </div>

              <div className="text-center">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200">
                  {isLogin ? (language === 'fr' ? 'CONNECTEZ VOUS' : 'SIGN IN') : t('login_join')}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {isLogin ? (language === 'fr' ? 'pour accédez à votre espace professionnel' : 'to access your professional workspace') : (language === 'fr' ? 'Rejoignez le personnel de la clinique' : 'Join the clinic staff')}
                </p>
              </div>

              <AnimatePresence mode="wait">
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-2xl flex items-center gap-3 text-red-600 dark:text-red-400 text-sm font-bold"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              <form onSubmit={handleSubmit} className="space-y-4">
                {!isLogin && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('login_name')}</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full pl-11 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-blue-600 rounded-2xl text-sm font-bold outline-none transition-all dark:text-white"
                        placeholder="Dr. Jean Dupont"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('login_email')}</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-blue-600 rounded-2xl text-sm font-bold outline-none transition-all dark:text-white"
                      placeholder="nom@clinique.com"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('login_password')}</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-11 pr-12 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-blue-600 rounded-2xl text-sm font-bold outline-none transition-all dark:text-white"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 bg-slate-900 dark:bg-blue-600 text-white py-4 px-6 rounded-2xl font-bold text-lg hover:scale-[1.02] active:scale-98 transition-all shadow-xl disabled:opacity-50 cursor-pointer"
                >
                  {loading ? (
                    <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>{isLogin ? t('login_submit_login') : t('login_submit_signup')}</span>
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>
              </form>

              {storageMode === 'cloud' && (
                <>
                  <div className="relative flex items-center gap-4 py-2">
                    <div className="h-px bg-slate-100 dark:bg-slate-800 flex-1" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{language === 'fr' ? 'Ou continuer avec' : 'Or continue with'}</span>
                    <div className="h-px bg-slate-100 dark:bg-slate-800 flex-1" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    className="flex items-center justify-center gap-3 w-full bg-white dark:bg-slate-800 text-slate-700 dark:text-white py-4 px-6 rounded-2xl font-bold border-2 border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-all shadow-sm cursor-pointer"
                  >
                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
                    {t('login_google')}
                  </button>
                </>
              )}

              {storageMode === 'cloud' && (
                <div className="text-center pt-2">
                  <button
                    onClick={() => { setIsLogin(!isLogin); setError(null); }}
                    className="text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {isLogin ? t('login_switch_signup') : t('login_switch_login')}
                  </button>
                </div>
              )}

              {/* Secret mode switcher for developers */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-center">
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-300 dark:text-slate-700">
                    © 2026 G-LAB Tous droits réservés
                  </p>
              </div>
            </div>
          </div>

          <p className="text-center mt-6 text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
            {language === 'fr' ? 'Accès sécurisé réservé au personnel autorisé' : 'Secure access reserved for authorized personnel'}
          </p>
        </motion.div>
      </div>

      {/* Decorative Side */}
      <div className="hidden lg:flex flex-1 bg-slate-900 relative overflow-hidden items-center justify-center p-20">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200%] h-[200%] border border-white/10 rounded-full animate-[spin_60s_linear_infinite]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] border border-white/5 rounded-full animate-[spin_45s_linear_infinite_reverse]" />
        </div>
        
        <div className="relative z-10 text-center max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-full text-[10px] font-black uppercase tracking-widest mb-6">
            <div className="w-1 h-1 bg-blue-400 rounded-full animate-pulse" />
            {language === 'fr' ? 'Infrastructure Médicale' : 'Medical Infrastructure'}
          </div>
          <h2 className="text-5xl font-black text-white leading-tight mb-6">
            {language === 'fr' ? 'Simplifiez la vie de vos soignants.' : 'Simplify your caregivers’ lives.'}
          </h2>
          <p className="text-slate-400 text-lg leading-relaxed">
            {language === 'fr' 
              ? 'Santé Connect regroupe tous vos outils en une seule plateforme fluide, sécurisée et collaborative.' 
              : 'Santé Connect brings all your tools together in one fluid, secure, and collaborative platform.'}
          </p>
        </div>
      </div>
    </div>
  );
}
