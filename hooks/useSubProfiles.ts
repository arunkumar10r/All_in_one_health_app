import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@fastshot/auth';
import { supabase } from '@/lib/supabase';
import { SubProfile } from '@/types/profile';

export function useSubProfiles() {
  const { user, isAuthenticated } = useAuth();
  const [subProfiles, setSubProfiles] = useState<SubProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSubProfiles = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setSubProfiles([]);
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      const { data, error: dbErr } = await supabase
        .from('sub_profiles')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: true });
      if (dbErr) throw new Error(dbErr.message);
      setSubProfiles((data ?? []) as SubProfile[]);
    } catch (e) {
      setError('Failed to load profiles');
      console.error('loadSubProfiles error:', e);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    loadSubProfiles();
  }, [loadSubProfiles]);

  const addSubProfile = async (
    profile: Omit<SubProfile, 'id' | 'owner_id' | 'created_at' | 'updated_at' | 'is_default'>,
  ): Promise<SubProfile> => {
    if (!user) throw new Error('Not authenticated');
    const { data, error: dbErr } = await supabase
      .from('sub_profiles')
      .insert({
        owner_id: user.id,
        name: profile.name,
        relationship: profile.relationship,
        avatar_emoji: profile.avatar_emoji,
        color: profile.color,
        date_of_birth: profile.date_of_birth ?? null,
        notes: profile.notes ?? null,
        is_default: false,
      })
      .select()
      .single();
    if (dbErr) throw new Error(dbErr.message);
    const sp = data as SubProfile;
    setSubProfiles((prev) => [...prev, sp]);
    return sp;
  };

  const updateSubProfile = async (id: string, updates: Partial<SubProfile>) => {
    const { error: dbErr } = await supabase
      .from('sub_profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (dbErr) throw new Error(dbErr.message);
    setSubProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    );
  };

  const deleteSubProfile = async (id: string) => {
    const { error: dbErr } = await supabase.from('sub_profiles').delete().eq('id', id);
    if (dbErr) throw new Error(dbErr.message);
    setSubProfiles((prev) => prev.filter((p) => p.id !== id));
  };

  const getDefaultProfile = (): SubProfile | undefined =>
    subProfiles.find((p) => p.is_default) ?? subProfiles[0];

  return {
    subProfiles,
    isLoading,
    error,
    reload: loadSubProfiles,
    addSubProfile,
    updateSubProfile,
    deleteSubProfile,
    getDefaultProfile,
  };
}
