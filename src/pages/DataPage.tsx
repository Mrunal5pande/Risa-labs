import { useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { DEF } from '../lib/useSnap'
import { ASSUMPTIONS } from '../lib/metrics'
import { num, inr } from '../lib/format'
import { Card, PageHeader, Button, Confirm, Th, Td, OriginBadge, Badge } from '../components/ui'

const TABLES = [
  ['h_people', 'People (identified individuals, incl. internal/staff/test)', 'historical'], ['h_registrations', 'Registrations', 'historical'], ['h_registration_history', 'Registration status versions', 'historical'],
  ['h_checkins', 'Check-in observations', 'historical'], ['h_interactions', 'Identified interest & engagement actions', 'historical'], ['h_daily_marketing', 'Daily campaign activity & spend', 'historical'],
] as const

export default function DataPage() {
  const s = useStore()
  const [counts, setCounts] = useState<Record<string, number | null>>({})
  const [reset, setReset] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { Promise.all(TABLES.map(async ([t]) => { const { count } = await supabase.from(t).select('*', { count: 'exact', head: true }); return [t, count] as const })).then(r => setCounts(Object.fromEntries(r))) }, [])
  const byOrigin = (ed: string) => { const m: Record<string, number> = {}; s.facts.filter(f => f.edition_id === ed).forEach(f => { m[f.origin] = (m[f.origin] || 0) + 1 }); return m }
  async function doReset() {
    setBusy(true)
    const { data, error } = await supabase.rpc('reset_demo')
    if (error) s.toast('error', error.message); else { await s.reload(); s.toast('success', `Demo reset: ${data.campaigns} campaigns, ${data.funnel_rows} daily rows, ${data.tasks} tasks, ${data.experiments} experiments restored.`) }
    setBusy(false); setReset(false)
  }
  return (
    <>
      <PageHeader title="Data & settings" description="Where every number comes from, how the source was cleaned, the definitions the dashboard and the analyst share, and the assumptions that are not observed facts."
        actions={<Button variant="danger" onClick={() => setReset(true)}><RotateCcw className="size-3.5" />Reset demo</Button>} />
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
        <Card title="Recent activity" pad={false}>
          {s.activity.length === 0 && <p className="text-[13px] text-ink-500 px-4 pb-4">No changes yet. Edits to campaigns and tasks appear here automatically (database triggers).</p>}<div className="max-h-80 overflow-y-auto scrollbar-thin"><table className="w-full"><tbody>{s.activity.slice(0, 40).map(a => <tr key={a.id}><Td className="text-xs text-ink-500 tnum">{new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Td><Td className="text-xs">{a.entity} · {a.action}</Td><Td className="text-xs text-ink-600 truncate max-w-64">{a.detail?.after?.name || a.detail?.after?.title || a.detail?.name || a.detail?.title || ''}</Td></tr>)}</tbody></table></div>
        </Card>
      </div>
      <Confirm open={reset} onClose={() => setReset(false)} onConfirm={doReset} busy={busy} confirmLabel="Reset demo" title="Reset the Mumbai 2027 demo?"
        body={<>This deletes every campaign, task, experiment, logged result and AI action you created for Mumbai 2027, and restores the original simulated data. CampusFest 2025 data is not affected. Budget context: base plan {inr(300000)}.</>} />
    </>
  )
}
