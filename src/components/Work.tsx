import { useMemo, useState } from 'react'
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts'
import { AlertOctagon, AlertTriangle, Info, ArrowRight, Sparkles, Check, Clock, ListPlus, StickyNote, FlaskConical, PauseCircle, RotateCcw } from 'lucide-react'
import { useStore, mutate } from '../lib/store'
import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'
import { series, planShare, addDays, dayDiff, type Alert, type Snapshot, type Campaign } from '../lib/metrics'
import { num, date, cls, inr, pct } from '../lib/format'
import { Button, Modal, Field, Input, Select, Empty, Tip, DateButton } from './ui'
import { go } from './Shell'
import { decisionList } from '../lib/decisions'
import { TaskForm, type TaskPrefill } from '../pages/Tasks'
import { ChartTip } from '../pages/Overview'

/** Alerts as work items: owner, snooze, handled, create task, ask the analyst. */
export function AlertWorkList({ alerts, limit = 4, empty = 'Nothing outside the thresholds.' }: { alerts: Alert[]; limit?: number; empty?: string }) {
  const s = useStore(); const { persona } = useSession()
  const [task, setTask] = useState<TaskPrefill | null>(null)
  const [showHandled, setShowHandled] = useState(false)
  const [all, setAll] = useState(false)
  const stateOf = (a: Alert) => s.alertStates.find(x => x.alert_key === a.id && x.edition_id === s.editionId)
  const isOpen = (a: Alert) => { const st = stateOf(a); return !st || st.status === 'open' || (st.status === 'snoozed' && (st.snooze_until || '') < s.asOf) }
  const open = alerts.filter(isOpen), closed = alerts.filter(a => !isOpen(a))
  const canAct = s.isLive && persona?.role !== 'viewer'
  async function upsert(a: Alert, patch: Record<string, any>, msg: string, undo?: Record<string, any>) {
    try {
      await mutate(supabase.from('alert_states').upsert({ edition_id: s.editionId, alert_key: a.id, updated_by: persona?.name || null, updated_at: new Date().toISOString(), ...patch }, { onConflict: 'edition_id,alert_key' }).select())
      await s.reload(['alertStates'])
      s.toast('success', msg, undo ? { label: 'Undo', run: async () => { await mutate(supabase.from('alert_states').upsert({ edition_id: s.editionId, alert_key: a.id, ...undo }, { onConflict: 'edition_id,alert_key' }).select()); await s.reload(['alertStates']) } } : undefined)
    } catch (e: any) { s.toast('error', e.message) }
  }
  const Icon = (a: Alert) => a.severity === 'critical' ? <AlertOctagon className="size-4 text-bad-600 shrink-0 mt-0.5" aria-label="Critical" /> : a.severity === 'warning' ? <AlertTriangle className="size-4 text-watch-500 shrink-0 mt-0.5" aria-label="Warning" /> : <Info className="size-4 text-sky-600 shrink-0 mt-0.5" aria-label="Good news" />
  return <>
    {open.length === 0 ? <p className="text-[13px] text-ink-500 py-4 text-center">{empty}</p> :
      <ul className="space-y-3">{(all ? open : open.slice(0, limit)).map(a => { const st = stateOf(a)
        return <li key={a.id} className="flex gap-2.5">
          {Icon(a)}
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-ink-900 leading-snug">{a.title}</p>{a.detail && <p className="text-xs text-ink-500 mt-0.5 leading-snug line-clamp-2">{a.detail}</p>}
            <div className="flex flex-wrap items-center gap-x-1 gap-y-1 mt-1 text-xs">
              {!canAct && s.isLive && (st?.owner_id ? <span className="text-ink-600 mr-1">Owner: <span className="font-medium">{s.ownerName(st.owner_id)}</span></span> : <span className="text-watch-700 mr-1">No owner</span>)}
              {canAct && <><Select value={st?.owner_id || ''} onChange={e => upsert(a, { owner_id: e.target.value || null, status: 'open' }, e.target.value ? `Assigned to ${s.ownerName(e.target.value)}.` : 'Owner removed.')} className={cls("h-6.5 text-[11px] w-28", !st?.owner_id && "text-watch-700")} aria-label="Assign owner"><option value="">No owner</option>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name.split(' ')[0]}</option>)}</Select>
              <Button size="sm" variant="ghost" onClick={() => setTask({ title: a.title.length > 90 ? a.title.slice(0, 88) + '…' : a.title, description: a.detail, campaign_id: a.campaignId || null, priority: a.severity === 'critical' ? 'urgent' : 'high', source: 'alert:' + a.id, owner_id: st?.owner_id || s.campaigns.find(c => c.id === a.campaignId)?.owner_id || undefined, due_date: addDays(s.asOf, 2) })}><ListPlus className="size-3.5" />Task</Button>
              <Tip text="Snooze: hide for 2 days"><Button size="sm" variant="ghost" aria-label="Snooze 2 days" onClick={() => upsert(a, { status: 'snoozed', snooze_until: addDays(s.asOf, 2) }, 'Snoozed for 2 days.', { status: 'open', snooze_until: null })}><Clock className="size-3.5" /></Button></Tip>
              <Tip text="Mark handled"><Button size="sm" variant="ghost" aria-label="Mark handled" onClick={() => upsert(a, { status: 'handled' }, 'Marked handled.', { status: 'open' })}><Check className="size-3.5" /></Button></Tip></>}
              {a.campaignId && <a href={`#/campaigns/${a.campaignId}`} className="text-brand-700 hover:underline inline-flex items-center gap-0.5 px-1">Open <ArrowRight className="size-3" /></a>}
              <a href={`#/analyst?q=${encodeURIComponent(`Explain this alert and what to do: ${a.title}`)}`} className="text-brand-700 hover:underline inline-flex items-center gap-0.5 px-1"><Sparkles className="size-3" />Why?</a>
            </div>
          </div></li> })}</ul>}
    {open.length > limit && <button className="text-xs text-brand-700 hover:underline mt-2" onClick={() => setAll(v => !v)}>{all ? 'Show fewer' : `Show all ${open.length}`}</button>}
    {closed.length > 0 && <div className="mt-3 pt-2 border-t border-line">
      <button className="text-xs text-ink-500 hover:text-ink-800" onClick={() => setShowHandled(v => !v)}>{showHandled ? 'Hide' : 'Show'} {closed.length} handled or snoozed</button>
      {showHandled && <ul className="mt-1.5 space-y-1">{closed.map(a => { const st = stateOf(a)!; return <li key={a.id} className="flex items-center gap-2 text-xs text-ink-500"><span className="flex-1 truncate">{a.title}</span><span>{st.status === 'snoozed' ? `snoozed to ${date(st.snooze_until)}` : `handled${st.updated_by ? ' by ' + st.updated_by.split(' ')[0] : ''}`}</span>
        {canAct && <button className="text-brand-700 hover:underline inline-flex items-center gap-0.5" onClick={() => upsert(a, { status: 'open', snooze_until: null }, 'Reopened.')}><RotateCcw className="size-3" />Reopen</button>}</li> })}</ul>}
    </div>}
    {task && <TaskForm initial={null} prefill={task} onClose={() => setTask(null)} />}
  </>
}

