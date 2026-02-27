import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@fastshot/auth';
import { supabase } from '@/lib/supabase';
import { Medication, MedicationFormData, getMedicationCategory } from '@/types/medication';

const LOCAL_STORAGE_KEY = '@mediscan_medications';
const MIGRATION_DONE_KEY = '@mediscan_cloud_migrated';

// ─── Helpers ────────────────────────────────────────────────────────────────

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

/** Map a Supabase row → app Medication object */
function rowToMedication(row: Record<string, unknown>): Medication {
  return {
    id: row.id as string,
    name: (row.name as string) ?? '',
    composition: (row.composition as string) ?? '',
    expiryDate: (row.expiry_date as string) ?? '',
    manufacturingDate: (row.manufacturing_date as string) ?? '',
    photoUri: (row.photo_url as string) ?? '',
    pillCount: (row.pill_count as number) ?? 0,
    category: getMedicationCategory(
      (row.expiry_date as string) ?? '',
      (row.category as 'firstaid' | undefined) === 'firstaid' ? 'firstaid' : undefined,
    ),
    notes: (row.notes as string) ?? '',
    createdAt: (row.created_at as string) ?? new Date().toISOString(),
    updatedAt: (row.updated_at as string) ?? new Date().toISOString(),
    aiInsight: (row.ai_insight as string | undefined) ?? undefined,
    subProfileId: (row.sub_profile_id as string | undefined) ?? undefined,
  };
}

