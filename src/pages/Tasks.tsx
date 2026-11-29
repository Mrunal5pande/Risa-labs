import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Check, Link2, Search } from 'lucide-react'
import { useStore, mutate } from '../lib/store'
import { supabase } from '../lib/supabase'
import type { Task } from '../lib/metrics'
import { date, cls } from '../lib/format'
import { addDays as addDaysLocal } from '../lib/metrics'
import { Card, PageHeader, Button, Badge, OriginBadge, Modal, Confirm, Field, Input, Select, Textarea, Segmented, Empty } from '../components/ui'

type View = 'all' | 'mine' | 'overdue' | 'upcoming' | 'done'
const PRI = ['urgent', 'high', 'medium', 'low'] as const
const ST = ['todo', 'in_progress', 'blocked', 'done'] as const
const stLabel: Record<string, string> = { todo: 'To do', in_progress: 'In progress', blocked: 'Blocked', done: 'Done' }

export default function Tasks() {
  const s = useStore()
  const [view, setView] = useState<View>('all')
  const [me, setMe] = useState(() => { try { return localStorage.getItem('me') || 'T00' } catch { return 'T00' } })
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Task | 'new' | null>(null)
  const [del, setDel] = useState<Task | null>(null)
  const today = s.asOf
  const list = s.tasks.filter(t => t.edition_id === s.editionId)
  const counts = {
    all: list.filter(t => t.status !== 'done').length, mine: list.filter(t => t.owner_id === me && t.status !== 'done').length,
    overdue: list.filter(t => t.status !== 'done' && t.due_date && t.due_date < today).length,
    upcoming: list.filter(t => t.status !== 'done' && t.due_date && t.due_date >= today && t.due_date <= addDaysLocal(today, 7)).length, done: list.filter(t => t.status === 'done').length
  }
  const rows = useMemo(() => list.filter(t => {
    if (q && !(t.title + ' ' + (t.description || '')).toLowerCase().includes(q.toLowerCase())) return false
    if (view === 'done') return t.status === 'done'
    if (t.status === 'done') return false
    if (view === 'mine') return t.owner_id === me
    if (view === 'overdue') return !!t.due_date && t.due_date < today
    if (view === 'upcoming') return !!t.due_date && t.due_date >= today && t.due_date <= addDaysLocal(today, 7)
    return true
  }).sort((a, b) => PRI.indexOf(a.priority) - PRI.indexOf(b.priority) || (a.due_date || '9').localeCompare(b.due_date || '9')), [list, view, me, q, today])

  async function toggle(t: Task) {
    const done = t.status !== 'done'
    const blocker = t.depends_on && list.find(x => x.id === t.depends_on && x.status !== 'done')
    if (done && blocker) { s.toast('error', `Blocked by "${blocker.title}". Complete that first.`); return }
    try { await mutate(supabase.from('tasks').update({ status: done ? 'done' : 'todo', completed_at: done ? new Date().toISOString() : null }).eq('id', t.id).select()); await s.reload(['tasks', 'activity']); s.toast('success', done ? 'Task completed.' : 'Task reopened.') }
    catch (e: any) { s.toast('error', e.message) }
  }
  async function setStatus(t: Task, status: string) {
    try { await mutate(supabase.from('tasks').update({ status, completed_at: status === 'done' ? new Date().toISOString() : null }).eq('id', t.id).select()); await s.reload(['tasks', 'activity']) } catch (e: any) { s.toast('error', e.message) }
  }
  async function remove() {
    if (!del) return
    try { await mutate(supabase.from('tasks').delete().eq('id', del.id).select()); await s.reload(['tasks', 'activity']); s.toast('success', 'Task deleted.'); setDel(null) } catch (e: any) { s.toast('error', e.message) }
  }
  if (!s.isLive) return <><PageHeader title="Tasks" description="Execution tracking for the live edition." /><Card><Empty title="Tasks belong to the live Mumbai 2027 edition" body="The 2025 dataset has no task records." action={<Button onClick={() => s.setEditionId('MUM27')}>Switch to Mumbai 2027</Button>} /></Card></>
  return (
    <>
      <PageHeader title="Tasks" description="Turn insights into owned, dated work. Tasks created by the AI analyst are labelled AI and link back to the recommendation." actions={<Button variant="primary" onClick={() => setEdit('new')}><Plus className="size-3.5" />New task</Button>} />
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Segmented value={view} onChange={setView} options={[{ value: 'all', label: 'All open', count: counts.all }, { value: 'mine', label: 'My tasks', count: counts.mine }, { value: 'overdue', label: 'Overdue', count: counts.overdue }, { value: 'upcoming', label: 'Next 7 days', count: counts.upcoming }, { value: 'done', label: 'Completed', count: counts.done }]} />
        {view === 'mine' && <Select value={me} onChange={e => { setMe(e.target.value); try { localStorage.setItem('me', e.target.value) } catch { /* ignore */ } }} className="w-44" aria-label="I am">{s.owners.map(o => <option key={o.id} value={o.id}>I am {o.name}</option>)}</Select>}
        <div className="relative ml-auto w-64"><Search className="size-3.5 absolute left-2.5 top-2.5 text-ink-400" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search tasks" className="pl-8" aria-label="Search tasks" /></div>
      </div>
      <Card pad={false}>
        {rows.length === 0 ? <Empty title={view === 'overdue' ? 'Nothing overdue' : 'No tasks here'} body={view === 'done' ? 'Completed tasks appear here.' : 'Create a task or ask the analyst to propose one.'} /> :
          <ul className="divide-y divide-line/70">{rows.map(t => {
            const late = t.status !== 'done' && t.due_date && t.due_date < today
            const camp = s.campaigns.find(c => c.id === t.campaign_id)
            const dep = t.depends_on && list.find(x => x.id === t.depends_on)
            return <li key={t.id} className="flex items-start gap-3 px-4 py-3 hover:bg-ink-50/50 group">
              <button onClick={() => toggle(t)} aria-label={t.status === 'done' ? 'Reopen task' : 'Complete task'} className={cls('mt-0.5 size-4.5 rounded border grid place-items-center shrink-0', t.status === 'done' ? 'bg-good-600 border-good-600 text-white' : 'border-ink-300 hover:border-brand-600')}>{t.status === 'done' && <Check className="size-3" />}</button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5"><span className={cls('text-[13px] font-medium', t.status === 'done' ? 'line-through text-ink-400' : 'text-ink-900')}>{t.title}</span>
                  <Badge tone={t.priority === 'urgent' ? 'bad' : t.priority === 'high' ? 'watch' : 'neutral'}>{t.priority}</Badge>{t.origin === 'ai' && <OriginBadge origin="ai" />}{t.origin === 'user' && <OriginBadge origin="user" />}</div>
                {t.description && <p className="text-xs text-ink-500 mt-0.5 line-clamp-2">{t.description}</p>}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-ink-500">
                  <span>{s.ownerName(t.owner_id)}</span>{camp && <a href={`#/campaigns/${camp.id}`} className="hover:text-brand-700">{camp.name}</a>}
                  {dep && <span className={cls('inline-flex items-center gap-0.5', dep.status !== 'done' && 'text-watch-700')}><Link2 className="size-3" />after "{dep.title}"</span>}
                  <span className={cls('tnum', late && 'text-bad-700 font-medium')}>{late ? `Overdue · was due ${date(t.due_date)}` : `Due ${date(t.due_date)}`}</span></div>
              </div>
              <Select value={t.status} onChange={e => setStatus(t, e.target.value)} className="h-7 text-xs w-32 shrink-0" aria-label="Task status">{ST.map(x => <option key={x} value={x}>{stLabel[x]}</option>)}</Select>
              <span className="flex gap-1 opacity-60 group-hover:opacity-100 shrink-0">
                <button onClick={() => setEdit(t)} aria-label="Edit task" className="p-1 rounded hover:bg-ink-100"><Pencil className="size-3.5" /></button>
                <button onClick={() => setDel(t)} aria-label="Delete task" className="p-1 rounded hover:bg-bad-50 text-bad-700"><Trash2 className="size-3.5" /></button></span>
            </li>
          })}</ul>}
      </Card>
      {edit && <TaskForm initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} title="Delete task?" body={<>“{del?.title}” will be removed. Tasks that depend on it lose the dependency.</>} />
    </>
  )
}

