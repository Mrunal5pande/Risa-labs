import { useEffect, useState, type ReactNode } from 'react'
import { LayoutDashboard, LineChart, Megaphone, ListChecks, FlaskConical, Sparkles, Database, Menu, X, CalendarDays, ClipboardCheck } from 'lucide-react'
import { useStore } from '../lib/store'
import { cls, dateLong } from '../lib/format'
import { Segmented, Tip, Toasts } from './ui'

export const NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'analytics', label: 'Growth analytics', icon: LineChart },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'experiments', label: 'Experiments', icon: FlaskConical },
  { id: 'analyst', label: 'AI Growth Analyst', icon: Sparkles },
  { id: 'data', label: 'Data & settings', icon: Database },
  { id: 'register', label: 'Sign-up form (prototype)', icon: ClipboardCheck },
] as const

export function useRoute() {
  const read = () => (location.hash.replace(/^#\/?/, '') || 'overview').split('/')
  const [r, setR] = useState(read)
  useEffect(() => { const h = () => { setR(read()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h) }, [])
  return r
}
export const go = (path: string) => { location.hash = '/' + path }

export function Shell({ children }: { children: ReactNode }) {
  const [page] = useRoute()
  const [open, setOpen] = useState(false)
  const s = useStore()
  const ed = s.edition
  const min = ed?.campaign_start, max = ed ? (ed.kind === 'live' ? ed.demo_today || ed.event_end : '2025-04-20') : undefined
  return (
    <div className="min-h-screen lg:flex">
      <aside className={cls('fixed inset-y-0 left-0 z-40 w-60 bg-white border-r border-line flex flex-col transition-transform lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="h-14 flex items-center gap-2.5 px-4 border-b border-line">
          <div className="size-7 rounded-md bg-brand-700 grid place-items-center"><svg viewBox="0 0 32 32" className="size-4.5"><path d="M7 22l6-7 4 4 8-9" stroke="white" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
          <div className="leading-tight"><div className="text-[13px] font-semibold">Growth Command Centre</div><div className="text-[11px] text-ink-500">CampusFest attendee growth</div></div>
          <button className="ml-auto lg:hidden text-ink-500" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-4" /></button>
        </div>
        <nav className="flex-1 p-2.5 space-y-0.5">
          {NAV.map(n => <a key={n.id} href={`#/${n.id}`} onClick={() => setOpen(false)}
            className={cls('flex items-center gap-2.5 h-8.5 px-2.5 rounded-md text-[13px] font-medium transition-colors', page === n.id ? 'bg-brand-50 text-brand-800' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900')}>
            <n.icon className={cls('size-4', page === n.id ? 'text-brand-700' : 'text-ink-400')} />{n.label}</a>)}
        </nav>
        <div className="p-3 border-t border-line text-[11px] text-ink-500 leading-relaxed">
          Built by <span className="text-ink-700 font-medium">Mrunal Pachpande</span> for the RISA Growth APM assignment. Source data is synthetic.
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-ink-900/20 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-line">
          <div className="h-14 flex items-center gap-3 px-4 lg:px-6">
            <button className="lg:hidden text-ink-600" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
            <Segmented value={s.editionId} onChange={v => s.setEditionId(v)} options={[{ value: 'MUM27', label: 'Mumbai 2027 · live' }, { value: 'CF25', label: '2025 · historical' }]} />
            <div className="hidden md:flex items-center gap-1.5 text-xs text-ink-500">
              {ed?.kind === 'live'
                ? <Tip text="In-flight numbers for Mumbai 2027 are simulated up to the demo date so the product can be exercised mid-campaign. Records you create are labelled User or AI."><span className="inline-flex items-center gap-1 rounded bg-sky-50 text-sky-700 ring-1 ring-sky-200 px-1.5 py-0.5 font-medium cursor-help">Simulated in-flight data</span></Tip>
                : <Tip text="Observed source records from the RISA attendee dataset, deduplicated by source ID. Read-only."><span className="inline-flex items-center gap-1 rounded bg-ink-50 text-ink-600 ring-1 ring-ink-200 px-1.5 py-0.5 font-medium cursor-help">Observed source data · read-only</span></Tip>}
            </div>
            <label className="ml-auto flex items-center gap-2 text-xs text-ink-500">
              <CalendarDays className="size-4 text-ink-400" /><span className="hidden sm:inline">As of end of</span>
              <input type="date" value={s.asOf} min={min} max={max} onChange={e => { const v = e.target.value; if (v && min && max && v >= min && v <= max) s.setAsOf(v) }}
                className="h-8 rounded-md border border-line px-2 text-[13px] text-ink-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/25" aria-label="As-of date" />
            </label>
          </div>
        </header>
        <main className="px-4 lg:px-6 py-6 max-w-[1400px]">
          {s.error ? <div className="rounded-lg border border-bad-200 bg-bad-50 p-4 text-[13px] text-bad-700">Could not load data: {s.error}. Check your connection and refresh.</div> : children}
        </main>
        <footer className="px-4 lg:px-6 pb-6 text-[11px] text-ink-400">{ed ? `${ed.name} · campaign ${dateLong(ed.campaign_start)} – event ${dateLong(ed.event_start)}` : ''}</footer>
      </div>
      <Toasts toasts={s.toasts} />
    </div>
  )
}
