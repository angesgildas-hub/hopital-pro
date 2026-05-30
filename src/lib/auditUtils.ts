import { auth } from '../firebase';
import { storage } from '../services/storage';

export interface AuditLog {
  action: string;
  module: string;
  details: string;
  userId: string;
  userEmail: string;
  timestamp: any;
  resourceId?: string;
  oldValue?: any;
  newValue?: any;
}

/**
 * Logs a user action to the audit_logs collection.
 * @param module The module where the action took place (e.g., 'Pharmacy', 'Lab', 'Patients')
 * @param action The type of action (e.g., 'CREATE', 'UPDATE', 'DELETE', 'DELIVER')
 * @param details A human-readable description of the action
 * @param resourceId Optional ID of the resource affected
 * @param extra Optional extra data (old/new values)
 */
export async function logAction(
  module: string,
  action: string,
  details: string,
  resourceId?: string,
  extra?: { oldValue?: any; newValue?: any }
) {
  try {
    const user = auth.currentUser;
    // For local mode, we might not have a formal 'auth.currentUser' if not logged in via Firebase
    // But we need a userId. Let's try to get it from local storage if available, or use 'local-user'
    
    const userId = user?.uid || localStorage.getItem('local_user_id') || 'local-user';
    const userEmail = user?.email || localStorage.getItem('local_user_email') || 'local@clinic.com';

    await storage.create('audit_logs', {
      module,
      action,
      details,
      resourceId: resourceId || null,
      userId,
      userEmail,
      ...extra
    });
  } catch (error) {
    console.error('Failed to log audit action:', error);
  }
}
