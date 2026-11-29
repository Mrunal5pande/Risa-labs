import { useEffect, useMemo, useState } from 'react'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts'
import { Download, Printer, ChevronLeft, ChevronRight, X, Copy, Trophy, Lock, Users, DoorOpen } from 'lucide-react'
import { useStore } from '../lib/store'
import { useSession } from '../lib/session'
import { useSnap, usePrevWeek, weeklySummary, DEF } from '../lib/useSnap'
import { series, addDays, dayDiff, snapshot, ambassadorPlan, ambassadorPayout, evaluateExperiment, AMBASSADOR_SLABS } from '../lib/metrics'
import { inr, num, pct, date, dateLong, cls, channelLabel } from '../lib/format'
import { Card, PageHeader, Button, Badge, Progress, Skeleton, Th, Td, Tip, Source, downloadCsv, Empty } from '../components/ui'
import { HealthBadge } from '../components/charts'
import { GoalChart } from '../components/Work'
import { ChartTip } from './Overview'
import { routeQuery, go } from '../components/Shell'

// 2025 observed: day 1 visits = 69.8% of unique attendees (1,430 of 2,050); day 2 = 65.6% (1,345, of which 725 came both days).
const DAY_SHARE = [1430 / 2050, 1345 / 2050]
// 2025 observed share of admitted scans by entry slot (h_checkins, IST).
const SLOTS = ['Before 12', '12–2 pm', '2–4 pm', 'After 4 pm']
const SLOT_SHARE = [[0.224, 0.178, 0.176, 0.421], [0.281, 0.245, 0.228, 0.245]]
const CAPACITY = 2600

