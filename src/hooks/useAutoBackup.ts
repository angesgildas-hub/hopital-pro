import { useEffect } from 'react';
import { storage } from '../services/storage';

export function useAutoBackup() {
  useEffect(() => {
    const checkAndBackup = async () => {
      const now = new Date();
      const month = now.getMonth(); // 0-11
      const day = now.getDate();
      const hours = now.getHours();
      const minutes = now.getMinutes();

      // Check if it's December 31st at 15:00
      if (month === 11 && day === 31 && hours === 15 && minutes === 0) {
        const lastBackupYear = localStorage.getItem('last_annual_backup_year');
        const currentYear = now.getFullYear().toString();

        if (lastBackupYear !== currentYear) {
          try {
            console.log('Starting automated annual backup...');
            const data = await storage.exportData();
            const blob = new Blob([data], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ANNUAL_BACKUP_${currentYear}_DEC_31.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            localStorage.setItem('last_annual_backup_year', currentYear);
            localStorage.setItem('last_auto_backup_date', now.toLocaleString());
            console.log('Automated annual backup completed.');
          } catch (error) {
            console.error('Automated annual backup failed:', error);
          }
        }
      }
    };

    // Check every minute
    const interval = setInterval(checkAndBackup, 60000);
    checkAndBackup(); // Initial check

    return () => clearInterval(interval);
  }, []);
}
