import { AmbassadorPayoutCard } from '../components/GrowthLevers'
import { useMemo, useState } from 'react'
import { Plus, Search, Pencil, Trash2, ArrowLeft, Lock, ClipboardPlus } from 'lucide-react'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts'
import { useStore, mutate } from '../lib/store'
import { supabase } from '../lib/supabase'
import { useSnap, DEF } from '../lib/useSnap'
import { series, type Campaign } from '../lib/metrics'
import { inr, num, pct, date, channelLabel, CHANNEL_LABEL, cls, dateLong } from '../lib/format'
import { Card, PageHeader, Button, Badge, OriginBadge, Modal, Confirm, Field, Input, Select, Textarea, Th, Td, Empty, Tip, Progress } from '../components/ui'
import { HealthBadge } from '../components/charts'
import { go } from '../components/Shell'
import { ChartTip } from './Overview'
import { TaskForm } from './Tasks'

const STATUSES = ['planned', 'active', 'paused', 'completed', 'stopped'] as const
const statusTone = (s: string) => s === 'active' ? 'good' : s === 'paused' ? 'watch' : s === 'stopped' ? 'bad' : 'neutral'

export default function Campaigns({ id }: { id?: string }) {
  return id ? <CampaignDetail id={id} /> : <CampaignList />
}