/* ---------------- Finance ---------------- */
export function Budget() {
  const s = useStore(); const snap = useSnap()
  const bench = useMemo(() => { const cf = s.editions.find(e => e.id === 'CF25'); if (!cf) return null
    const b = snapshot({ edition: cf, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf: '2025-04-20' })
    const by: Record<string, number | null> = {}; for (const m of b.campaigns) by[m.campaign.channel] = m.costPerProjectedAttendee; return { by, blended: b.totals.spend_inr / Math.max(1, b.actualAttendees) } }, [s.editions, s.campaigns, s.facts, s.targets])
  const weekly = useMemo(() => { if (!snap) return []; const ids = new Set(snap.campaigns.map(c => c.campaign.id)); let cum = 0
    return series(s.facts, snap.edition, ids, s.asOf, 'week').map(r => { cum += r.spend_inr; const share = Math.min(1, Math.max(0, dayDiff(snap.edition.campaign_start, addDays(r.key, 6)) / snap.daysTotal)); return { key: r.key, spend: r.spend_inr, cum, plan: Math.round((snap.budget || 0) * share) } }) }, [snap, s.facts, s.asOf])
  if (!snap) return <Skeleton className="h-72" />
  const live = snap.edition.kind === 'live'
  const timeShare = live ? snap.daysElapsed / snap.daysTotal : 1
  const rows = snap.campaigns.filter(m => !m.campaign.is_system)
  const amb = rows.find(m => m.campaign.channel === 'ambassadors')
  const slab = amb ? ambassadorPlan(Math.round(amb.projectedAttendees)) : null
  const stretch = snap.targets.stretch, base = snap.targets.primary
  const reserve = stretch && base ? stretch.budget_inr - base.budget_inr : 0
  const xs = live ? s.experiments.filter(e => e.edition_id === s.editionId && ['X1', 'X3'].includes(e.id)).map(e => evaluateExperiment(e, snap)) : []
  const release = xs.length > 0 && xs.every(v => v.verdict === 'scale')
  const exportRows = rows.map(m => ({ campaign: m.campaign.name, channel: channelLabel(m.campaign.channel), budget_inr: m.campaign.budget_inr ?? '', spent_inr: m.totals.spend_inr, used_pct: m.budgetUsed === null ? '' : Math.round(m.budgetUsed * 1000) / 10, remaining_inr: m.campaign.budget_inr === null ? '' : m.campaign.budget_inr - m.totals.spend_inr, expected_attendees: Math.round(m.projectedAttendees), cost_per_expected_attendee_inr: m.costPerProjectedAttendee === null ? '' : Math.round(m.costPerProjectedAttendee) }))
  return <>
    <PageHeader title="Budget" description={live ? `Spend against the approved ${inr(snap.budget)} and what each expected attendee costs. ${pct(timeShare)} of the campaign time has passed.` : 'Final 2025 spend and cost per attendee.'}
      actions={<><Button onClick={() => downloadCsv(`budget-${s.editionId}-${s.asOf}`, exportRows)}><Download className="size-3.5" />Export for accounts</Button><Button onClick={() => window.print()}><Printer className="size-3.5" />Print</Button></>} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-4">
      <Card title="Spent"><div className="text-2xl font-semibold tnum">{inr(snap.totals.spend_inr)}</div><div className="text-xs text-ink-500 mt-1">of {inr(snap.budget)} ({pct(snap.budgetUsed)})</div><div className="mt-2"><Progress value={snap.budgetUsed || 0} marker={live ? timeShare : undefined} tone={(snap.budgetUsed || 0) > timeShare + 0.1 ? 'bad' : 'brand'} /></div><p className="text-[11px] text-ink-500 mt-1.5">The black line is the share of campaign time passed ({pct(timeShare)}).</p></Card>
      <Card title="Still to spend"><div className="text-2xl font-semibold tnum">{inr((snap.budget || 0) - snap.totals.spend_inr)}</div><div className="text-xs text-ink-500 mt-1">{live ? `${snap.daysTotal - snap.daysElapsed} days of registration left` : 'Campaign closed'}</div></Card>
      <Card title={<span className="inline-flex gap-1">Cost per attendee <Tip text={DEF.cpa} /></span>}><div className="text-2xl font-semibold tnum">{inr(snap.totals.spend_inr / Math.max(1, live ? rows.reduce((a, m) => a + m.attendeesBoughtToDate, 0) : snap.actualAttendees))}</div><div className="text-xs text-ink-500 mt-1">2025 final: {inr(bench?.blended)} <Source kind="observed" /></div></Card>
      <Card title="Stretch reserve"><div className="text-2xl font-semibold tnum">{inr(reserve)}</div><div className="text-xs mt-1">{live ? (release ? <span className="text-good-700">Release conditions met (X1 and X3 at scale)</span> : <span className="text-ink-500">Locked until college councils (X1) and referrals (X3) both hit their scale rule</span>) : '—'}</div></Card>
    </div>
    <div className="grid gap-4 xl:grid-cols-3">
      <Card className="xl:col-span-2" title="Spend by week, against an even burn" subtitle="Bars: spend each week. Solid line: cumulative. Dashed: budget spread evenly over the campaign.">
        <div className="h-64"><ResponsiveContainer><ComposedChart data={weekly} margin={{ top: 8, right: 0, left: -4 }}>
          <CartesianGrid stroke="#efeff1" vertical={false} /><XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} /><YAxis tickFormatter={v => inr(v, { compact: true })} tickLine={false} axisLine={false} width={56} />
          <Tooltip content={<ChartTip fmt={(v: number) => inr(v)} />} cursor={{ fill: '#f7f7f8' }} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="spend" name="Spend that week" fill="#3a37b5" barSize={16} radius={[2, 2, 0, 0]} /><Line dataKey="cum" name="Cumulative" stroke="#1f1f24" strokeWidth={1.75} dot={false} /><Line dataKey="plan" name="Even burn" stroke="#9b9ba6" strokeDasharray="4 4" dot={false} />
        </ComposedChart></ResponsiveContainer></div>
      </Card>
      {slab && <Card title="Ambassador pay owed" subtitle="Paid only for verified attendees, on slabs">
        <div className="text-2xl font-semibold tnum">{inr(slab.slabTotal)}</div><div className="text-xs text-ink-500 mt-1">estimated for {num(slab.attendees)} expected attendees across {slab.ambassadors} ambassadors <Source kind="assumption" text={DEF.slabs} /></div>
        <p className="text-[12px] text-ink-600 mt-3">A flat ₹{AMBASSADOR_SLABS.flatRate} would cost {inr(slab.flatTotal)}. Payable after check-ins are verified, so it isn’t in “spent” yet.</p>
      </Card>}
    </div>
    <Card className="mt-4" title="By campaign" pad={false}>
      <div className="overflow-x-auto scrollbar-thin"><table className="w-full"><thead><tr><Th>Campaign</Th><Th className="text-right">Budget</Th><Th className="text-right">Spent</Th><Th>Used</Th><Th className="text-right">Remaining</Th><Th className="text-right">Expected attendees</Th><Th className="text-right">Cost / attendee</Th><Th className="text-right">2025, same channel</Th><Th>Health</Th></tr></thead>
        <tbody>{rows.map(m => { const c = m.campaign, used = m.budgetUsed; return <tr key={c.id}><Td><a href={`#/campaigns/${c.id}`} className="font-medium hover:text-brand-700">{c.name}</a><div className="text-[11px] text-ink-500">{s.ownerName(c.owner_id)}</div></Td>
          <Td className="text-right tnum">{inr(c.budget_inr)}</Td><Td className="text-right tnum">{inr(m.totals.spend_inr)}</Td>
          <Td><div className="w-24"><Progress value={used || 0} marker={live ? timeShare : undefined} tone={(used || 0) > 1 ? 'bad' : (used || 0) > timeShare + 0.15 ? 'watch' : 'brand'} /></div><div className="text-[11px] text-ink-500 tnum mt-0.5">{pct(used)}</div></Td>
          <Td className="text-right tnum">{c.budget_inr === null ? '—' : inr(c.budget_inr - m.totals.spend_inr)}</Td><Td className="text-right tnum">{num(m.projectedAttendees)}</Td>
          <Td className="text-right tnum font-medium">{inr(m.costPerProjectedAttendee)}</Td><Td className="text-right tnum text-ink-500">{inr(bench?.by[c.channel === 'paid_social' ? 'paid_social' : c.channel])}</Td><Td><HealthBadge m={m} /></Td></tr> })}
          <tr className="bg-ink-50/60 font-semibold"><Td>Total</Td><Td className="text-right tnum">{inr(rows.reduce((a, m) => a + (m.campaign.budget_inr || 0), 0))}</Td><Td className="text-right tnum">{inr(snap.totals.spend_inr)}</Td><Td>{pct(snap.budgetUsed)}</Td><Td className="text-right tnum">{inr(rows.reduce((a, m) => a + ((m.campaign.budget_inr || 0) - m.totals.spend_inr), 0))}</Td><Td className="text-right tnum">{num(rows.reduce((a, m) => a + m.projectedAttendees, 0))}</Td><Td /><Td /><Td /></tr></tbody></table></div>
      <p className="text-[11px] text-ink-500 px-4 py-2">Spend is net of refunds and credits. Budgets include ₹35k for the Show-up Engine, which has no sign-ups of its own.</p>
    </Card>
  </>
}

