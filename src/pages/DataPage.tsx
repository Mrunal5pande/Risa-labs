import { useEffect, useMemo, useState } from 'react'
import { RotateCcw, Undo2, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useStore, mutate } from '../lib/store'
import { useSession } from '../lib/session'
import { snapshot, AMBASSADOR_SLABS, dayDiff } from '../lib/metrics'
import { date, cls, pct } from '../lib/format'
import { Tabs, Input, Select, Field, Modal } from '../components/ui'
import { supabase } from '../lib/supabase'
import { DEF } from '../lib/useSnap'
import { ASSUMPTIONS } from '../lib/metrics'
import { num, inr } from '../lib/format'
import { Card, PageHeader, Button, Confirm, Th, Td, OriginBadge, Badge, Empty } from '../components/ui'

const TABLES = [
  ['h_people', 'People (identified individuals, incl. internal/staff/test)', 'historical'], ['h_registrations', 'Registrations', 'historical'], ['h_registration_history', 'Registration status versions', 'historical'],
  ['h_checkins', 'Check-in observations', 'historical'], ['h_interactions', 'Identified interest & engagement actions', 'historical'], ['h_daily_marketing', 'Daily campaign activity & spend', 'historical'],
] as const

export default function DataPage() {
  const s = useStore(); const { can } = useSession()
  const [tab, setTab] = useState<'settings' | 'freshness' | 'sources' | 'activity' | 'demo'>(can.settings ? 'settings' : 'freshness')
  const [typed, setTyped] = useState('')
  const [counts, setCounts] = useState<Record<string, number | null>>({})
  const [reset, setReset] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { Promise.all(TABLES.map(async ([t]) => { const { count } = await supabase.from(t).select('*', { count: 'exact', head: true }); return [t, count] as const })).then(r => setCounts(Object.fromEntries(r))) }, [])
  const byOrigin = (ed: string) => { const m: Record<string, number> = {}; s.facts.filter(f => f.edition_id === ed).forEach(f => { m[f.origin] = (m[f.origin] || 0) + 1 }); return m }
  async function doReset() {
    setBusy(true)
    const { data, error } = await supabase.rpc('reset_demo')
    if (error) s.toast('error', error.message); else { await s.reload(); s.toast('success', `Demo reset: ${data.campaigns} campaigns, ${data.funnel_rows} daily rows, ${data.tasks} tasks, ${data.experiments} experiments restored.`) }
    setBusy(false); setReset(false); setTyped('')
  }
  return (
    <>
      <PageHeader title="Data & settings" description="Targets, team, rules and assumptions; how fresh each campaign’s data is; where every number comes from; and every change anyone made." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'settings', label: 'Settings' }, { value: 'freshness', label: 'Data freshness' }, { value: 'sources', label: 'Sources and definitions' }, { value: 'activity', label: 'Change log' }, ...(can.settings ? [{ value: 'demo' as const, label: 'Demo tools' }] : [])]} />
      {tab === 'settings' && <Settings />}
      {tab === 'freshness' && <Freshness />}
      {tab === 'sources' && <>
      <div className="grid gap-4 grid-cols-1 xl:grid-cols-2">
        <Card title="Data sources and provenance" pad={false}>
          <table className="w-full"><thead><tr><Th>Table</Th><Th className="text-right">Rows</Th><Th>Type</Th></tr></thead><tbody>
            {TABLES.map(([t, l, o]) => <tr key={t}><Td><div className="font-medium">{l}</div><div className="text-[11px] text-ink-500 font-mono">{t}</div></Td><Td className="text-right tnum">{counts[t] === undefined ? '…' : num(counts[t])}</Td><Td><OriginBadge origin={o} /></Td></tr>)}
            <tr><Td><div className="font-medium">Daily funnel facts · 2025</div><div className="text-[11px] text-ink-500">Built from the tables above (one row per campaign-day)</div></Td><Td className="text-right tnum">{num(s.facts.filter(f => f.edition_id === 'CF25').length)}</Td><Td><OriginBadge origin="historical" /></Td></tr>
            <tr><Td><div className="font-medium">Daily funnel facts · Mumbai 2027</div><div className="text-[11px] text-ink-500">{Object.entries(byOrigin('MUM27')).map(([k, v]) => `${v} ${k}`).join(' · ')}</div></Td><Td className="text-right tnum">{num(s.facts.filter(f => f.edition_id === 'MUM27').length)}</Td><Td><span className="flex gap-1"><OriginBadge origin="simulated" />{byOrigin('MUM27').user ? <OriginBadge origin="user" /> : null}</span></Td></tr>
          </tbody></table>
          <p className="text-xs text-ink-500 px-4 py-3 leading-relaxed">2025 records are read-only: Row Level Security grants no write policy on them and a database trigger rejects any change to the historical edition. Every Mumbai 2027 row carries an origin (simulated, user or ai).</p>
        </Card>
        <Card title="How the 2025 source was cleaned">
          <ol className="list-decimal ml-4 space-y-1.5 text-[13px] text-ink-700 leading-relaxed">
            <li>Removed exact import-retry duplicates by stable source ID: 20 check-ins, 4 status versions, 2 daily activity rows.</li>
            <li>Counted only <strong>external</strong> people. Internal (40), staff (10) and test (10) identities are excluded from every goal metric.</li>
            <li>An attendee is a unique person with at least one <strong>admitted + verified</strong> check-in. That gives 2,050, not 3,310 raw admissions: 725 people came on both days, and 80 scans were denied or pending.</li>
            <li>Registration state is the latest status version on or before the selected date. Later outcomes never leak into earlier snapshots.</li>
            <li>Spend is net posted spend, including the post-event credits of −₹2,000 and −₹500.</li>
            <li>125 walk-ins have no campaign. That means unattributed, not zero-cost.</li>
            <li>Reach and email opens are platform counts, not unique people, so they are never summed into the funnel as people.</li>
          </ol>
        </Card>
        <Card title="Metric definitions" className="xl:col-span-2">
          <dl className="grid md:grid-cols-2 gap-x-6 gap-y-3 text-[13px]">{Object.entries(DEF).map(([k, v]) => <div key={k}><dt className="font-medium text-ink-900">{({ northStar: 'Verified unique attendees (North Star)', projected: 'Projected attendees', planShare: 'Planned curve share', pace: 'Pace vs plan', confirmation7d: 'Confirmation rate (7 days)', cpa: 'Cost per projected attendee', cpr: 'Cost per registration', regRate: 'Registration rate', budgetUsed: 'Budget used', showRate: 'Show rate', optOut: 'Opt-out rate', intent: 'Intent signals' } as any)[k]}</dt><dd className="text-ink-600 leading-relaxed">{v}</dd></div>)}</dl>
        </Card>
        <Card title="Assumptions (not observed facts)">
          <ul className="text-[13px] text-ink-700 space-y-2">
            <li><Badge>A1</Badge> 2025 confirmation baseline {Math.round(ASSUMPTIONS.BASELINE_CONFIRMATION * 1000) / 10}%. This is calculated from 2025 data and used as the reference rate for Mumbai.</li>
            <li><Badge>A2</Badge> Registration curve s(t) = t^{ASSUMPTIONS.CURVE_EXPONENT}, fitted to the 2025 weekly registrations.</li>
            <li><Badge>A3</Badge> Unit cost rises with spend at elasticity {ASSUMPTIONS.SPEND_ELASTICITY}: doubling spend raises cost per identified person by 19%.</li>
            <li><Badge>A4</Badge> Default show rate {Math.round(ASSUMPTIONS.DEFAULT_SHOW_RATE * 100)}% for campaigns without a plan. It is deliberately not taken from the 2025 outcome.</li>
            <li><Badge>A5</Badge> Mumbai plan show rates are the 2025 channel show rates plus 6 points from the Show-up Engine, capped at 90%. Paid retargeting assumes 60% before that uplift.</li>
            <li><Badge>A6</Badge> 150 walk-ins planned for Mumbai (2025: 125).</li>
          </ul>
        </Card>
      </div>
      </>}
      {tab === 'activity' && <ChangeLog />}
      {tab === 'demo' && can.settings && <Card title="Reset the demo" className="max-w-xl">
        <p className="text-[13px] text-ink-700">Deletes everything created for Mumbai 2027 (campaigns, tasks, experiments, logged results, alerts handled, notes, rules and AI actions) and restores the original simulated data. 2025 data is never touched.</p>
        <Field label='Type RESET to confirm' className="mt-3"><Input value={typed} onChange={e => setTyped(e.target.value)} placeholder="RESET" className="w-40" /></Field>
        <Button variant="danger" className="mt-3" disabled={typed !== 'RESET'} onClick={() => setReset(true)}><RotateCcw className="size-3.5" />Reset demo</Button>
      </Card>}
      <Confirm open={reset} onClose={() => setReset(false)} onConfirm={doReset} busy={busy} confirmLabel="Reset demo" title="Reset the Mumbai 2027 demo?"
        body={<>This deletes every campaign, task, experiment, logged result and AI action you created for Mumbai 2027, and restores the original simulated data. CampusFest 2025 data is not affected. Budget context: base plan {inr(300000)}.</>} />
    </>
  )
}

