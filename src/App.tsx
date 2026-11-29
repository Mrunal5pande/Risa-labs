import { StoreProvider } from './lib/store'
import { Shell, useRoute } from './components/Shell'
import Overview from './pages/Overview'
import Analytics from './pages/Analytics'
import Campaigns from './pages/Campaigns'
import Tasks from './pages/Tasks'
import Experiments from './pages/Experiments'
import Analyst from './pages/Analyst'
import DataPage from './pages/DataPage'
import Register from './pages/Register'

function Router() {
  const [page, sub] = useRoute()
  const [base, query] = page.split('?')
  const q = new URLSearchParams(query || '').get('q') || undefined
  switch (base) {
    case 'analytics': return <Analytics />
    case 'campaigns': return <Campaigns id={sub} />
    case 'tasks': return <Tasks />
    case 'experiments': return <Experiments />
    case 'analyst': return <Analyst initialQ={q} />
    case 'data': return <DataPage />
    default: return <Overview />
  }
}
function Root() {
  const [page] = useRoute()
  // The sign-up form prototype is a public-facing page, so it renders without the dashboard shell.
  return page.split('?')[0] === 'register' ? <Register key={page} /> : <Shell><Router /></Shell>
}
export default function App() { return <StoreProvider><Root /></StoreProvider> }
