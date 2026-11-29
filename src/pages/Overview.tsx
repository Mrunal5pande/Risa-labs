import { RootCauseCard } from '../components/GrowthLevers'
import { useMemo, useState } from 'react'
import { ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine, BarChart, Bar, Cell } from 'recharts'
import { Sparkles, Presentation, Link2, SlidersHorizontal, Pin, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { useSession, usePref } from '../lib/session'
import { useSnap, usePrevWeek, weeklySummary, DEF } from '../lib/useSnap'
import { series, addDays } from '../lib/metrics'
import { inr, num, pct, date, cls } from '../lib/format'
import { Card, PageHeader, Tip, Badge, Progress, Skeleton, Button, Delta, Source, Sparkline, MenuButton } from '../components/ui'
import { go } from '../components/Shell'
import { FunnelBars, HealthBadge } from '../components/charts'
import { decisionList } from '../lib/decisions'
import { DecisionsStrip, AlertWorkList, GoalChart, AnnotationButton } from '../components/Work'

const CARDS = [['summary', 'This week in brief'], ['kpis', 'Headline numbers'], ['goal', 'Goal chart'], ['alerts', 'Needs attention'], ['funnel', 'Funnel'], ['scoreboard', 'Campaign scoreboard'], ['confirm', 'Confirmation health'], ['tasks', 'Tasks'], ['pins', 'Pinned answers']] as const

export default function Overview() {
  const s = useStore()
  const { persona } = useSession()
  const snap = useSnap()
  const prev = usePrevWeek()
  const [hidden, setHidden] = usePref<string[]>('homeHidden', [])
  const [pins, setPins] = usePref<{ q: string; a: string; at: string }[]>('pins', [])
  const [lastYear, setLastYear] = useState(false)
  const show = (k: string) => !hidden.includes(k)
  const confDaily = useMemo(() => {
    if (!snap) return []
    const ids = new Set(snap.campaigns.map(c => c.campaign.id))
    return series(s.facts, snap.edition, ids, s.asOf, 'day', addDays(s.asOf, -27)).map(r => ({ key: r.key, rate: r.new_regs >= 5 ? Math.min(1, (r.confirmed_d + r.cancelled_d) / r.new_regs) : null }))
  }, [snap, s.facts, s.asOf])
  const spark = useMemo(() => { const o: Record<string, number[]> = {}; if (!snap) return o
    for (const m of snap.campaigns) { const rows = series(s.facts, snap.edition, new Set([m.campaign.id]), s.asOf, 'day', addDays(s.asOf, -13)); o[m.campaign.id] = rows.map(r => r.new_regs) } return o }, [snap, s.facts, s.asOf])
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

  const head = persona?.role === 'head'
  const inStrip = new Set(head && s.isLive && snap.phase === 'in-flight' ? decisionList(s, snap).unowned.map(a => a.id) : [])
  const summary = weeklySummary(snap, prev)
  const shareLink = location.href.split('#')[0] + '#/share'
  const kpiPrev = prev
  return (
    <>
      <PageHeader title={head ? `Good to see you, ${persona!.short}` : 'Home'}
        description={live ? <>Mumbai 2027 at the end of {date(today, { day: 'numeric', month: 'long', year: 'numeric' })}: day {snap.daysElapsed} of {snap.daysTotal} of registration. The plan expects {pct(snap.planShare)} of sign-ups by today.</>
          : <>CampusFest 2025 at the end of {date(today, { day: 'numeric', month: 'long', year: 'numeric' })}. Move the date back to replay what the team could have seen mid-campaign.</>}
        actions={<>
          {live && head && <Button onClick={() => go('report?present=1')}><Presentation className="size-3.5" />Weekly review</Button>}
          {head && <Button onClick={() => { navigator.clipboard?.writeText(shareLink).then(() => s.toast('success', 'Read-only status link copied. Anyone with it can view, not edit.'), () => s.toast('info', shareLink)) }}><Link2 className="size-3.5" />Copy status link</Button>}
          <MenuButton label={<><SlidersHorizontal className="size-3.5" />Customise</>} items={CARDS.map(([k, l]) => ({ label: `${show(k) ? '✓ ' : '   '}${l}`, onClick: () => setHidden(show(k) ? [...hidden, k] : hidden.filter(x => x !== k)) }))} />
          {persona?.role !== 'viewer' && <Button variant="primary" onClick={() => go('analyst')}><Sparkles className="size-3.5" />Ask the analyst</Button>}
        </>} />

      {head && <DecisionsStrip snap={snap} />}

      {show('summary') && summary.length > 0 && <Card className="mb-4" title={<span className="inline-flex items-center gap-2">{post ? 'Final result' : 'This week in brief'} <Source kind="calculated" text="Written from the engine’s numbers by fixed rules, not by AI." /></span>}>
        <ul className="grid gap-1.5 md:grid-cols-2 text-[13px] text-ink-800">{summary.map((l, i) => <li key={i} className="flex gap-2"><span className="text-brand-600">•</span>{l}</li>)}</ul>
      </Card>}

      {show('kpis') && <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="sm:col-span-2" title={<span className="inline-flex items-center gap-1.5">{post ? 'Verified attendees' : 'Expected attendees'} <Tip text={post ? DEF.northStar : DEF.projected} /> <Source kind={live ? 'calculated' : 'observed'} /></span>}>
          <div className="flex items-end gap-3 flex-wrap">
            <div className="text-4xl font-semibold tracking-tight tnum">{num(outcome)}</div>
            {goal && <div className="text-[13px] text-ink-500 pb-1.5">of {num(goal.attendee_goal)} {goal.scenario === 'base' ? 'base goal' : `goal (${goal.version.toLowerCase()})`}</div>}
            {goal && <Badge tone={tone as any} className="mb-2">{tone === 'good' ? '✓ ' : tone === 'watch' ? '! ' : '✕ '}{pct(progress)} of goal</Badge>}
          </div>
          {live && <Delta now={outcome} prev={kpiPrev?.projectedAttendees} fmt={d => `${d >= 0 ? '+' : ''}${num(d)}`} label="vs a week ago" />}
          {goal && <div className="mt-3"><Progress value={progress} tone={tone as any} /></div>}
          <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
            <div><div className="text-ink-500">Gap to goal</div><div className={cls('font-semibold tnum text-[13px]', (snap.gap ?? 0) > 0 ? 'text-bad-700' : 'text-good-700')}>{snap.gap === null ? '—' : snap.gap > 0 ? `−${num(snap.gap)}` : `+${num(-snap.gap)}`}</div></div>
            {stretch && <div><div className="text-ink-500">Stretch target</div><div className="font-semibold tnum text-[13px]">{num(stretch.attendee_goal)} <span className="text-ink-400 font-normal">({pct(outcome / stretch.attendee_goal)})</span></div></div>}
            <div><div className="text-ink-500">{post ? 'Visits incl. day 2' : 'Attended so far'}</div><div className="font-semibold tnum text-[13px]">{post ? num(snap.totals.visits) : num(snap.actualAttendees)}</div></div>
          </div>
        </Card>
        <Card title={<span className="inline-flex items-center gap-1.5">Sign-ups <Tip text={DEF.pace} /></span>}>
          <div className="text-2xl font-semibold tnum">{num(snap.totals.new_regs)}</div>
          {live && kpiPrev && <div className="text-[11px] text-ink-600 tnum"><span className="text-good-700 font-medium">+{num(snap.totals.new_regs - kpiPrev.totals.new_regs)}</span> this week</div>}
          <div className="text-xs text-ink-500 mt-1">{goal ? <>Goal {num(goal.registration_goal)} · plan by today <Tip text={`${num(regsPlanToDate)} = ${num(goal.registration_goal)} × ${pct(snap.planShare, 1)} of the planned curve`}><span className="underline decoration-dotted cursor-help">{num(regsPlanToDate)}</span></Tip></> : '—'}</div>
          {goal && <div className="mt-3"><Progress value={snap.totals.new_regs / goal.registration_goal} marker={snap.planShare} tone={snap.totals.new_regs >= regsPlanToDate * 0.95 ? 'good' : 'watch'} /></div>}
          <div className="text-xs mt-2 tnum">{goal && <span className={snap.totals.new_regs >= regsPlanToDate ? 'text-good-700' : 'text-watch-700'}>{pct(snap.totals.new_regs / Math.max(1, regsPlanToDate))} of plan-to-date</span>}</div>
        </Card>
        <Card title={<span className="inline-flex items-center gap-1.5">Budget used <Tip text={DEF.budgetUsed} /></span>}>
          <div className="text-2xl font-semibold tnum">{inr(snap.totals.spend_inr, { compact: true })}</div>
          {live && kpiPrev && <div className="text-[11px] text-ink-600 tnum">{inr(snap.totals.spend_inr - kpiPrev.totals.spend_inr, { compact: true })} spent this week</div>}
          <div className="text-xs text-ink-500 mt-1"><Tip text={`${inr(snap.totals.spend_inr)} of ${inr(snap.budget)}`}><span className="cursor-help">of {inr(snap.budget, { compact: true })} · {pct(snap.budgetUsed)} used</span></Tip></div>
          {snap.budgetUsed !== null && <div className="mt-3"><Progress value={snap.budgetUsed} marker={live ? snap.daysElapsed / snap.daysTotal : undefined} /></div>}
          <div className="text-xs mt-2 text-ink-600 tnum inline-flex items-center gap-1">{inr(blended)} per {post ? '' : 'expected '}attendee <Tip text={DEF.cpa} /></div>
        </Card>
      </div>}

      <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-3">
        {show('goal') && <Card className="xl:col-span-2" title="Sign-ups against the plan" subtitle={goal ? `Cumulative sign-ups, the planned curve to ${num(goal.registration_goal)}, and where today’s pace lands` : ''}
          action={<div className="flex items-center gap-1">{live && <label className="text-[11px] text-ink-600 inline-flex items-center gap-1 mr-1"><input type="checkbox" checked={lastYear} onChange={e => setLastYear(e.target.checked)} />2025 overlay</label>}<AnnotationButton /><Button size="sm" variant="ghost" onClick={() => go('analyst?q=' + encodeURIComponent('Explain the sign-ups vs plan chart: are we ahead or behind, and why?'))}><Sparkles className="size-3.5" />Explain</Button></div>}>
          <GoalChart snap={snap} compareLastYear={lastYear} />
        </Card>}
        {show('alerts') && <Card className={show('goal') ? '' : 'xl:col-span-3'} title="Needs attention" subtitle={`${snap.alerts.length} signal${snap.alerts.length === 1 ? '' : 's'} from fixed rules. Give each an owner, then close it.`}>
          <AlertWorkList alerts={inStrip.size ? snap.alerts.filter(a => !inStrip.has(a.id)) : snap.alerts} limit={4} />
          {inStrip.size > 0 && <p className="text-[11px] text-ink-500 mt-2">{inStrip.size} critical alert{inStrip.size === 1 ? '' : 's'} with no owner {inStrip.size === 1 ? 'is' : 'are'} in the decisions strip above.</p>}
        </Card>}
      </div>

      <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-3">
        {show('funnel') && <Card title="Funnel" subtitle="Each bar is a stage; the rate is the share carried from the stage before">
          <FunnelBars stages={snap.funnel} recent={snap.phase === 'in-flight' ? { rate: snap.confirmation7d, base: 0.958 } : undefined} />
        </Card>}
        {show('scoreboard') && <Card className="xl:col-span-2" title="Campaign scoreboard" subtitle="Cheapest expected attendee first. Click a row to open the campaign." pad={false}
          action={<a href="#/analytics" className="text-xs text-brand-700 hover:underline">Full analysis</a>}>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full">
              <thead><tr>{['Campaign', 'Spend', 'Sign-ups', 'Last 14 days', live ? 'Pace' : 'Show rate', post ? 'Attended' : 'Expected', 'Cost / attendee', 'Health'].map((h, i) => <th key={h} className={cls('px-3 py-2 text-[11px] font-medium text-ink-500 bg-ink-50/70 border-y border-line', i > 0 && i < 7 ? 'text-right' : 'text-left')}>{h}</th>)}</tr></thead>
              <tbody>{ranked.map((m, i) => <tr key={m.campaign.id} className="hover:bg-ink-50/60 cursor-pointer" onClick={() => go('campaigns/' + m.campaign.id)}>
                <td className="px-3 py-2 text-[13px] font-medium border-b border-line/70"><span className="text-ink-400 tnum mr-2">{i + 1}</span><a href={`#/campaigns/${m.campaign.id}`} className="hover:text-brand-700">{m.campaign.name}</a></td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70 text-right">{inr(m.totals.spend_inr)}</td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70 text-right">{num(m.totals.new_regs)}</td>
                <td className="px-3 py-2 border-b border-line/70 text-right"><Sparkline values={spark[m.campaign.id] || []} /></td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70 text-right">{live ? pct(m.paceVsPlan) : pct(m.showRate)}</td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70 text-right">{num(m.projectedAttendees)}</td>
                <td className="px-3 py-2 text-[13px] tnum border-b border-line/70 text-right">{inr(m.costPerProjectedAttendee)}</td>
                <td className="px-3 py-2 border-b border-line/70"><HealthBadge m={m} /></td></tr>)}</tbody>
            </table>
          </div>
        </Card>}
      </div>

      <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-2">
        {show('confirm') && <Card title="Confirmation health" subtitle="The early warning for attendance: share of new sign-ups that confirm">
          {snap.phase === 'in-flight' ? <>
            <div className="flex items-baseline gap-5">
              <div><div className={cls('text-2xl font-semibold tnum', (snap.confirmation7d ?? 1) < 0.85 && 'text-bad-700')}>{pct(snap.confirmation7d)}</div><div className="text-xs text-ink-500 inline-flex items-center gap-1">last 7 days <Tip text={DEF.confirmation7d} /></div></div>
              <div><div className="text-lg font-medium tnum text-ink-600">{pct(snap.confirmationPrev7d)}</div><div className="text-xs text-ink-500">7 days before</div></div>
              <div><div className="text-lg font-medium tnum text-ink-600">95.8%</div><div className="text-xs text-ink-500">2025 normal</div></div>
            </div>
            <div className="h-28 mt-3"><ResponsiveContainer><BarChart data={confDaily} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} minTickGap={30} /><YAxis domain={[0, 1]} tickFormatter={v => pct(v)} tickLine={false} axisLine={false} width={44} ticks={[0, 0.5, 1]} />
              <Tooltip content={<ChartTip fmt={(v: number) => pct(v)} />} cursor={{ fill: '#f7f7f8' }} />
              <ReferenceLine y={0.958} stroke="#9b9ba6" strokeDasharray="3 3" />
              {s.annotations.filter(a => a.edition_id === s.editionId && a.day >= addDays(s.asOf, -27) && a.day <= s.asOf).map(a => <ReferenceLine key={a.id} x={a.day} stroke="#d97706" strokeDasharray="2 2" />)}
              <Bar dataKey="rate" name="Confirmed that day" radius={[2, 2, 0, 0]}>{confDaily.map(d => <Cell key={d.key} fill={(d.rate ?? 1) < 0.85 ? '#d92d20' : '#3a37b5'} />)}</Bar>
            </BarChart></ResponsiveContainer></div>
            <p className="text-[11px] text-ink-500 mt-1">Red bars: days below 85%. Orange lines: chart notes (for example the WhatsApp template change).</p>
          </> : <p className="text-[13px] text-ink-700">Registration has closed. Final: <strong className="tnum">{pct((snap.totals.confirmed_d + snap.totals.cancelled_d) / Math.max(1, snap.totals.new_regs), 1)}</strong> of sign-ups ever confirmed ({num(snap.totals.confirmed_d + snap.totals.cancelled_d)} of {num(snap.totals.new_regs)}); {num(snap.totals.cancelled_d)} later cancelled and {num(snap.totals.waitlisted_d)} were left on the waitlist.</p>}
        </Card>}
        {show('tasks') && <Card title="Due soon and overdue" action={<a href="#/tasks" className="text-xs text-brand-700 hover:underline">All tasks</a>}>
          {tasks.length === 0 ? <p className="text-[13px] text-ink-500 py-4">{live ? 'No open tasks.' : 'The 2025 data has no tasks.'}</p> :
            <ul className="divide-y divide-line/70">{tasks.map(t => { const late = t.due_date && t.due_date < today; return <li key={t.id} className="py-2 flex items-center gap-3">
              <span className={cls('size-1.5 rounded-full shrink-0', t.priority === 'urgent' ? 'bg-bad-600' : t.priority === 'high' ? 'bg-watch-500' : 'bg-ink-300')} />
              <a href={`#/tasks?task=${t.id}`} className="text-[13px] text-ink-800 truncate flex-1 hover:text-brand-700">{t.title}</a>
              <span className="text-xs text-ink-500 hidden sm:inline">{s.ownerName(t.owner_id)}</span>
              <span className={cls('text-xs tnum w-20 text-right', late ? 'text-bad-700 font-medium' : 'text-ink-500')}>{late ? 'Overdue' : date(t.due_date)}</span></li> })}</ul>}
        </Card>}
      </div>
      {show('pins') && pins.length > 0 && <Card className="mt-4" title={<span className="inline-flex items-center gap-1.5"><Pin className="size-3.5" />Pinned analyst answers</span>}>
        <ul className="grid gap-3 md:grid-cols-2">{pins.map((p, i) => <li key={i} className="rounded-md border border-line p-3"><div className="flex items-start gap-2"><div className="text-[12px] font-medium text-ink-900 flex-1">{p.q}</div><button aria-label="Unpin" onClick={() => setPins(pins.filter((_, j) => j !== i))} className="text-ink-400 hover:text-ink-700"><X className="size-3.5" /></button></div>
          <p className="text-[12px] text-ink-600 mt-1 line-clamp-4 whitespace-pre-wrap">{p.a.replace(/[#*|]/g, '').slice(0, 400)}</p><div className="text-[10px] text-ink-400 mt-1">Pinned {date(p.at)} · numbers as of when asked</div></li>)}</ul>
      </Card>}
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
