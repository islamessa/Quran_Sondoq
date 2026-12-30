import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css'
import '@fontsource/ibm-plex-sans-arabic/latin-400.css'
import '@fontsource/ibm-plex-sans-arabic/latin-600.css'
import '@fontsource-variable/reem-kufi/wght.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App } from './App'
import { localBackend } from './data/local'
import { StoreProvider } from './data/store'
import { ToastProvider } from './ui/kit'

const backend = localBackend()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider backend={backend}>
      <ToastProvider>
        <HashRouter>
          <App />
        </HashRouter>
      </ToastProvider>
    </StoreProvider>
  </StrictMode>,
)
