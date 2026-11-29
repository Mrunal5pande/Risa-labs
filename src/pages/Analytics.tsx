import { useMemo, useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, LineChart, Line, ReferenceLine } from 'recharts'
import { useStore } from '../lib/store'
import { useSnap, DEF } from '../lib/useSnap'
import { series, snapshot, type CampaignMetrics } from '../lib/metrics'
import { inr, num, pct, date, channelLabel, cls } from '../lib/format'
import { Card, PageHeader, Tip, Segmented, Select, Button, Th, Td, Empty } from '../components/ui'
import { FunnelBars, HealthBadge, SERIES_COLORS } from '../components/charts'
import { ChartTip } from './Overview'
import { SignupFormCard } from '../components/GrowthLevers'

type MetricOpt = 'new_regs' | 'spend_inr' | 'new_people' | 'confirmed' | 'cost_per_reg'
const METRICS: { value: MetricOpt; label: string }[] = [
  { value: 'new_regs', label: 'Registrations' }, { value: 'new_people', label: 'Identified people' }, { value: 'confirmed', label: 'Confirmations' },
  { value: 'spend_inr', label: 'Spend' }, { value: 'cost_per_reg', label: 'Cost per registration' }]
type SortKey = 'name' | 'spend' | 'regs' | 'regRate' | 'form' | 'conf' | 'pace' | 'proj' | 'cpr' | 'cpa' | 'optout'

