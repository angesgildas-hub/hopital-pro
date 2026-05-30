import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  getDocFromServer, 
  enableIndexedDbPersistence,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Initialize Firestore with persistent cache for better offline support
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
}, firebaseConfig.firestoreDatabaseId);

export const auth = getAuth();

/**
 * Validates connection to Firestore as required by instructions.
 */
async function testConnection() {
  const storageMode = localStorage.getItem('storage_mode');
  // Skip test if we are explicitly in local mode to avoid noisy timeout errors
  if (storageMode === 'local') {
    console.log("Firebase check skipped: Local mode active.");
    return;
  }

  // Delay test slightly to ensure environment is ready
  await new Promise(resolve => setTimeout(resolve, 3000));
  try {
    // Try a simple getDocFromServer to verify connectivity
    // Using a timeout for the test specifically
    const testDoc = doc(db, 'test', 'connection');
    await getDocFromServer(testDoc);
    console.log("Firebase connection verified successfully.");
  } catch (error: any) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firebase check: Client is reported as offline. Switching to offline mode.");
    } else if (error.code === 'permission-denied') {
       // Permission denied is actually a good sign - it means we reached the server
      console.log("Firebase check: Reached server (Permission Denied).");
    } else if (error.code === 'unavailable' || error.message.includes('failed-precondition')) {
      console.warn("Firebase check: Server unreachable. Using local cache.");
    } else {
      console.error("Firebase Connection Test failed:", error);
    }
  }
}

testConnection();

export interface FirestoreErrorInfo {
  error: string;
  operationType: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';
  path: string | null;
  authInfo: {
    userId: string;
    email: string;
    emailVerified: boolean;
    isAnonymous: boolean;
    providerInfo: { providerId: string; displayName: string; email: string; }[];
  }
}

export function handleFirestoreError(error: any, operation: FirestoreErrorInfo['operationType'], path: string | null): never {
  const user = auth.currentUser;
  
  let errorMessage = error.message || 'Unknown Firestore error';
  
  if (error.code === 'permission-denied') {
    errorMessage = "Permission refusée. Veuillez contacter l'admin du système.";
  }

  const errorInfo: FirestoreErrorInfo = {
    error: errorMessage,
    operationType: operation,
    path: path,
    authInfo: {
      userId: user?.uid || 'unauthenticated',
      email: user?.email || '',
      emailVerified: user?.emailVerified || false,
      isAnonymous: user?.isAnonymous || false,
      providerInfo: user?.providerData.map(p => ({
        providerId: p.providerId,
        displayName: p.displayName || '',
        email: p.email || ''
      })) || []
    }
  };
  throw new Error(JSON.stringify(errorInfo));
}