function Settings() {
  const s = useStore(); const { can } = useSession()
  const live = s.targets.filter(t => t.edition_id === 'MUM27')
  const base = live.find(t => t.scenario === 'base') || live[0], stretch = live.find(t => t.scenario === 'stretch')
  const [f, setF] = useState({ attendee_goal: String(base?.attendee_goal || ''), registration_goal: String(base?.registration_goal || ''), budget_inr: String(base?.budget_inr || '') })
  const [busy, setBusy] = useState(false)
  const ed = s.editions.find(e => e.id === 'MUM27')
  const asOf = ed?.demo_today || s.asOf
  const preview = useMemo(() => { if (!ed || !base) return null
    const mod = s.targets.map(t => t === base ? { ...t, attendee_goal: Number(f.attendee_goal) || t.attendee_goal, registration_goal: Number(f.registration_goal) || t.registration_goal, budget_inr: Number(f.budget_inr) || t.budget_inr } : t)
    const now = snapshot({ edition: ed, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf }), next = snapshot({ edition: ed, campaigns: s.campaigns, facts: s.facts, targets: mod, asOf })
    return { now, next } }, [f, s.targets, s.campaigns, s.facts, ed, base, asOf])
  const changed = base && (Number(f.attendee_goal) !== base.attendee_goal || Number(f.registration_goal) !== base.registration_goal || Number(f.budget_inr) !== base.budget_inr)
  async function save() {
    if (!base) return
    const v = { attendee_goal: Number(f.attendee_goal), registration_goal: Number(f.registration_goal), budget_inr: Number(f.budget_inr) }
    if (Object.values(v).some(x => !Number.isInteger(x) || x <= 0)) { s.toast('error', 'Targets must be whole numbers above zero.'); return }
    setBusy(true)
    try { await mutate(supabase.from('targets').update(v).eq('edition_id', 'MUM27').eq('scenario', base.scenario).select()); await s.reload(['targets']); s.toast('success', 'Base targets saved. Every page uses them now.') } catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  return <div className="grid gap-4 xl:grid-cols-2">
    <Card title="Base targets · Mumbai 2027" subtitle={can.settings ? 'Change a target and see its effect before saving' : 'Only the marketing head can change targets'}>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Attendee goal" hint={/^\d+$/.test(f.attendee_goal) ? num(Number(f.attendee_goal)) + ' people' : undefined}><Input inputMode="numeric" disabled={!can.settings} value={f.attendee_goal} onChange={e => setF(x => ({ ...x, attendee_goal: e.target.value }))} /></Field>
        <Field label="Sign-up goal" hint={/^\d+$/.test(f.registration_goal) ? num(Number(f.registration_goal)) + ' sign-ups' : undefined}><Input inputMode="numeric" disabled={!can.settings} value={f.registration_goal} onChange={e => setF(x => ({ ...x, registration_goal: e.target.value }))} /></Field>
        <Field label="Budget (₹)" hint={/^\d+$/.test(f.budget_inr) ? inr(Number(f.budget_inr)) : undefined}><Input inputMode="numeric" disabled={!can.settings} value={f.budget_inr} onChange={e => setF(x => ({ ...x, budget_inr: e.target.value }))} /></Field>
      </div>
      {preview && changed && <div className="mt-3 rounded-md bg-watch-50 border border-watch-200 p-3 text-[12px] text-ink-800">
        <div className="font-medium mb-1">If you save:</div>
        <ul className="space-y-0.5"><li>Gap to goal {num(preview.now.gap)} → <b>{num(preview.next.gap)}</b></li><li>Sign-ups expected by today {num((preview.now.targets.primary?.registration_goal || 0) * preview.now.planShare)} → <b>{num((preview.next.targets.primary?.registration_goal || 0) * preview.next.planShare)}</b></li><li>Budget used {pct(preview.now.budgetUsed)} → <b>{pct(preview.next.budgetUsed)}</b></li></ul>
        <p className="text-ink-500 mt-1">Expected attendees stay at {num(preview.next.projectedAttendees)}: targets change the yardstick, not the forecast.</p></div>}
      {can.settings && <div className="flex gap-2 mt-3"><Button variant="primary" disabled={!changed} loading={busy} onClick={save}>Save targets</Button>{changed && <Button onClick={() => setF({ attendee_goal: String(base?.attendee_goal), registration_goal: String(base?.registration_goal), budget_inr: String(base?.budget_inr) })}>Undo changes</Button>}</div>}
      {stretch && <p className="text-[12px] text-ink-500 mt-3">Stretch: {num(stretch.attendee_goal)} attendees on {inr(stretch.budget_inr)}, released only if the scale rules are met.</p>}
    </Card>
    <Card title="Team" pad={false}><table className="w-full"><thead><tr><Th>Person</Th><Th>Role</Th><Th className="text-right">Campaigns</Th><Th className="text-right">Open tasks</Th></tr></thead><tbody>
      {s.owners.map(o => <tr key={o.id}><Td className="font-medium">{o.name}</Td><Td className="text-ink-600">{o.role}</Td><Td className="text-right tnum">{s.campaigns.filter(c => c.edition_id === 'MUM27' && c.owner_id === o.id && !c.is_system).length}</Td><Td className="text-right tnum">{s.tasks.filter(t => t.edition_id === 'MUM27' && t.owner_id === o.id && t.status !== 'done').length}</Td></tr>)}</tbody></table></Card>
    <Card title="Ambassador pay slabs"><ul className="text-[13px] space-y-1">{AMBASSADOR_SLABS.slabs.map(sl => <li key={sl.from}>{sl.to ? `${sl.from}–${sl.to}` : `${sl.from}+`} verified attendees: <b>₹{sl.rate}</b> each</li>)}<li className="text-ink-500">Cap ₹{num(AMBASSADOR_SLABS.cap)} per ambassador · rate applies only inside each slab</li></ul></Card>
    <Card title="Alert rules" action={<a href="#/campaigns?tab=rules" className="text-xs text-brand-700 hover:underline">Manage rules</a>}><ul className="text-[13px] space-y-1">{s.rules.filter(r => r.edition_id === 'MUM27').map(r => <li key={r.id} className={cls(!r.enabled && 'text-ink-400 line-through')}>{r.id} · {r.name}</li>)}</ul></Card>
  </div>
}

function Freshness() {
  const s = useStore()
  const ed = s.edition
  const rows = s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system && c.status === 'active').map(c => {
    const days = s.facts.filter(f => f.campaign_id === c.id && f.day <= s.asOf).map(f => f.day).sort()
    const last = days[days.length - 1] || null; const gap = last ? dayDiff(last, s.asOf) : null
    const user = s.facts.filter(f => f.campaign_id === c.id && f.origin === 'user').length
    return { c, last, gap, n: new Set(days).size, user }
  }).sort((a, b) => (b.gap ?? 99) - (a.gap ?? 99))
  if (!ed || ed.kind !== 'live') return <Card><Empty title="Freshness applies to the live edition" body="2025 is complete and final." /></Card>
  const stale = rows.filter(r => r.gap === null || r.gap >= 2)
  return <Card title="How up to date is each campaign?" subtitle={`Days since the last result, as of ${date(s.asOf)}. Stale data quietly makes the forecast wrong.`} pad={false}>
    <div className={cls('mx-4 mb-3 rounded-md px-3 py-2 text-[13px] flex items-center gap-2', stale.length ? 'bg-watch-50 text-watch-800' : 'bg-good-50 text-good-800')}>{stale.length ? <AlertTriangle className="size-4" /> : <CheckCircle2 className="size-4" />}{stale.length ? `${stale.length} active campaign${stale.length > 1 ? 's have' : ' has'} no results for 2 days or more.` : 'Every active campaign has results up to yesterday or today.'}</div>
    <table className="w-full"><thead><tr><Th>Campaign</Th><Th>Owner</Th><Th>Last result</Th><Th className="text-right">Days with data</Th><Th className="text-right">Logged in app</Th><Th></Th></tr></thead><tbody>
      {rows.map(r => <tr key={r.c.id}><Td className="font-medium">{r.c.name}</Td><Td className="text-ink-600">{s.ownerName(r.c.owner_id)}</Td><Td className={cls('tnum', (r.gap ?? 9) >= 2 && 'text-watch-700 font-medium')}>{r.last ? `${date(r.last)} (${r.gap === 0 ? 'today' : r.gap === 1 ? 'yesterday' : r.gap + ' days ago'})` : 'never'}</Td><Td className="text-right tnum">{r.n}</Td><Td className="text-right tnum">{r.user}</Td>
        <Td>{(r.gap ?? 9) >= 1 && <a className="text-xs text-brand-700 hover:underline" href={`#/mywork?log=1&c=${r.c.id}`}>Log now</a>}</Td></tr>)}</tbody></table>
  </Card>
}

