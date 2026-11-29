import { RootCauseCard } from '../components/GrowthLevers'
import { useMemo } from 'react'
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, BarChart, Bar, Cell } from 'recharts'
import { AlertOctagon, AlertTriangle, Info, ArrowRight, Sparkles } from 'lucide-react'
import { useStore } from '../lib/store'
import { useSnap, DEF } from '../lib/useSnap'
import { series, planShare, addDays, dayDiff } from '../lib/metrics'
import { inr, num, pct, date, cls } from '../lib/format'
import { Card, PageHeader, Tip, Badge, Progress, Skeleton, Button } from '../components/ui'
import { go } from '../components/Shell'
import { FunnelBars, HealthBadge } from '../components/charts'

export default function Overview() {
  const s = useStore()
  const snap = useSnap()
  const trend = useMemo(() => {
    if (!snap) return []
    const ed = snap.edition
    const ids = new Set(snap.campaigns.map(c => c.campaign.id))
    const rows = series(s.facts, ed, ids, s.asOf, 'day')
    const byDay = new Map(rows.map(r => [r.key, r]))
    const goalRegs = snap.targets.primary?.registration_goal || 0
    const end = ed.registration_close
    const out: { day: string; actual?: number; plan: number }[] = []
    let cum = 0
    for (let i = 0; i <= dayDiff(ed.campaign_start, end); i++) {
      const d = addDays(ed.campaign_start, i)
      if (d <= s.asOf) cum += byDay.get(d)?.new_regs || 0
      out.push({ day: d, actual: d <= s.asOf ? cum : undefined, plan: Math.round(goalRegs * planShare(ed, d)) })
    }
    return out
  }, [snap, s.facts, s.asOf])

  const confDaily = useMemo(() => {
    if (!snap) return []
    const ids = new Set(snap.campaigns.map(c => c.campaign.id))
    return series(s.facts, snap.edition, ids, s.asOf, 'day', addDays(s.asOf, -27)).map(r => ({ key: r.key, rate: r.new_regs >= 5 ? Math.min(1, (r.confirmed_d + r.cancelled_d) / r.new_regs) : null }))
  }, [snap, s.facts, s.asOf])
  if (s.loading || !snap) return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28" />)}<Skeleton className="h-72 md:col-span-4" /></div>
  const goal = snap.targets.primary
  const stretch = snap.targets.stretch
  const live = snap.edition.kind === 'live'
  const post = snap.phase === 'post-event'
  const outcome = snap.projectedAttendees
  const progress = goal ? outcome / goal.attendee_goal : 0
  const regsPlanToDate = goal ? goal.registration_goal * snap.planShare : 0
  const paid = snap.campaigns.filter(m => !m.campaign.is_system && m.totals.spend_inr > 0 && m.totals.new_regs > 0)
  const ranked = [...paid].sort((a, b) => (a.costPerProjectedAttendee ?? 1e9) - (b.costPerProjectedAttendee ?? 1e9))
  const today = s.asOf
  const tasks = s.tasks.filter(t => t.edition_id === s.editionId && t.status !== 'done').sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9')).slice(0, 6)
  const blended = snap.totals.spend_inr / Math.max(1, post ? snap.actualAttendees : paid.reduce((a, m) => a + m.attendeesBoughtToDate, 0))
  const tone = progress >= 1 ? 'good' : progress >= 0.9 ? 'watch' : 'bad'

  return (
    <>
      <PageHeader title="Executive overview"
        description={live ? `Where CampusFest Mumbai 2027 stands at the end of ${date(today, { day: 'numeric', month: 'long', year: 'numeric' })}: day ${snap.daysElapsed} of ${snap.daysTotal} of registration. Plan expects ${pct(snap.planShare)} of registrations by today.`
          : `CampusFest 2025 as of ${date(today, { day: 'numeric', month: 'long', year: 'numeric' })}. Move the date back to replay what the team could have seen mid-campaign.`}
        actions={<Button variant="primary" onClick={() => go('analyst')}><Sparkles className="size-3.5" />Ask the analyst</Button>} />

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="sm:col-span-2" title={<span className="inline-flex items-center gap-1.5">North Star · {post ? 'verified unique attendees' : 'projected verified attendees'} <Tip text={post ? DEF.northStar : DEF.projected} /></span>}>
          <div className="flex items-end gap-3 flex-wrap">
            <div className="text-4xl font-semibold tracking-tight tnum">{num(outcome)}</div>
            {goal && <div className="text-[13px] text-ink-500 pb-1.5">of {num(goal.attendee_goal)} {goal.scenario === 'base' ? 'base goal' : `goal (${goal.version.toLowerCase()})`}</div>}
            {goal && <Badge tone={tone as any} className="mb-2">{pct(progress)} of goal</Badge>}
          </div>
          {goal && <div className="mt-3"><Progress value={progress} tone={tone as any} /></div>}
          <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
            <div><div className="text-ink-500">Gap to goal</div><div className={cls('font-semibold tnum text-[13px]', (snap.gap ?? 0) > 0 ? 'text-bad-700' : 'text-good-700')}>{snap.gap === null ? '—' : snap.gap > 0 ? `−${num(snap.gap)}` : `+${num(-snap.gap)}`}</div></div>
            {stretch && <div><div className="text-ink-500">Stretch target</div><div className="font-semibold tnum text-[13px]">{num(stretch.attendee_goal)} <span className="text-ink-400 font-normal">({pct(outcome / stretch.attendee_goal)})</span></div></div>}
            <div><div className="text-ink-500">{post ? 'Unique visits incl. day 2' : 'Attended so far'}</div><div className="font-semibold tnum text-[13px]">{post ? num(snap.totals.visits) : num(snap.actualAttendees)}</div></div>
          </div>
        </Card>
        <Card title={<span className="inline-flex items-center gap-1.5">Registrations <Tip text={DEF.pace} /></span>}>
          <div className="text-2xl font-semibold tnum">{num(snap.totals.new_regs)}</div>
          <div className="text-xs text-ink-500 mt-1">{goal ? <>Goal {num(goal.registration_goal)} · plan by today {num(regsPlanToDate)}</> : '—'}</div>
          {goal && <div className="mt-3"><Progress value={snap.totals.new_regs / goal.registration_goal} marker={snap.planShare} tone={snap.totals.new_regs >= regsPlanToDate * 0.95 ? 'good' : 'watch'} /></div>}
          <div className="text-xs mt-2 tnum">{goal && <span className={snap.totals.new_regs >= regsPlanToDate ? 'text-good-700' : 'text-watch-700'}>{pct(snap.totals.new_regs / Math.max(1, regsPlanToDate))} of plan-to-date</span>}</div>
        </Card>
        <Card title={<span className="inline-flex items-center gap-1.5">Budget used <Tip text={DEF.budgetUsed} /></span>}>
          <div className="text-2xl font-semibold tnum">{inr(snap.totals.spend_inr)}</div>
          <div className="text-xs text-ink-500 mt-1">of {inr(snap.budget)} · {pct(snap.budgetUsed)} used</div>
          {snap.budgetUsed !== null && <div className="mt-3"><Progress value={snap.budgetUsed} marker={live ? snap.daysElapsed / snap.daysTotal : undefined} /></div>}
          <div className="text-xs mt-2 text-ink-600 tnum inline-flex items-center gap-1">Blended {inr(blended)} per {post ? '' : 'projected '}attendee <Tip text={DEF.cpa} /></div>
        </Card>
      </div>

      <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Registrations vs plan" subtitle={goal ? `Cumulative registrations against the planned curve to ${num(goal.registration_goal)}` : ''}>
          <div className="h-64">
            <ResponsiveContainer>
              <ComposedChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#efeff1" vertical={false} />
                <XAxis dataKey="day" tickFormatter={d => date(d)} minTickGap={36} tickLine={false} axisLine={{ stroke: '#e2e2e6' }} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={v => num(v)} width={56} />
                <Tooltip content={<ChartTip />} />
                <Area dataKey="actual" name="Registrations" type="monotone" stroke="#3a37b5" strokeWidth={2} fill="#3a37b5" fillOpacity={0.07} dot={false} connectNulls={false} />
                <Line dataKey="plan" name="Plan" type="monotone" stroke="#9b9ba6" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                <ReferenceLine x={s.asOf} stroke="#c9c9d0" label={{ value: 'today', position: 'insideTopRight', fontSize: 10, fill: '#6e6e7a' }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Needs attention" subtitle={`${snap.alerts.length} signal${snap.alerts.length === 1 ? '' : 's'} from the rules in the metric engine`}>
          {snap.alerts.length === 0 ? <p className="text-[13px] text-ink-500 py-6 text-center">Nothing outside thresholds.</p> :
            <ul className="space-y-2.5">{snap.alerts.slice(0, 6).map(a => <li key={a.id} className="flex gap-2.5">
              {a.severity === 'critical' ? <AlertOctagon className="size-4 text-bad-600 shrink-0 mt-0.5" /> : a.severity === 'warning' ? <AlertTriangle className="size-4 text-watch-500 shrink-0 mt-0.5" /> : <Info className="size-4 text-sky-600 shrink-0 mt-0.5" />}
              <div className="min-w-0"><p className="text-[13px] font-medium text-ink-900 leading-snug">{a.title}</p>{a.detail && <p className="text-xs text-ink-500 mt-0.5 leading-snug">{a.detail}</p>}
                {a.campaignId && <a href={`#/campaigns/${a.campaignId}`} className="text-xs text-brand-700 hover:underline inline-flex items-center gap-0.5 mt-0.5">Open campaign <ArrowRight className="size-3" /></a>}</div></li>)}</ul>}
          {live && <Button size="sm" className="mt-4 w-full" onClick={() => go('analyst?q=' + encodeURIComponent('What is driving the gap between our projection and the base goal, and what should we do first?'))}><Sparkles className="size-3.5" />Diagnose with the analyst</Button>}
        </Card>
      </div>

      <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-3">
        <Card title="Funnel" subtitle="Each bar shows the stage count; the rate is conversion from the previous stage">
          <FunnelBars stages={snap.funnel} recent={snap.phase === 'in-flight' ? { rate: snap.confirmation7d, base: 0.958 } : undefined} />
        </Card>
        <Card className="xl:col-span-2" title="Campaign scoreboard" subtitle="Ranked by cost per projected attendee (lower is better)" pad={false}
          action={<a href="#/analytics" className="text-xs text-brand-700 hover:underline">Full analysis</a>}>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full">
              <thead><tr>{['Campaign', 'Spend', 'Registrations', live ? 'Pace' : 'Show rate', post ? 'Attended' : 'Projected', 'Cost / attendee', 'Health'].map(h => <th key={h} className="px-3 py-2 text-left text-[11px] font-medium text-ink-500 bg-ink-50/70 border-y border-line">{h}</th>)}</tr></thead>
              <tbody>{ranked.map((m, i) => <tr key={m.campaign.id} className="hover:bg-ink-50/60 cursor-pointer" onClick={() => go('campaigns/' + m.campaign.id)}>
                <td className="px-3 py-2 text-[13px] font-medium border-b border-line/70"><span className="text-ink-400 tnum mr-2">{i + 1}</span>{m.campaign.name}</td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70">{inr(m.totals.spend_inr)}</td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70">{num(m.totals.new_regs)}</td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70">{live ? pct(m.paceVsPlan) : pct(m.showRate)}</td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70">{num(m.projectedAttendees)}</td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70">{inr(m.costPerProjectedAttendee)}</td>
                <td className="px-3 py-2 border-b border-line/70"><HealthBadge m={m} /></td></tr>)}</tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-2">
        <Card title="Confirmation health" subtitle="Leading indicator for attendance: share of new registrations that confirm">
          {snap.phase === 'in-flight' ? <>
            <div className="flex items-baseline gap-5">
              <div><div className={cls('text-2xl font-semibold tnum', (snap.confirmation7d ?? 1) < 0.85 && 'text-bad-700')}>{pct(snap.confirmation7d)}</div><div className="text-xs text-ink-500 inline-flex items-center gap-1">last 7 days <Tip text={DEF.confirmation7d} /></div></div>
              <div><div className="text-lg font-medium tnum text-ink-600">{pct(snap.confirmationPrev7d)}</div><div className="text-xs text-ink-500">prior 7 days</div></div>
              <div><div className="text-lg font-medium tnum text-ink-600">95.8%</div><div className="text-xs text-ink-500">2025 baseline</div></div>
            </div>
            <div className="h-28 mt-3"><ResponsiveContainer><BarChart data={confDaily} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} minTickGap={30} /><YAxis domain={[0, 1]} tickFormatter={v => pct(v)} tickLine={false} axisLine={false} width={44} ticks={[0, 0.5, 1]} />
              <Tooltip content={<ChartTip fmt={(v: number) => pct(v)} />} cursor={{ fill: '#f7f7f8' }} />
              <ReferenceLine y={0.958} stroke="#9b9ba6" strokeDasharray="3 3" />
              <Bar dataKey="rate" name="Daily confirmation rate" radius={[2, 2, 0, 0]}>{confDaily.map(d => <Cell key={d.key} fill={(d.rate ?? 1) < 0.85 ? '#d92d20' : '#3a37b5'} />)}</Bar>
            </BarChart></ResponsiveContainer></div>
          </> : <p className="text-[13px] text-ink-700">Registration has closed. Final: <strong className="tnum">{pct((snap.totals.confirmed_d + snap.totals.cancelled_d) / Math.max(1, snap.totals.new_regs), 1)}</strong> of registrants ever confirmed ({num(snap.totals.confirmed_d + snap.totals.cancelled_d)} of {num(snap.totals.new_regs)}); {num(snap.totals.cancelled_d)} later cancelled and {num(snap.totals.waitlisted_d)} were left on the waitlist.</p>}
        </Card>
        <Card title="Upcoming and overdue tasks" action={<a href="#/tasks" className="text-xs text-brand-700 hover:underline">All tasks</a>}>
          {tasks.length === 0 ? <p className="text-[13px] text-ink-500 py-4">{live ? 'No open tasks.' : 'Historical edition has no tasks.'}</p> :
            <ul className="divide-y divide-line/70">{tasks.map(t => { const late = t.due_date && t.due_date < today; return <li key={t.id} className="py-2 flex items-center gap-3">
              <span className={cls('size-1.5 rounded-full shrink-0', t.priority === 'urgent' ? 'bg-bad-600' : t.priority === 'high' ? 'bg-watch-500' : 'bg-ink-300')} />
              <span className="text-[13px] text-ink-800 truncate flex-1">{t.title}</span>
              <span className="text-xs text-ink-500 hidden sm:inline">{s.ownerName(t.owner_id)}</span>
              <span className={cls('text-xs tnum w-16 text-right', late ? 'text-bad-700 font-medium' : 'text-ink-500')}>{late ? 'Overdue' : date(t.due_date)}</span></li> })}</ul>}
        </Card>
      </div>
      {snap.edition.id === 'CF25' && snap.phase === 'post-event' && <div className="mt-4"><RootCauseCard /></div>}
    </>
  )
}

export function ChartTip({ active, payload, label, fmt }: any) {
  if (!active || !payload?.length) return null
  return <div className="rounded-md border border-line bg-white px-3 py-2 shadow-md text-xs">
    <div className="font-medium text-ink-800 mb-1">{typeof label === 'string' && /^\d{4}-/.test(label) ? date(label, { day: 'numeric', month: 'short', year: 'numeric' }) : label}</div>
    {payload.filter((p: any) => p.value !== undefined && p.value !== null).map((p: any) => <div key={p.dataKey} className="flex items-center gap-2 tnum"><span className="size-2 rounded-sm" style={{ background: p.color || p.stroke }} /><span className="text-ink-500">{p.name}</span><span className="ml-auto font-medium text-ink-900">{fmt ? fmt(p.value, p.dataKey) : num(p.value)}</span></div>)}
  </div>
}