/** Meta Business Suite style: the decisions waiting for the head, each with a one-click action. */
export function DecisionsStrip({ snap }: { snap: Snapshot }) {
  const s = useStore(); const { persona, can } = useSession()
  const { evals, hits, alsoRule, unowned, overdueUrgent, n } = decisionList(s, snap)
  if (!s.isLive || snap.phase !== 'in-flight') return null
  async function pause(c: Campaign, ruleId: string, value: number) {
    try {
      await mutate(supabase.from('campaigns').update({ status: 'paused' }).eq('id', c.id).select())
      await mutate(supabase.from('rule_log').insert({ rule_id: ruleId, edition_id: s.editionId, campaign_id: c.id, as_of: s.asOf, value, action: 'paused', actor: persona?.name || 'user' }).select())
      await s.reload(['campaigns', 'ruleLog', 'activity'])
      s.toast('success', `Paused ${c.name}.`, { label: 'Undo', run: async () => { await mutate(supabase.from('campaigns').update({ status: 'active' }).eq('id', c.id).select()); await s.reload(['campaigns', 'activity']) } })
    } catch (e: any) { s.toast('error', e.message) }
  }
  return <section className="rounded-lg border border-brand-200 bg-brand-50/40 p-4 mb-4" aria-label="Decisions waiting">
    <div className="flex items-center justify-between mb-2.5"><h2 className="text-[13px] font-semibold text-ink-900">{n === 0 ? 'No decisions waiting' : `${n} decision${n === 1 ? '' : 's'} waiting for you`}</h2><span className="text-[11px] text-ink-500">Experiments past a line, rules that fired, critical alerts with no owner, overdue urgent tasks</span></div>
    {n === 0 ? <p className="text-[13px] text-ink-600">Everything that needs a decision has one. Check back after today’s results are logged.</p> :
      <ul className="grid gap-2 md:grid-cols-2">
        {evals.map(v => <li key={v.exp.id} className="flex items-center gap-3 rounded-md bg-white border border-line px-3 py-2.5">
          <FlaskConical className={cls('size-4 shrink-0', v.verdict === 'scale' ? 'text-good-600' : 'text-bad-600')} />
          <div className="min-w-0 flex-1"><div className="text-[13px] font-medium text-ink-900 truncate">{v.exp.id} · {v.exp.name}</div><div className="text-[11px] text-ink-500">Hit its <b>{v.verdict}</b> line. {v.verdict === 'scale' ? v.exp.if_better : v.exp.if_worse}{alsoRule(v.exp.campaign_id).length > 0 && v.verdict === 'stop' && <> · Rule {alsoRule(v.exp.campaign_id).join(', ')} also says pause.</>}</div></div>
          {can.decide && <Button size="sm" variant={v.verdict === 'scale' ? 'primary' : 'danger'} onClick={() => go(`experiments?decide=${v.exp.id}&outcome=${v.verdict === 'scale' ? 'scaled' : 'stopped'}`)}>{v.verdict === 'scale' ? 'Scale' : 'Stop'}</Button>}</li>)}
        {hits.map(h => { const c = s.campaigns.find(x => x.id === h.campaignId)!; return <li key={h.rule.id + h.campaignId} className="flex items-center gap-3 rounded-md bg-white border border-line px-3 py-2.5">
          <PauseCircle className="size-4 shrink-0 text-bad-600" />
          <div className="min-w-0 flex-1"><div className="text-[13px] font-medium text-ink-900 truncate">Rule {h.rule.id}: pause {h.campaignName}</div><div className="text-[11px] text-ink-500">{h.rule.name}. Now {h.rule.metric === 'cost_per_projected_attendee' ? inr(h.value) : pct(h.value)}.</div></div>
          {can.decide && <Button size="sm" variant="danger" onClick={() => pause(c, h.rule.id, h.value)}>Pause</Button>}</li> })}
        {unowned.map(a => <li key={a.id} className="flex items-center gap-3 rounded-md bg-white border border-line px-3 py-2.5">
          <AlertOctagon className="size-4 shrink-0 text-bad-600" />
          <div className="min-w-0 flex-1"><div className="text-[13px] font-medium text-ink-900 line-clamp-2">{a.title}</div><div className="text-[11px] text-ink-500">Critical alert with no owner</div></div>
          {can.decide && <AssignInline alert={a} />}</li>)}
        {overdueUrgent.map(t => <li key={t.id} className="flex items-center gap-3 rounded-md bg-white border border-line px-3 py-2.5">
          <Clock className="size-4 shrink-0 text-bad-600" />
          <div className="min-w-0 flex-1"><div className="text-[13px] font-medium text-ink-900 truncate">{t.title}</div><div className="text-[11px] text-ink-500">Urgent, overdue since {date(t.due_date)} · {s.ownerName(t.owner_id)}</div></div>
          <Button size="sm" onClick={() => go('tasks?task=' + t.id)}>Open</Button></li>)}
      </ul>}
  </section>
}
function AssignInline({ alert }: { alert: Alert }) {
  const s = useStore(); const { persona } = useSession()
  return <Select className="h-7 text-xs w-32" value="" aria-label="Assign owner" onChange={async e => {
    try { await mutate(supabase.from('alert_states').upsert({ edition_id: s.editionId, alert_key: alert.id, owner_id: e.target.value, status: 'open', updated_by: persona?.name || null, updated_at: new Date().toISOString() }, { onConflict: 'edition_id,alert_key' }).select()); await s.reload(['alertStates']); s.toast('success', `Assigned to ${s.ownerName(e.target.value)}.`) } catch (er: any) { s.toast('error', er.message) }
  }}><option value="">Assign…</option>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
}

