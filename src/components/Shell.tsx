import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Home, LineChart, Megaphone, ListChecks, FlaskConical, Sparkles, Database, Menu, X, CalendarDays, ClipboardCheck, Briefcase, Wallet, Building2, FileText, Presentation, Bell, Plus, Search, RefreshCw, Lock, ChevronsLeft, ChevronsRight, MoreHorizontal, type LucideIcon } from 'lucide-react'
import { useStore } from '../lib/store'
import { useSession, navFor } from '../lib/session'
import { useSnap } from '../lib/useSnap'
import { evaluateExperiment, evaluateRules } from '../lib/metrics'
import { decisionList } from '../lib/decisions'
import { cls, dateLong } from '../lib/format'
import { Segmented, Tip, Toasts, MenuButton, DateButton } from './ui'

export const PAGES: Record<string, { label: string; icon: LucideIcon; purpose: string }> = {
  home: { label: 'Home', icon: Home, purpose: 'Are we on track, and what needs a decision?' },
  mywork: { label: 'My work', icon: Briefcase, purpose: 'Your campaigns, today’s log, your tasks and alerts.' },
  analytics: { label: 'Analytics', icon: LineChart, purpose: 'Reports, breakdowns and the forecast.' },
  campaigns: { label: 'Campaigns', icon: Megaphone, purpose: 'Run, edit and compare campaigns.' },
  tasks: { label: 'Tasks', icon: ListChecks, purpose: 'Who does what, by when.' },
  experiments: { label: 'Experiments', icon: FlaskConical, purpose: 'Scale, change or stop each bet.' },
  analyst: { label: 'AI analyst', icon: Sparkles, purpose: 'Ask in plain English; confirm changes it proposes.' },
  data: { label: 'Data & settings', icon: Database, purpose: 'Targets, rules, assumptions and where every number comes from.' },
  budget: { label: 'Budget', icon: Wallet, purpose: 'Spend against budget and cost per attendee.' },
  ops: { label: 'Event operations', icon: Building2, purpose: 'Expected footfall per day and slot against capacity.' },
  share: { label: 'Status summary', icon: FileText, purpose: 'One-page status for leadership.' },
  report: { label: 'Weekly report', icon: Presentation, purpose: 'Printable weekly report.' },
}

