import { useMemo, useRef, useState } from 'react'
import { Download, Sparkles, Bookmark } from 'lucide-react'
import { useSession, usePref } from '../lib/session'
import { routeQuery, go } from '../components/Shell'
import { GoalChart, AnnotationButton } from '../components/Work'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, LineChart, Line, ReferenceLine } from 'recharts'
import { useStore } from '../lib/store'
import { useSnap, useSnapAt, DEF } from '../lib/useSnap'
import { series, snapshot, addDays, type CampaignMetrics } from '../lib/metrics'
import { inr, num, pct, date, channelLabel, cls } from '../lib/format'
import { Card, PageHeader, Tip, Segmented, Select, Button, Th, Td, Empty, Tabs, MenuButton, downloadCsv, Delta, DateButton } from '../components/ui'
import { FunnelBars, HealthBadge, SERIES_COLORS } from '../components/charts'
import { ChartTip } from './Overview'
import { SignupFormCard } from '../components/GrowthLevers'

type MetricOpt = 'new_regs' | 'spend_inr' | 'new_people' | 'confirmed' | 'cost_per_reg'
const METRICS: { value: MetricOpt; label: string }[] = [
  { value: 'new_regs', label: 'Registrations' }, { value: 'new_people', label: 'Identified people' }, { value: 'confirmed', label: 'Confirmations' },
  { value: 'spend_inr', label: 'Spend' }, { value: 'cost_per_reg', label: 'Cost per registration' }]
type SortKey = 'name' | 'spend' | 'regs' | 'regRate' | 'form' | 'conf' | 'pace' | 'proj' | 'cpr' | 'cpa' | 'optout'

type Tab = 'overview' | 'acquisition' | 'form' | 'showup' | 'forecast'
type Breakdown = 'campaign' | 'channel' | 'owner' | 'bet'
type View = { name: string; tab: Tab; selected: string[]; channel: string; status: string; from: string; metric: MetricOpt; grain: 'day' | 'week'; by: Breakdown }

/** Save the chart under the given element as a PNG (for WhatsApp or slides). */
function chartPng(el: HTMLElement | null, name: string) {
  const svg = el?.querySelector('svg.recharts-surface') as SVGSVGElement | null
  if (!svg) return
  const clone = svg.cloneNode(true) as SVGSVGElement; clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const w = svg.clientWidth || 800, h = svg.clientHeight || 300
  const img = new Image(); const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }))
  img.onload = () => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(2, 2); g.drawImage(img, 0, 0, w, h)
    const a = document.createElement('a'); a.download = name + '.png'; a.href = c.toDataURL('image/png'); a.click(); URL.revokeObjectURL(url) }
  img.src = url
}