/* ---------------- Operations ---------------- */
export function Ops() {
  const s = useStore(); const snap = useSnap(); const { can } = useSession()
  if (!snap) return <Skeleton className="h-72" />
  const ed = snap.edition, live = ed.kind === 'live'
  const scenarios = [{ name: 'Expected now', att: snap.projectedAttendees }, { name: 'Base goal', att: snap.targets.primary?.attendee_goal || 0 }, { name: 'Stretch goal', att: snap.targets.stretch?.attendee_goal || 0 }]
  const tasks = s.tasks.filter(t => t.edition_id === s.editionId && !t.campaign_id && t.status !== 'done')
  const days = dayDiff(s.asOf, ed.event_start)
  return <>
    <PageHeader title="Event operations" description={live ? `${days} days until doors open at NESCO on ${dateLong(ed.event_start)}. Daily footfall uses 2025’s pattern: 70% of attendees came on day 1 and 66% on day 2 (725 came both days).` : '2025 attendance by day and entry slot.'} />
    <div className="grid gap-4 lg:grid-cols-2 mb-4">{[0, 1].map(d => <Card key={d} title={`Day ${d + 1} · ${dateLong(addDays(ed.event_start, d))}`} subtitle={`Venue limit ${num(CAPACITY)} people a day`}>
      <div className="space-y-3">{scenarios.map(sc => { const v = Math.round(sc.att * DAY_SHARE[d]); const r = v / CAPACITY
        return <div key={sc.name}><div className="flex justify-between text-[13px]"><span className="text-ink-700">{sc.name} <span className="text-ink-400">({num(sc.att)} attendees)</span></span><span className={cls('tnum font-semibold', r > 1 ? 'text-bad-700' : r > 0.9 ? 'text-watch-700' : 'text-ink-900')}>{num(v)}</span></div>
          <div className="mt-1"><Progress value={Math.min(1, r)} tone={r > 1 ? 'bad' : r > 0.9 ? 'watch' : 'good'} /></div>{r > 1 && <div className="text-[11px] text-bad-700 mt-0.5">{num(v - CAPACITY)} over the venue limit: cap registrations or add capacity</div>}</div> })}</div>
      <div className="mt-4"><div className="text-[12px] font-medium text-ink-800 mb-1.5">By entry slot, expected now <Source kind="observed" text="Slot shares come from 2025’s verified admissions by hour (IST)." /></div>
        <div className="grid grid-cols-4 gap-2">{SLOTS.map((sl, i) => { const v = Math.round(snap.projectedAttendees * DAY_SHARE[d] * SLOT_SHARE[d][i]); const hot = SLOT_SHARE[d][i] > 0.35
          return <div key={sl} className={cls('rounded-md border p-2', hot ? 'border-bad-200 bg-bad-50' : 'border-line')}><div className="text-[11px] text-ink-500">{sl}</div><div className="text-[15px] font-semibold tnum">{num(v)}</div><div className="text-[10px] text-ink-500">{pct(SLOT_SHARE[d][i])} of the day</div></div> })}</div>
        {d === 0 && <p className="text-[12px] text-bad-700 mt-2">The after-4 pm slot on day 1 took 42% of 2025’s entries. Plan extra gates and staff for that window.</p>}
      </div>
    </Card>)}</div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={<span className="inline-flex items-center gap-1.5"><DoorOpen className="size-4" />Lessons from the 2025 gates</span>}>
        <ul className="space-y-2 text-[13px] text-ink-700">
          <li><b className="tnum">60</b> registered people were turned away or left unverified at the gate. Fix: pre-verified QR passes and a help desk at entry.</li>
          <li><b className="tnum">88</b> people stayed on the waitlist and never got in. Fix: release the waitlist 48 hours before.</li>
          <li><b className="tnum">725</b> people came on both days. Day 2 needs fast re-entry for pass holders.</li>
        </ul>
        <p className="text-[11px] text-ink-500 mt-2"><Source kind="observed" /> From RISA’s 2025 check-in records.</p>
      </Card>
      <Card title={<span className="inline-flex items-center gap-1.5"><Users className="size-4" />Event tasks ({tasks.length})</span>} action={can.createTask && <Button size="sm" onClick={() => go('tasks?new=1')}>New task</Button>}>
        {tasks.length === 0 ? <p className="text-[13px] text-ink-500">No open event tasks.</p> : <ul className="divide-y divide-line/70">{tasks.map(t => <li key={t.id} className="py-2 flex items-center gap-2"><a href={`#/tasks?task=${t.id}`} className="flex-1 text-[13px] hover:text-brand-700">{t.title}</a>{t.priority === 'urgent' && <Badge tone="bad">urgent</Badge>}<span className={cls('text-xs tnum', t.due_date && t.due_date < s.asOf ? 'text-bad-700' : 'text-ink-500')}>{date(t.due_date)}</span></li>)}</ul>}
      </Card>
    </div>
  </>
}