/** Map app Medication → Supabase insert/update payload */
function medicationToRow(
  med: Partial<Medication> & Pick<Medication, 'name'>,
  userId: string,
  subProfileId?: string,
): Record<string, unknown> {
  return {
    user_id: userId,
    sub_profile_id: subProfileId ?? med.subProfileId ?? null,
    name: med.name,
    composition: med.composition ?? '',
    expiry_date: med.expiryDate ?? null,
    manufacturing_date: med.manufacturingDate ?? null,
    photo_url: med.photoUri ?? '',
    pill_count: med.pillCount ?? 0,
    category: med.category ?? 'current',
    notes: med.notes ?? '',
    ai_insight: med.aiInsight ?? null,
    updated_at: new Date().toISOString(),
  };
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useMedications(subProfileId?: string) {
  const { user, isAuthenticated } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const migrationAttempted = useRef(false);

  // ── Cloud load ─────────────────────────────────────────────────────────────
  const loadFromCloud = useCallback(async (uid: string, spId?: string) => {
    let query = supabase.from('medications').select('*').eq('user_id', uid);
    if (spId) {
      query = query.eq('sub_profile_id', spId);
    }
    const { data, error: dbErr } = await query.order('created_at', { ascending: false });
    if (dbErr) throw new Error(dbErr.message);
    return (data ?? []).map(rowToMedication);
  }, []);

  // ── Local load ─────────────────────────────────────────────────────────────
  const loadFromLocal = useCallback(async (): Promise<Medication[]> => {
    const raw = await AsyncStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed: Medication[] = JSON.parse(raw);
    return parsed.map((m) => ({
      ...m,
      category: getMedicationCategory(
        m.expiryDate,
        m.category === 'firstaid' ? 'firstaid' : undefined,
      ),
    }));
  }, []);

  // ── Migrate local → cloud ──────────────────────────────────────────────────
  const migrateLocalToCloud = useCallback(
    async (uid: string) => {
      if (migrationAttempted.current) return;
      migrationAttempted.current = true;

      const done = await AsyncStorage.getItem(MIGRATION_DONE_KEY);
      if (done) return;

      const localMeds = await loadFromLocal();
      if (localMeds.length === 0) {
        await AsyncStorage.setItem(MIGRATION_DONE_KEY, 'true');
        return;
      }

      // Get default sub-profile to attach migrated meds to
      const { data: subProfiles } = await supabase
        .from('sub_profiles')
        .select('id')
        .eq('owner_id', uid)
        .eq('is_default', true)
        .limit(1);
      const defaultSubId = subProfiles?.[0]?.id ?? null;

      const rows = localMeds.map((m) => ({
        ...medicationToRow(m as Medication & { name: string }, uid),
        sub_profile_id: defaultSubId,
        local_id: m.id,
        created_at: m.createdAt,
      }));

      const { error: insertErr } = await supabase.from('medications').insert(rows);
      if (!insertErr) {
        await AsyncStorage.setItem(MIGRATION_DONE_KEY, 'true');
        // Keep local data as cache; don't delete it
      }
    },
    [loadFromLocal],
  );

  // ── Main load ──────────────────────────────────────────────────────────────
  const loadMedications = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      if (isAuthenticated && user) {
        // Attempt migration once
        await migrateLocalToCloud(user.id);
        const meds = await loadFromCloud(user.id, subProfileId);
        setMedications(meds);
      } else {
        // Fall back to local storage when offline / unauthenticated
        const meds = await loadFromLocal();
        setMedications(meds);
      }
    } catch (e) {
      setError('Failed to load medications');
      console.error('loadMedications error:', e);
      // Fall back to local on cloud error
      try {
        const localMeds = await loadFromLocal();
        setMedications(localMeds);
      } catch {
        /* ignore */
      }
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user, subProfileId, loadFromCloud, loadFromLocal, migrateLocalToCloud]);

  useEffect(() => {
    loadMedications();
  }, [loadMedications]);

  // ── Realtime subscription ──────────────────────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    const channel = supabase
      .channel('medications-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'medications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          loadMedications();
        },
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [isAuthenticated, user, loadMedications]);

  // ── Save to local (cache) ──────────────────────────────────────────────────
  const saveLocal = async (meds: Medication[]) => {
    await AsyncStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(meds));
  };

  // ── Add medication ─────────────────────────────────────────────────────────
  const addMedication = async (
    formData: MedicationFormData,
    targetSubProfileId?: string,
  ): Promise<Medication> => {
    const now = new Date().toISOString();
    const category = getMedicationCategory(
      formData.expiryDate,
      formData.category === 'firstaid' ? 'firstaid' : undefined,
    );

    if (isAuthenticated && user) {
      const spId = targetSubProfileId ?? subProfileId ?? null;
      const row = {
        ...medicationToRow({ ...formData, category } as Medication & { name: string }, user.id),
        sub_profile_id: spId,
        created_at: now,
      };
      const { data, error: dbErr } = await supabase
        .from('medications')
        .insert(row)
        .select()
        .single();
      if (dbErr) throw new Error(dbErr.message);
      const newMed = rowToMedication(data as Record<string, unknown>);
      setMedications((prev) => [newMed, ...prev]);
      return newMed;
    } else {
      // Offline path
      const newMed: Medication = {
        id: generateId(),
        ...formData,
        category,
        createdAt: now,
        updatedAt: now,
      };
      const updated = [newMed, ...medications];
      await saveLocal(updated);
      setMedications(updated);
      return newMed;
    }
  };

  // ── Update medication ──────────────────────────────────────────────────────
  const updateMedication = async (id: string, updates: Partial<Medication>) => {
    if (isAuthenticated && user) {
      const current = medications.find((m) => m.id === id);
      if (!current) return;
      const merged = { ...current, ...updates };
      const row = {
        name: merged.name,
        composition: merged.composition,
        expiry_date: merged.expiryDate,
        manufacturing_date: merged.manufacturingDate,
        photo_url: merged.photoUri,
        pill_count: merged.pillCount,
        category: getMedicationCategory(
          merged.expiryDate,
          merged.category === 'firstaid' ? 'firstaid' : undefined,
        ),
        notes: merged.notes,
        ai_insight: merged.aiInsight ?? null,
        updated_at: new Date().toISOString(),
      };
      const { error: dbErr } = await supabase.from('medications').update(row).eq('id', id);
      if (dbErr) throw new Error(dbErr.message);
      setMedications((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...merged, category: row.category, updatedAt: row.updated_at }
            : m,
        ),
      );
    } else {
      const updated = medications.map((m) =>
        m.id === id
          ? {
              ...m,
              ...updates,
              category: getMedicationCategory(
                updates.expiryDate ?? m.expiryDate,
                (updates.category ?? m.category) === 'firstaid' ? 'firstaid' : undefined,
              ),
              updatedAt: new Date().toISOString(),
            }
          : m,
      );
      await saveLocal(updated);
      setMedications(updated);
    }
  };

  // ── Delete medication ──────────────────────────────────────────────────────
  const deleteMedication = async (id: string) => {
    if (isAuthenticated && user) {
      const { error: dbErr } = await supabase.from('medications').delete().eq('id', id);
      if (dbErr) throw new Error(dbErr.message);
    }
    const updated = medications.filter((m) => m.id !== id);
    await saveLocal(updated);
    setMedications(updated);
  };

  // ── Convenience helpers ────────────────────────────────────────────────────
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

  const getMedicationById = (id: string): Medication | undefined =>
    medications.find((m) => m.id === id);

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