export default function Analytics() {
  const s = useStore(); const { persona } = useSession()
  const [tab, setTab] = useState<Tab>(() => (routeQuery().get('tab') as Tab) || 'overview')
  const [by, setBy] = useState<Breakdown>('campaign')
  const [views, setViews] = usePref<View[]>('analyticsViews', [])
  const trendRef = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const toggleSeries = (k: string) => setHidden(h => { const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k); return n })
  const [stage, setStage] = useState<'regRate' | 'formCompletion' | 'confirmation7d' | 'optOutRate'>('confirmation7d')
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
  const prev = useSnapAt(s.asOf ? addDays(s.asOf, -7) : null, filters)
  const prev2 = useSnapAt(s.asOf ? addDays(s.asOf, -14) : null, filters)
  const live = ed?.kind === 'live'

  // 2025 benchmark rates at registration close (comparable pre-event state)
  const bench = useMemo(() => {
    const e25 = s.editions.find(e => e.id === 'CF25'); if (!e25) return undefined
    const b = snapshot({ edition: e25, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf: '2025-04-11' })
    const ch = snapshot({ edition: e25, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf: '2025-04-20' })
    return { form: { completion: ch.form.completion, startRate: ch.form.startRate }, funnel: Object.fromEntries(b.funnel.map(f => [f.key, f.rate])), byChannel: Object.fromEntries(ch.campaigns.map(m => [m.campaign.channel, m])) as Record<string, CampaignMetrics> }
  }, [s.editions, s.campaigns, s.facts, s.targets])

  const camps = snap?.campaigns.filter(m => !m.campaign.is_system) || []
  const groups = useMemo(() => {
    const keyOf = (m: CampaignMetrics) => by === 'campaign' ? m.campaign.id : by === 'channel' ? m.campaign.channel : by === 'owner' ? (m.campaign.owner_id || 'none') : (m.campaign.bet_id || 'always-on')
    const nameOf = (k: string, m: CampaignMetrics) => by === 'campaign' ? m.campaign.name : by === 'channel' ? channelLabel(k) : by === 'owner' ? s.ownerName(m.campaign.owner_id) : k === 'always-on' ? 'Always-on' : `Bet ${k}`
    const g = new Map<string, { key: string; name: string; ids: string[] }>()
    for (const m of camps) { const k = keyOf(m); const cur = g.get(k) || { key: k, name: nameOf(k, m), ids: [] }; cur.ids.push(m.campaign.id); g.set(k, cur) }
    return [...g.values()]
  }, [camps, by, s]) // eslint-disable-line react-hooks/exhaustive-deps
  const trend = useMemo(() => {
    if (!snap || !ed) return []
    const out: Record<string, any>[] = []
    const map = new Map<string, Record<string, any>>()
    for (const g of groups) {
      for (const r of series(s.facts, ed, new Set(g.ids), s.asOf, grain, from || undefined)) {
        const row = map.get(r.key) || { key: r.key }
        const v = metric === 'confirmed' ? r.confirmed_d + r.cancelled_d : metric === 'cost_per_reg' ? null : (r as any)[metric]
        row[g.key] = v
        if (metric === 'cost_per_reg') row[g.key] = r.new_regs ? Math.round(r.spend_inr / r.new_regs) : null
        map.set(r.key, row)
      }
    }
    out.push(...[...map.values()].sort((a, b) => a.key.localeCompare(b.key)))
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, s.facts, s.asOf, grain, metric, from, by])

  const sorted = useMemo(() => {
    const val = (m: CampaignMetrics): number | string => ({ name: m.campaign.name, spend: m.totals.spend_inr, regs: m.totals.new_regs, regRate: m.regRate ?? -1, form: m.formCompletion ?? -1, conf: m.confirmation7d ?? -1, pace: m.paceVsPlan ?? -1, proj: m.projectedAttendees, cpr: m.costPerReg ?? 1e9, cpa: m.costPerProjectedAttendee ?? 1e9, optout: m.optOutRate ?? -1 })[sort.k]
    return [...camps].sort((a, b) => { const x = val(a), y = val(b); const c = typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number); return sort.dir === 'asc' ? c : -c })
  }, [camps, sort])
  const th = (k: SortKey, label: string, tip?: string) => <Th className={k === 'name' ? '' : 'text-right'} onClick={() => setSort(p => ({ k, dir: p.k === k && p.dir === 'asc' ? 'desc' : 'asc' }))} sorted={sort.k === k ? sort.dir : null}>{label}{tip && <span className="ml-1 inline-block align-middle" onClick={e => e.stopPropagation()}><Tip text={tip} /></span>}</Th>

  const heat = useMemo(() => { if (!snap || !ed) return { weeks: [] as string[], rows: [] as { name: string; id: string; cells: (number | null)[]; n: number[] }[] }
    const rows = camps.filter(m => m.campaign.channel !== 'lifecycle').map(m => ({ m, ser: series(s.facts, ed, new Set([m.campaign.id]), s.asOf, 'week') }))
    const weeks = [...new Set(rows.flatMap(r => r.ser.map(x => x.key)))].sort().slice(-10)
    return { weeks, rows: rows.map(({ m, ser }) => ({ name: m.campaign.name, id: m.campaign.id, cells: weeks.map(w => { const x = ser.find(r => r.key === w); return x && x.new_regs >= 5 ? Math.min(1, (x.confirmed_d + x.cancelled_d) / x.new_regs) : null }), n: weeks.map(w => ser.find(r => r.key === w)?.new_regs || 0) })) }
  }, [snap, camps, s.facts, s.asOf, ed]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!snap || !ed) return null
  const totalProj = snap.projectedAttendees
  const restored = snap.campaigns.reduce((a, m) => a + m.projectedIfConfirmationRestored, 0)
  const goal = snap.targets.primary, stretch = snap.targets.stretch
  const channels = [...new Set(allCamps.map(c => c.channel))]
  const filtered = selected.length || channel || status || from
  const fmt = (v: number) => metric === 'spend_inr' || metric === 'cost_per_reg' ? inr(v) : num(v)

  return (
    <>
      <PageHeader title="Analytics" description="Reports on the funnel, campaigns, the sign-up form, show-up and the forecast. Every figure is computed from the daily results for the filters below."
        actions={<><AnnotationButton />
          <MenuButton label={<><Bookmark className="size-3.5" />Views{views.length ? ` (${views.length})` : ''}</>} items={[{ label: 'Save this view…', hint: 'Keeps the tab, filters and chart settings', onClick: () => { const name = prompt('Name this view', `${tab} · ${selected.length ? selected.length + ' campaigns' : 'all campaigns'}`); if (name) { setViews([...views.filter(v => v.name !== name), { name, tab, selected, channel, status, from, metric, grain, by }]); s.toast('success', `Saved “${name}”.`) } } },
            ...views.map(v => ({ label: v.name, hint: 'Open saved view', onClick: () => { setTab(v.tab); setSelected(v.selected); setChannel(v.channel); setStatus(v.status); setFrom(v.from); setMetric(v.metric); setGrain(v.grain); setBy(v.by) } })),
            ...(views.length ? [{ label: 'Delete all saved views', onClick: () => setViews([]) }] : [])]} />
          {persona?.role !== 'viewer' && <Button onClick={() => go('analyst?q=' + encodeURIComponent(`Explain the ${tab} report${selected.length ? ' for ' + selected.map(id => s.campaigns.find(c => c.id === id)?.name).join(', ') : ''}${channel ? ' for the ' + channelLabel(channel) + ' channel' : ''}: what stands out and what should we do?`))}><Sparkles className="size-3.5" />Explain this</Button>}</>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'acquisition', label: 'Acquisition' }, { value: 'form', label: 'Sign-up form' }, { value: 'showup', label: 'Show-up' }, { value: 'forecast', label: 'Forecast' }]} />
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
        <div className="text-xs"><span className="block font-medium text-ink-700 mb-1">From</span><DateButton label="From" value={from || ed.campaign_start} min={ed.campaign_start} max={s.asOf} onChange={setFrom} /></div>
        {filtered && <Button variant="ghost" onClick={() => { setSelected([]); setChannel(''); setStatus(''); setFrom('') }}>Clear filters</Button>}
      </div>
      {from && <p className="text-xs text-watch-700 -mt-2 mb-3">A start date shows flows within the window. Registration states (confirmed, cancelled) then count only changes inside the window.</p>}

      {camps.length === 0 ? <Card><Empty title="No campaigns match these filters" body="Clear a filter to see results." /></Card> : <>
        {tab === 'overview' && <div className="grid gap-4 grid-cols-1 xl:grid-cols-3">
          <Card title="Funnel and bottleneck" subtitle={live ? 'Stage conversion compared with CampusFest 2025 at registration close' : 'Stage conversion for the selected campaigns'}>
            <FunnelBars stages={snap.funnel} benchmark={live ? bench?.funnel : undefined} recent={snap.phase === 'in-flight' ? { rate: snap.confirmation7d, base: 0.958 } : undefined} />
            <p className="text-[11px] text-ink-500 mt-3 leading-relaxed">Impressions and clicks are anonymous platform counts, not unique people. From “Identified people” on, counts are deduplicated people.</p>
            <div className="mt-3 pt-3 border-t border-line"><div className="flex items-center justify-between gap-2 mb-1.5"><span className="text-[12px] font-medium text-ink-800">Who drives this stage?</span>
              <Select value={stage} onChange={e => setStage(e.target.value as any)} className="h-7 text-xs w-52" aria-label="Funnel stage"><option value="regRate">People → sign-up</option><option value="formCompletion">Form started → finished</option><option value="confirmation7d">Confirmed, 7 days</option><option value="optOutRate">Opt-outs</option></Select></div>
              <ul className="space-y-1">{[...camps].filter(m => m[stage] !== null).sort((a, b) => (stage === 'optOutRate' ? (b[stage] ?? 0) - (a[stage] ?? 0) : (a[stage] ?? 0) - (b[stage] ?? 0))).map(m => <li key={m.campaign.id} className="flex items-center gap-2 text-[12px]"><span className="flex-1 truncate">{m.campaign.name}</span><div className="w-20 h-1.5 rounded bg-ink-100"><div className="h-1.5 rounded bg-brand-600" style={{ width: `${Math.min(1, m[stage] ?? 0) * 100}%` }} /></div><span className="tnum w-12 text-right">{pct(m[stage], 1)}</span></li>)}</ul>
              <p className="text-[10px] text-ink-500 mt-1">Worst first.</p></div>
          </Card>
          <Card className="xl:col-span-2" title={`${METRICS.find(m => m.value === metric)!.label} by ${grain}`} subtitle="Stacked by campaign"
            action={<div className="flex flex-wrap gap-2 justify-end"><Select value={metric} onChange={e => setMetric(e.target.value as MetricOpt)} className="w-40 h-7 text-xs" aria-label="Metric">{METRICS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</Select>
              <Select value={by} onChange={e => setBy(e.target.value as Breakdown)} className="w-36 h-7 text-xs" aria-label="Break down by"><option value="campaign">By campaign</option><option value="channel">By channel</option><option value="owner">By owner</option><option value="bet">By bet</option></Select>
              <Segmented value={grain} onChange={setGrain} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} />
              <MenuButton size="sm" variant="ghost" label={<Download className="size-3.5" />} items={[{ label: 'Download data (CSV)', onClick: () => downloadCsv(`trend-${metric}-${by}`, trend.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [groups.find(g => g.key === k)?.name || k, v])))) }, { label: 'Save chart as image', hint: 'PNG for WhatsApp or slides', onClick: () => chartPng(trendRef.current, `trend-${metric}`) }]} /></div>}>
            <div className="h-72" ref={trendRef}>
              <ResponsiveContainer>
                {metric === 'cost_per_reg' ? <LineChart data={trend} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid stroke="#efeff1" vertical={false} /><XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} minTickGap={24} /><YAxis tickLine={false} axisLine={false} tickFormatter={v => inr(v)} width={56} />
                  <Tooltip content={<ChartTip fmt={(v: number) => inr(v)} />} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11, cursor: 'pointer' }} onClick={(e: any) => toggleSeries(String(e.dataKey))} formatter={(v: string, e: any) => <span style={{ color: hidden.has(String(e.dataKey)) ? '#b4b4bd' : undefined, textDecoration: hidden.has(String(e.dataKey)) ? 'line-through' : undefined }}>{v}</span>} />
                  {groups.map((g, i) => <Line key={g.key} hide={hidden.has(g.key)} dataKey={g.key} name={g.name} stroke={SERIES_COLORS[i % 8]} dot={false} strokeWidth={1.75} connectNulls />)}
                </LineChart> : <BarChart data={trend} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid stroke="#efeff1" vertical={false} /><XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} minTickGap={24} /><YAxis tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} width={56} />
                  <Tooltip content={<ChartTip fmt={(v: number) => fmt(v)} />} cursor={{ fill: '#f7f7f8' }} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11, cursor: 'pointer' }} onClick={(e: any) => toggleSeries(String(e.dataKey))} formatter={(v: string, e: any) => <span style={{ color: hidden.has(String(e.dataKey)) ? '#b4b4bd' : undefined, textDecoration: hidden.has(String(e.dataKey)) ? 'line-through' : undefined }}>{v}</span>} />
                  {groups.map((g, i) => <Bar key={g.key} hide={hidden.has(g.key)} dataKey={g.key} name={g.name} stackId="a" fill={SERIES_COLORS[i % 8]} />)}
                  {s.annotations.filter(a => a.edition_id === s.editionId).map(a => <ReferenceLine key={a.id} x={grain === 'day' ? a.day : trend.find(r => r.key <= a.day && addDays(r.key, 6) >= a.day)?.key} stroke="#d97706" strokeDasharray="2 2" />)}
                </BarChart>}
              </ResponsiveContainer>
            </div>
            <p className="text-[11px] text-ink-500 mt-1">Click a name in the legend to hide or show it. Orange lines are chart notes.</p>
          </Card>
        </div>}

        {tab === 'acquisition' && <><Card pad={false} title="Campaign comparison" subtitle="Click a column to sort. Health compares each campaign with the edition median cost per projected attendee and its own plan.">
          <div className="flex justify-end px-4 -mt-1 mb-1"><Button size="sm" variant="ghost" onClick={() => downloadCsv(`campaign-comparison-${s.asOf}`, sorted.map(m => ({ campaign: m.campaign.name, spend: m.totals.spend_inr, signups: m.totals.new_regs, signups_last_7d: m.totals.new_regs - (prev?.campaigns.find(p => p.campaign.id === m.campaign.id)?.totals.new_regs || 0), signup_rate: m.regRate, form_completion: m.formCompletion, confirmed_7d: m.confirmation7d, pace: m.paceVsPlan, expected_attendees: Math.round(m.projectedAttendees), cost_per_signup: m.costPerReg, cost_per_attendee: m.costPerProjectedAttendee, opt_out: m.optOutRate })))}><Download className="size-3.5" />CSV</Button></div>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full"><thead><tr>
              {th('name', 'Campaign')}{live && <Th className="text-right">Sign-ups, last 7 days</Th>}{th('spend', 'Spend')}{th('regs', 'Registrations')}{th('regRate', 'Reg. rate', DEF.regRate)}{th('form', 'Form done', DEF.formCompletion)}{th('conf', 'Confirm 7d', DEF.confirmation7d)}
              {live && th('pace', 'Pace', DEF.pace)}{th('proj', snap.phase === 'post-event' ? 'Attended' : 'Projected', DEF.projected)}{th('cpr', 'Cost / reg', DEF.cpr)}{th('cpa', 'Cost / attendee', DEF.cpa)}{th('optout', 'Opt-out', DEF.optOut)}<Th>Health</Th>
            </tr></thead>
              <tbody>{sorted.map(m => { const b = bench?.byChannel[m.campaign.channel]; return <tr key={m.campaign.id} className="hover:bg-ink-50/60">
                <Td><a href={`#/campaigns/${m.campaign.id}`} className="font-medium hover:text-brand-700">{m.campaign.name}</a><div className="text-[11px] text-ink-500">{channelLabel(m.campaign.channel)}</div></Td>
                <Td className="text-right tnum">{inr(m.totals.spend_inr)}{m.campaign.budget_inr ? <div className="text-[11px] text-ink-500">{pct(m.budgetUsed)} of {inr(m.campaign.budget_inr, { compact: true })}</div> : null}</Td>
                {live && (() => { const p1 = prev?.campaigns.find(p => p.campaign.id === m.campaign.id), p2 = prev2?.campaigns.find(p => p.campaign.id === m.campaign.id); const w = m.totals.new_regs - (p1?.totals.new_regs || 0), w0 = (p1?.totals.new_regs || 0) - (p2?.totals.new_regs || 0); return <Td className="text-right tnum">{num(w)}<div><Delta now={w} prev={w0} label="" /></div></Td> })()}
                <Td className="text-right tnum">{num(m.totals.new_regs)}</Td><Td className="text-right tnum">{pct(m.regRate)}</Td><Td className={cls('text-right tnum', (m.formCompletion ?? 1) < 0.5 && 'text-bad-700 font-medium')}>{pct(m.formCompletion)}{live && b?.formCompletion ? <div className="text-[11px] text-ink-500">2025: {pct(b.formCompletion)}</div> : null}</Td>
                <Td className={cls('text-right tnum', (m.confirmation7d ?? 1) < 0.85 && 'text-bad-700 font-medium')}>{pct(m.confirmation7d)}</Td>
                {live && <Td className={cls('text-right tnum', (m.paceVsPlan ?? 1) < 0.8 && 'text-bad-700 font-medium')}>{pct(m.paceVsPlan)}</Td>}
                <Td className="text-right tnum">{num(m.projectedAttendees)}</Td><Td className="text-right tnum">{inr(m.costPerReg)}</Td>
                <Td className="text-right tnum">{inr(m.costPerProjectedAttendee)}{live && b?.costPerAttendee ? <div className="text-[11px] text-ink-500">2025: {inr(b.costPerAttendee)}</div> : null}</Td>
                <Td className="text-right tnum">{pct(m.optOutRate, 1)}</Td><Td><HealthBadge m={m} /></Td></tr> })}</tbody>
            </table>
          </div>
        </Card>

        <div className="grid gap-4 mt-4 grid-cols-1 xl:grid-cols-2">
          <Card title="Budget versus outcome" subtitle="Share of spend against share of projected attendees. Bars far apart signal misallocation.">
            <div className="h-64"><ResponsiveContainer>
              <BarChart data={camps.map(m => ({ name: m.campaign.name, spend: m.totals.spend_inr / Math.max(1, snap.totals.spend_inr), att: m.projectedAttendees / Math.max(1, camps.reduce((a, x) => a + x.projectedAttendees, 0)) }))} layout="vertical" margin={{ left: 40, right: 16 }}>
                <CartesianGrid stroke="#efeff1" horizontal={false} /><XAxis type="number" tickFormatter={v => pct(v)} tickLine={false} /><YAxis type="category" dataKey="name" width={140} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip content={<ChartTip fmt={(v: number) => pct(v, 1)} />} cursor={{ fill: '#f7f7f8' }} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="spend" name="Share of spend" fill="#c9c9d0" barSize={8} /><Bar dataKey="att" name="Share of attendees" fill="#3a37b5" barSize={8} />
              </BarChart></ResponsiveContainer></div>
          </Card>
        </div></>}

        {tab === 'form' && <SignupFormCard snap={snap} bench={live ? bench?.form : undefined} />}

        {tab === 'showup' && <Card title="Confirmation by week, per campaign" subtitle="Share of each week’s sign-ups that confirmed. A whole column turning red points to a shared step (like the confirmation message), not one campaign.">
          {heat.weeks.length === 0 ? <Empty title="No weekly data yet" /> : <div className="overflow-x-auto"><table className="text-[12px]"><thead><tr><th className="text-left font-medium text-ink-500 pr-3 pb-1.5">Campaign</th>{heat.weeks.map(w => <th key={w} className="font-medium text-ink-500 px-1 pb-1.5 tnum">{date(w)}</th>)}</tr></thead>
            <tbody>{heat.rows.map(r => <tr key={r.id}><td className="pr-3 py-0.5 whitespace-nowrap text-ink-800">{r.name}</td>{r.cells.map((v, i) => <td key={i} className="px-0.5 py-0.5"><div title={v === null ? `Too few sign-ups (${r.n[i]})` : `${pct(v, 1)} of ${r.n[i]} sign-ups confirmed`} className="w-14 h-8 rounded grid place-items-center tnum font-medium" style={{ background: v === null ? '#f4f4f6' : v >= 0.92 ? '#d1fadf' : v >= 0.85 ? '#fef0c7' : '#fee4e2', color: v === null ? '#9b9ba6' : v >= 0.92 ? '#05603a' : v >= 0.85 ? '#93370d' : '#912018' }}>{v === null ? '–' : pct(v)}</div></td>)}</tr>)}</tbody></table>
            <div className="flex gap-3 mt-3 text-[11px] text-ink-500"><span><span className="inline-block size-2.5 rounded-sm align-middle mr-1" style={{ background: '#d1fadf' }} />92% or more</span><span><span className="inline-block size-2.5 rounded-sm align-middle mr-1" style={{ background: '#fef0c7' }} />85–92%</span><span><span className="inline-block size-2.5 rounded-sm align-middle mr-1" style={{ background: '#fee4e2' }} />below 85%</span><span>– fewer than 5 sign-ups</span></div></div>}
          {s.annotations.filter(a => a.edition_id === s.editionId && heat.weeks.length && a.day >= heat.weeks[0]).length > 0 && <p className="text-[12px] text-ink-600 mt-3">Notes in this period: {s.annotations.filter(a => a.edition_id === s.editionId && heat.weeks.length && a.day >= heat.weeks[0]).map(a => `${date(a.day)} ${a.text}`).join(' · ')}</p>}
        </Card>}

        {tab === 'forecast' && <div className="grid gap-4 grid-cols-1 xl:grid-cols-2">
          <Card title="Sign-ups against the plan" subtitle="Cumulative sign-ups, the plan, and where today’s pace lands. 2025 shown at the same point in its campaign."><GoalChart snap={snap} compareLastYear={live} /></Card>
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
        </div>}
      </>}
    </>
  )
}