/* ---------------- Read-only status (public link) ---------------- */
export function Share({ standalone }: { standalone?: boolean }) {
  const s = useStore(); const snap = useSnap(); const prev = usePrevWeek()
  useEffect(() => { if (s.editionId !== 'MUM27' && standalone) s.setEditionId('MUM27') }, [standalone]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!snap) return <div className="max-w-3xl mx-auto p-6"><Skeleton className="h-72" /></div>
  const goal = snap.targets.primary
  const risks = snap.alerts.filter(a => a.severity !== 'info').slice(0, 3)
  const decided = s.experiments.filter(e => e.edition_id === s.editionId && e.decided_at).slice(0, 3)
  const paused = s.ruleLog.filter(r => r.edition_id === s.editionId).slice(0, 2)
  const next = s.tasks.filter(t => t.edition_id === s.editionId && t.status !== 'done' && (t.priority === 'urgent' || t.priority === 'high') && t.due_date && t.due_date >= s.asOf).sort((a, b) => a.due_date!.localeCompare(b.due_date!)).slice(0, 4)
  const body = <>
    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1"><h1 className="text-2xl font-semibold tracking-tight text-ink-900">CampusFest Mumbai 2027 · status</h1><span className="text-[12px] text-ink-500">Data up to end of {dateLong(s.asOf)}</span></div>
    <p className="text-[13px] text-ink-600 mb-5">A read-only summary for leadership and partners. Numbers are simulated for this demo.</p>
    <div className="grid gap-4 sm:grid-cols-3 mb-4">
      <Card title="Expected attendees"><div className="text-3xl font-semibold tnum">{num(snap.projectedAttendees)}</div><div className="text-xs text-ink-500 mt-1">goal {num(goal?.attendee_goal)} · {pct(snap.projectedAttendees / Math.max(1, goal?.attendee_goal || 1))}</div><div className="mt-2"><Progress value={snap.projectedAttendees / Math.max(1, goal?.attendee_goal || 1)} tone={snap.projectedAttendees >= (goal?.attendee_goal || 0) ? 'good' : 'bad'} /></div></Card>
      <Card title="Sign-ups"><div className="text-3xl font-semibold tnum">{num(snap.totals.new_regs)}</div><div className="text-xs text-ink-500 mt-1">{pct(snap.totals.new_regs / Math.max(1, (goal?.registration_goal || 1) * snap.planShare))} of plan to date</div></Card>
      <Card title="Budget used"><div className="text-3xl font-semibold tnum">{pct(snap.budgetUsed)}</div><div className="text-xs text-ink-500 mt-1">{inr(snap.totals.spend_inr, { compact: true })} of {inr(snap.budget, { compact: true })}</div></Card>
    </div>
    <Card className="mb-4" title="This week"><ul className="space-y-1 text-[13px] text-ink-800">{weeklySummary(snap, prev).map((l, i) => <li key={i}>• {l}</li>)}</ul></Card>
    <div className="grid gap-4 sm:grid-cols-2">
      <Card title="Top risks">{risks.length ? <ul className="space-y-2 text-[13px]">{risks.map(r => <li key={r.id}><span className={cls('font-medium', r.severity === 'critical' ? 'text-bad-700' : 'text-watch-700')}>{r.severity === 'critical' ? 'Critical' : 'Watch'}:</span> {r.title}</li>)}</ul> : <p className="text-[13px] text-ink-500">No risks above threshold.</p>}</Card>
      <Card title="Decisions and next milestones">
        <ul className="space-y-1.5 text-[13px]">{decided.map(e => <li key={e.id}>Decided: {e.name} → <b>{e.status}</b></li>)}{paused.map(p => <li key={p.id}>Paused by rule {p.rule_id}: {s.campaigns.find(c => c.id === p.campaign_id)?.name}</li>)}
          {next.map(t => <li key={t.id}><span className="text-ink-500 tnum">{date(t.due_date)}</span> · {t.title}</li>)}{decided.length + paused.length + next.length === 0 && <li className="text-ink-500">Nothing scheduled.</li>}</ul>
      </Card>
    </div>
  </>
  if (!standalone) return body
  return <div className="min-h-screen bg-ink-50"><div className="bg-white border-b border-line"><div className="max-w-4xl mx-auto px-4 h-12 flex items-center gap-2 text-[13px]"><Lock className="size-3.5 text-ink-400" /><span className="font-medium">Growth Command Centre</span><span className="text-ink-400">· read-only status link</span><a href="#/" className="ml-auto text-brand-700 hover:underline text-[12px]">Team sign-in</a></div></div>
    <div className="max-w-4xl mx-auto px-4 py-6">{body}</div></div>
}