export function TaskForm({ initial, defaultCampaign, onClose }: { initial: Task | null; defaultCampaign?: string; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ title: initial?.title || '', description: initial?.description || '', owner_id: initial?.owner_id || 'T00', priority: initial?.priority || 'medium', status: initial?.status || 'todo',
    due_date: initial?.due_date || addDaysLocal(s.asOf, 7), campaign_id: initial?.campaign_id || defaultCampaign || '', depends_on: initial?.depends_on || '', notes: initial?.notes || '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  const others = s.tasks.filter(t => t.edition_id === s.editionId && t.id !== initial?.id)
  async function save() {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = 'Title is required.'
    if (f.depends_on && wouldCycle(s.tasks, initial?.id, f.depends_on)) e.depends_on = 'That would create a circular dependency.'
    setErr(e); if (Object.keys(e).length) return
    setBusy(true)
    const row = { title: f.title.trim(), description: f.description, owner_id: f.owner_id || null, priority: f.priority, status: f.status, due_date: f.due_date || null, campaign_id: f.campaign_id || null, depends_on: f.depends_on || null, notes: f.notes, completed_at: f.status === 'done' ? (initial?.completed_at || new Date().toISOString()) : null }
    try {
      if (initial) await mutate(supabase.from('tasks').update(row).eq('id', initial.id).select())
      else await mutate(supabase.from('tasks').insert({ ...row, edition_id: s.editionId, origin: 'user' }).select())
      await s.reload(['tasks', 'activity']); s.toast('success', initial ? 'Task updated.' : 'Task created.'); onClose()
    } catch (er: any) { s.toast('error', er.message) } finally { setBusy(false) }
  }
  return <Modal open onClose={onClose} title={initial ? 'Edit task' : 'New task'} wide footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>{initial ? 'Save' : 'Create task'}</Button></>}>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Title" error={err.title} className="col-span-2"><Input value={f.title} onChange={set('title')} placeholder="What needs to happen" /></Field>
      <Field label="Description" className="col-span-2"><Textarea value={f.description} onChange={set('description')} rows={3} /></Field>
      <Field label="Owner"><Select value={f.owner_id} onChange={set('owner_id')}>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
      <Field label="Due date"><Input type="date" value={f.due_date} onChange={set('due_date')} /></Field>
      <Field label="Priority"><Select value={f.priority} onChange={set('priority')}>{PRI.map(p => <option key={p}>{p}</option>)}</Select></Field>
      <Field label="Status"><Select value={f.status} onChange={set('status')}>{ST.map(x => <option key={x} value={x}>{stLabel[x]}</option>)}</Select></Field>
      <Field label="Linked campaign"><Select value={f.campaign_id} onChange={set('campaign_id')}><option value="">None</option>{s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      <Field label="Depends on" error={err.depends_on}><Select value={f.depends_on} onChange={set('depends_on')}><option value="">No dependency</option>{others.map(t => <option key={t.id} value={t.id}>{t.title.slice(0, 60)}</option>)}</Select></Field>
      <Field label="Notes" className="col-span-2"><Textarea value={f.notes} onChange={set('notes')} rows={2} /></Field>
    </div>
  </Modal>
}

function wouldCycle(tasks: Task[], selfId: string | undefined, dep: string) {
  if (!selfId) return false
  let cur: string | null = dep; const seen = new Set<string>()
  while (cur) { if (cur === selfId) return true; if (seen.has(cur)) return false; seen.add(cur); cur = tasks.find(t => t.id === cur)?.depends_on || null }
  return false
}
