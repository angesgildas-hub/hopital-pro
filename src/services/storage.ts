import PouchDBImport from 'pouchdb-browser';
import PouchDBFind from 'pouchdb-find';
const PouchDB = (PouchDBImport as any).default || PouchDBImport;
PouchDB.plugin(PouchDBFind);

import { 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  orderBy, 
  where, 
  doc, 
  updateDoc, 
  deleteDoc, 
  serverTimestamp, 
  setDoc, 
  getDoc,
  onSnapshot
} from 'firebase/firestore';
import { db, auth } from '../firebase';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Types for our storage
export type StorageMode = 'cloud' | 'local';

export interface StorageConfig {
  mode: StorageMode;
}

class StorageService {
  private static instance: StorageService;
  private localDBs: Map<string, PouchDB.Database> = new Map();
  private mode: StorageMode = (() => {
    const stored = localStorage.getItem('storage_mode') as StorageMode;
    if (stored) return stored;
    // Détecter si on est dans Electron
    const isElectron = navigator.userAgent.toLowerCase().includes('electron');
    return isElectron ? 'local' : 'cloud';
  })();

  private constructor() {}

  public static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  public setMode(mode: StorageMode) {
    this.mode = mode;
    localStorage.setItem('storage_mode', mode);
    window.location.reload(); // Reload to apply changes across the app
  }

  public getMode(): StorageMode {
    return this.mode;
  }

