import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://duwqqlbxmoylhenftgld.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_feGP4ary-lASNoiCwuhYIw_wvsvENKm';

export const supabase = createClient(
  'https://duwqqlbxmoylhenftgld.supabase.co',
  'sb_publishable_feGP4ary-lASNoiCwuhYIw_wvsvENKm',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  },
);

export interface SuggestionRecord {
  id?: string | number;
  display_name: string;
  message: string;
  client_id?: string;
  created_at?: string;
}
