import { useState, useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Prescription, PrescriptionFormData } from '@/types/prescription';

const PRESCRIPTIONS_KEY = '@mediscan_prescriptions';
const LOCKER_GUARD_KEY = '@mediscan_locker_guard_enabled';
const LOCKER_PIN_KEY = '@mediscan_locker_pin';

export function usePrescriptions() {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await AsyncStorage.getItem(PRESCRIPTIONS_KEY);
      if (data) {
        setPrescriptions(JSON.parse(data));
      }
    } catch (error) {
      console.error('Failed to load prescriptions:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addPrescription = useCallback(
    async (formData: PrescriptionFormData): Promise<Prescription> => {
      const now = new Date().toISOString();
      const prescription: Prescription = {
        ...formData,
        id: `rx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        createdAt: now,
        updatedAt: now,
      };
      const updated = [prescription, ...prescriptions];
      await AsyncStorage.setItem(PRESCRIPTIONS_KEY, JSON.stringify(updated));
      setPrescriptions(updated);
      return prescription;
    },
    [prescriptions]
  );

  const updatePrescription = useCallback(
    async (id: string, updates: Partial<PrescriptionFormData>) => {
      const updated = prescriptions.map((p) =>
        p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
      );
      await AsyncStorage.setItem(PRESCRIPTIONS_KEY, JSON.stringify(updated));
      setPrescriptions(updated);
    },
    [prescriptions]
  );

  const deletePrescription = useCallback(
    async (id: string) => {
      const updated = prescriptions.filter((p) => p.id !== id);
      await AsyncStorage.setItem(PRESCRIPTIONS_KEY, JSON.stringify(updated));
      setPrescriptions(updated);
    },
    [prescriptions]
  );

  const getPrescription = useCallback(
    (id: string): Prescription | undefined => prescriptions.find((p) => p.id === id),
    [prescriptions]
  );

  return {
    prescriptions,
    isLoading,
    reload: load,
    addPrescription,
    updatePrescription,
    deletePrescription,
    getPrescription,
  };
}

export async function isLockerGuardEnabled(): Promise<boolean> {
  const val = await AsyncStorage.getItem(LOCKER_GUARD_KEY);
  return val === 'true';
}

export async function setLockerGuardEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(LOCKER_GUARD_KEY, enabled ? 'true' : 'false');
}

export async function getLockerPin(): Promise<string | null> {
  return AsyncStorage.getItem(LOCKER_PIN_KEY);
}

export async function setLockerPin(pin: string): Promise<void> {
  await AsyncStorage.setItem(LOCKER_PIN_KEY, pin);
}

export async function verifyLockerPin(pin: string): Promise<boolean> {
  const stored = await AsyncStorage.getItem(LOCKER_PIN_KEY);
  return stored === pin;
}

export async function clearLockerPin(): Promise<void> {
  await AsyncStorage.removeItem(LOCKER_PIN_KEY);
  await AsyncStorage.setItem(LOCKER_GUARD_KEY, 'false');
}
