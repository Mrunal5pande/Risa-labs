import { useMemo } from 'react'
import { useStore } from './store'
import { snapshot, evaluateExperiment, addDays, type Filters, type Snapshot } from './metrics'
import { num, pct, inr } from './format'

export function useSnap(filters?: Filters) {
  const s = useStore()
  const key = JSON.stringify(filters || {})
  return useMemo(() => {
    if (!s.edition) return null
    return snapshot({ edition: s.edition, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf: s.asOf, filters, formEvents: s.formEvents })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.edition, s.campaigns, s.facts, s.targets, s.asOf, s.formEvents, key])
}

/** Snapshot at another date (for week-on-week comparisons). */
export function useSnapAt(asOf: string | null, filters?: Filters) {
  const s = useStore()
  const key = JSON.stringify(filters || {})
  return useMemo(() => {
    if (!s.edition || !asOf || asOf < s.edition.campaign_start) return null
    return snapshot({ edition: s.edition, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf, filters, formEvents: s.formEvents })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.edition, s.campaigns, s.facts, s.targets, asOf, s.formEvents, key])
}
export const usePrevWeek = (filters?: Filters) => { const s = useStore(); return useSnapAt(s.asOf ? addDays(s.asOf, -7) : null, filters) }

/** Plain-English weekly summary built only from engine numbers (no AI), like Google Analytics' insight cards. */
export function weeklySummary(now: Snapshot, prev: Snapshot | null): string[] {
  const out: string[] = []
  const goal = now.targets.primary
  if (now.phase === 'post-event') {
    out.push(`Final result: ${num(now.actualAttendees)} verified attendees${goal ? ` against a goal of ${num(goal.attendee_goal)}` : ''}, on ${inr(now.totals.spend_inr)} of spend.`)
    return out
  }
  if (goal) out.push(`Expected attendees ${num(now.projectedAttendees)} of ${num(goal.attendee_goal)}${prev ? `, ${now.projectedAttendees >= prev.projectedAttendees ? 'up' : 'down'} ${num(Math.abs(now.projectedAttendees - prev.projectedAttendees))} on last week` : ''}.`)
  if (prev) {
    const wk = now.totals.new_regs - prev.totals.new_regs
    out.push(`${num(wk)} sign-ups this week; ${pct(now.totals.new_regs / Math.max(1, (goal?.registration_goal || 1) * now.planShare))} of where the plan expects us to be.`)
    const movers = now.campaigns.filter(m => !m.campaign.is_system).map(m => { const p = prev.campaigns.find(x => x.campaign.id === m.campaign.id); return { m, d: m.totals.new_regs - (p?.totals.new_regs || 0) } }).sort((a, b) => b.d - a.d)
    if (movers[0]?.d > 0) out.push(`Most sign-ups this week: ${movers[0].m.campaign.name} (${num(movers[0].d)}).`)
  }
  if (now.confirmation7d !== null && now.confirmation7d < 0.85) out.push(`Confirmations are the biggest risk: only ${pct(now.confirmation7d)} of last week’s sign-ups confirmed (usually about 96%).`)
  const worst = now.campaigns.filter(m => m.health === 'bad')
  if (worst.length) out.push(`Needs action: ${worst.map(m => m.campaign.name).join(', ')}.`)
  return out
}

export function useExperimentEvals() {
  const s = useStore()
  const snap = useSnap()
  return useMemo(() => snap ? s.experiments.filter(e => e.edition_id === s.editionId).map(e => evaluateExperiment(e, snap)) : [], [snap, s.experiments, s.editionId])
}

/** Metric glossary: shown as tooltips and on the Data page. One definition per metric, matching metrics.ts. */
export const DEF = {
  formCompletion: 'Form completion = registrations ÷ registration starts. Start rate = registration starts ÷ landing-page sessions. Sessions and starts are anonymous page counts from the campaign analytics, not unique people. 2025: 2,800 of 5,548 starts finished (50.5%).',
  formRollout: 'Extra registrations = forecast remaining registrations per campaign × (form B completion ÷ form A completion − 1) × 50% incrementality [Assumption]. Extra attendees apply each campaign\'s recent confirmation quality and planned show rate.',
  slabs: 'Ambassador pay is per verified attendee on marginal slabs (₹30 for 1–10, ₹40 for 11–25, ₹55 from 26; cap ₹2,500). The campaign estimate spreads projected attendees over 40 ambassadors with an assumed lognormal spread (top 20% bring ~47%), because 2025 has no per-ambassador data.',
  northStar: 'North Star: unique external people with at least one admitted + verified check-in. Internal, staff and test records, denied/pending scans and repeat second-day admissions are excluded.',
  projected: 'Projected attendees (before the event) = Σ campaigns [registrations to date × confirmation quality to date + forecast remaining registrations × confirmation quality last 7 days] × planned show rate, + planned walk-ins. Forecast remaining = registrations to date ÷ planned curve share − registrations to date. Confirmation quality = confirmation rate ÷ 95.8% (2025 baseline), capped at 1.',
  planShare: 'Planned share of registrations expected by this date: s(t) = (days elapsed ÷ campaign days)^1.3, fitted to the 2025 registration curve.',
  pace: 'Pace vs plan = registrations to date ÷ (planned registrations × planned curve share to date).',
  confirmation7d: 'Confirmation rate (7 days) = registrations that reached confirmed (including those later cancelled) recorded in the last 7 days ÷ registrations in the last 7 days. 2025 baseline: 95.8% confirmed within 7 days.',
  cpa: 'Cost per projected attendee = spend to date ÷ attendees already "bought": registrations to date × confirmation quality × planned show rate. After the event it is spend ÷ verified attendees.',
  cpr: 'Cost per registration = spend ÷ registrations (external people only).',
  regRate: 'Registration rate = registrations ÷ identified people (first-touch campaign).',
  budgetUsed: 'Budget used = net posted spend (debits less credits) ÷ approved budget.',
  showRate: 'Show rate = verified unique attendees ÷ registrations.',
  optOut: 'Opt-out rate = people who opted out ÷ identified people.',
  intent: 'Intent signals per person = brochure downloads + questions submitted ÷ identified people. In 2025, registrants who downloaded the brochure attended at 74.7% vs 61.9%.',
}
