import { useMemo } from 'react'
import { useStore } from './store'
import { snapshot, evaluateExperiment, type Filters } from './metrics'

export function useSnap(filters?: Filters) {
  const s = useStore()
  const key = JSON.stringify(filters || {})
  return useMemo(() => {
    if (!s.edition) return null
    return snapshot({ edition: s.edition, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf: s.asOf, filters })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.edition, s.campaigns, s.facts, s.targets, s.asOf, key])
}

export function useExperimentEvals() {
  const s = useStore()
  const snap = useSnap()
  return useMemo(() => snap ? s.experiments.filter(e => e.edition_id === s.editionId).map(e => evaluateExperiment(e, snap)) : [], [snap, s.experiments, s.editionId])
}

/** Metric glossary: shown as tooltips and on the Data page. One definition per metric, matching metrics.ts. */
export const DEF = {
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
