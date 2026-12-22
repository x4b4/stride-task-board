import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// Only loaded when both variables are set (see lib/mode.ts and lib/api.ts).
// Only the public anon/publishable key is ever shipped to the browser.
// All data access is protected by Row Level Security (see supabase/schema.sql).
export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'stride-auth' },
})
