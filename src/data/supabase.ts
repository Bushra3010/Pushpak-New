import { createClient } from '@supabase/supabase-js';

// Public project address and publishable key. Safe in the browser: every table is protected by
// row level security, and customers only reach data through the functions in supabase/schema.sql.
export const SUPABASE_URL = 'https://vdxesdobcoquszrssdam.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_oDTAgEVHs8RNgfsrhR5grQ_RZeMVXed';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'pushpak-staff-auth' },
});