/** Cumulative registrations vs plan, forecast to close, with notes pinned to dates. */
export function GoalChart({ snap, campaignIds, height = 260, compareLastYear }: { snap: Snapshot; campaignIds?: Set<string>; height?: number; compareLastYear?: boolean }) {
  const s = useStore()
  const data = useMemo(() => {
    const ed = snap.edition
    const ids = campaignIds || new Set(snap.campaigns.map(c => c.campaign.id))
    const byDay = new Map(series(s.facts, ed, ids, s.asOf, 'day').map(r => [r.key, r]))
    const goalRegs = snap.targets.primary?.registration_goal || 0
    const share = planShare(ed, s.asOf)
    let cum = 0
    const out: { day: string; actual?: number; plan: number; forecast?: number; last?: number }[] = []
    const cf = s.editions.find(e => e.id === 'CF25')
    const cfByIdx: number[] = []
    if (compareLastYear && cf) { const ids25 = new Set(s.campaigns.filter(c => c.edition_id === 'CF25').map(c => c.id)); const rows = series(s.facts, cf, ids25, cf.registration_close, 'day'); let c2 = 0; for (let i = 0; i <= dayDiff(cf.campaign_start, cf.registration_close); i++) { const d = addDays(cf.campaign_start, i); c2 += rows.find(r => r.key === d)?.new_regs || 0; cfByIdx.push(c2) } }
    const n = dayDiff(ed.campaign_start, ed.registration_close)
    for (let i = 0; i <= n; i++) {
      const d = addDays(ed.campaign_start, i)
      if (d <= s.asOf) cum += byDay.get(d)?.new_regs || 0
      const row: any = { day: d, plan: Math.round(goalRegs * planShare(ed, d)) }
      if (d <= s.asOf) row.actual = cum
      if (d >= s.asOf && share > 0 && snap.phase === 'in-flight') row.forecast = Math.round((d === s.asOf ? cum : cum / share * planShare(ed, d)))
      if (compareLastYear && cfByIdx.length) row.last = cfByIdx[Math.min(cfByIdx.length - 1, Math.round(i / n * (cfByIdx.length - 1)))]
      out.push(row)
    }
    return out
  }, [snap, s.facts, s.asOf, campaignIds, compareLastYear, s.editions, s.campaigns])
  const notes = s.annotations.filter(a => a.edition_id === s.editionId && a.day >= snap.edition.campaign_start && a.day <= snap.edition.registration_close)
  return <>
    <div style={{ height }}><ResponsiveContainer>
      <ComposedChart data={data} margin={{ top: 14, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid stroke="#efeff1" vertical={false} />
        <XAxis dataKey="day" tickFormatter={d => date(d)} minTickGap={36} tickLine={false} axisLine={{ stroke: '#e2e2e6' }} />
        <YAxis tickLine={false} axisLine={false} tickFormatter={v => num(v)} width={56} />
        <Tooltip content={<ChartTip />} />
        <Area dataKey="actual" name="Sign-ups so far" type="monotone" stroke="#3a37b5" strokeWidth={2} fill="#3a37b5" fillOpacity={0.07} dot={false} connectNulls={false} />
        <Line dataKey="plan" name="Plan" type="monotone" stroke="#9b9ba6" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
        <Line dataKey="forecast" name="Forecast at today’s pace" type="monotone" stroke="#3a37b5" strokeDasharray="2 3" strokeWidth={1.5} dot={false} connectNulls={false} />
        {compareLastYear && <Line dataKey="last" name="2025, same point" type="monotone" stroke="#d97706" strokeWidth={1.25} dot={false} />}
        <ReferenceLine x={s.asOf} stroke="#c9c9d0" label={{ value: 'today', position: 'insideTopRight', fontSize: 10, fill: '#6e6e7a' }} />
        {notes.map((n, i) => <ReferenceLine key={n.id} x={n.day} stroke="#d97706" strokeDasharray="2 2" label={{ value: String(i + 1), position: 'top', fontSize: 10, fill: '#b45309' }} />)}
      </ComposedChart>
    </ResponsiveContainer></div>
    {notes.length > 0 && <ol className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-600">{notes.map((n, i) => <li key={n.id}><span className="font-semibold text-watch-700">{i + 1}</span> {date(n.day)}: {n.text}</li>)}</ol>}
  </>
}

export function AnnotationButton() {
  const s = useStore(); const { persona } = useSession()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ day: s.asOf, text: '', campaign_id: '' })
  const [err, setErr] = useState('')
  if (!s.isLive || persona?.role === 'viewer') return null
  async function save() {
    if (!f.text.trim()) { setErr('Write what happened.'); return }
    if (f.text.length > 140) { setErr('Keep it under 140 characters.'); return }
    try { await mutate(supabase.from('annotations').insert({ edition_id: s.editionId, day: f.day, text: f.text.trim(), campaign_id: f.campaign_id || null, author: persona?.name || 'user', origin: 'user' }).select()); await s.reload(['annotations']); s.toast('success', 'Note added to every chart on that date.'); setOpen(false); setF({ day: s.asOf, text: '', campaign_id: '' }) } catch (e: any) { setErr(e.message) }
  }
  return <><Button size="sm" variant="ghost" onClick={() => setOpen(true)}><StickyNote className="size-3.5" />Add chart note</Button>
    <Modal open={open} onClose={() => setOpen(false)} title="Pin a note to a date" footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" onClick={save}>Add note</Button></>}>
      <p className="text-xs text-ink-500 mb-3">Notes explain spikes and drops, for example “WhatsApp template changed”. They show on every time chart.</p>
      <div className="grid gap-3"><Field label="Date"><div><DateButton label="Date" value={f.day} min={s.edition?.campaign_start} max={s.edition?.event_end} onChange={v => setF(x => ({ ...x, day: v }))} /></div></Field>
        <Field label="What happened" error={err}><Input value={f.text} maxLength={140} onChange={e => setF(x => ({ ...x, text: e.target.value }))} placeholder="e.g. Lineup announced on Instagram" /></Field>
        <Field label="Campaign (optional)"><Select value={f.campaign_id} onChange={e => setF(x => ({ ...x, campaign_id: e.target.value }))}><option value="">All campaigns</option>{s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field></div>
    </Modal></>
}

/** One grid to log a day's results for several campaigns, with sanity checks against the last 7 days. */
export function QuickLog({ campaigns, onDone }: { campaigns: Campaign[]; onDone?: () => void }) {
  const s = useStore()
  const cols = [['spend_inr', 'Spend ₹'], ['impressions', 'Impressions'], ['clicks', 'Clicks'], ['new_people', 'People'], ['new_regs', 'Sign-ups'], ['confirmed', 'Confirmed'], ['opt_outs', 'Opt-outs']] as const
  const [day, setDay] = useState(s.asOf)
  const [vals, setVals] = useState<Record<string, Record<string, string>>>({})
  const [busy, setBusy] = useState(false)
  const [paste, setPaste] = useState(false)
  const avg = useMemo(() => { const o: Record<string, Record<string, number>> = {}
    for (const c of campaigns) { const rows = s.facts.filter(f => f.campaign_id === c.id && f.day <= s.asOf && f.day > addDays(s.asOf, -7)); const n = Math.max(1, rows.length)
      o[c.id] = { spend_inr: rows.reduce((a, r) => a + r.spend_inr, 0) / n, impressions: rows.reduce((a, r) => a + r.impressions, 0) / n, clicks: rows.reduce((a, r) => a + r.clicks, 0) / n, new_people: rows.reduce((a, r) => a + r.new_people, 0) / n, new_regs: rows.reduce((a, r) => a + r.new_regs, 0) / n, confirmed: rows.reduce((a, r) => a + r.confirmed_d + r.cancelled_d, 0) / n, opt_outs: rows.reduce((a, r) => a + r.opt_outs, 0) / n } }
    return o }, [campaigns, s.facts, s.asOf])
  const already = (cid: string) => s.facts.some(f => f.campaign_id === cid && f.day === day && f.origin === 'user')
  const warn = (cid: string, k: string) => { const v = Number(vals[cid]?.[k]); const a = avg[cid]?.[k] || 0; return vals[cid]?.[k] && a > 2 && v > a * 5 ? `About ${Math.round(v / a)}× the 7-day average (${num(a)}). Is that right?` : '' }
  const set = (cid: string, k: string, v: string) => setVals(x => ({ ...x, [cid]: { ...(x[cid] || {}), [k]: v } }))
  const touched = campaigns.filter(c => Object.values(vals[c.id] || {}).some(v => v !== ''))
  function applyPaste(text: string) {
    const lines = text.trim().split(/\r?\n/).map(l => l.split(/\t|,/).map(x => x.trim()))
    for (const l of lines) { const c = campaigns.find(c => c.name.toLowerCase() === (l[0] || '').toLowerCase() || c.id === l[0]); if (!c) continue; cols.forEach(([k], i) => { if (l[i + 1] !== undefined && /^\d+$/.test(l[i + 1])) set(c.id, k, l[i + 1]) }) }
    setPaste(false)
  }
  async function save() {
    const rows = []
    for (const c of touched) {
      const v = Object.fromEntries(cols.map(([k]) => [k, Number(vals[c.id]?.[k] || 0)])) as Record<string, number>
      if (Object.values(v).some(x => !Number.isInteger(x) || x < 0)) { s.toast('error', `${c.name}: use whole numbers, zero or more.`); return }
      if (v.new_people > 0 && v.new_regs > v.new_people) { s.toast('error', `${c.name}: sign-ups can’t exceed people reached.`); return }
      if (v.confirmed > v.new_regs + 50) { s.toast('error', `${c.name}: confirmations look too high for the sign-ups.`); return }
      rows.push({ edition_id: s.editionId, campaign_id: c.id, day, origin: 'user', spend_inr: v.spend_inr, impressions: v.impressions, clicks: v.clicks, new_people: v.new_people, new_regs: v.new_regs, confirmed_d: v.confirmed, interested_d: Math.max(0, v.new_regs - v.confirmed), opt_outs: v.opt_outs, note: 'Logged in app' })
    }
    if (!rows.length) return
    setBusy(true)
    try { await mutate(supabase.from('funnel_daily').upsert(rows, { onConflict: 'campaign_id,day,origin' }).select()); await s.reload(['facts']); s.toast('success', `Logged ${date(day)} for ${rows.length} campaign${rows.length > 1 ? 's' : ''}. Every chart has recalculated.`); setVals({}); onDone?.() }
    catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  if (!campaigns.length) return <Empty title="No campaigns to log" body="You don’t own a live campaign yet." />
  return <div>
    <div className="flex flex-wrap items-end gap-2 mb-3">
      <Field label="Results for"><div><DateButton label="Results for" value={day} min={s.edition?.campaign_start} max={s.asOf} onChange={setDay} /></div></Field>
      <Button size="sm" variant="ghost" onClick={() => setPaste(p => !p)}>Paste from a spreadsheet</Button>
      <span className="text-[11px] text-ink-500 ml-auto">Grey numbers are your 7-day daily averages. Logging the same day again replaces your entry.</span>
    </div>
    {paste && <div className="mb-3"><textarea className="w-full h-24 rounded-md border border-line p-2 text-[12px] font-mono" placeholder={`One row per campaign: name, ${cols.map(c => c[1]).join(', ')}`} onBlur={e => e.target.value && applyPaste(e.target.value)} aria-label="Paste rows" /><p className="text-[11px] text-ink-500">Paste, then click outside the box.</p></div>}
    <div className="overflow-x-auto scrollbar-thin"><table className="w-full">
      <thead><tr><th className="text-left text-[11px] font-medium text-ink-500 px-2 py-1.5">Campaign</th>{cols.map(([k, l]) => <th key={k} className="text-right text-[11px] font-medium text-ink-500 px-1.5 py-1.5">{l}</th>)}</tr></thead>
      <tbody>{campaigns.map(c => <tr key={c.id} className="border-t border-line/70 align-top">
        <td className="px-2 py-2 text-[13px] font-medium text-ink-900 whitespace-nowrap">{c.name}{already(c.id) && <div className="text-[10px] text-watch-700 font-normal">Already logged for this day</div>}</td>
        {cols.map(([k]) => { const w = warn(c.id, k); return <td key={k} className="px-1 py-1.5"><input inputMode="numeric" aria-label={`${c.name} ${k}`} value={vals[c.id]?.[k] || ''} onChange={e => set(c.id, k, e.target.value.replace(/[^\d]/g, ''))} placeholder={num(avg[c.id]?.[k] || 0)}
          className={cls('w-20 h-8 rounded border px-2 text-right text-[13px] tnum placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-brand-600/25', w ? 'border-watch-500 bg-watch-50' : 'border-line')} title={w || undefined} />{w && <div className="text-[10px] text-watch-700 w-20 leading-tight mt-0.5">Check this</div>}</td> })}
      </tr>)}</tbody></table></div>
    <div className="flex justify-end gap-2 mt-3">{touched.length > 0 && <Button onClick={() => setVals({})}>Clear</Button>}<Button variant="primary" onClick={save} loading={busy} disabled={!touched.length}>Save {touched.length || ''} {touched.length === 1 ? 'row' : 'rows'}</Button></div>
  </div>
}