function CampaignList() {
  const s = useStore()
  const snap = useSnap()
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [owner, setOwner] = useState('')
  const [sort, setSort] = useState<{ k: string; dir: 'asc' | 'desc' }>({ k: 'name', dir: 'asc' })
  const [edit, setEdit] = useState<Campaign | 'new' | null>(null)
  const [del, setDel] = useState<Campaign | null>(null)
  const [busy, setBusy] = useState(false)
  const rows = useMemo(() => {
    const ms = snap?.campaigns || []
    const f = ms.filter(m => (!q || (m.campaign.name + ' ' + m.campaign.channel + ' ' + (m.campaign.segment || '')).toLowerCase().includes(q.toLowerCase()))
      && (!st || m.campaign.status === st) && (!owner || m.campaign.owner_id === owner))
    const v = (m: typeof ms[number]): any => ({ name: m.campaign.name, status: m.campaign.status, owner: s.ownerName(m.campaign.owner_id), budget: m.campaign.budget_inr ?? -1, spend: m.totals.spend_inr, regs: m.totals.new_regs, target: m.campaign.target_attendees ?? -1, proj: m.projectedAttendees, cpa: m.costPerProjectedAttendee ?? 1e9 })[sort.k]
    return [...f].sort((a, b) => { const x = v(a), y = v(b); const c = typeof x === 'string' ? x.localeCompare(y) : x - y; return sort.dir === 'asc' ? c : -c })
  }, [snap, q, st, owner, sort, s])
  const th = (k: string, l: string, right = true) => <Th className={right ? 'text-right' : ''} onClick={() => setSort(p => ({ k, dir: p.k === k && p.dir === 'asc' ? 'desc' : 'asc' }))} sorted={sort.k === k ? sort.dir : null}>{l}</Th>

  async function setStatus(c: Campaign, status: string) {
    try { await mutate(supabase.from('campaigns').update({ status }).eq('id', c.id).select()); await s.reload(['campaigns', 'activity']); s.toast('success', `${c.name} is now ${status}.`) }
    catch (e: any) { s.toast('error', e.message) }
  }
  async function remove() {
    if (!del) return; setBusy(true)
    try { await mutate(supabase.from('campaigns').delete().eq('id', del.id).select()); await s.reload(['campaigns', 'facts', 'tasks', 'experiments', 'activity']); s.toast('success', `Deleted ${del.name}.`); setDel(null) }
    catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  return (
    <>
      <PageHeader title="Campaigns" description={s.isLive ? 'Create, edit and track every initiative. Budgets, targets and statuses feed the overview and analytics as soon as you save.' : 'CampusFest 2025 campaigns are historical source records and cannot be edited. Switch to Mumbai 2027 to manage campaigns.'}
        actions={s.isLive && <Button variant="primary" onClick={() => setEdit('new')}><Plus className="size-3.5" />New campaign</Button>} />
      <div className="flex flex-wrap gap-2 mb-3">
        <div className="relative flex-1 min-w-52 max-w-sm"><Search className="size-3.5 absolute left-2.5 top-2.5 text-ink-400" /><Input placeholder="Search name, channel, segment" value={q} onChange={e => setQ(e.target.value)} className="pl-8" aria-label="Search campaigns" /></div>
        <Select value={st} onChange={e => setSt(e.target.value)} className="w-36" aria-label="Status filter"><option value="">All statuses</option>{STATUSES.map(x => <option key={x}>{x}</option>)}</Select>
        <Select value={owner} onChange={e => setOwner(e.target.value)} className="w-44" aria-label="Owner filter"><option value="">All owners</option>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
      </div>
      <Card pad={false}>
        {rows.length === 0 ? <Empty title="No campaigns match" body="Change the search or filters." /> :
          <div className="overflow-x-auto scrollbar-thin"><table className="w-full">
            <thead><tr>{th('name', 'Campaign', false)}{th('status', 'Status', false)}{th('owner', 'Owner', false)}{th('budget', 'Budget')}{th('spend', 'Spent')}{th('regs', 'Registrations')}{th('target', 'Target attendees')}{th('proj', snap?.phase === 'post-event' ? 'Attended' : 'Projected')}{th('cpa', 'Cost / attendee')}<Th>Health</Th><Th></Th></tr></thead>
            <tbody>{rows.map(m => { const c = m.campaign; const ro = !s.isLive; return <tr key={c.id} className="hover:bg-ink-50/60 group">
              <Td><a href={`#/campaigns/${c.id}`} className="font-medium text-ink-900 hover:text-brand-700">{c.name}</a>
                <div className="flex items-center gap-1.5 mt-0.5"><span className="text-[11px] text-ink-500">{channelLabel(c.channel)}</span>{c.bet_id && <Badge tone="brand">{c.bet_id}</Badge>}<OriginBadge origin={c.origin} /></div></Td>
              <Td>{ro || c.is_system ? <Badge tone={statusTone(c.status) as any}>{c.status}</Badge> :
                <Select value={c.status} onChange={e => setStatus(c, e.target.value)} className="h-7 text-xs w-28" aria-label={`Status of ${c.name}`}>{STATUSES.map(x => <option key={x}>{x}</option>)}</Select>}</Td>
              <Td className="text-ink-600">{s.ownerName(c.owner_id)}</Td>
              <Td className="text-right tnum">{c.budget_inr === null ? <Tip text="The 2025 source data has no per-campaign budget, only an edition-level budget."><span className="text-ink-400 cursor-help">not in source</span></Tip> : inr(c.budget_inr)}</Td>
              <Td className="text-right tnum">{inr(m.totals.spend_inr)}{m.budgetUsed !== null && <div className="w-16 ml-auto mt-1"><Progress value={m.budgetUsed} tone={m.budgetUsed > 1 ? 'bad' : 'brand'} /></div>}</Td>
              <Td className="text-right tnum">{num(m.totals.new_regs)}</Td><Td className="text-right tnum">{num(c.target_attendees)}</Td>
              <Td className="text-right tnum">{num(m.projectedAttendees)}</Td><Td className="text-right tnum">{inr(m.costPerProjectedAttendee)}</Td><Td><HealthBadge m={m} /></Td>
              <Td className="text-right">{!ro && !c.is_system && <span className="inline-flex gap-1 opacity-60 group-hover:opacity-100">
                <button aria-label={`Edit ${c.name}`} onClick={() => setEdit(c)} className="p-1 rounded hover:bg-ink-100"><Pencil className="size-3.5" /></button>
                <button aria-label={`Delete ${c.name}`} onClick={() => setDel(c)} className="p-1 rounded hover:bg-bad-50 text-bad-700"><Trash2 className="size-3.5" /></button></span>}
                {ro && <Lock className="size-3.5 text-ink-300 inline" aria-label="Read-only" />}</Td></tr> })}</tbody>
          </table></div>}
      </Card>
      {edit && <CampaignForm initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} title={`Delete ${del?.name}?`}
        body={<>This removes the campaign and its {s.facts.filter(f => f.campaign_id === del?.id).length} daily result rows. Linked tasks stay but lose their campaign link. Dashboards recalculate immediately. Use <strong>Reset demo</strong> on the Data page to restore the original simulated data.</>} />
    </>
  )
}

export function CampaignForm({ initial, onClose }: { initial: Campaign | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState(() => ({
    name: initial?.name || '', channel: initial?.channel || 'referrals', segment: initial?.segment || '', objective: initial?.objective || '', owner_id: initial?.owner_id || 'T00',
    status: initial?.status || 'planned', budget_inr: initial?.budget_inr?.toString() || '', target_people: initial?.target_people?.toString() || '', target_regs: initial?.target_regs?.toString() || '',
    target_attendees: initial?.target_attendees?.toString() || '', expected_show_rate: initial?.expected_show_rate ? String(Math.round(initial.expected_show_rate * 1000) / 10) : '',
    start_date: initial?.start_date || s.edition?.campaign_start || '', end_date: initial?.end_date || s.edition?.event_end || '', notes: initial?.notes || '', bet_id: initial?.bet_id || ''
  }))
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  function validate() {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Name is required.'
    else if (s.campaigns.some(c => c.edition_id === s.editionId && c.name.trim().toLowerCase() === f.name.trim().toLowerCase() && c.id !== initial?.id)) e.name = 'Another campaign already uses this name.'
    for (const k of ['budget_inr', 'target_people', 'target_regs', 'target_attendees'] as const) if (f[k] !== '' && (!/^\d+$/.test(f[k]))) e[k] = 'Whole number, zero or more.'
    if (f.expected_show_rate !== '' && (isNaN(+f.expected_show_rate) || +f.expected_show_rate < 0 || +f.expected_show_rate > 100)) e.expected_show_rate = 'Percentage between 0 and 100.'
    if (f.start_date && f.end_date && f.end_date < f.start_date) e.end_date = 'End date must be on or after the start date.'
    if (f.target_regs && f.target_attendees && +f.target_attendees > +f.target_regs * 1.05) e.target_attendees = 'Target attendees cannot exceed registrations (beyond walk-ins).'
    setErr(e); return Object.keys(e).length === 0
  }
  async function save() {
    if (!validate()) return; setBusy(true)
    const n = (v: string) => v === '' ? null : Number(v)
    const row = { name: f.name.trim(), channel: f.channel, segment: f.segment || null, objective: f.objective || null, owner_id: f.owner_id || null, status: f.status, budget_inr: n(f.budget_inr) ?? 0,
      target_people: n(f.target_people), target_regs: n(f.target_regs), target_attendees: n(f.target_attendees), expected_show_rate: f.expected_show_rate === '' ? null : +f.expected_show_rate / 100,
      start_date: f.start_date || null, end_date: f.end_date || null, notes: f.notes, bet_id: f.bet_id || null }
    try {
      if (initial) await mutate(supabase.from('campaigns').update(row).eq('id', initial.id).select())
      else await mutate(supabase.from('campaigns').insert({ ...row, id: 'U' + Date.now().toString(36).toUpperCase(), edition_id: s.editionId, origin: 'user' }).select())
      await s.reload(['campaigns', 'activity']); s.toast('success', initial ? 'Campaign updated. Metrics recalculated.' : 'Campaign created.'); onClose()
    } catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={initial ? `Edit ${initial.name}` : 'New campaign'} wide footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>{initial ? 'Save changes' : 'Create campaign'}</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name" error={err.name} className="col-span-2"><Input value={f.name} onChange={set('name')} placeholder="e.g. Hostel night activations" /></Field>
        <Field label="Channel"><Select value={f.channel} onChange={set('channel')}>{Object.entries(CHANNEL_LABEL).filter(([k]) => k !== 'walk_in').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Owner"><Select value={f.owner_id} onChange={set('owner_id')}>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
        <Field label="Target segment" className="col-span-2"><Input value={f.segment} onChange={set('segment')} placeholder="Who this reaches" /></Field>
        <Field label="Objective" className="col-span-2"><Input value={f.objective} onChange={set('objective')} placeholder="What success looks like" /></Field>
        <Field label="Status"><Select value={f.status} onChange={set('status')}>{STATUSES.map(x => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Budget (₹)" error={err.budget_inr}><Input inputMode="numeric" value={f.budget_inr} onChange={set('budget_inr')} placeholder="0" /></Field>
        <Field label="Target identified people" error={err.target_people}><Input inputMode="numeric" value={f.target_people} onChange={set('target_people')} /></Field>
        <Field label="Target registrations" error={err.target_regs} hint="Used for pace vs plan"><Input inputMode="numeric" value={f.target_regs} onChange={set('target_regs')} /></Field>
        <Field label="Target attendees" error={err.target_attendees}><Input inputMode="numeric" value={f.target_attendees} onChange={set('target_attendees')} /></Field>
        <Field label="Planned show rate (%)" error={err.expected_show_rate} hint="Attended ÷ registered. Default 70% if empty."><Input inputMode="decimal" value={f.expected_show_rate} onChange={set('expected_show_rate')} /></Field>
        <Field label="Start date"><Input type="date" value={f.start_date} onChange={set('start_date')} /></Field>
        <Field label="End date" error={err.end_date}><Input type="date" value={f.end_date} onChange={set('end_date')} /></Field>
        <Field label="Notes" className="col-span-2"><Textarea value={f.notes} onChange={set('notes')} /></Field>
      </div>
    </Modal>
  )
}

function CampaignDetail({ id }: { id: string }) {
  const s = useStore()
  const snap = useSnap()
  const [edit, setEdit] = useState(false)
  const [log, setLog] = useState(false)
  const [newTask, setNewTask] = useState(false)
  const [notes, setNotes] = useState<string | null>(null)
  const m = snap?.campaigns.find(x => x.campaign.id === id)
  const c = s.campaigns.find(x => x.id === id)
  const daily = useMemo(() => c && s.edition ? series(s.facts, s.edition, new Set([id]), s.asOf, 'week') : [], [c, s.facts, s.edition, s.asOf, id])
  if (!c) return <Card><Empty title="Campaign not found" body="It may have been deleted, or it belongs to the other edition." action={<Button onClick={() => go('campaigns')}>Back to campaigns</Button>} /></Card>
  if (c.edition_id !== s.editionId) return <Card><Empty title={`${c.name} belongs to the other edition`} action={<Button onClick={() => s.setEditionId(c.edition_id)}>Switch edition</Button>} /></Card>
  const tasks = s.tasks.filter(t => t.campaign_id === id)
  const exps = s.experiments.filter(e => e.campaign_id === id)
  const hist = s.activity.filter(a => a.entity === 'campaigns' && a.entity_id === id).slice(0, 8)
  const ro = !s.isLive
  async function saveNotes() {
    try { await mutate(supabase.from('campaigns').update({ notes }).eq('id', id).select()); await s.reload(['campaigns', 'activity']); s.toast('success', 'Notes saved.'); setNotes(null) } catch (e: any) { s.toast('error', e.message) }
  }
  const kpi = (label: string, value: string, sub?: string, tip?: string) => <div className="bg-white border border-line rounded-lg px-4 py-3"><div className="text-xs text-ink-500 inline-flex items-center gap-1">{label}{tip && <Tip text={tip} />}</div><div className="text-lg font-semibold tnum mt-0.5">{value}</div>{sub && <div className="text-[11px] text-ink-500 tnum">{sub}</div>}</div>
  return (
    <>
      <a href="#/campaigns" className="inline-flex items-center gap-1 text-xs text-ink-500 hover:text-ink-800 mb-3"><ArrowLeft className="size-3.5" />Campaigns</a>
      <PageHeader title={c.name} description={<span className="inline-flex flex-wrap items-center gap-2">{channelLabel(c.channel)} · owner {s.ownerName(c.owner_id)} · {dateLong(c.start_date)} – {dateLong(c.end_date)} <Badge tone={statusTone(c.status) as any}>{c.status}</Badge><OriginBadge origin={c.origin} />{c.bet_id && <Badge tone="brand">Bet {c.bet_id}</Badge>}</span>}
        actions={!ro && !c.is_system && <><Button onClick={() => setLog(true)}><ClipboardPlus className="size-3.5" />Log results</Button><Button onClick={() => setEdit(true)}><Pencil className="size-3.5" />Edit</Button></>} />
      {m && <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6 mb-4">
        {kpi('Spend', inr(m.totals.spend_inr), c.budget_inr ? `${pct(m.budgetUsed)} of ${inr(c.budget_inr)}` : 'no budget in source', DEF.budgetUsed)}
        {kpi('Identified people', num(m.totals.new_people), c.target_people ? `target ${num(c.target_people)}` : undefined)}
        {kpi('Registrations', num(m.totals.new_regs), m.paceVsPlan !== null ? `${pct(m.paceVsPlan)} of plan-to-date` : `${pct(m.regRate)} of identified`, DEF.pace)}
        {c.channel === 'lifecycle' ? kpi('Edition confirmation 7d', pct(snap?.confirmation7d), `prior 7 days ${pct(snap?.confirmationPrev7d)} · baseline 95.8%`, DEF.confirmation7d) : kpi('Confirmation 7d', pct(m.confirmation7d), `to date ${pct(m.confirmationRate)}`, DEF.confirmation7d)}
        {kpi(snap?.phase === 'post-event' ? 'Attended' : 'Projected attendees', num(m.projectedAttendees), c.target_attendees ? `target ${num(c.target_attendees)}` : undefined, DEF.projected)}
        {kpi('Cost / attendee', inr(m.costPerProjectedAttendee), `cost / reg ${inr(m.costPerReg)}`, DEF.cpa)}
      </div>}
      <div className="grid gap-4 grid-cols-1 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Weekly registrations and spend">
          {daily.length === 0 ? <Empty title="No results logged yet" body={ro ? '' : 'Use "Log results" to add daily outcomes.'} /> :
            <div className="h-64"><ResponsiveContainer><ComposedChart data={daily} margin={{ top: 8, right: 0, left: -8 }}>
              <CartesianGrid stroke="#efeff1" vertical={false} /><XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} />
              <YAxis yAxisId="l" tickLine={false} axisLine={false} width={40} /><YAxis yAxisId="r" orientation="right" tickLine={false} axisLine={false} tickFormatter={v => inr(v, { compact: true })} width={52} />
              <Tooltip content={<ChartTip fmt={(v: number, k: string) => k === 'spend_inr' ? inr(v) : num(v)} />} cursor={{ fill: '#f7f7f8' }} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="l" dataKey="new_regs" name="Registrations" fill="#3a37b5" barSize={14} radius={[2, 2, 0, 0]} />
              <Line yAxisId="r" dataKey="spend_inr" name="Spend" stroke="#d97706" strokeWidth={1.75} dot={false} />
            </ComposedChart></ResponsiveContainer></div>}
        </Card>
        <Card title="About this campaign">
          <dl className="text-[13px] space-y-2.5">
            <div><dt className="text-xs text-ink-500">Objective</dt><dd>{c.objective || '—'}</dd></div>
            <div><dt className="text-xs text-ink-500">Target segment</dt><dd>{c.segment || '—'}</dd></div>
            <div><dt className="text-xs text-ink-500">Planned show rate</dt><dd className="tnum">{c.expected_show_rate !== null ? pct(c.expected_show_rate, 1) : 'Default 70% (assumption)'}</dd></div>
            {m && <div><dt className="text-xs text-ink-500">Health</dt><dd className="flex items-center gap-2"><HealthBadge m={m} /><span className="text-xs text-ink-500">{m.healthReason}</span></dd></div>}
          </dl>
        </Card>
      </div>
      <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-3">
        {c.channel === 'ambassadors' && m && <div className="xl:col-span-3"><AmbassadorPayoutCard projectedAttendees={m.projectedAttendees} /></div>}
        <Card title={`Tasks (${tasks.length})`} action={!ro && <Button size="sm" onClick={() => setNewTask(true)}><Plus className="size-3" />Task</Button>}>
          {tasks.length === 0 ? <p className="text-[13px] text-ink-500">No linked tasks.</p> : <ul className="divide-y divide-line/70">{tasks.map(t => <li key={t.id} className="py-1.5 flex items-center gap-2 text-[13px]">
            <span className={cls('size-1.5 rounded-full', t.status === 'done' ? 'bg-good-600' : t.status === 'blocked' ? 'bg-bad-600' : 'bg-ink-300')} />
            <span className={cls('flex-1 truncate', t.status === 'done' && 'line-through text-ink-400')}>{t.title}</span><span className="text-xs text-ink-500 tnum">{date(t.due_date)}</span>{t.origin === 'ai' && <Badge tone="brand">AI</Badge>}</li>)}</ul>}
        </Card>
        <Card title="Notes" action={notes !== null && <div className="flex gap-1"><Button size="sm" onClick={() => setNotes(null)}>Cancel</Button><Button size="sm" variant="primary" onClick={saveNotes}>Save</Button></div>}>
          {notes === null ? <div><p className="text-[13px] text-ink-700 whitespace-pre-wrap min-h-10">{c.notes || <span className="text-ink-400">No notes.</span>}</p>{!ro && <Button size="sm" variant="ghost" className="mt-2 -ml-2" onClick={() => setNotes(c.notes || '')}>Edit notes</Button>}</div>
            : <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={5} aria-label="Notes" />}
          {exps.length > 0 && <div className="mt-4 pt-3 border-t border-line"><div className="text-xs text-ink-500 mb-1">Experiments</div>{exps.map(e => <a key={e.id} href="#/experiments" className="block text-[13px] text-brand-700 hover:underline">{e.id} · {e.name}</a>)}</div>}
        </Card>
        <Card title="Change history">
          {hist.length === 0 ? <p className="text-[13px] text-ink-500">No edits yet.</p> : <ul className="space-y-2">{hist.map(h => <li key={h.id} className="text-xs"><span className="text-ink-500 tnum">{new Date(h.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span> · {h.action} {describeChange(h.detail)}</li>)}</ul>}
        </Card>
      </div>
      {edit && <CampaignForm initial={c} onClose={() => setEdit(false)} />}
      {log && <LogResults campaign={c} onClose={() => setLog(false)} />}
      {newTask && <TaskForm initial={null} defaultCampaign={id} onClose={() => setNewTask(false)} />}
    </>
  )
}

function describeChange(d: any) {
  if (!d?.before || !d?.after) return ''
  const keys = Object.keys(d.after).filter(k => !['updated_at'].includes(k) && JSON.stringify(d.before[k]) !== JSON.stringify(d.after[k]))
  return keys.map(k => `${k.replace(/_/g, ' ')}: ${d.before[k] ?? '—'} → ${d.after[k] ?? '—'}`).join('; ')
}

function LogResults({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ day: s.asOf, spend_inr: '', impressions: '', clicks: '', new_people: '', new_regs: '', confirmed: '', opt_outs: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  async function save() {
    const vals = Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'day').map(([k, v]) => [k, v === '' ? 0 : Number(v)]))
    if (Object.values(vals).some(v => !Number.isInteger(v) || v < 0)) { setErr('Use whole numbers, zero or more.'); return }
    if (vals.new_regs > vals.new_people && vals.new_people > 0) { setErr('Registrations cannot exceed identified people for the same day.'); return }
    if (vals.confirmed > vals.new_regs + 50) { setErr('Confirmations look too high for the registrations logged.'); return }
    if (!f.day || f.day < (s.edition?.campaign_start || '') ) { setErr('Pick a date inside the campaign.'); return }
    setBusy(true)
    const row = { edition_id: s.editionId, campaign_id: campaign.id, day: f.day, origin: 'user', spend_inr: vals.spend_inr, impressions: vals.impressions, clicks: vals.clicks, new_people: vals.new_people, new_regs: vals.new_regs, confirmed_d: vals.confirmed, interested_d: vals.new_regs - vals.confirmed, opt_outs: vals.opt_outs, note: 'Logged in app' }
    try { await mutate(supabase.from('funnel_daily').upsert(row, { onConflict: 'campaign_id,day,origin' }).select()); await s.reload(['facts']); s.toast('success', 'Results logged. Dashboards recalculated.'); onClose() }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <Modal open onClose={onClose} title={`Log results · ${campaign.name}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>Save results</Button></>}>
    <p className="text-xs text-ink-500 mb-3">Adds a user-entered row for one day (kept separate from simulated data; logging the same day again replaces your earlier entry).</p>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Date" className="col-span-2"><Input type="date" value={f.day} max={s.edition?.event_end} onChange={set('day')} /></Field>
      <Field label="Spend (₹)"><Input inputMode="numeric" value={f.spend_inr} onChange={set('spend_inr')} /></Field>
      <Field label="Impressions"><Input inputMode="numeric" value={f.impressions} onChange={set('impressions')} /></Field>
      <Field label="Clicks"><Input inputMode="numeric" value={f.clicks} onChange={set('clicks')} /></Field>
      <Field label="Identified people"><Input inputMode="numeric" value={f.new_people} onChange={set('new_people')} /></Field>
      <Field label="Registrations"><Input inputMode="numeric" value={f.new_regs} onChange={set('new_regs')} /></Field>
      <Field label="Of which confirmed"><Input inputMode="numeric" value={f.confirmed} onChange={set('confirmed')} /></Field>
      <Field label="Opt-outs"><Input inputMode="numeric" value={f.opt_outs} onChange={set('opt_outs')} /></Field>
    </div>
    {err && <p className="text-xs text-bad-700 mt-3">{err}</p>}
  </Modal>
}
