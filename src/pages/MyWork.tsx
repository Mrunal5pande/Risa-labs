import { useMemo, useState } from 'react'
import { CheckCircle2, Circle, ClipboardPlus, Sparkles, ArrowRight, Trophy } from 'lucide-react'
import { useStore } from '../lib/store'
import { useSession } from '../lib/session'
import { useSnap, usePrevWeek, DEF } from '../lib/useSnap'
import { series, addDays, evaluateExperiment } from '../lib/metrics'
import { inr, num, pct, date, cls } from '../lib/format'
import { Card, PageHeader, Button, Empty, Skeleton, Sparkline, Tip, Badge } from '../components/ui'
import { HealthBadge } from '../components/charts'
import { AlertWorkList, QuickLog } from '../components/Work'
import { routeQuery, go } from '../components/Shell'
import { useTaskActions } from './Tasks'

export default function MyWork() {
  const s = useStore(); const { persona } = useSession()
  const snap = useSnap(); const prev = usePrevWeek()
  const [logOpen, setLogOpen] = useState(() => !!routeQuery().get('log'))
  const only = routeQuery().get('c')
  const { setStatus } = useTaskActions()
  const me = persona?.ownerId
  const mine = useMemo(() => s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system && (only ? c.id === only : (persona?.role === 'head' ? true : c.owner_id === me))), [s.campaigns, s.editionId, me, only, persona])
  const spark = useMemo(() => { const o: Record<string, number[]> = {}; if (!snap) return o; for (const c of mine) o[c.id] = series(s.facts, snap.edition, new Set([c.id]), s.asOf, 'day', addDays(s.asOf, -13)).map(r => r.new_regs); return o }, [mine, snap, s.facts, s.asOf])
  if (!snap) return <Skeleton className="h-72" />
  if (!s.isLive) return <><PageHeader title="My work" description="Your campaigns, today’s results, your tasks and alerts." /><Card><Empty title="My work is for the live Mumbai 2027 edition" body="2025 is a finished, read-only edition." action={<Button onClick={() => s.setEditionId('MUM27')}>Switch to Mumbai 2027</Button>} /></Card></>
  const ids = new Set(mine.map(c => c.id))
  const myAlerts = snap.alerts.filter(a => (a.campaignId && ids.has(a.campaignId)) || s.alertStates.find(x => x.alert_key === a.id && x.owner_id === me))
  const myTasks = s.tasks.filter(t => t.edition_id === s.editionId && t.status !== 'done' && t.owner_id === me).sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9'))
  const due = myTasks.filter(t => t.due_date && t.due_date <= addDays(s.asOf, 2))
  const logged = mine.filter(c => s.facts.some(f => f.campaign_id === c.id && f.day === s.asOf && f.origin === 'user'))
  const exps = s.experiments.filter(e => e.edition_id === s.editionId && e.campaign_id && ids.has(e.campaign_id)).map(e => evaluateExperiment(e, snap))
  const amb = mine.find(c => c.channel === 'ambassadors')
  const steps = [
    { done: logged.length === mine.length && mine.length > 0, label: `Log results for ${date(s.asOf)}`, sub: `${logged.length} of ${mine.length} campaigns logged`, act: () => setLogOpen(true) },
    { done: due.length === 0, label: due.length ? `${due.length} task${due.length > 1 ? 's' : ''} due by ${date(addDays(s.asOf, 2))}` : 'No tasks due in the next 2 days', sub: myTasks.length ? `${myTasks.length} open in total` : 'Nothing open', act: () => go('tasks') },
    { done: myAlerts.length === 0, label: myAlerts.length ? `${myAlerts.length} alert${myAlerts.length > 1 ? 's' : ''} on your campaigns` : 'No alerts on your campaigns', sub: 'Take ownership or mark handled', act: () => document.getElementById('my-alerts')?.scrollIntoView({ behavior: 'smooth' }) },
  ]
  return <>
    <PageHeader title={`My work${persona ? ` · ${persona.short}` : ''}`} description={<>Your campaigns as of the end of {date(s.asOf, { day: 'numeric', month: 'long' })}. {mine.length ? `You own ${mine.length} live campaign${mine.length > 1 ? 's' : ''}.` : ''}</>}
      actions={<><Button onClick={() => go('analyst?q=' + encodeURIComponent(`How are my campaigns (${mine.map(c => c.name).join(', ')}) doing this week, and what should I do first?`))}><Sparkles className="size-3.5" />Ask about my campaigns</Button><Button variant="primary" onClick={() => setLogOpen(true)}><ClipboardPlus className="size-3.5" />Log results</Button></>} />
    <Card className="mb-4" title="Today’s checklist">
      <ol className="grid gap-2 md:grid-cols-3">{steps.map((st, i) => <li key={i}><button onClick={st.act} className={cls('w-full text-left flex gap-2.5 rounded-md border px-3 py-2.5 hover:bg-ink-50', st.done ? 'border-good-200 bg-good-50/40' : 'border-line')}>
        {st.done ? <CheckCircle2 className="size-4.5 text-good-600 shrink-0 mt-0.5" /> : <Circle className="size-4.5 text-ink-300 shrink-0 mt-0.5" />}
        <span><span className={cls('block text-[13px] font-medium', st.done ? 'text-good-800' : 'text-ink-900')}>{st.label}</span><span className="block text-[11px] text-ink-500">{st.sub}</span></span></button></li>)}</ol>
    </Card>
    {logOpen && <Card className="mb-4" title={`Log results · ${mine.length} campaign${mine.length > 1 ? 's' : ''}`} subtitle="One row per campaign. Leave a row empty to skip it." action={<Button size="sm" variant="ghost" onClick={() => setLogOpen(false)}>Close</Button>}>
      <QuickLog campaigns={mine} />
    </Card>}
    {mine.length === 0 ? <Card><Empty title="You don’t own a live campaign" body="Ask the marketing head to assign you one, or browse all campaigns." action={<Button onClick={() => go('campaigns')}>All campaigns</Button>} /></Card> :
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 mb-4">{mine.map(c => { const m = snap.campaigns.find(x => x.campaign.id === c.id); const p = prev?.campaigns.find(x => x.campaign.id === c.id); if (!m) return null
        return <Card key={c.id} title={<a href={`#/campaigns/${c.id}`} className="hover:text-brand-700">{c.name}</a>} subtitle={`${c.status} · ${c.bet_id ? 'bet ' + c.bet_id : 'always-on'}`} action={<HealthBadge m={m} />}>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div><div className="text-ink-500">Sign-ups</div><div className="text-[15px] font-semibold tnum">{num(m.totals.new_regs)}</div>{p && <div className="text-[10px] text-good-700 tnum">+{num(m.totals.new_regs - p.totals.new_regs)} this week</div>}</div>
            <div><div className="text-ink-500 inline-flex gap-1">Pace <Tip text={DEF.pace} /></div><div className={cls('text-[15px] font-semibold tnum', (m.paceVsPlan ?? 1) < 0.85 && 'text-bad-700')}>{pct(m.paceVsPlan)}</div><div className="text-[10px] text-ink-500">of plan</div></div>
            <div><div className="text-ink-500">Cost / attendee</div><div className="text-[15px] font-semibold tnum">{inr(m.costPerProjectedAttendee)}</div><div className="text-[10px] text-ink-500">{num(m.projectedAttendees)} expected</div></div>
          </div>
          <div className="flex items-center justify-between mt-3"><Sparkline values={spark[c.id] || []} width={120} height={24} /><span className="text-[10px] text-ink-400">sign-ups, last 14 days</span></div>
          {m.healthReason && <p className="text-[11px] text-ink-500 mt-2">{m.healthReason}</p>}
          <div className="flex gap-1.5 mt-3"><Button size="sm" onClick={() => go(`mywork?log=1&c=${c.id}`)}>Log</Button><Button size="sm" variant="ghost" onClick={() => go('campaigns/' + c.id)}>Open <ArrowRight className="size-3" /></Button>
            <Button size="sm" variant="ghost" onClick={() => go('analyst?q=' + encodeURIComponent(`What is going on with ${c.name}, and what should I do this week?`))}><Sparkles className="size-3" />Ask</Button></div>
        </Card> })}</div>}
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="Alerts on my campaigns" subtitle="Take ownership, create a task or mark handled"><div id="my-alerts" /><AlertWorkList alerts={myAlerts} limit={6} empty="Nothing on your campaigns is outside the thresholds." /></Card>
      <Card title={`My open tasks (${myTasks.length})`} action={<a href="#/tasks" className="text-xs text-brand-700 hover:underline">All tasks</a>}>
        {myTasks.length === 0 ? <p className="text-[13px] text-ink-500 py-4">Nothing open. Use quick add on the Tasks page to plan the week.</p> :
          <ul className="divide-y divide-line/70">{myTasks.slice(0, 8).map(t => { const late = t.due_date && t.due_date < s.asOf; return <li key={t.id} className="py-2 flex items-center gap-2.5">
            <button aria-label={`Complete ${t.title}`} onClick={() => setStatus(t, 'done')} className="size-4 rounded border border-ink-300 hover:border-brand-600 shrink-0" />
            <a href={`#/tasks?task=${t.id}`} className="text-[13px] text-ink-800 flex-1 truncate hover:text-brand-700">{t.title}</a>
            {t.priority === 'urgent' && <Badge tone="bad">urgent</Badge>}<span className={cls('text-xs tnum', late ? 'text-bad-700 font-medium' : 'text-ink-500')}>{late ? 'Overdue' : date(t.due_date)}</span></li> })}</ul>}
      </Card>
      {exps.length > 0 && <Card title="My experiments">
        <ul className="space-y-2">{exps.map(v => <li key={v.exp.id} className="flex items-center gap-2 text-[13px]"><span className="flex-1"><span className="font-medium">{v.exp.id}</span> · {v.exp.name}</span>
          <Badge tone={v.verdict === 'scale' ? 'good' : v.verdict === 'stop' ? 'bad' : v.verdict === 'hold' ? 'watch' : 'neutral'}>{v.verdict === 'insufficient data' ? 'not enough data' : v.verdict}</Badge></li>)}</ul>
        <p className="text-[11px] text-ink-500 mt-2">The marketing head records scale or stop decisions.</p>
      </Card>}
      {amb && <Card title={<span className="inline-flex items-center gap-1.5"><Trophy className="size-3.5" />Ambassador leaderboard</span>} subtitle="Each ambassador’s sign-ups and pay slab" action={<a href={`#/campaigns/${amb.id}?tab=ambassadors`} className="text-xs text-brand-700 hover:underline">Open</a>}>
        <ul className="text-[13px] divide-y divide-line/70">{s.ambassadors.filter(a => a.campaign_id === amb.id).slice(0, 5).map((a, i) => <li key={a.id} className="py-1.5 flex gap-2"><span className="text-ink-400 tnum w-4">{i + 1}</span><span className="flex-1">{a.name}</span><span className="text-ink-500 text-xs">{a.college}</span><span className="tnum font-medium w-8 text-right">{a.regs_to_date}</span></li>)}</ul>
      </Card>}
    </div>
  </>
}