export default function Analytics() {
  const s = useStore()
  const ed = s.edition
  const allCamps = s.campaigns.filter(c => c.edition_id === s.editionId)
  const [selected, setSelected] = useState<string[]>([])
  const [channel, setChannel] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [grain, setGrain] = useState<'day' | 'week'>('week')
  const [metric, setMetric] = useState<MetricOpt>('new_regs')
  const [sort, setSort] = useState<{ k: SortKey; dir: 'asc' | 'desc' }>({ k: 'cpa', dir: 'asc' })
  const filters = { campaignIds: selected, channels: channel ? [channel] : [], statuses: status ? [status] : [], from: from || undefined }
  const snap = useSnap(filters)
  const live = ed?.kind === 'live'

  // 2025 benchmark rates at registration close (comparable pre-event state)
  const bench = useMemo(() => {
    const e25 = s.editions.find(e => e.id === 'CF25'); if (!e25) return undefined
    const b = snapshot({ edition: e25, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf: '2025-04-11' })
    const ch = snapshot({ edition: e25, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf: '2025-04-20' })
    return { form: { completion: ch.form.completion, startRate: ch.form.startRate }, funnel: Object.fromEntries(b.funnel.map(f => [f.key, f.rate])), byChannel: Object.fromEntries(ch.campaigns.map(m => [m.campaign.channel, m])) as Record<string, CampaignMetrics> }
  }, [s.editions, s.campaigns, s.facts, s.targets])

  const camps = snap?.campaigns.filter(m => !m.campaign.is_system) || []
  const trend = useMemo(() => {
    if (!snap || !ed) return []
    const out: Record<string, any>[] = []
    const map = new Map<string, Record<string, any>>()
    for (const m of camps) {
      for (const r of series(s.facts, ed, new Set([m.campaign.id]), s.asOf, grain, from || undefined)) {
        const row = map.get(r.key) || { key: r.key }
        const v = metric === 'confirmed' ? r.confirmed_d + r.cancelled_d : metric === 'cost_per_reg' ? null : (r as any)[metric]
        row[m.campaign.id] = v
        if (metric === 'cost_per_reg') { row['_s' + m.campaign.id] = r.spend_inr; row['_r' + m.campaign.id] = r.new_regs; row[m.campaign.id] = r.new_regs ? Math.round(r.spend_inr / r.new_regs) : null }
        map.set(r.key, row)
      }
    }
    out.push(...[...map.values()].sort((a, b) => a.key.localeCompare(b.key)))
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, s.facts, s.asOf, grain, metric, from])

  const sorted = useMemo(() => {
    const val = (m: CampaignMetrics): number | string => ({ name: m.campaign.name, spend: m.totals.spend_inr, regs: m.totals.new_regs, regRate: m.regRate ?? -1, form: m.formCompletion ?? -1, conf: m.confirmation7d ?? -1, pace: m.paceVsPlan ?? -1, proj: m.projectedAttendees, cpr: m.costPerReg ?? 1e9, cpa: m.costPerProjectedAttendee ?? 1e9, optout: m.optOutRate ?? -1 })[sort.k]
    return [...camps].sort((a, b) => { const x = val(a), y = val(b); const c = typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number); return sort.dir === 'asc' ? c : -c })
  }, [camps, sort])
  const th = (k: SortKey, label: string, tip?: string) => <Th className={k === 'name' ? '' : 'text-right'} onClick={() => setSort(p => ({ k, dir: p.k === k && p.dir === 'asc' ? 'desc' : 'asc' }))} sorted={sort.k === k ? sort.dir : null}>{label}{tip && <span className="ml-1 inline-block align-middle" onClick={e => e.stopPropagation()}><Tip text={tip} /></span>}</Th>

  if (!snap || !ed) return null
  const totalProj = snap.projectedAttendees
  const restored = snap.campaigns.reduce((a, m) => a + m.projectedIfConfirmationRestored, 0)
  const goal = snap.targets.primary, stretch = snap.targets.stretch
  const channels = [...new Set(allCamps.map(c => c.channel))]
  const filtered = selected.length || channel || status || from
  const fmt = (v: number) => metric === 'spend_inr' || metric === 'cost_per_reg' ? inr(v) : num(v)

  return (
    <>
      <PageHeader title="Growth analytics" description="Funnel, campaign economics, trends and forecast. Every figure is computed from the daily fact table for the filters below; nothing is hard-coded." />
      <div className="flex flex-wrap items-end gap-3 mb-4 bg-white border border-line rounded-lg p-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-ink-700 mb-1.5">Campaigns</div>
          <div className="flex flex-wrap gap-1.5">
            {allCamps.filter(c => !c.is_system).map(c => { const on = selected.includes(c.id); return <button key={c.id} onClick={() => setSelected(x => on ? x.filter(i => i !== c.id) : [...x, c.id])}
              className={cls('h-7 px-2.5 rounded-md text-xs font-medium border transition-colors', on ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-ink-700 border-line hover:bg-ink-50')}>{c.name}</button> })}
          </div>
        </div>
        <label className="text-xs"><span className="block font-medium text-ink-700 mb-1">Channel</span><Select value={channel} onChange={e => setChannel(e.target.value)} className="w-40"><option value="">All channels</option>{channels.map(c => <option key={c} value={c}>{channelLabel(c)}</option>)}</Select></label>
        <label className="text-xs"><span className="block font-medium text-ink-700 mb-1">Status</span><Select value={status} onChange={e => setStatus(e.target.value)} className="w-32"><option value="">Any</option>{['planned', 'active', 'paused', 'completed', 'stopped'].map(x => <option key={x}>{x}</option>)}</Select></label>
        <label className="text-xs"><span className="block font-medium text-ink-700 mb-1">From</span><input type="date" value={from} min={ed.campaign_start} max={s.asOf} onChange={e => setFrom(e.target.value)} className="h-8.5 rounded-md border border-line px-2 text-[13px]" /></label>
        {filtered && <Button variant="ghost" onClick={() => { setSelected([]); setChannel(''); setStatus(''); setFrom('') }}>Clear filters</Button>}
      </div>
      {from && <p className="text-xs text-watch-700 -mt-2 mb-3">A start date shows flows within the window. Registration states (confirmed, cancelled) then count only changes inside the window.</p>}

      {camps.length === 0 ? <Card><Empty title="No campaigns match these filters" body="Clear a filter to see results." /></Card> : <>
        <div className="grid gap-4 grid-cols-1 xl:grid-cols-3">
          <Card title="Funnel and bottleneck" subtitle={live ? 'Stage conversion compared with CampusFest 2025 at registration close' : 'Stage conversion for the selected campaigns'}>
            <FunnelBars stages={snap.funnel} benchmark={live ? bench?.funnel : undefined} recent={snap.phase === 'in-flight' ? { rate: snap.confirmation7d, base: 0.958 } : undefined} />
            <p className="text-[11px] text-ink-500 mt-3 leading-relaxed">Impressions and clicks are anonymous platform counts and are not unique people. "Identified people" onwards are person-level and deduplicated.</p>
          </Card>
          <Card className="xl:col-span-2" title={`${METRICS.find(m => m.value === metric)!.label} by ${grain}`} subtitle="Stacked by campaign"
            action={<div className="flex gap-2"><Select value={metric} onChange={e => setMetric(e.target.value as MetricOpt)} className="w-44 h-7 text-xs">{METRICS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</Select>
              <Segmented value={grain} onChange={setGrain} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} /></div>}>
            <div className="h-72">
              <ResponsiveContainer>
                {metric === 'cost_per_reg' ? <LineChart data={trend} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid stroke="#efeff1" vertical={false} /><XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} minTickGap={24} /><YAxis tickLine={false} axisLine={false} tickFormatter={v => inr(v)} width={56} />
                  <Tooltip content={<ChartTip fmt={(v: number) => inr(v)} />} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  {camps.map((m, i) => <Line key={m.campaign.id} dataKey={m.campaign.id} name={m.campaign.name} stroke={SERIES_COLORS[i % 8]} dot={false} strokeWidth={1.75} connectNulls />)}
                </LineChart> : <BarChart data={trend} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid stroke="#efeff1" vertical={false} /><XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} minTickGap={24} /><YAxis tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} width={56} />
                  <Tooltip content={<ChartTip fmt={(v: number) => fmt(v)} />} cursor={{ fill: '#f7f7f8' }} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  {camps.map((m, i) => <Bar key={m.campaign.id} dataKey={m.campaign.id} name={m.campaign.name} stackId="a" fill={SERIES_COLORS[i % 8]} />)}
                </BarChart>}
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <Card className="mt-4" pad={false} title="Campaign comparison" subtitle="Click a column to sort. Health compares each campaign with the edition median cost per projected attendee and its own plan.">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full"><thead><tr>
              {th('name', 'Campaign')}{th('spend', 'Spend')}{th('regs', 'Registrations')}{th('regRate', 'Reg. rate', DEF.regRate)}{th('form', 'Form done', DEF.formCompletion)}{th('conf', 'Confirm 7d', DEF.confirmation7d)}
              {live && th('pace', 'Pace', DEF.pace)}{th('proj', snap.phase === 'post-event' ? 'Attended' : 'Projected', DEF.projected)}{th('cpr', 'Cost / reg', DEF.cpr)}{th('cpa', 'Cost / attendee', DEF.cpa)}{th('optout', 'Opt-out', DEF.optOut)}<Th>Health</Th>
            </tr></thead>
              <tbody>{sorted.map(m => { const b = bench?.byChannel[m.campaign.channel]; return <tr key={m.campaign.id} className="hover:bg-ink-50/60">
                <Td><a href={`#/campaigns/${m.campaign.id}`} className="font-medium hover:text-brand-700">{m.campaign.name}</a><div className="text-[11px] text-ink-500">{channelLabel(m.campaign.channel)}</div></Td>
                <Td className="text-right tnum">{inr(m.totals.spend_inr)}{m.campaign.budget_inr ? <div className="text-[11px] text-ink-500">{pct(m.budgetUsed)} of {inr(m.campaign.budget_inr, { compact: true })}</div> : null}</Td>
                <Td className="text-right tnum">{num(m.totals.new_regs)}</Td><Td className="text-right tnum">{pct(m.regRate)}</Td><Td className={cls('text-right tnum', (m.formCompletion ?? 1) < 0.5 && 'text-bad-700 font-medium')}>{pct(m.formCompletion)}{live && b?.formCompletion ? <div className="text-[11px] text-ink-500">2025: {pct(b.formCompletion)}</div> : null}</Td>
                <Td className={cls('text-right tnum', (m.confirmation7d ?? 1) < 0.85 && 'text-bad-700 font-medium')}>{pct(m.confirmation7d)}</Td>
                {live && <Td className={cls('text-right tnum', (m.paceVsPlan ?? 1) < 0.8 && 'text-bad-700 font-medium')}>{pct(m.paceVsPlan)}</Td>}
                <Td className="text-right tnum">{num(m.projectedAttendees)}</Td><Td className="text-right tnum">{inr(m.costPerReg)}</Td>
                <Td className="text-right tnum">{inr(m.costPerProjectedAttendee)}{live && b?.costPerAttendee ? <div className="text-[11px] text-ink-500">2025: {inr(b.costPerAttendee)}</div> : null}</Td>
                <Td className="text-right tnum">{pct(m.optOutRate, 1)}</Td><Td><HealthBadge m={m} /></Td></tr> })}</tbody>
            </table>
          </div>
        </Card>

        <div className="mt-4"><SignupFormCard snap={snap} bench={live ? bench?.form : undefined} /></div>

        <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-2">
          <Card title="Budget versus outcome" subtitle="Share of spend against share of projected attendees. Bars far apart signal misallocation.">
            <div className="h-64"><ResponsiveContainer>
              <BarChart data={camps.map(m => ({ name: m.campaign.name, spend: m.totals.spend_inr / Math.max(1, snap.totals.spend_inr), att: m.projectedAttendees / Math.max(1, camps.reduce((a, x) => a + x.projectedAttendees, 0)) }))} layout="vertical" margin={{ left: 40, right: 16 }}>
                <CartesianGrid stroke="#efeff1" horizontal={false} /><XAxis type="number" tickFormatter={v => pct(v)} tickLine={false} /><YAxis type="category" dataKey="name" width={140} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip content={<ChartTip fmt={(v: number) => pct(v, 1)} />} cursor={{ fill: '#f7f7f8' }} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="spend" name="Share of spend" fill="#c9c9d0" barSize={8} /><Bar dataKey="att" name="Share of attendees" fill="#3a37b5" barSize={8} />
              </BarChart></ResponsiveContainer></div>
          </Card>
          <Card title="Forecast" subtitle={snap.phase === 'post-event' ? 'Final outcome' : 'Projected final verified attendees, with the main what-if'}>
            {snap.phase === 'post-event' ? <p className="text-[13px] text-ink-700">The event has happened: {num(snap.actualAttendees)} verified unique attendees{goal ? ` against a goal of ${num(goal.attendee_goal)} (${pct(snap.actualAttendees / goal.attendee_goal)})` : ''}.</p> : <>
              <div className="h-44"><ResponsiveContainer>
                <BarChart data={[{ n: 'Projected now', v: totalProj }, { n: 'If confirmations recover', v: Math.round(restored) }, ...(snap.formTest?.rollout ? [{ n: '+ short form for all', v: Math.round(restored) + snap.formTest.rollout.extraAttendees }] : [])]} margin={{ top: 16, right: 16, left: -4 }}>
                  <CartesianGrid stroke="#efeff1" vertical={false} /><XAxis dataKey="n" tickLine={false} /><YAxis tickLine={false} axisLine={false} width={48} />
                  <Tooltip content={<ChartTip />} cursor={{ fill: '#f7f7f8' }} />
                  {goal && <ReferenceLine ifOverflow="extendDomain" y={goal.attendee_goal} stroke="#079455" strokeDasharray="4 3" label={{ value: `Base ${num(goal.attendee_goal)}`, position: 'insideTopLeft', fontSize: 10, fill: '#067647' }} />}
                  {stretch && <ReferenceLine ifOverflow="extendDomain" y={stretch.attendee_goal} stroke="#9b9ba6" strokeDasharray="4 3" label={{ value: `Stretch ${num(stretch.attendee_goal)}`, position: 'insideTopLeft', fontSize: 10, fill: '#6e6e7a' }} />}
                  <Bar dataKey="v" name="Attendees" fill="#3a37b5" barSize={56} radius={[3, 3, 0, 0]} />
                </BarChart></ResponsiveContainer></div>
              <p className="text-xs text-ink-600 mt-2 leading-relaxed">Restoring the 7-day confirmation rate to the 2025 baseline for the registrations still to come is worth about <strong className="tnum">{num(restored - totalProj)}</strong> attendees. Past registrations keep their observed confirmation quality.{snap.formTest?.rollout ? <> Rolling out the short sign-up form adds about <strong className="tnum">{num(snap.formTest.rollout.extraAttendees)}</strong> more.</> : null} <Tip text={DEF.projected} /></p>
            </>}
          </Card>
        </div>
      </>}
    </>
  )
}
