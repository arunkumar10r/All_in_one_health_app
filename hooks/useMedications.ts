import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState, useEffect, useCallback } from 'react';
import { Medication, MedicationFormData, getMedicationCategory } from '@/types/medication';

const STORAGE_KEY = '@mediscan_medications';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

export function useMedications() {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMedications = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: Medication[] = JSON.parse(raw);
        // Recalculate categories based on expiry dates
        const updated = parsed.map((m) => ({
          ...m,
          category: getMedicationCategory(m.expiryDate, m.category === 'firstaid' ? 'firstaid' : undefined),
        }));
        setMedications(updated);
      }
    } catch (e) {
      setError('Failed to load medications');
      console.error('loadMedications error:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMedications();
  }, [loadMedications]);

  const saveMedications = async (meds: Medication[]) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(meds));
  };

  const addMedication = async (formData: MedicationFormData): Promise<Medication> => {
    const now = new Date().toISOString();
    const newMed: Medication = {
      id: generateId(),
      ...formData,
      category: getMedicationCategory(formData.expiryDate, formData.category === 'firstaid' ? 'firstaid' : undefined),
      createdAt: now,
      updatedAt: now,
    };
    const updated = [newMed, ...medications];
    await saveMedications(updated);
    setMedications(updated);
    return newMed;
  };

  const updateMedication = async (id: string, updates: Partial<Medication>) => {
    const updated = medications.map((m) =>
      m.id === id
        ? {
            ...m,
            ...updates,
            category: getMedicationCategory(
              updates.expiryDate ?? m.expiryDate,
              (updates.category ?? m.category) === 'firstaid' ? 'firstaid' : undefined
            ),
            updatedAt: new Date().toISOString(),
          }
        : m
    );
    await saveMedications(updated);
    setMedications(updated);
  };

  const deleteMedication = async (id: string) => {
    const updated = medications.filter((m) => m.id !== id);
    await saveMedications(updated);
    setMedications(updated);
  };

  const decrementPillCount = async (id: string) => {
    const med = medications.find((m) => m.id === id);
    if (!med || med.pillCount <= 0) return;
    await updateMedication(id, { pillCount: med.pillCount - 1 });
  };

  const incrementPillCount = async (id: string) => {
    const med = medications.find((m) => m.id === id);
    if (!med) return;
    await updateMedication(id, { pillCount: med.pillCount + 1 });
  };

  const saveAiInsight = async (id: string, insight: string) => {
    await updateMedication(id, { aiInsight: insight });
  };

  const getMedicationById = (id: string): Medication | undefined => {
    return medications.find((m) => m.id === id);
  };

  return {
    medications,
    isLoading,
    error,
    reload: loadMedications,
    addMedication,
    updateMedication,
    deleteMedication,
    decrementPillCount,
    incrementPillCount,
    saveAiInsight,
    getMedicationById,
  };
}
