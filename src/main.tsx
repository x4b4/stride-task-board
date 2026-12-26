import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/geist'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'
import App from './App'
import { GuestSessionProvider } from './hooks/useGuestSession'
import './index.css'
import './lib/install'
import { isDemo } from './lib/mode'

// A demo board is in this browser, so it never waits for a connection.
const networkMode = isDemo ? 'always' : 'online'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true, networkMode },
    mutations: { networkMode },
  },
})

if (isDemo && import.meta.env.PROD) {
  navigator.serviceWorker?.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <GuestSessionProvider>
        <App />
      </GuestSessionProvider>
      <Toaster
        position="bottom-right"
        toastOptions={{
          actionButtonStyle: { background: 'var(--accent)', color: '#fff', height: 28, padding: '0 12px', borderRadius: 8 },
          style: {
            borderRadius: 12,
            fontFamily: 'inherit',
            background: 'var(--surface)',
            color: 'var(--ink)',
            border: '1px solid var(--line)',
            fontSize: '13px',
            boxShadow: 'var(--shadow-overlay)',
          },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
)
