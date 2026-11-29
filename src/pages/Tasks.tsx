import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { Plus, Pencil, Trash2, Check, Link2, Search, Repeat, MessageSquare, X, Sparkles, Zap, Bell, FlaskConical, Download } from 'lucide-react'
import { useStore, mutate } from '../lib/store'
import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'
import type { Task } from '../lib/metrics'
import { date, cls, dateLong } from '../lib/format'
import { addDays as addDaysLocal, dayDiff } from '../lib/metrics'
import { Card, PageHeader, Button, Badge, OriginBadge, Modal, Confirm, Field, Input, Select, Textarea, Segmented, Empty, Textarea as TA, downloadCsv } from '../components/ui'
import { routeQuery } from '../components/Shell'

type View = 'all' | 'mine' | 'overdue' | 'upcoming' | 'done'
type Layout = 'list' | 'board' | 'timeline'
const PRI = ['urgent', 'high', 'medium', 'low'] as const
const ST = ['todo', 'in_progress', 'blocked', 'done'] as const
export const stLabel: Record<string, string> = { todo: 'To do', in_progress: 'In progress', blocked: 'Blocked', done: 'Done' }

/** Shared status change with undo, recurrence and dependency checks. */
export function useTaskActions() {
  const s = useStore()
  async function setStatus(t: Task, status: Task['status'], opts: { quiet?: boolean } = {}) {
    const list = s.tasks.filter(x => x.edition_id === t.edition_id)
    const blocker = status === 'done' && t.depends_on && list.find(x => x.id === t.depends_on && x.status !== 'done')
    if (blocker) { s.toast('error', `Waiting on “${blocker.title}”. Finish that first.`); return }
    const prev = t.status
    try {
      await mutate(supabase.from('tasks').update({ status, completed_at: status === 'done' ? new Date().toISOString() : null }).eq('id', t.id).select())
      if (status === 'done' && t.recurrence === 'weekly' && t.due_date) {
        await mutate(supabase.from('tasks').insert({ edition_id: t.edition_id, campaign_id: t.campaign_id, title: t.title, description: t.description, owner_id: t.owner_id, priority: t.priority, status: 'todo', due_date: addDaysLocal(t.due_date, 7), origin: t.origin === 'ai' ? 'user' : t.origin, recurrence: 'weekly', source: t.source || '' }).select())
      }
      await s.reload(['tasks', 'activity'])
      if (!opts.quiet) s.toast('success', status === 'done' ? `Done: ${t.title}${t.recurrence === 'weekly' ? '. Next week’s copy was created.' : ''}` : `${t.title} → ${stLabel[status]}`, {
        label: 'Undo', run: async () => { await mutate(supabase.from('tasks').update({ status: prev, completed_at: null }).eq('id', t.id).select()); await s.reload(['tasks', 'activity']) } })
    } catch (e: any) { s.toast('error', e.message) }
  }
  return { setStatus }
}

