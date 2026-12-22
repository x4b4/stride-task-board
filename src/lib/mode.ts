/**
 * Which backend this page uses. Demo mode keeps everything in localStorage, so
 * the app runs with no server. It is the default when Supabase isn't configured
 * and can be forced on any deployment with `?demo`.
 */
export const isSupabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

export const isDemo =
  !isSupabaseConfigured || (typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo'))
