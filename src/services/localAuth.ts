import PouchDBImport from 'pouchdb-browser';
const PouchDB = (PouchDBImport as any).default || PouchDBImport;

import bcrypt from 'bcryptjs';

const USERS_DB = 'local_users';
const db = new PouchDB(USERS_DB);

export interface LocalUser {
  id: string;
  email: string;
  passwordHash: string;
  role: 'Admin' | 'Médecin' | 'Infirmier' | 'Réceptionniste' | 'Pharmacien' | 'Laborantin' | 'Assistant' | 'Comptable' | 'Informaticien' | 'Autre';
  firstName: string;
  lastName: string;
  approved: boolean;
  photo?: string;
}

export class LocalAuthService {
  private static currentUser_key = 'local_auth_current_user';

  static async register(user: Omit<LocalUser, 'id' | 'passwordHash'>, password: string) {
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);
    
    const id = Math.random().toString(36).substr(2, 9);
    const newUser: LocalUser = {
      ...user,
      id,
      passwordHash
    };

    await db.put({
      _id: id,
      ...newUser
    });

    return newUser;
  }

  static async login(email: string, password: string): Promise<LocalUser | null> {
    const result = await db.allDocs({ include_docs: true });
    const users = result.rows.map(row => row.doc as any as LocalUser);
    
    const user = users.find(u => u.email === email);
    if (!user) return null;

    const isMatch = bcrypt.compareSync(password, user.passwordHash);
    if (isMatch) {
      // if (!user.approved) throw new Error('Account not approved');
      localStorage.setItem(this.currentUser_key, JSON.stringify(user));
      return user;
    }

    return null;
  }

  static async updateProfile(userId: string, data: Partial<LocalUser>) {
    const user = await db.get(userId);
    const updated = { ...user, ...data };
    await db.put(updated);
    
    // Update current session if it's the same user
    const current = this.getCurrentUser();
    if (current && current.id === userId) {
      localStorage.setItem(this.currentUser_key, JSON.stringify(updated));
    }
    return updated;
  }

  static getCurrentUser(): LocalUser | null {
    const data = localStorage.getItem(this.currentUser_key);
    return data ? JSON.parse(data) : null;
  }

  static logout() {
    localStorage.removeItem(this.currentUser_key);
  }

  // Setup initial admin if none exists
  static async setupInitialAdmin(): Promise<void> {
    const result = await db.allDocs({ include_docs: true });
    const users = result.rows.map(row => row.doc as any);
    
    const adminEmails = ['anges.gildas@clinique.com', 'anges.gildas@gmail.com'];
    
    for (const email of adminEmails) {
      const adminUser = users.find(u => u.email === email);
      
      if (!adminUser) {
        await this.register({
          email: email,
          firstName: 'Admin',
          lastName: 'Principal',
          role: 'Admin',
          approved: true
        }, 'Gildas@00741');
        console.log(`Initial local admin created: ${email} / Gildas@00741`);
      } else if (!adminUser.approved || adminUser.role !== 'Admin') {
        // Force approval for these specific system emails
        const updated = { ...adminUser, approved: true, role: 'Admin' };
        await db.put(updated);
        console.log(`Admin user updated and approved: ${email}`);
      }
    }
  }
}
