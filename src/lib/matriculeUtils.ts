import { storage } from '../services/storage';

export async function generateMatricule(type: 'patient' | 'staff'): Promise<string> {
  try {
    // 1. Get Clinic Initials from Settings
    const data = await storage.get('settings', 'global');
    let clinicName = 'CP'; // Default
    if (data && data.establishmentName) {
      clinicName = data.establishmentName.substring(0, 2).toUpperCase();
    }

    // 2. Count existing documents to get valid number
    const collName = type === 'patient' ? 'patients' : 'staff';
    const items = await storage.list(collName);
    const nextNum = items.length + 1;
    const paddedNum = String(nextNum).padStart(4, '0');

    // 3. Format based on type
    if (type === 'patient') {
      return `${clinicName}-Pa-${paddedNum}`;
    } else {
      return `EMP-${clinicName}-${paddedNum}`;
    }
  } catch (error) {
    console.error("Error generating matricule:", error);
    return `ERR${Math.floor(Math.random() * 1000)}`;
  }
}
