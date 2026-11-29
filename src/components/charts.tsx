import type { CampaignMetrics, Snapshot } from '../lib/metrics'
import { num, pct, cls } from '../lib/format'
import { Badge, Tip } from './ui'

/** Horizontal funnel: bar length is the stage count on a log-ish scale so small late stages remain visible. */
export function FunnelBars({ stages, benchmark, recent }: { stages: Snapshot['funnel']; benchmark?: Record<string, number | null>; recent?: { rate: number | null; base: number } }) {
  const max = Math.max(...stages.map(s => s.value), 1)
  const scale = (v: number) => v <= 0 ? 0 : Math.max(0.04, Math.log10(v + 1) / Math.log10(max + 1))
  // Bottleneck: compare person-level stages only (impressions/clicks are anonymous platform counts).
  // For confirmation, the last-7-day rate is the live signal; cumulative rates hide a recent break.
  const cand = stages.filter(s => ['new_regs', 'confirmed'].includes(s.key)).map(s => {
    if (s.key === 'confirmed' && recent?.rate != null) return { key: s.key, gap: recent.rate / recent.base }
    const b = benchmark?.[s.key]; return b && s.rate !== null ? { key: s.key, gap: s.rate / b } : null
  }).filter(Boolean) as { key: string; gap: number }[]
  const worst = cand.sort((a, b) => a.gap - b.gap)[0] || null
  return <ol className="space-y-2.5">{stages.map(s => {
    const b = benchmark?.[s.key]
    const isWorst = worst && worst.key === s.key && worst.gap < 0.95
    return <li key={s.key}>
      <div className="flex items-baseline justify-between text-xs mb-1 gap-2">
        <span className={cls('font-medium', isWorst ? 'text-bad-700' : 'text-ink-700')}>{s.label}{isWorst && ' · biggest bottleneck'}</span>
        <span className="tnum text-ink-900 font-semibold">{num(s.value)}</span>
      </div>
      <div className="h-2 rounded-sm bg-ink-100"><div className={cls('h-full rounded-sm', isWorst ? 'bg-bad-600' : 'bg-brand-600')} style={{ width: `${scale(s.value) * 100}%` }} /></div>
      {s.rate !== null && <div className="text-[11px] text-ink-500 mt-0.5 tnum">{pct(s.rate, s.rate < 0.1 ? 1 : 0)} {s.rateLabel}{b ? <> · 2025: {pct(b, b < 0.1 ? 1 : 0)}</> : null}</div>}
      {s.key === 'confirmed' && recent?.rate != null && <div className={cls('text-[11px] mt-0.5 tnum', recent.rate < recent.base * 0.9 ? 'text-bad-700 font-medium' : 'text-ink-500')}>Last 7 days: {pct(recent.rate)} vs {pct(recent.base, 1)} baseline</div>}
    </li>
  })}</ol>
}

export function HealthBadge({ m }: { m: CampaignMetrics }) {
  if (m.health === 'n/a') return <Badge>{m.campaign.channel === 'lifecycle' ? 'Enabler' : 'n/a'}</Badge>
  const t = m.health === 'good' ? 'good' : m.health === 'watch' ? 'watch' : 'bad'
  const l = m.health === 'good' ? 'On track' : m.health === 'watch' ? 'Watch' : 'Act'
  return <Tip text={m.healthReason}><span className="cursor-help"><Badge tone={t}>{l}</Badge></span></Tip>
}

export const SERIES_COLORS = ['#3a37b5', '#0e9384', '#d97706', '#c11574', '#6172f3', '#5f6b7a', '#9e77ed', '#e04f16']