/** "Arjun: review paid guardrail by Mon, high" → owner, title, due date, priority. */
export function parseQuickAdd(text: string, owners: { id: string; name: string }[], asOf: string) {
  let t = text.trim(); let owner_id: string | null = null; let priority: Task['priority'] = 'medium'; let due: string | null = null
  const m = t.match(/^([A-Za-z]+)\s*:\s*/)
  if (m) { const o = owners.find(o => o.name.toLowerCase().startsWith(m[1].toLowerCase())); if (o) { owner_id = o.id; t = t.slice(m[0].length) } }
  const pr = t.match(/[,\s]+(urgent|high|medium|low)\s*$/i); if (pr) { priority = pr[1].toLowerCase() as Task['priority']; t = t.slice(0, pr.index) }
  const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  const by = t.match(/\s+(?:by|on|due)\s+(today|tomorrow|next week|mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*$/i)
  if (by) {
    const w = by[1].toLowerCase(); const dow = new Date(asOf + 'T00:00:00Z').getUTCDay()
    due = w === 'today' ? asOf : w === 'tomorrow' ? addDaysLocal(asOf, 1) : w === 'next week' ? addDaysLocal(asOf, 7) : addDaysLocal(asOf, ((days.indexOf(w.slice(0, 3)) - dow + 7) % 7) || 7)
    t = t.slice(0, by.index)
  }
  return { title: t.replace(/[,\s]+$/, ''), owner_id, priority, due_date: due || addDaysLocal(asOf, 7) }
}

export default function Tasks() {
  const s = useStore()
  const { persona, can } = useSession()
  const me = persona?.ownerId || null
  const [view, setView] = useState<View>(persona?.role === 'coordinator' ? 'mine' : 'all')
  const [layout, setLayout] = useState<Layout>('list')
  const [q, setQ] = useState('')
  const [camp, setCamp] = useState('')
  const [edit, setEdit] = useState<Task | 'new' | null>(() => routeQuery().get('new') ? 'new' : null)
  const [del, setDel] = useState<Task | null>(null)
  const [open, setOpen] = useState<string | null>(() => routeQuery().get('task'))
  const [quick, setQuick] = useState('')
  const { setStatus } = useTaskActions()
  const today = s.asOf
  const list = s.tasks.filter(t => t.edition_id === s.editionId)
  const isMine = (t: Task) => (me && t.owner_id === me) || (persona?.role === 'ops' && !t.campaign_id)
  const counts = {
    all: list.filter(t => t.status !== 'done').length, mine: list.filter(t => isMine(t) && t.status !== 'done').length,
    overdue: list.filter(t => t.status !== 'done' && t.due_date && t.due_date < today).length,
    upcoming: list.filter(t => t.status !== 'done' && t.due_date && t.due_date >= today && t.due_date <= addDaysLocal(today, 7)).length, done: list.filter(t => t.status === 'done').length
  }
  const rows = useMemo(() => list.filter(t => {
    if (q && !(t.title + ' ' + (t.description || '')).toLowerCase().includes(q.toLowerCase())) return false
    if (camp && t.campaign_id !== camp) return false
    if (view === 'done') return t.status === 'done'
    if (layout !== 'board' && t.status === 'done') return false
    if (view === 'mine') return isMine(t)
    if (view === 'overdue') return !!t.due_date && t.due_date < today && t.status !== 'done'
    if (view === 'upcoming') return !!t.due_date && t.due_date >= today && t.due_date <= addDaysLocal(today, 7)
    return true
  }).sort((a, b) => PRI.indexOf(a.priority) - PRI.indexOf(b.priority) || (a.due_date || '9').localeCompare(b.due_date || '9')), [list, view, me, q, today, camp, layout]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const h = () => { const t = routeQuery().get('task'); if (t) setOpen(t); if (routeQuery().get('new')) setEdit('new') }; window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h) }, [])

  async function quickAdd() {
    if (!quick.trim()) return
    const p = parseQuickAdd(quick, s.owners, today)
    if (!p.title) return
    try { await mutate(supabase.from('tasks').insert({ ...p, owner_id: p.owner_id || me || 'T00', edition_id: s.editionId, status: 'todo', origin: 'user' }).select()); setQuick(''); await s.reload(['tasks', 'activity']); s.toast('success', `Added “${p.title}” for ${s.ownerName(p.owner_id || me || 'T00')}, due ${date(p.due_date)}, ${p.priority}.`) }
    catch (e: any) { s.toast('error', e.message) }
  }
  async function remove() {
    if (!del) return
    try { await mutate(supabase.from('tasks').delete().eq('id', del.id).select()); await s.reload(['tasks', 'activity']); s.toast('success', `Deleted “${del.title}”.`); setDel(null); setOpen(null) } catch (e: any) { s.toast('error', e.message) }
  }
  if (!s.isLive) return <><PageHeader title="Tasks" description="Who does what, by when." /><Card><Empty title="Tasks belong to the live Mumbai 2027 edition" body="The 2025 dataset has no task records." action={<Button onClick={() => s.setEditionId('MUM27')}>Switch to Mumbai 2027</Button>} /></Card></>
  const openTask = list.find(t => t.id === open) || null
  return (
    <>
      <PageHeader title="Tasks" description="Who does what, by when. Tasks from alerts, experiments and the AI analyst show where they came from."
        actions={<><Button onClick={() => downloadCsv('tasks', rows.map(t => ({ title: t.title, owner: s.ownerName(t.owner_id), priority: t.priority, status: stLabel[t.status], due: t.due_date, campaign: s.campaigns.find(c => c.id === t.campaign_id)?.name || '' })))}><Download className="size-3.5" />Export</Button>
          {can.createTask && <Button variant="primary" onClick={() => setEdit('new')}><Plus className="size-3.5" />New task</Button>}</>} />
      {can.createTask && <div className="flex gap-2 mb-3">
        <div className="relative flex-1"><Zap className="size-3.5 absolute left-2.5 top-2.5 text-ink-400" /><Input value={quick} onChange={e => setQuick(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') quickAdd() }} className="pl-8" placeholder="Quick add: “Arjun: review paid guardrail by Mon, high” then Enter" aria-label="Quick add a task" /></div>
        <Button onClick={quickAdd} disabled={!quick.trim()}>Add</Button></div>}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Segmented value={view} onChange={setView} options={[{ value: 'all', label: 'All open', count: counts.all }, ...(me || persona?.role === 'ops' ? [{ value: 'mine' as View, label: 'Mine', count: counts.mine }] : []), { value: 'overdue', label: 'Overdue', count: counts.overdue }, { value: 'upcoming', label: 'Next 7 days', count: counts.upcoming }, { value: 'done', label: 'Done', count: counts.done }]} />
        <Select value={camp} onChange={e => setCamp(e.target.value)} className="w-48" aria-label="Campaign filter"><option value="">All campaigns</option>{s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <div className="relative w-56"><Search className="size-3.5 absolute left-2.5 top-2.5 text-ink-400" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search tasks" className="pl-8" aria-label="Search tasks" /></div>
        <div className="ml-auto"><Segmented value={layout} onChange={setLayout} options={[{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }, { value: 'timeline', label: 'Timeline' }]} /></div>
      </div>
      {layout === 'list' && <Card pad={false}>
        {rows.length === 0 ? <Empty title={view === 'overdue' ? 'Nothing overdue. Nice work.' : 'No tasks here'} body={view === 'done' ? 'Completed tasks appear here.' : 'Use quick add above, or ask the analyst to propose one.'} /> :
          <ul className="divide-y divide-line/70">{rows.map(t => <TaskRow key={t.id} t={t} list={list} today={today} onOpen={() => setOpen(t.id)} onEdit={() => setEdit(t)} onDelete={() => setDel(t)} setStatus={setStatus} />)}</ul>}
      </Card>}
      {layout === 'board' && <Board rows={rows} setStatus={setStatus} onOpen={id => setOpen(id)} today={today} />}
      {layout === 'timeline' && <Timeline rows={rows} onOpen={id => setOpen(id)} />}
      {openTask && <TaskPanel t={openTask} list={list} onClose={() => { setOpen(null); if (routeQuery().get('task')) history.replaceState(null, '', '#/tasks') }} onEdit={() => setEdit(openTask)} onDelete={() => setDel(openTask)} setStatus={setStatus} />}
      {edit && <TaskForm initial={edit === 'new' ? null : edit} onClose={() => { setEdit(null); if (routeQuery().get('new')) history.replaceState(null, '', '#/tasks') }} />}
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} title={`Delete “${del?.title}”?`} body={<>The task and its comments are removed. Tasks that depend on it lose the dependency. This can’t be undone.</>} />
    </>
  )
}

function SourceLine({ t }: { t: Task }) {
  const src = t.source || (t.origin === 'ai' ? 'ai' : '')
  if (!src) return null
  const [kind, ref] = src.split(':')
  const Icon = kind === 'alert' ? Bell : kind === 'experiment' ? FlaskConical : Sparkles
  const text = kind === 'alert' ? 'From an alert' : kind === 'experiment' ? `From experiment ${ref}` : kind === 'rule' ? `From rule ${ref}` : 'Proposed by the AI analyst'
  return <span className="inline-flex items-center gap-0.5 text-brand-700"><Icon className="size-3" />{text}</span>
}

function TaskRow({ t, list, today, onOpen, onEdit, onDelete, setStatus }: { t: Task; list: Task[]; today: string; onOpen: () => void; onEdit: () => void; onDelete: () => void; setStatus: (t: Task, s: Task['status']) => void }) {
  const s = useStore(); const { can } = useSession()
  const late = t.status !== 'done' && t.due_date && t.due_date < today
  const camp = s.campaigns.find(c => c.id === t.campaign_id)
  const dep = t.depends_on && list.find(x => x.id === t.depends_on)
  const nComments = s.comments.filter(c => c.task_id === t.id).length
  const editable = can.editTask(t)
  return <li className="flex items-start gap-3 px-4 py-3 hover:bg-ink-50/50 group">
    <button disabled={!editable} onClick={() => setStatus(t, t.status === 'done' ? 'todo' : 'done')} aria-label={t.status === 'done' ? 'Reopen task' : 'Complete task'} className={cls('mt-0.5 size-4.5 rounded border grid place-items-center shrink-0 disabled:opacity-40', t.status === 'done' ? 'bg-good-600 border-good-600 text-white' : 'border-ink-300 hover:border-brand-600')}>{t.status === 'done' && <Check className="size-3" />}</button>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-1.5"><button onClick={onOpen} className={cls('text-[13px] font-medium text-left hover:text-brand-700', t.status === 'done' ? 'line-through text-ink-400' : 'text-ink-900')}>{t.title}</button>
        <Badge tone={t.priority === 'urgent' ? 'bad' : t.priority === 'high' ? 'watch' : 'neutral'}>{t.priority}</Badge>{t.origin === 'ai' && <OriginBadge origin="ai" />}{t.recurrence === 'weekly' && <Badge><Repeat className="size-3" />weekly</Badge>}</div>
      {t.status === 'blocked' && t.blocked_reason && <p className="text-xs text-bad-700 mt-0.5">Blocked: {t.blocked_reason}</p>}
      {t.description && <p className="text-xs text-ink-500 mt-0.5 line-clamp-2">{t.description}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-ink-500">
        <span>{s.ownerName(t.owner_id)}</span>{camp && <a href={`#/campaigns/${camp.id}`} className="hover:text-brand-700">{camp.name}</a>}
        {dep && <span className={cls('inline-flex items-center gap-0.5', dep.status !== 'done' && 'text-watch-700')}><Link2 className="size-3" />after “{dep.title}”</span>}
        <SourceLine t={t} />
        {nComments > 0 && <button onClick={onOpen} className="inline-flex items-center gap-0.5 hover:text-brand-700"><MessageSquare className="size-3" />{nComments}</button>}
        <span className={cls('tnum', late && 'text-bad-700 font-medium')}>{late ? `Overdue · was due ${date(t.due_date)}` : `Due ${date(t.due_date)}`}</span></div>
    </div>
    <Select disabled={!editable} value={t.status} onChange={e => setStatus(t, e.target.value as Task['status'])} className="h-7 text-xs w-32 shrink-0" aria-label="Task status">{ST.map(x => <option key={x} value={x}>{stLabel[x]}</option>)}</Select>
    {editable && <span className="flex gap-1 opacity-60 group-hover:opacity-100 shrink-0">
      <button onClick={onEdit} aria-label={`Edit ${t.title}`} className="p-1 rounded hover:bg-ink-100"><Pencil className="size-3.5" /></button>
      <button onClick={onDelete} aria-label={`Delete ${t.title}`} className="p-1 rounded hover:bg-bad-50 text-bad-700"><Trash2 className="size-3.5" /></button></span>}
  </li>
}

function Board({ rows, setStatus, onOpen, today }: { rows: Task[]; setStatus: (t: Task, s: Task['status']) => void; onOpen: (id: string) => void; today: string }) {
  const s = useStore(); const { can } = useSession()
  const [over, setOver] = useState<string | null>(null)
  const drop = (st: Task['status']) => (e: DragEvent) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/plain'); const t = rows.find(x => x.id === id); if (t && t.status !== st && can.editTask(t)) setStatus(t, st) }
  return <div className="grid gap-3 md:grid-cols-4">{ST.map(st => { const col = rows.filter(t => t.status === st)
    return <div key={st} onDragOver={e => { e.preventDefault(); setOver(st) }} onDragLeave={() => setOver(null)} onDrop={drop(st)} className={cls('rounded-lg border bg-ink-50/60 p-2 min-h-40 transition-colors', over === st ? 'border-brand-400 bg-brand-50/50' : 'border-line')}>
      <div className="flex items-center justify-between px-1.5 py-1 mb-1"><span className="text-[12px] font-semibold text-ink-700">{stLabel[st]}</span><span className="text-[11px] text-ink-500 tnum">{col.length}</span></div>
      <div className="space-y-2">{col.map(t => { const late = t.status !== 'done' && t.due_date && t.due_date < today
        return <div key={t.id} draggable={can.editTask(t)} onDragStart={e => e.dataTransfer.setData('text/plain', t.id)} onClick={() => onOpen(t.id)} className="rounded-md border border-line bg-white p-2.5 cursor-pointer hover:shadow-sm">
          <div className="text-[12px] font-medium text-ink-900 leading-snug">{t.title}</div>
          <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-ink-500"><Badge tone={t.priority === 'urgent' ? 'bad' : t.priority === 'high' ? 'watch' : 'neutral'}>{t.priority}</Badge><span className="truncate">{s.ownerName(t.owner_id).split(' ')[0]}</span><span className={cls('ml-auto tnum', late && 'text-bad-700 font-medium')}>{date(t.due_date)}</span></div>
        </div> })}{col.length === 0 && <p className="text-[11px] text-ink-400 text-center py-4">Drag tasks here</p>}</div>
    </div> })}</div>
}

function Timeline({ rows, onOpen }: { rows: Task[]; onOpen: (id: string) => void }) {
  const s = useStore()
  const ed = s.edition!
  const start = s.asOf < ed.campaign_start ? ed.campaign_start : addDaysLocal(s.asOf, -14), end = ed.event_end
  const span = Math.max(1, dayDiff(start, end))
  const x = (d: string) => `${Math.max(0, Math.min(100, (dayDiff(start, d) / span) * 100))}%`
  const dated = rows.filter(t => t.due_date).sort((a, b) => a.due_date!.localeCompare(b.due_date!))
  const weeks = Array.from({ length: Math.floor(span / 7) + 1 }, (_, i) => addDaysLocal(start, i * 7))
  return <Card title="Timeline to the event" subtitle={`${dayDiff(s.asOf, ed.event_start)} days until CampusFest opens on ${dateLong(ed.event_start)}. Lines join a task to the one it waits on.`}>
    <div className="relative overflow-x-auto scrollbar-thin"><div className="min-w-[760px] relative">
      <div className="relative h-6 ml-56 border-b border-line">{weeks.map(w => <span key={w} className="absolute text-[10px] text-ink-400 -translate-x-1/2" style={{ left: x(w) }}>{date(w)}</span>)}</div>
      <div className="relative">
        <div className="absolute top-0 bottom-0 ml-56 left-0 right-0 pointer-events-none"><div className="absolute top-0 bottom-0 w-px bg-brand-600" style={{ left: x(s.asOf) }} /><div className="absolute top-0 bottom-0 w-px bg-bad-600 border-dashed" style={{ left: x(ed.event_start) }} /></div>
        {dated.map(t => { const dep = t.depends_on && dated.find(d => d.id === t.depends_on); const late = t.status !== 'done' && t.due_date! < s.asOf
          return <div key={t.id} className="flex items-center h-8 border-b border-line/50 hover:bg-ink-50/60 cursor-pointer" onClick={() => onOpen(t.id)}>
            <div className="w-56 shrink-0 pr-3 truncate text-[12px] text-ink-800">{t.title}</div>
            <div className="relative flex-1 h-full">
              {dep && <div className="absolute top-1/2 h-px bg-watch-500" style={{ left: x(dep.due_date!), width: `calc(${x(t.due_date!)} - ${x(dep.due_date!)})` }} />}
              <span title={`${t.title} · due ${dateLong(t.due_date)}`} className={cls('absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-3 rotate-45 border', t.status === 'done' ? 'bg-good-600 border-good-600' : late ? 'bg-bad-600 border-bad-600' : t.priority === 'urgent' ? 'bg-watch-500 border-watch-500' : 'bg-white border-ink-500')} style={{ left: x(t.due_date!) }} />
            </div></div> })}
      </div>
      <div className="flex gap-4 mt-2 ml-56 text-[11px] text-ink-500"><span className="inline-flex items-center gap-1"><span className="w-3 h-px bg-brand-600" />Today</span><span className="inline-flex items-center gap-1"><span className="w-3 h-px bg-bad-600" />Event opens</span><span className="inline-flex items-center gap-1"><span className="size-2 rotate-45 bg-bad-600" />Overdue</span><span className="inline-flex items-center gap-1"><span className="size-2 rotate-45 bg-good-600" />Done</span></div>
    </div></div>
  </Card>
}

function TaskPanel({ t, list, onClose, onEdit, onDelete, setStatus }: { t: Task; list: Task[]; onClose: () => void; onEdit: () => void; onDelete: () => void; setStatus: (t: Task, s: Task['status']) => void }) {
  const s = useStore(); const { persona, can } = useSession()
  const [body, setBody] = useState('')
  const [reason, setReason] = useState(t.blocked_reason || '')
  const comments = s.comments.filter(c => c.task_id === t.id)
  const camp = s.campaigns.find(c => c.id === t.campaign_id)
  const dep = t.depends_on && list.find(x => x.id === t.depends_on)
  const waiting = list.filter(x => x.depends_on === t.id)
  const editable = can.editTask(t)
  async function post() {
    if (!body.trim()) return
    try { await mutate(supabase.from('task_comments').insert({ task_id: t.id, edition_id: t.edition_id, author: persona?.name || 'Someone', body: body.trim() }).select()); setBody(''); await s.reload(['comments']) } catch (e: any) { s.toast('error', e.message) }
  }
  async function saveReason() {
    try { await mutate(supabase.from('tasks').update({ blocked_reason: reason, status: 'blocked' }).eq('id', t.id).select()); await s.reload(['tasks']); s.toast('success', `Marked blocked. ${s.ownerName(t.owner_id)} and the head will see why.`) } catch (e: any) { s.toast('error', e.message) }
  }
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return <div className="fixed inset-0 z-50 flex justify-end bg-ink-900/20" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <aside role="dialog" aria-label={t.title} className="w-full max-w-md h-full bg-white shadow-2xl border-l border-line flex flex-col">
      <div className="flex items-start gap-2 px-5 py-4 border-b border-line"><div className="min-w-0 flex-1"><div className="text-[11px] text-ink-500 mb-0.5">Task</div><h2 className="text-[15px] font-semibold text-ink-900 leading-snug">{t.title}</h2></div><button onClick={onClose} aria-label="Close" className="text-ink-400 hover:text-ink-700"><X className="size-4" /></button></div>
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-[13px]">
        <div className="grid grid-cols-2 gap-3">
          <div><div className="text-[11px] text-ink-500">Owner</div>{s.ownerName(t.owner_id)}</div>
          <div><div className="text-[11px] text-ink-500">Due</div><span className={cls(t.status !== 'done' && t.due_date && t.due_date < s.asOf && 'text-bad-700 font-medium')}>{dateLong(t.due_date)}</span></div>
          <div><div className="text-[11px] text-ink-500">Priority</div>{t.priority}</div>
          <div><div className="text-[11px] text-ink-500">Status</div><Select disabled={!editable} value={t.status} onChange={e => setStatus(t, e.target.value as Task['status'])} className="h-7 text-xs mt-0.5">{ST.map(x => <option key={x} value={x}>{stLabel[x]}</option>)}</Select></div>
          {camp && <div className="col-span-2"><div className="text-[11px] text-ink-500">Campaign</div><a className="text-brand-700 hover:underline" href={`#/campaigns/${camp.id}`}>{camp.name}</a></div>}
        </div>
        {(t.source || t.origin === 'ai') && <div className="text-[12px]"><SourceLine t={t} /></div>}
        {t.description && <p className="text-ink-700 whitespace-pre-wrap">{t.description}</p>}
        {dep && <p className="text-[12px] text-ink-600"><Link2 className="size-3 inline" /> Waits on “{dep.title}” ({stLabel[dep.status].toLowerCase()})</p>}
        {waiting.length > 0 && <p className="text-[12px] text-ink-600">{waiting.length} task{waiting.length > 1 ? 's wait' : ' waits'} on this: {waiting.map(w => `“${w.title}”`).join(', ')}</p>}
        {editable && t.status !== 'done' && <div className="rounded-md border border-line p-3"><div className="text-[12px] font-medium text-ink-800 mb-1.5">Blocked? Say by what</div>
          <div className="flex gap-2"><Input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. waiting for WhatsApp template approval" aria-label="Blocked reason" /><Button size="sm" onClick={saveReason} disabled={!reason.trim()}>Mark blocked</Button></div></div>}
        <div><div className="text-[12px] font-semibold text-ink-800 mb-2">Comments ({comments.length})</div>
          <ul className="space-y-2.5">{comments.map(c => <li key={c.id} className="rounded-md bg-ink-50 px-3 py-2"><div className="text-[11px] text-ink-500"><span className="font-medium text-ink-800">{c.author}</span> · {new Date(c.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div><p className="text-[13px] text-ink-800 mt-0.5 whitespace-pre-wrap">{c.body}</p></li>)}
            {comments.length === 0 && <li className="text-[12px] text-ink-500">No comments yet. Keep the discussion here instead of WhatsApp.</li>}</ul>
          {persona?.role !== 'viewer' && s.isLive && <div className="mt-2"><TA rows={2} value={body} onChange={e => setBody(e.target.value)} placeholder="Write a comment. Mention someone with @Name." aria-label="New comment" onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) post() }} /><div className="flex justify-end mt-1.5"><Button size="sm" variant="primary" onClick={post} disabled={!body.trim()}>Comment</Button></div></div>}
        </div>
      </div>
      {editable && <div className="flex gap-2 px-5 py-3 border-t border-line"><Button onClick={onEdit}><Pencil className="size-3.5" />Edit</Button><Button variant="danger" onClick={onDelete}><Trash2 className="size-3.5" />Delete</Button>
        <Button className="ml-auto" variant="primary" onClick={() => setStatus(t, t.status === 'done' ? 'todo' : 'done')}>{t.status === 'done' ? 'Reopen' : 'Mark done'}</Button></div>}
    </aside>
  </div>
}

export type TaskPrefill = Partial<Pick<Task, 'title' | 'description' | 'owner_id' | 'priority' | 'campaign_id' | 'source' | 'due_date'>>
export function TaskForm({ initial, defaultCampaign, prefill, onClose, onSaved }: { initial: Task | null; defaultCampaign?: string; prefill?: TaskPrefill; onClose: () => void; onSaved?: () => void }) {
  const s = useStore(); const { persona } = useSession()
  const [f, setF] = useState({ title: initial?.title || prefill?.title || '', description: initial?.description || prefill?.description || '', owner_id: initial?.owner_id || prefill?.owner_id || persona?.ownerId || 'T00', priority: initial?.priority || prefill?.priority || 'medium', status: initial?.status || 'todo',
    due_date: initial?.due_date || prefill?.due_date || addDaysLocal(s.asOf, 7), campaign_id: initial?.campaign_id || prefill?.campaign_id || defaultCampaign || '', depends_on: initial?.depends_on || '', notes: initial?.notes || '', recurrence: initial?.recurrence || 'none' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  const others = s.tasks.filter(t => t.edition_id === s.editionId && t.id !== initial?.id && t.status !== 'done')
  async function save() {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = 'Give the task a title.'
    if (f.depends_on && wouldCycle(s.tasks, initial?.id, f.depends_on)) e.depends_on = 'That would make the two tasks wait on each other.'
    if (f.due_date && s.edition && f.due_date > s.edition.event_end) e.due_date = 'Due date is after the festival ends.'
    setErr(e); if (Object.keys(e).length) return
    setBusy(true)
    const row = { title: f.title.trim(), description: f.description, owner_id: f.owner_id || null, priority: f.priority, status: f.status, due_date: f.due_date || null, campaign_id: f.campaign_id || null, depends_on: f.depends_on || null, notes: f.notes, recurrence: f.recurrence, completed_at: f.status === 'done' ? (initial?.completed_at || new Date().toISOString()) : null }
    try {
      if (initial) await mutate(supabase.from('tasks').update(row).eq('id', initial.id).select())
      else await mutate(supabase.from('tasks').insert({ ...row, edition_id: s.editionId, origin: prefill?.source === 'ai' ? 'ai' : 'user', source: prefill?.source || '' }).select())
      onSaved?.()
      await s.reload(['tasks', 'activity']); s.toast('success', initial ? `Saved “${row.title}”.` : `Created “${row.title}” for ${s.ownerName(row.owner_id)}.`); onClose()
    } catch (er: any) { s.toast('error', er.message) } finally { setBusy(false) }
  }
  return <Modal open onClose={onClose} title={initial ? `Edit “${initial.title}”` : 'New task'} wide footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>{initial ? 'Save task' : 'Create task'}</Button></>}>
    <form onSubmit={e => { e.preventDefault(); save() }} className="grid grid-cols-2 gap-3">
      <Field label="Title" error={err.title} className="col-span-2"><Input value={f.title} onChange={set('title')} placeholder="What needs to happen" autoFocus /></Field>
      <Field label="Description" className="col-span-2"><Textarea value={f.description} onChange={set('description')} rows={3} /></Field>
      <Field label="Owner"><Select value={f.owner_id} onChange={set('owner_id')}>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
      <Field label="Due date" error={err.due_date}><Input type="date" value={f.due_date} onChange={set('due_date')} /></Field>
      <Field label="Priority"><Select value={f.priority} onChange={set('priority')}>{PRI.map(p => <option key={p}>{p}</option>)}</Select></Field>
      <Field label="Status"><Select value={f.status} onChange={set('status')}>{ST.map(x => <option key={x} value={x}>{stLabel[x]}</option>)}</Select></Field>
      <Field label="Campaign"><Select value={f.campaign_id} onChange={set('campaign_id')}><option value="">None</option>{s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      <Field label="Waits on" error={err.depends_on}><Select value={f.depends_on} onChange={set('depends_on')}><option value="">Nothing</option>{others.map(t => <option key={t.id} value={t.id}>{t.title.slice(0, 60)}</option>)}</Select></Field>
      <Field label="Repeats" hint="A weekly task creates next week’s copy when you finish it."><Select value={f.recurrence} onChange={set('recurrence')}><option value="none">Does not repeat</option><option value="weekly">Every week</option></Select></Field>
      <Field label="Notes"><Input value={f.notes} onChange={set('notes')} /></Field>
      <button type="submit" className="hidden" />
    </form>
  </Modal>
}

function wouldCycle(tasks: Task[], selfId: string | undefined, dep: string) {
  if (!selfId) return false
  let cur: string | null = dep; const seen = new Set<string>()
  while (cur) { if (cur === selfId) return true; if (seen.has(cur)) return false; seen.add(cur); cur = tasks.find(t => t.id === cur)?.depends_on || null }
  return false
}

