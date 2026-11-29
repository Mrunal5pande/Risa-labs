import { StoreProvider } from './lib/store'
import { SessionProvider, useSession } from './lib/session'
import { Shell, useRoute } from './components/Shell'
import { Tour } from './components/Tour'
import Overview from './pages/Overview'
import Analytics from './pages/Analytics'
import Campaigns from './pages/Campaigns'
import Tasks from './pages/Tasks'
import Experiments from './pages/Experiments'
import Analyst from './pages/Analyst'
import DataPage from './pages/DataPage'
import Register from './pages/Register'
import SignIn from './pages/SignIn'
import MyWork from './pages/MyWork'
import { Budget, Ops, Share, Report, AmbassadorPortal } from './pages/Stakeholders'

function Router({ page, sub }: { page: string; sub?: string }) {
  const { persona } = useSession()
  const [base, query] = page.split('?')
  const q = new URLSearchParams(query || '').get('q') || undefined
  switch (base) {
    case 'mywork': return <MyWork key={page} />
    case 'analytics': return <Analytics />
    case 'campaigns': return <Campaigns id={sub?.split('?')[0]} key={page + (sub || '')} />
    case 'tasks': return <Tasks key={page} />
    case 'experiments': return <Experiments key={page} />
    case 'analyst': return <Analyst initialQ={q} key={page} />
    case 'data': return <DataPage />
    case 'budget': return <Budget />
    case 'ops': return <Ops />
    case 'share': return <Share />
    case 'report': return <Report key={page} />
    case 'home': case 'overview': return <Overview />
    default: return persona?.home === 'mywork' ? <MyWork /> : persona?.home === 'budget' ? <Budget /> : persona?.home === 'ops' ? <Ops /> : persona?.home === 'share' ? <Share /> : <Overview />
  }
}
function Root() {
  const [page, sub] = useRoute()
  const { persona } = useSession()
  const base = page.split('?')[0]
  // Public pages: no sign-in and no dashboard shell.
  if (base === 'register') return <Register key={page} />
  if (base === 'amb') return <AmbassadorPortal code={(sub || '').split('?')[0]} />
  if (base === 'share' && !persona) return <Share standalone />
  if (!persona) return <SignIn />
  return <Shell><Router page={page} sub={sub} /><Tour /></Shell>
}
export default function App() { return <StoreProvider><SessionProvider><Root /></SessionProvider></StoreProvider> }