const REVERTABLE: Record<string, string[]> = { campaigns: ['status', 'budget_inr', 'owner_id', 'end_date', 'start_date', 'target_regs', 'target_attendees', 'expected_show_rate', 'notes', 'name', 'objective', 'segment'], tasks: ['status', 'owner_id', 'due_date', 'priority', 'title', 'description', 'notes'] }
function ChangeLog() {
  const s = useStore(); const { can } = useSession()
  const [entity, setEntity] = useState('')
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState<any>(null)
  const rows = s.activity.filter(a => (!entity || a.entity === entity) && (!q || JSON.stringify(a.detail || {}).toLowerCase().includes(q.toLowerCase())))
  const diff = (d: any) => d?.before && d?.after ? Object.keys(d.after).filter(k => k !== 'updated_at' && JSON.stringify(d.before[k]) !== JSON.stringify(d.after[k])) : []
  const nameOf = (a: any) => a.detail?.after?.name || a.detail?.after?.title || a.detail?.before?.name || a.detail?.before?.title || a.entity_id
  async function revert(a: any) {
    const keys = diff(a.detail).filter(k => REVERTABLE[a.entity]?.includes(k)); if (!keys.length) return
    try { await mutate(supabase.from(a.entity).update(Object.fromEntries(keys.map(k => [k, a.detail.before[k]]))).eq('id', a.entity_id).select()); await s.reload([a.entity === 'campaigns' ? 'campaigns' : 'tasks', 'activity']); s.toast('success', `Reverted ${keys.join(', ')} on ${nameOf(a)}.`); setConfirm(null) } catch (e: any) { s.toast('error', e.message) }
  }
  return <Card title="Change log" subtitle="Every edit to campaigns and tasks, written by the database itself" pad={false}>
    <div className="flex gap-2 px-4 pb-3"><Select value={entity} onChange={e => setEntity(e.target.value)} className="w-40" aria-label="Type"><option value="">Everything</option><option value="campaigns">Campaigns</option><option value="tasks">Tasks</option><option value="demo">Demo resets</option></Select><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search changes" className="w-56" aria-label="Search changes" /></div>
    {rows.length === 0 ? <p className="text-[13px] text-ink-500 px-4 pb-4">No changes match.</p> : <div className="max-h-[60vh] overflow-y-auto"><table className="w-full"><tbody>{rows.slice(0, 120).map(a => { const keys = diff(a.detail); const canRevert = can.editAny && s.isLive && a.action === 'update' && keys.some(k => REVERTABLE[a.entity]?.includes(k))
      return <tr key={a.id}><Td className="text-xs text-ink-500 tnum align-top">{new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Td><Td className="align-top"><Badge>{a.entity}</Badge></Td>
        <Td className="whitespace-normal text-[12px]"><span className="font-medium">{a.action}</span> {nameOf(a)}{keys.length > 0 && <div className="text-ink-500">{keys.map(k => `${k.replace(/_/g, ' ')}: ${String(a.detail.before[k] ?? '—').slice(0, 40)} → ${String(a.detail.after[k] ?? '—').slice(0, 40)}`).join(' · ')}</div>}</Td>
        <Td className="align-top">{canRevert && <Button size="sm" variant="ghost" onClick={() => setConfirm(a)}><Undo2 className="size-3.5" />Revert</Button>}</Td></tr> })}</tbody></table></div>}
    <Modal open={!!confirm} onClose={() => setConfirm(null)} title={`Revert this change to ${confirm ? nameOf(confirm) : ''}?`} footer={<><Button onClick={() => setConfirm(null)}>Cancel</Button><Button variant="primary" onClick={() => revert(confirm)}>Revert</Button></>}>
      {confirm && <p className="text-[13px] text-ink-700">{diff(confirm.detail).filter(k => REVERTABLE[confirm.entity]?.includes(k)).map(k => `${k.replace(/_/g, ' ')} goes back to ${String(confirm.detail.before[k] ?? '—')}`).join('; ')}.</p>}
    </Modal>
  </Card>
}
