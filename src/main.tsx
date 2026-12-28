import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/newsreader'
import '@fontsource/la-belle-aurore'
import './styles.css'
import { usePath } from './lib/router'
import { SlowProvider } from './lib/store'
import { Home } from './site/Home'
import { Legal, Lost } from './site/Legal'
import { App } from './app/App'

function Root() {
  const p = usePath(), app = p.startsWith('/app') || p === '/rack' || /^\/l\/\d+$/.test(p)
  document.title = app ? (p === '/rack' ? 'The rack · Slowmail' : 'Letterbox · Slowmail') : p === '/' ? 'Slowmail · Letters worth waiting for' : 'Slowmail'
  if (app) return <App />
  if (p === '/') return <Home />
  if (p === '/privacy' || p === '/terms') return <Legal kind={p.slice(1) as 'privacy' | 'terms'} />
  return <Lost />
}
createRoot(document.getElementById('root')!).render(<SlowProvider><Root /></SlowProvider>)