/* ---------------- Weekly report + review mode ---------------- */
export function Report() {
  const s = useStore(); const snap = useSnap(); const prev = usePrevWeek()
  const [present, setPresent] = useState(() => !!routeQuery().get('present'))
  const [i, setI] = useState(0)
  useEffect(() => { if (!present) return; const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === ' ') setI(x => Math.min(3, x + 1)); if (e.key === 'ArrowLeft') setI(x => Math.max(0, x - 1)); if (e.key === 'Escape') setPresent(false) }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [present])
  if (!snap) return <Skeleton className="h-72" />
  const goal = snap.targets.primary
  const movers = prev ? snap.campaigns.filter(m => !m.campaign.is_system).map(m => ({ m, d: m.totals.new_regs - (prev.campaigns.find(p => p.campaign.id === m.campaign.id)?.totals.new_regs || 0) })).sort((a, b) => b.d - a.d) : []
  const evals = s.experiments.filter(e => e.edition_id === s.editionId).map(e => evaluateExperiment(e, snap))
  const pending = evals.filter(v => v.exp.status === 'running' && (v.verdict === 'scale' || v.verdict === 'stop'))
  const overdue = s.tasks.filter(t => t.edition_id === s.editionId && t.status !== 'done' && t.due_date && t.due_date < s.asOf)
  const slides = [
    { title: `Goal: ${num(snap.projectedAttendees)} expected of ${num(goal?.attendee_goal)}`, body: <><GoalChart snap={snap} height={300} /><p className="text-[14px] text-ink-700 mt-3">Gap {snap.gap && snap.gap > 0 ? `−${num(snap.gap)}` : 'none'}. {snap.confirmation7d !== null && snap.confirmation7d < 0.85 ? `Fixing confirmations is worth about +${num(snap.campaigns.reduce((a, m) => a + m.projectedIfConfirmationRestored, 0) - snap.projectedAttendees)}.` : ''}</p></> },
    { title: 'What changed this week', body: <><ul className="space-y-2 text-[15px] text-ink-800">{weeklySummary(snap, prev).map((l, j) => <li key={j}>• {l}</li>)}</ul>
      <table className="w-full mt-4"><thead><tr><Th>Campaign</Th><Th className="text-right">Sign-ups this week</Th><Th className="text-right">Pace</Th><Th>Health</Th></tr></thead><tbody>{movers.map(({ m, d }) => <tr key={m.campaign.id}><Td>{m.campaign.name}</Td><Td className="text-right tnum">+{num(d)}</Td><Td className="text-right tnum">{pct(m.paceVsPlan)}</Td><Td><HealthBadge m={m} /></Td></tr>)}</tbody></table></> },
    { title: `${pending.length} decision${pending.length === 1 ? '' : 's'} to make`, body: pending.length ? <ul className="space-y-3">{pending.map(v => <li key={v.exp.id} className="rounded-md border border-line p-3"><div className="text-[15px] font-medium">{v.exp.id} · {v.exp.name} <Badge tone={v.verdict === 'scale' ? 'good' : 'bad'}>{v.verdict}</Badge></div><div className="text-[13px] text-ink-600 mt-1">{v.verdict === 'scale' ? v.exp.if_better : v.exp.if_worse}</div></li>)}</ul> : <p className="text-[15px] text-ink-600">No experiment has crossed a line this week.</p> },
    { title: 'Risks and next steps', body: <><ul className="space-y-2 text-[14px]">{snap.alerts.filter(a => a.severity !== 'info').slice(0, 4).map(a => <li key={a.id}><b className={a.severity === 'critical' ? 'text-bad-700' : 'text-watch-700'}>{a.severity === 'critical' ? 'Critical' : 'Watch'}</b> · {a.title}</li>)}</ul>
      {overdue.length > 0 && <p className="text-[14px] text-bad-700 mt-3">{overdue.length} overdue task{overdue.length > 1 ? 's' : ''}: {overdue.slice(0, 3).map(t => t.title).join('; ')}.</p>}</> },
  ]
  if (present) return <div className="fixed inset-0 z-[80] bg-white flex flex-col">
    <div className="flex items-center gap-3 px-6 h-12 border-b border-line text-[12px] text-ink-500"><span className="font-medium text-ink-800">Weekly review · {dateLong(s.asOf)}</span><span>{i + 1} / {slides.length}</span><span className="hidden md:inline">← → to move · Esc to exit</span><button className="ml-auto" onClick={() => setPresent(false)} aria-label="Exit review"><X className="size-4" /></button></div>
    <div className="flex-1 overflow-y-auto"><div className="max-w-5xl mx-auto px-6 py-8"><h1 className="text-3xl font-semibold tracking-tight mb-6">{slides[i].title}</h1>{slides[i].body}</div></div>
    <div className="flex justify-between px-6 py-3 border-t border-line"><Button onClick={() => setI(x => Math.max(0, x - 1))} disabled={i === 0}><ChevronLeft className="size-4" />Back</Button><Button variant="primary" onClick={() => i === slides.length - 1 ? setPresent(false) : setI(i + 1)}>{i === slides.length - 1 ? 'Finish' : 'Next'}<ChevronRight className="size-4" /></Button></div>
  </div>
  return <>
    <PageHeader title="Weekly report" description={`Everything for the weekly meeting, as of the end of ${dateLong(s.asOf)}. Print it or save it as a PDF from the print dialog.`}
      actions={<><Button onClick={() => { setI(0); setPresent(true) }}>Present</Button><Button variant="primary" onClick={() => window.print()}><Printer className="size-3.5" />Print or save as PDF</Button></>} />
    <div className="space-y-4 print:space-y-6">{slides.map((sl, j) => <Card key={j} title={<span className="text-[15px]">{j + 1}. {sl.title}</span>} className="break-inside-avoid">{sl.body}</Card>)}</div>
  </>
}

