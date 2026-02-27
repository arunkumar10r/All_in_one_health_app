-- MediScan Database Schema
-- Apply this in Supabase SQL Editor

-- ─── PROFILES ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id         UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email      TEXT,
  full_name  TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  );
  -- Also create a default "Me" sub-profile
  INSERT INTO public.sub_profiles (owner_id, name, relationship, avatar_emoji, color)
  VALUES (NEW.id, 'Me', 'self', '🧑', '#4A7B9D');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─── SUB-PROFILES (Family Members) ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sub_profiles (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id     UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  name         TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'other',
  avatar_emoji TEXT NOT NULL DEFAULT '👤',
  color        TEXT NOT NULL DEFAULT '#4A7B9D',
  date_of_birth DATE,
  notes        TEXT,
  is_default   BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.sub_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own sub_profiles"
  ON public.sub_profiles FOR ALL
  USING (auth.uid() = owner_id);

-- ─── MEDICATIONS ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.medications (
  id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id             UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  sub_profile_id      UUID REFERENCES public.sub_profiles(id) ON DELETE SET NULL,
  name                TEXT NOT NULL,
  composition         TEXT,
  expiry_date         DATE,
  manufacturing_date  DATE,
  photo_url           TEXT,
  pill_count          INTEGER NOT NULL DEFAULT 0,
  category            TEXT NOT NULL DEFAULT 'current' CHECK (category IN ('current', 'firstaid', 'expired')),
  notes               TEXT,
  ai_insight          TEXT,
  local_id            TEXT,  -- Used for migration from AsyncStorage
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.medications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own medications"
  ON public.medications FOR ALL
  USING (auth.uid() = user_id);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS medications_user_id_idx ON public.medications(user_id);
CREATE INDEX IF NOT EXISTS medications_sub_profile_id_idx ON public.medications(sub_profile_id);
CREATE INDEX IF NOT EXISTS medications_expiry_date_idx ON public.medications(expiry_date);

-- ─── STORAGE BUCKET ──────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('medication-photos', 'medication-photos', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users can upload own medication photos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'medication-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can read own medication photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'medication-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete own medication photos"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'medication-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