  // Real-time subscription
  public subscribe(collectionName: string, callback: (data: any[]) => void, filters?: { field: string, operator: any, value: any }[], sortField?: string) {
    if (this.mode === 'cloud') {
      if (!auth.currentUser) return () => {};
      
      let q = query(collection(db, collectionName));
      if (filters) {
        filters.forEach(f => {
          q = query(q, where(f.field, f.operator, f.value));
        });
      }
      if (sortField) {
        q = query(q, orderBy(sortField, 'asc')); // Default to asc for chat
      }

      return onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        callback(data);
      }, (error) => {
        console.error(`Firestore Subscribe Error on ${collectionName}:`, error);
      });
    } else {
      const db = this.getLocalDB(collectionName);
      
      // Simple local implementation using polling or direct PouchDB changes
      const fetchAndEmit = async () => {
        const data = await this.list(collectionName, filters, sortField);
        callback(data);
      };

      fetchAndEmit();
      
      const changes = db.changes({
        since: 'now',
        live: true,
        include_docs: true
      }).on('change', () => {
        fetchAndEmit();
      });

      return () => changes.cancel();
    }
  }

  // Backup & Restore
  async exportData(): Promise<string> {
    const collections = [
      'patients', 'appointments', 'medications', 'prescriptions', 
      'inventory', 'lab_analyses', 'staff', 'billing', 'invoices', 
      'financial_transactions', 'settings', 'user_roles', 'notifications', 
      'audit_logs', 'hospitalizations', 'rooms', 'care_records',
      'leave_requests', 'payslips'
    ];
    
    const exportObj: any = {
      version: '1.0',
      timestamp: new Date().toISOString(),
      mode: this.mode,
      data: {}
    };

    for (const coll of collections) {
      const data = await this.list(coll);
      exportObj.data[coll] = data;
    }

    return JSON.stringify(exportObj, null, 2);
  }

  async resetApplication(): Promise<void> {
    const collections = [
      'patients', 'appointments', 'medications', 'prescriptions', 
      'inventory', 'lab_analyses', 'staff', 'billing', 'invoices', 
      'financial_transactions', 'settings', 'user_roles', 'notifications', 
      'audit_logs', 'hospitalizations', 'rooms', 'care_records',
      'leave_requests', 'payslips', 'messages', 'conversations'
    ];
    
    for (const coll of collections) {
      const items = await this.list(coll);
      for (const item of items) {
        await this.delete(coll, item.id);
      }
    }
  }

  async importData(jsonData: string): Promise<void> {
    try {
      const importObj = JSON.parse(jsonData);
      if (!importObj.data) throw new Error('Invalid backup format');

      for (const [coll, items] of Object.entries(importObj.data)) {
        if (!Array.isArray(items)) continue;
        
        for (const item of items) {
          const { id, ...data } = item;
          // Use set to overwrite or create
          await this.set(coll, id, data);
        }
      }
    } catch (error) {
      console.error('Import failed:', error);
      throw error;
    }
  }

  private getLocalDB(collectionName: string): PouchDB.Database {
    if (!this.localDBs.has(collectionName)) {
      this.localDBs.set(collectionName, new PouchDB(collectionName));
    }
    return this.localDBs.get(collectionName)!;
  }

  // Generic Create
  async create(collectionName: string, data: any) {
    if (this.mode === 'cloud') {
      if (!auth.currentUser) {
        console.warn(`Storage: create called on ${collectionName} while signed out in cloud mode. Skipping.`);
        return null;
      }
      try {
        const docRef = await addDoc(collection(db, collectionName), {
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        return { id: docRef.id, ...data };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, collectionName);
      }
    } else {
      const db = this.getLocalDB(collectionName);
      const id = Math.random().toString(36).substr(2, 9);
      const timestamp = new Date().toISOString();
      const doc = {
        _id: id,
        ...data,
        id: id,
        createdAt: timestamp,
        updatedAt: timestamp
      };
      await db.put(doc);
      return doc;
    }
  }

  // Generic Read List
async list(collectionName: string, filters?: { field: string, operator: any, value: any }[], sortField?: string): Promise<any[]> {
    if (this.mode === 'cloud') {
      // Basic safety: if not signed in, we can't list protected collections
      // (Except public ones if we had any, but here almost all are protected)
      if (!auth.currentUser) {
        console.warn(`Storage: list called on ${collectionName} while signed out in cloud mode. Skipping.`);
        return [];
      }

      try {
        let q = query(collection(db, collectionName));
        if (filters) {
          filters.forEach(f => {
            q = query(q, where(f.field, f.operator, f.value));
          });
        }
        if (sortField) {
          q = query(q, orderBy(sortField, 'desc'));
        }
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, collectionName);
        return [];
      }
    } else {
      const db = this.getLocalDB(collectionName);
      let result = await db.allDocs({ include_docs: true });
      let docs = result.rows.map(row => row.doc as any);
      
      // Apply simple filtering locally
      if (filters) {
        docs = docs.filter(doc => {
          return filters.every(f => {
            if (f.operator === '==') return doc[f.field] === f.value;
            if (f.operator === '!=') return doc[f.field] !== f.value;
            return true;
          });
        });
      }

      if (sortField) {
        docs.sort((a, b) => (b[sortField] > a[sortField] ? 1 : -1));
      }

      return docs;
    }
  }

  // Generic Update
  async update(collectionName: string, id: string, data: any) {
    if (this.mode === 'cloud') {
      if (!auth.currentUser) return;
      try {
        const docRef = doc(db, collectionName, id);
        await updateDoc(docRef, {
          ...data,
          updatedAt: serverTimestamp()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${id}`);
      }
    } else {
      const db = this.getLocalDB(collectionName);
      const existing = await db.get(id);
      await db.put({
        ...existing,
        ...data,
        updatedAt: new Date().toISOString()
      });
    }
  }

  // Generic Delete
  async delete(collectionName: string, id: string) {
    if (this.mode === 'cloud') {
      if (!auth.currentUser) return;
      try {
        await deleteDoc(doc(db, collectionName, id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
      }
    } else {
      const db = this.getLocalDB(collectionName);
      const doc = await db.get(id);
      await db.remove(doc);
    }
  }

  // Single Doc Read
  async get(collectionName: string, id: string): Promise<any> {
    if (this.mode === 'cloud') {
      if (!auth.currentUser) return null;
      try {
        const docSnap = await getDoc(doc(db, collectionName, id));
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `${collectionName}/${id}`);
      }
    } else {
      const db = this.getLocalDB(collectionName);
      try {
        return await db.get(id);
      } catch (e) {
        return null;
      }
    }
  }

  // Set with specific ID
  async set(collectionName: string, id: string, data: any) {
    if (this.mode === 'cloud') {
      if (!auth.currentUser) return;
      try {
        // If it's a new document, we might want to ensure createdAt
        // We check if it exists first or just merge
        const docRef = doc(db, collectionName, id);
        const docSnap = await getDoc(docRef);
        
        if (!docSnap.exists()) {
          await setDoc(docRef, {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        } else {
          await setDoc(docRef, {
            ...data,
            updatedAt: serverTimestamp()
          }, { merge: true });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `${collectionName}/${id}`);
      }
    } else {
      const db = this.getLocalDB(collectionName);
      try {
        const existing = await db.get(id);
        await db.put({
          ...existing,
          ...data,
          _id: id,
          id: id,
          updatedAt: new Date().toISOString()
        });
      } catch (e: any) {
        if (e.status === 404) {
          await db.put({
            ...data,
            _id: id,
            id: id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } else {
          throw e;
        }
      }
    }
  }
}

export const storage = StorageService.getInstance();
