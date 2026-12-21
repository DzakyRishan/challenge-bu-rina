import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Hanya anon key (publik). Service role key TIDAK BOLEH dipakai di frontend.
export const envError =
  !url || !anonKey
    ? 'VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diisi di file .env.local'
    : null

export const supabase = createClient(url || 'http://localhost', anonKey || 'belum-diisi')