/* ---------------- Ambassador portal (public) ---------------- */
export function AmbassadorPortal({ code }: { code: string }) {
  const s = useStore(); const snap = useSnap()
  const [copied, setCopied] = useState(false)
  if (s.loading || !snap) return <div className="max-w-2xl mx-auto p-6"><Skeleton className="h-72" /></div>
  const a = s.ambassadors.find(x => x.code.toUpperCase() === code.toUpperCase())
  if (!a) return <div className="max-w-xl mx-auto p-6"><Empty title="We couldn’t find that ambassador link" body="Check the code with your campus coordinator." action={<Button onClick={() => go('')}>Back</Button>} /></div>
  const m = snap.campaigns.find(x => x.campaign.id === a.campaign_id)
  const conv = m && m.totals.new_regs > 0 ? m.attendeesBoughtToDate / m.totals.new_regs : 0.7
  const expected = Math.round(a.regs_to_date * conv)
  const p = ambassadorPayout(expected)
  const board = s.ambassadors.filter(x => x.campaign_id === a.campaign_id).sort((x, y) => y.regs_to_date - x.regs_to_date)
  const rank = board.findIndex(x => x.id === a.id) + 1
  const link = `campusfest.in/r/${a.code.toLowerCase()}`
  return <div className="min-h-screen bg-ink-50"><div className="max-w-2xl mx-auto px-4 py-8">
    <div className="text-[12px] font-semibold uppercase tracking-wide text-brand-700">CampusFest Mumbai 2027 · ambassador</div>
    <h1 className="text-2xl font-semibold mt-1">Hi {a.name.split(' ')[0]}, you’re #{rank} of {board.length}</h1>
    <p className="text-[13px] text-ink-600 mt-1">{a.college} · {a.corridor} line. Numbers up to {dateLong(a.as_of)}. <Source kind="simulated" /></p>
    <div className="grid grid-cols-3 gap-3 mt-5">
      <Card title="Sign-ups from you"><div className="text-2xl font-semibold tnum">{a.regs_to_date}</div></Card>
      <Card title="Expected to attend"><div className="text-2xl font-semibold tnum">{expected}</div><div className="text-[11px] text-ink-500">you’re paid for these once checked in</div></Card>
      <Card title="Expected pay"><div className="text-2xl font-semibold tnum">{inr(p.payout)}</div><div className="text-[11px] text-ink-500">now ₹{p.currentRate} per attendee</div></Card>
    </div>
    <Card className="mt-4" title="Your slab">
      <div className="flex gap-1">{AMBASSADOR_SLABS.slabs.map(sl => { const on = expected >= sl.from; return <div key={sl.from} className={cls('flex-1 rounded-md border px-3 py-2', on ? 'border-good-200 bg-good-50' : 'border-line')}><div className="text-[11px] text-ink-500">{sl.to ? `${sl.from}–${sl.to}` : `${sl.from}+`} attendees</div><div className="text-[15px] font-semibold">₹{sl.rate} each</div></div> })}</div>
      <p className="text-[13px] text-ink-700 mt-3">{p.toNextSlab ? <>Bring <b>{p.toNextSlab}</b> more verified attendees to unlock <b>₹{p.nextRate}</b> for each one after that.</> : 'You’re on the top slab. Every extra attendee earns ₹55, up to ₹2,500.'}</p>
    </Card>
    <Card className="mt-4" title="Your invite link"><div className="flex"><input readOnly value={link} className="flex-1 h-9 rounded-l-md border border-line px-3 text-[13px] text-ink-600" aria-label="Invite link" /><button onClick={() => { navigator.clipboard?.writeText(link).catch(() => undefined); setCopied(true) }} className="h-9 px-3 rounded-r-md border border-l-0 border-line bg-ink-50 text-[13px] inline-flex items-center gap-1"><Copy className="size-3.5" />{copied ? 'Copied' : 'Copy'}</button></div>
      <p className="text-[11px] text-ink-500 mt-1.5">Friends who sign up with your link count for you. Each person counts once.</p></Card>
    <Card className="mt-4" title={<span className="inline-flex items-center gap-1.5"><Trophy className="size-3.5" />Leaderboard</span>} subtitle="First names only">
      <ol className="divide-y divide-line/70">{board.slice(0, 10).map((x, i) => <li key={x.id} className={cls('py-1.5 flex gap-2 text-[13px]', x.id === a.id && 'font-semibold text-brand-800')}><span className="w-5 text-ink-400 tnum">{i + 1}</span><span className="flex-1">{x.name.split(' ')[0]}</span><span className="text-ink-500 text-xs">{x.college.replace(/ \(.*\)/, '')}</span><span className="tnum w-8 text-right">{x.regs_to_date}</span></li>)}</ol>
    </Card>
    <p className="text-[11px] text-ink-500 mt-6">Pay is per verified attendee, checked in at the gate, each person counted once. Questions? Contact Nisha Rao, community lead. <a href="#/" className="text-brand-700 hover:underline">Team sign-in</a></p>
  </div></div>
}
