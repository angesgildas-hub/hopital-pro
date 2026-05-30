import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
}

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  type = 'danger'
}: ConfirmModalProps) {
  const { t } = useLanguage();
  
  const finalConfirmText = confirmText || t('confirm');
  const finalCancelText = cancelText || t('cancel');
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-md shadow-2xl overflow-hidden p-8 border border-slate-100 dark:border-slate-800"
          >
            <div className="flex flex-col items-center text-center">
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 ${
                type === 'danger' ? 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400' : 
                type === 'warning' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' : 
                'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
              }`}>
                <AlertTriangle className="w-8 h-8" />
              </div>
              
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{title}</h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm italic font-medium mb-8 leading-relaxed">
                {message}
              </p>
              
              <div className="flex gap-3 w-full">
                <button
                   onClick={onClose}
                   className="flex-1 px-6 py-3.5 rounded-xl font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all border border-slate-100 dark:border-slate-800"
                >
                  {cancelText}
                </button>
                <button
                  onClick={() => {
                    onConfirm();
                    onClose();
                  }}
                  className={`flex-1 px-6 py-3.5 rounded-xl font-bold text-white shadow-lg transition-all hover:-translate-y-0.5 active:scale-95 ${
                    type === 'danger' ? 'bg-red-600 shadow-red-200 dark:shadow-none hover:bg-red-700' : 
                    type === 'warning' ? 'bg-amber-600 shadow-amber-200 dark:shadow-none hover:bg-amber-700' : 
                    'bg-indigo-600 shadow-indigo-200 dark:shadow-none hover:bg-indigo-700'
                  }`}
                >
                  {confirmText}
                </button>
              </div>
            </div>
            
            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors p-2"
            >
              <X className="w-5 h-5" />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