export function useRoute() {
  const read = () => (location.hash.replace(/^#\/?/, '') || '').split('/')
  const [r, setR] = useState(read)
  useEffect(() => { const h = () => { setR(read()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h) }, [])
  return r
}
export const go = (path: string) => { location.hash = '/' + path }
export const routeQuery = () => new URLSearchParams(location.hash.split('?')[1] || '')

/** Items waiting for the signed-in person: the inbox and the menu badges are built from the same list. */
export function useInbox() {
  const s = useStore(); const { persona } = useSession(); const snap = useSnap()
  return useMemo(() => {
    if (!snap || !persona || !s.isLive) return { items: [] as InboxItem[], badges: {} as Record<string, number> }
    const me = persona.ownerId, head = persona.role === 'head'
    const mineCamp = new Set(s.campaigns.filter(c => c.owner_id === me).map(c => c.id))
    const items: InboxItem[] = []
    for (const a of snap.alerts) {
      const st = s.alertStates.find(x => x.alert_key === a.id && x.edition_id === s.editionId)
      if (st && (st.status === 'handled' || (st.status === 'snoozed' && (st.snooze_until || '') >= s.asOf))) continue
      if (head || (a.campaignId && mineCamp.has(a.campaignId)) || (st?.owner_id && st.owner_id === me)) items.push({ key: 'a:' + a.id, kind: 'alert', tone: a.severity === 'critical' ? 'bad' : a.severity === 'warning' ? 'watch' : 'info', title: a.title, href: head ? '#/home' : '#/mywork' })
    }
    const mine = s.tasks.filter(t => t.edition_id === s.editionId && t.status !== 'done' && (head ? t.priority === 'urgent' || (t.due_date && t.due_date < s.asOf) : t.owner_id === me || (persona.role === 'ops' && !t.campaign_id)))
    const overdue = mine.filter(t => t.due_date && t.due_date < s.asOf)
    for (const t of mine.filter(t => t.due_date && t.due_date <= s.asOf).slice(0, 8)) items.push({ key: 't:' + t.id, kind: 'task', tone: 'bad', title: `Overdue: ${t.title}`, href: '#/tasks?task=' + t.id })
    const decisions = s.experiments.filter(e => e.edition_id === s.editionId && e.status === 'running').map(e => evaluateExperiment(e, snap)).filter(v => v.verdict === 'scale' || v.verdict === 'stop')
    if (head) for (const d of decisions) items.push({ key: 'e:' + d.exp.id, kind: 'decision', tone: d.verdict === 'scale' ? 'good' : 'bad', title: `${d.exp.id} has hit its ${d.verdict} rule: ${d.exp.name}`, href: '#/experiments' })
    const hits = evaluateRules(s.rules, snap).filter(h => h.rule.action === 'pause')
    for (const h of hits) if (head || mineCamp.has(h.campaignId)) items.push({ key: 'r:' + h.rule.id + h.campaignId, kind: 'rule', tone: 'bad', title: `Rule ${h.rule.id} says pause ${h.campaignName}`, href: '#/campaigns?tab=rules' })
    const badges: Record<string, number> = { tasks: overdue.length, experiments: head ? decisions.length : 0, home: head && snap.phase === 'in-flight' ? decisionList(s, snap).n : 0, mywork: !head ? items.length : 0 }
    return { items, badges }
  }, [snap, persona, s.alertStates, s.tasks, s.experiments, s.rules, s.campaigns, s.asOf, s.isLive, s.editionId])
}
export type InboxItem = { key: string; kind: 'alert' | 'task' | 'decision' | 'rule'; tone: 'bad' | 'watch' | 'info' | 'good'; title: string; href: string }

export function Shell({ children }: { children: ReactNode }) {
  const [page] = useRoute()
  const base = (page.split('?')[0] || 'home')
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('navCollapsed') === '1' } catch { return false } })
  const [palette, setPalette] = useState(false)
  const s = useStore()
  const { persona, signOut, can } = useSession()
  const { items, badges } = useInbox()
  const ed = s.edition
  const min = ed?.campaign_start, max = ed ? (ed.kind === 'live' ? ed.demo_today || ed.event_end : '2025-04-20') : undefined
  const defaultAsOf = ed ? (ed.kind === 'live' ? ed.demo_today || ed.campaign_start : '2025-04-20') : ''
  const groups = navFor(persona?.role)
  useEffect(() => { document.title = `${PAGES[base]?.label || 'Growth Command Centre'} · Growth Command Centre` }, [base])
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p) } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])
  const toggleCollapse = () => { setCollapsed(c => { try { localStorage.setItem('navCollapsed', c ? '0' : '1') } catch { /* ignore */ } return !c }) }
  const mobileTabs = groups.flatMap(g => g.items).slice(0, 3)
  const newItems = [
    { label: 'Log results', hint: 'Yesterday’s numbers for your campaigns', onClick: () => go('mywork?log=1'), disabled: !s.isLive || persona?.role === 'finance' || persona?.role === 'viewer' || persona?.role === 'ops' },
    { label: 'Task', onClick: () => go('tasks?new=1'), disabled: !can.createTask },
    { label: 'Campaign', onClick: () => go('campaigns?new=1'), disabled: !can.createCampaign },
    { label: 'Experiment', onClick: () => go('experiments?new=1'), disabled: !can.decide },
    { label: 'Chart note', hint: 'Pin a note to a date on every chart', onClick: () => go('analytics?note=1'), disabled: !s.isLive || persona?.role === 'viewer' },
  ]
  const ago = s.loadedAt ? Math.max(0, Math.round((Date.now() - s.loadedAt) / 60000)) : null
  return (
    <div className="min-h-screen lg:flex">
      <aside className={cls('fixed inset-y-0 left-0 z-40 bg-white border-r border-line flex flex-col transition-all lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen', open ? 'translate-x-0' : '-translate-x-full', collapsed ? 'lg:w-15 w-60' : 'w-60')}>
        <div className="h-14 flex items-center gap-2.5 px-4 border-b border-line">
          <div className="size-7 shrink-0 rounded-md bg-brand-700 grid place-items-center"><svg viewBox="0 0 32 32" className="size-4.5"><path d="M7 22l6-7 4 4 8-9" stroke="white" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
          {!collapsed && <div className="leading-tight min-w-0"><div className="text-[13px] font-semibold truncate">Growth Command Centre</div><div className="text-[11px] text-ink-500">CampusFest Mumbai 2027</div></div>}
          <button className="ml-auto lg:hidden text-ink-500" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-4" /></button>
        </div>
        <nav className="flex-1 p-2.5 overflow-y-auto" aria-label="Main">
          {groups.map(g => <div key={g.label} className="mb-3">
            {!collapsed && <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-400">{g.label}</div>}
            {g.items.map(id => { const P = PAGES[id]; const active = base === id; const b = badges[id] || 0
              return <a key={id} href={`#/${id}`} onClick={() => setOpen(false)} title={collapsed ? P.label : undefined} aria-current={active ? 'page' : undefined}
                className={cls('flex items-center gap-2.5 h-8.5 px-2.5 rounded-md text-[13px] font-medium transition-colors', active ? 'bg-brand-50 text-brand-800' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900')}>
                <P.icon className={cls('size-4 shrink-0', active ? 'text-brand-700' : 'text-ink-400')} />{!collapsed && <span className="flex-1 truncate">{P.label}</span>}
                {b > 0 && <span className={cls('rounded-full bg-bad-600 text-white text-[10px] font-semibold tnum min-w-4.5 h-4.5 px-1 grid place-items-center', collapsed && 'absolute ml-4 -mt-4')}>{b}</span>}</a> })}
          </div>)}
        </nav>
        <div className="p-2.5 border-t border-line space-y-1">
          {!collapsed && <a href="#/register" className="flex items-center gap-2 px-2.5 h-7 rounded text-[12px] text-ink-500 hover:text-ink-800 hover:bg-ink-50"><ClipboardCheck className="size-3.5" />Student sign-up form (prototype)</a>}
          <button onClick={toggleCollapse} className="hidden lg:flex items-center gap-2 px-2.5 h-7 w-full rounded text-[12px] text-ink-500 hover:text-ink-800 hover:bg-ink-50" aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}>{collapsed ? <ChevronsRight className="size-3.5" /> : <><ChevronsLeft className="size-3.5" />Collapse menu</>}</button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-ink-900/20 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="flex-1 min-w-0 pb-16 lg:pb-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-line">
          <div className="min-h-14 flex flex-wrap items-center gap-x-3 gap-y-2 px-4 lg:px-6 py-2">
            <button className="lg:hidden text-ink-600" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
            {persona?.role !== 'viewer' && <Segmented value={s.editionId} onChange={v => s.setEditionId(v)} options={[{ value: 'MUM27', label: 'Mumbai 2027 · live plan' }, { value: 'CF25', label: '2025 · final, read-only' }]} />}
            {!s.isLive && <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-ink-500"><Lock className="size-3" />Real 2025 data. Nothing here can be edited.</span>}
            <div className="flex items-center gap-1.5 text-xs text-ink-600">
              <CalendarDays className="size-4 text-ink-400" />
              <Tip text={s.isLive ? 'Mumbai 2027 numbers are simulated up to 24 Jan 2027, the demo’s “today”. Pick an earlier date to see what the team knew then.' : 'Pick any date to replay what the 2025 team could see at the end of that day.'}><span className="hidden sm:inline cursor-help">Data up to end of</span></Tip>
              <DateButton label="Data up to end of" value={s.asOf} min={min} max={max} onChange={v => s.setAsOf(v)} />
              {s.asOf !== defaultAsOf ? <button className="h-8 px-2 rounded-md border border-line text-[12px] hover:bg-ink-50" onClick={() => s.setAsOf(defaultAsOf)}>{s.isLive ? 'Back to today' : 'Final result'}</button>
                : s.isLive && <span className="hidden xl:inline text-[11px] text-ink-400">(simulated today)</span>}
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <button onClick={() => setPalette(true)} className="hidden md:inline-flex items-center gap-2 h-8 px-2.5 rounded-md border border-line text-[12px] text-ink-500 hover:bg-ink-50" aria-label="Search and commands"><Search className="size-3.5" />Search<kbd className="text-[10px] text-ink-400 border border-line rounded px-1">Ctrl K</kbd></button>
              <Tip text={ago === null ? 'Loading…' : `Data loaded ${ago === 0 ? 'just now' : `${ago} min ago`}. Click to refresh.`}><button onClick={() => { s.reload(); s.toast('info', 'Refreshing data…') }} className="h-8 w-8 grid place-items-center rounded-md hover:bg-ink-100 text-ink-500" aria-label="Refresh data"><RefreshCw className="size-4" /></button></Tip>
              {persona && persona.role !== 'viewer' && s.isLive && <MenuButton size="sm" variant="primary" label={<><Plus className="size-3.5" />New</>} items={newItems} />}
              {persona && <Inbox items={items} />}
              {persona && <MenuButton size="sm" variant="ghost" label={<span className="inline-flex items-center gap-2"><span className="size-7 rounded-full grid place-items-center text-[11px] font-semibold text-white" style={{ background: persona.color }}>{persona.initials}</span><span className="hidden xl:block text-left leading-tight"><span className="block text-[12px] text-ink-900">{persona.short}</span><span className="block text-[10px] text-ink-500 font-normal">{persona.title}</span></span></span>}
                items={[{ label: `Signed in as ${persona.name}`, hint: persona.title, onClick: () => undefined, disabled: true }, { label: 'Switch user', hint: 'Open the demo as someone else', onClick: signOut }, { label: 'Replay the welcome tour', onClick: () => { try { localStorage.removeItem(`pref:${persona.id}:tourDone`) } catch { /* ignore */ } location.reload() } }]} />}
            </div>
          </div>
        </header>
        <main className="px-4 lg:px-6 py-6 max-w-[1400px]">
          {s.error ? <div className="rounded-lg border border-bad-200 bg-bad-50 p-4 text-[13px] text-bad-700">Could not load data: {s.error}. Check your connection, then use the refresh button.</div> : children}
        </main>
        <footer className="px-4 lg:px-6 pb-6 text-[11px] text-ink-400 flex flex-wrap gap-x-4">{ed && <span>{ed.name} · campaign {dateLong(ed.campaign_start)} – event {dateLong(ed.event_start)}</span>}<span>Built by Mrunal Pachpande for the RISA Growth APM assignment. Source data is synthetic.</span></footer>
      </div>
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-line grid grid-cols-4" aria-label="Quick">
        {mobileTabs.map(id => { const P = PAGES[id]; const active = base === id; return <a key={id} href={`#/${id}`} className={cls('flex flex-col items-center justify-center h-14 text-[10px] font-medium gap-0.5', active ? 'text-brand-700' : 'text-ink-500')}><P.icon className="size-5" />{P.label}</a> })}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center justify-center h-14 text-[10px] font-medium gap-0.5 text-ink-500"><MoreHorizontal className="size-5" />More</button>
      </nav>
      {palette && <Palette onClose={() => setPalette(false)} />}
      <Toasts toasts={s.toasts} dismiss={s.dismissToast} />
    </div>
  )
}

function Inbox({ items }: { items: InboxItem[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!open) return; const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h) }, [open])
  const dot = { bad: 'bg-bad-600', watch: 'bg-watch-500', info: 'bg-sky-600', good: 'bg-good-600' }
  return <div ref={ref} className="relative">
    <button onClick={() => setOpen(o => !o)} className="relative h-8 w-8 grid place-items-center rounded-md hover:bg-ink-100 text-ink-600" aria-label={`Inbox, ${items.length} items`} aria-expanded={open}>
      <Bell className="size-4" />{items.length > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-bad-600 text-white text-[10px] font-semibold grid place-items-center tnum">{items.length}</span>}</button>
    {open && <div className="absolute right-0 mt-1 w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-line bg-white shadow-xl z-50">
      <div className="px-3.5 py-2.5 border-b border-line flex items-center justify-between"><span className="text-[13px] font-semibold">Inbox</span><span className="text-[11px] text-ink-500">Alerts, decisions and overdue work for you</span></div>
      {items.length === 0 ? <p className="text-[13px] text-ink-500 px-3.5 py-6 text-center">You’re all caught up.</p> :
        <ul className="max-h-96 overflow-y-auto divide-y divide-line/70">{items.map(i => <li key={i.key}><a href={i.href} onClick={() => setOpen(false)} className="flex gap-2.5 px-3.5 py-2.5 hover:bg-ink-50">
          <span className={cls('size-2 rounded-full mt-1.5 shrink-0', dot[i.tone])} /><span className="min-w-0"><span className="block text-[13px] text-ink-900 leading-snug">{i.title}</span><span className="block text-[11px] text-ink-500 capitalize">{i.kind}</span></span></a></li>)}</ul>}
      <p className="px-3.5 py-2 border-t border-line text-[11px] text-ink-500">In a live setup these would also go out by email or WhatsApp.</p>
    </div>}
  </div>
}

function Palette({ onClose }: { onClose: () => void }) {
  const s = useStore(); const { persona } = useSession()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const all = useMemo(() => {
    const out: { label: string; hint: string; run: () => void }[] = []
    for (const g of navFor(persona?.role)) for (const id of g.items) out.push({ label: PAGES[id].label, hint: 'Page', run: () => go(id) })
    for (const c of s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system)) { out.push({ label: c.name, hint: 'Campaign', run: () => go('campaigns/' + c.id) }); if (s.isLive) out.push({ label: `Log results: ${c.name}`, hint: 'Action', run: () => go(`mywork?log=1&c=${c.id}`) }) }
    for (const t of s.tasks.filter(t => t.edition_id === s.editionId && t.status !== 'done')) out.push({ label: t.title, hint: 'Task', run: () => go('tasks?task=' + t.id) })
    for (const e of s.experiments.filter(e => e.edition_id === s.editionId)) out.push({ label: `${e.id} · ${e.name}`, hint: 'Experiment', run: () => go('experiments') })
    return out
  }, [s.campaigns, s.tasks, s.experiments, s.editionId, s.isLive, persona])
  const list = (q ? all.filter(x => x.label.toLowerCase().includes(q.toLowerCase())) : all).slice(0, 9)
  const ask = q.trim().length > 3 && persona?.role !== 'viewer' ? [{ label: `Ask the analyst: “${q.trim()}”`, hint: 'AI', run: () => go('analyst?q=' + encodeURIComponent(q.trim())) }] : []
  const rows = [...list, ...ask]
  useEffect(() => setI(0), [q])
  const pick = (n: number) => { const r = rows[n]; if (r) { r.run(); onClose() } }
  return <div className="fixed inset-0 z-[70] bg-ink-900/30 flex items-start justify-center pt-[12vh] px-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="w-full max-w-lg rounded-lg bg-white shadow-2xl border border-line overflow-hidden" role="dialog" aria-label="Search and commands">
      <div className="flex items-center gap-2 px-3.5 border-b border-line"><Search className="size-4 text-ink-400" />
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Jump to a page, campaign or task, or ask a question" className="flex-1 h-12 text-[14px] outline-none"
          onKeyDown={e => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(rows.length - 1, x + 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(0, x - 1)) } if (e.key === 'Enter') pick(i) }} /></div>
      <ul className="max-h-80 overflow-y-auto py-1">{rows.length === 0 ? <li className="px-3.5 py-6 text-center text-[13px] text-ink-500">No matches.</li> : rows.map((r, n) =>
        <li key={r.hint + r.label}><button onMouseEnter={() => setI(n)} onClick={() => pick(n)} className={cls('w-full flex items-center justify-between px-3.5 py-2 text-left text-[13px]', n === i ? 'bg-brand-50 text-brand-900' : 'text-ink-800')}><span className="truncate">{r.label}</span><span className="text-[11px] text-ink-400 ml-3 shrink-0">{r.hint}</span></button></li>)}</ul>
      <div className="px-3.5 py-2 border-t border-line text-[11px] text-ink-500">↑ ↓ to move · Enter to open · Esc to close</div>
    </div>
  </div>
}
