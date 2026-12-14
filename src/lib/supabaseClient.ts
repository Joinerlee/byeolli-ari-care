import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const envAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isCloudConfigured = Boolean(envUrl && envAnonKey);

export const supabase: SupabaseClient | null = isCloudConfigured
  ? createClient(envUrl, envAnonKey, {
      auth: { persistSession: false },
    })
  : null;

export const STORAGE_BUCKET = 'pet-records';
export const DEFAULT_FAMILY_PIN =
  ((import.meta.env.VITE_DEFAULT_PIN as string | undefined)?.trim() || '1004').slice(0, 4);
