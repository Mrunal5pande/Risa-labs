/**
 * Metric engine: the single source of truth for every number shown in the dashboard and used by the AI analyst.
 * Pure TypeScript, no I/O. The same file is copied into the Supabase Edge Function (supabase/functions/analyst/metrics.ts).
 *
 * Fact grain: one row per campaign per day (funnel_daily). Flow fields are daily counts; *_d fields are net changes
 * in registration state on that day (a registration moving interested -> confirmed adds -1 interested_d, +1 confirmed_d).
 * Summing *_d up to a date gives the state "as of" that date without leaking later outcomes.
 */

export type Edition = {
  id: string; name: string; city: string; kind: 'historical' | 'live';
  campaign_start: string; registration_close: string; event_start: string; event_end: string;
  demo_today: string | null; data_note: string;
}
export type Campaign = {
  id: string; edition_id: string; name: string; channel: string; segment: string | null; objective: string | null;
  bet_id: string | null; owner_id: string | null; status: 'planned' | 'active' | 'paused' | 'completed' | 'stopped';
  budget_inr: number | null; target_people: number | null; target_regs: number | null; target_attendees: number | null;
  expected_show_rate: number | null; start_date: string | null; end_date: string | null; notes: string | null;
  is_system: boolean; origin: string; created_at?: string; updated_at?: string;
}
export type Fact = {
  edition_id: string; campaign_id: string; day: string; impressions: number; clicks: number; reach: number; sessions: number;
  reg_starts: number; spend_inr: number; new_people: number; new_regs: number; interested_d: number; confirmed_d: number;
  cancelled_d: number; waitlisted_d: number; attendees: number; visits: number; opt_outs: number; intent_signals: number; origin: string;
}
export type Target = {
  edition_id: string; version: string; scenario: 'goal' | 'base' | 'stretch'; effective_at: string;
  attendee_goal: number; registration_goal: number; identified_goal: number; budget_inr: number;
}
export type Experiment = {
  id: string; edition_id: string; campaign_id: string | null; bet_id: string | null; name: string; hypothesis: string;
  metric: MetricKey; metric_label: string; direction: 'higher' | 'lower'; baseline: number | null;
  scale_threshold: number; stop_threshold: number; min_sample: number; sample_metric: 'new_regs' | 'spend_inr' | 'reg_starts';
  leading_indicator: string | null; review_cadence: string | null; if_better: string | null; if_worse: string | null;
  status: string; start_date: string | null; review_date: string | null; decision_note: string | null; origin: string;
  decided_by?: string | null; decided_at?: string | null; decision_snapshot?: any;
}
export type Task = {
  id: string; edition_id: string; campaign_id: string | null; title: string; description: string | null; owner_id: string | null;
  priority: 'urgent' | 'high' | 'medium' | 'low'; status: 'todo' | 'in_progress' | 'blocked' | 'done'; due_date: string | null;
  depends_on: string | null; notes: string | null; origin: string; ai_action_id: string | null; created_at: string; updated_at: string; completed_at: string | null;
  recurrence?: 'none' | 'weekly'; blocked_reason?: string; source?: string;
}
export type MetricKey = 'pace_vs_plan' | 'confirmation_rate_7d' | 'cost_per_reg' | 'cost_per_projected_attendee' | 'form_completion_lift'
/** One anonymous step on the registration form (no personal data). A = a typical long form (assumed; the 2025 form design is not in the data), B = short form with one-tap sign-in. */
export type FormEvent = { session_id: string; variant: 'A' | 'B'; step: 'view' | 'start' | 'step2' | 'complete'; method: string | null; at: string; origin: string; edition_id: string }

/** Assumptions, all labelled in the UI and README. */
export const ASSUMPTIONS = {
  /** Share of registrants who reach "confirmed" within 7 days, CampusFest 2025 (observed: 2,683 of 2,800). */
  BASELINE_CONFIRMATION: 0.958,
  /** Cumulative registration curve s(t) = t^k fitted to the 2025 weekly registration curve. */
  CURVE_EXPONENT: 1.3,
  /** Prior show rate for campaigns with no planned rate. Deliberately NOT taken from the 2025 outcome, so a mid-campaign
   *  replay of 2025 does not leak the final result. (For reference, 2025 ended at 1,925 / 2,800 = 68.75%.) */
  DEFAULT_SHOW_RATE: 0.70,
  /** Unit-cost elasticity: doubling spend on a channel raises cost per identified person by 2^0.25 - 1 = 19%. */
  SPEND_ELASTICITY: 0.25,
  /** Share of extra form completions that are genuinely new registrations (others would have finished in a later session). */
  FORM_INCREMENTALITY: 0.5,
  /** Spread of output across 40 ambassadors (verified attendees each, plan total 480): lognormal, top 20% bring ~47%. */
  AMBASSADOR_DISTRIBUTION: [53, 37, 30, 26, 23, 21, 19, 18, 17, 16, 15, 14, 13, 12, 12, 11, 11, 10, 10, 9, 9, 8, 8, 7, 7, 7, 6, 6, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 2, 1],
}

/** B4 ambassador pay: marginal slabs on verified attendees (like tax slabs, no cliff at a threshold), capped per ambassador. */
export const AMBASSADOR_SLABS = { slabs: [{ from: 1, to: 10, rate: 30 }, { from: 11, to: 25, rate: 40 }, { from: 26, to: null as number | null, rate: 55 }], cap: 2500, flatRate: 40 }
export function ambassadorPayout(attendees: number) {
  const n = Math.max(0, Math.floor(attendees))
  const lines = AMBASSADOR_SLABS.slabs.map(sl => {
    const top = sl.to === null ? n : Math.min(n, sl.to)
    const count = Math.max(0, top - sl.from + 1)
    return { ...sl, count, amount: count * sl.rate }
  })
  const gross = lines.reduce((a, l) => a + l.amount, 0)
  const payout = Math.min(gross, AMBASSADOR_SLABS.cap)
  const cur = lines.filter(l => l.count > 0).pop()
  const next = AMBASSADOR_SLABS.slabs.find(sl => sl.from > n)
  return { attendees: n, lines, gross, payout, capped: gross > AMBASSADOR_SLABS.cap, effectiveRate: n ? payout / n : null,
    currentRate: cur?.rate ?? AMBASSADOR_SLABS.slabs[0].rate, toNextSlab: next ? next.from - n : null, nextRate: next?.rate ?? null, flat: n * AMBASSADOR_SLABS.flatRate }
}
/** Total pay for a campaign's attendees, spread across ambassadors with the assumed distribution. */
export function ambassadorPlan(totalAttendees: number) {
  const d = ASSUMPTIONS.AMBASSADOR_DISTRIBUTION; const base = d.reduce((a, b) => a + b, 0)
  const each = d.map(x => Math.round(x * totalAttendees / base))
  const slab = each.reduce((a, n) => a + ambassadorPayout(n).payout, 0)
  return { ambassadors: d.length, attendees: each.reduce((a, b) => a + b, 0), slabTotal: slab, flatTotal: each.reduce((a, b) => a + b, 0) * AMBASSADOR_SLABS.flatRate,
    pastSlab1: each.filter(n => n > 10).length, pastSlab2: each.filter(n => n > 25).length, perAmbassador: each }
}

const NUMS = ['impressions', 'clicks', 'reach', 'sessions', 'reg_starts', 'spend_inr', 'new_people', 'new_regs', 'interested_d', 'confirmed_d', 'cancelled_d', 'waitlisted_d', 'attendees', 'visits', 'opt_outs', 'intent_signals'] as const
type NumKey = typeof NUMS[number]
export type Totals = Record<NumKey, number>
const zero = (): Totals => Object.fromEntries(NUMS.map(k => [k, 0])) as Totals
export const sum = (rows: Fact[]): Totals => {
  const t = zero()
  for (const r of rows) for (const k of NUMS) t[k] += Number(r[k]) || 0
  return t
}
export const div = (a: number, b: number): number | null => (b > 0 ? a / b : null)

export const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000)
export const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)

/** Planned cumulative share of registrations reached by the end of `asOf`. */
export function planShare(ed: Edition, asOf: string): number {
  const N = dayDiff(ed.campaign_start, ed.registration_close) + 1
  const t = Math.min(N, Math.max(0, dayDiff(ed.campaign_start, asOf) + 1))
  return Math.pow(t / N, ASSUMPTIONS.CURVE_EXPONENT)
}

export type Filters = { campaignIds?: string[]; channels?: string[]; from?: string; statuses?: string[] }

export type CampaignMetrics = {
  campaign: Campaign; totals: Totals;
  budgetUsed: number | null; regRate: number | null; ctr: number | null; confirmationRate: number | null; confirmation7d: number | null;
  showRate: number | null; costPerPerson: number | null; costPerReg: number | null; costPerAttendee: number | null;
  planToDateRegs: number | null; paceVsPlan: number | null; projectedRegs: number; projectedAttendees: number;
  projectedIfConfirmationRestored: number; attendeesBoughtToDate: number; costPerProjectedAttendee: number | null; optOutRate: number | null; intentRate: number | null;
  startRate: number | null; formCompletion: number | null;
  confirmedNow: number; pendingNow: number; health: 'good' | 'watch' | 'bad' | 'n/a'; healthReason: string; experimentHint?: string;
}

export type Alert = { id: string; severity: 'critical' | 'warning' | 'info'; title: string; detail: string; campaignId?: string; metric?: string; value?: number }

export type Snapshot = {
  edition: Edition; asOf: string; phase: 'pre-campaign' | 'in-flight' | 'post-event';
  daysElapsed: number; daysTotal: number; planShare: number;
  totals: Totals; targets: { primary: Target | null; stretch: Target | null };
  funnel: { key: string; label: string; value: number; rate: number | null; rateLabel: string }[];
  campaigns: CampaignMetrics[]; projectedAttendees: number; actualAttendees: number;
  gap: number | null; progress: number | null; budget: number | null; budgetUsed: number | null;
  confirmation7d: number | null; confirmationPrev7d: number | null; alerts: Alert[];
  /** Sign-up form: landing sessions -> registration starts -> completed registrations (from funnel facts). */
  form: { sessions: number; starts: number; regs: number; startRate: number | null; completion: number | null; completion7d: number | null; abandoned: number }
  formTest: FormTest | null
}
export type FormArm = { variant: 'A' | 'B'; views: number; starts: number; step2: number; completes: number; startRate: number | null; completion: number | null; oneTap: number; prototype: number }
export type FormTest = { arms: { A: FormArm; B: FormArm }; lift: number | null; sample: number; from: string | null; to: string | null; rollout: { extraRegs: number; extraAttendees: number } | null; pValue: number | null }

/** Two-sided p-value of a two-proportion z-test (pooled). Null when either arm has no starts. */
export function twoProportionP(x1: number, n1: number, x2: number, n2: number): number | null {
  if (n1 <= 0 || n2 <= 0) return null
  const p = (x1 + x2) / (n1 + n2), se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2))
  if (se === 0) return null
  const z = Math.abs(x2 / n2 - x1 / n1) / se
  // Abramowitz-Stegun approximation of the normal CDF tail
  const t = 1 / (1 + 0.2316419 * z), d = 0.3989423 * Math.exp(-z * z / 2)
  const tail = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return Math.min(1, 2 * tail)
}
export const confidenceWords = (p: number | null) => p === null ? 'not enough data' : p < 0.01 ? 'very unlikely to be chance' : p < 0.05 ? 'unlikely to be chance' : p < 0.2 ? 'could still be chance' : 'probably chance'

/** Automated rules (Meta Ads Manager style): evaluated on the snapshot; actions are proposed, a person applies them. */
export type Rule = { id: string; edition_id: string; name: string; campaign_id: string | null; metric: 'cost_per_projected_attendee' | 'pace_vs_plan' | 'confirmation_rate_7d' | 'opt_out_rate'; op: '>' | '<'; threshold: number; min_spend: number; action: 'pause' | 'alert'; enabled: boolean; origin: string }
export type RuleHit = { rule: Rule; campaignId: string; campaignName: string; value: number }
export function evaluateRules(rules: Rule[], s: Snapshot): RuleHit[] {
  const out: RuleHit[] = []
  if (s.phase !== 'in-flight') return out
  for (const r of rules) {
    if (!r.enabled || r.edition_id !== s.edition.id) continue
    for (const m of s.campaigns) {
      const c = m.campaign
      if (c.is_system || (r.campaign_id && r.campaign_id !== c.id) || c.status !== 'active' || m.totals.spend_inr < r.min_spend) continue
      const v = r.metric === 'cost_per_projected_attendee' ? m.costPerProjectedAttendee : r.metric === 'pace_vs_plan' ? m.paceVsPlan : r.metric === 'confirmation_rate_7d' ? m.confirmation7d : m.optOutRate
      if (v === null || v === undefined) continue
      if (r.op === '>' ? v > r.threshold : v < r.threshold) out.push({ rule: r, campaignId: c.id, campaignName: c.name, value: v })
    }
  }
  return out
}

/** Variant comparison of the registration form. Counts each anonymous session once per step; respects the as-of date (IST). */
export function formTest(events: FormEvent[], editionId: string, asOf: string): FormTest | null {
  const ist = (t: string) => new Date(Date.parse(t) + 5.5 * 3600000).toISOString().slice(0, 10)
  const ev = events.filter(e => e.edition_id === editionId && ist(e.at) <= asOf)
  if (!ev.length) return null
  const arm = (v: 'A' | 'B'): FormArm => {
    const sets = { view: new Set<string>(), start: new Set<string>(), step2: new Set<string>(), complete: new Set<string>() }
    let oneTap = 0; const proto = new Set<string>()
    for (const e of ev) if (e.variant === v) {
      sets[e.step].add(e.session_id)
      if (e.step === 'complete' && (e.method === 'google' || e.method === 'whatsapp')) oneTap++
      if (e.origin === 'prototype') proto.add(e.session_id)
    }
    const starts = sets.start.size, completes = [...sets.complete].filter(x => sets.start.has(x)).length
    return { variant: v, views: sets.view.size, starts, step2: sets.step2.size, completes, startRate: div(starts, sets.view.size), completion: div(completes, starts), oneTap, prototype: proto.size }
  }
  const A = arm('A'), B = arm('B')
  const days = ev.map(e => ist(e.at)).sort()
  return { arms: { A, B }, lift: A.completion !== null && B.completion !== null ? B.completion - A.completion : null, sample: Math.min(A.starts, B.starts), from: days[0], to: days[days.length - 1], rollout: null, pValue: twoProportionP(A.completes, A.starts, B.completes, B.starts) }
}

function confirmationWindow(rows: Fact[], end: string, days: number, minRegs = 30) {
  const from = addDays(end, -(days - 1))
  const w = rows.filter(r => r.day >= from && r.day <= end)
  const t = sum(w)
  // A window with very few new registrations (e.g. after registration closes) gives meaningless ratios.
  if (t.new_regs < minRegs) return null
  return Math.min(1, (t.confirmed_d + t.cancelled_d) / t.new_regs)
}

export function snapshot(args: {
  edition: Edition; campaigns: Campaign[]; facts: Fact[]; targets: Target[]; asOf: string; filters?: Filters; formEvents?: FormEvent[]
}): Snapshot {
  const { edition: ed, targets, asOf } = args
  const f = args.filters || {}
  const camps = args.campaigns.filter(c => c.edition_id === ed.id
    && (!f.campaignIds?.length || f.campaignIds.includes(c.id))
    && (!f.channels?.length || f.channels.includes(c.channel))
    && (!f.statuses?.length || f.statuses.includes(c.status)))
  const ids = new Set(camps.map(c => c.id))
  const from = f.from || ed.campaign_start
  const rows = args.facts.filter(r => r.edition_id === ed.id && ids.has(r.campaign_id) && r.day <= asOf && r.day >= from)
  const totals = sum(rows)
  const share = planShare(ed, asOf)
  const eventDone = asOf >= ed.event_end
  const eventStarted = asOf >= ed.event_start
  const phase: Snapshot['phase'] = asOf < ed.campaign_start ? 'pre-campaign' : eventStarted ? 'post-event' : 'in-flight'
  const B = ASSUMPTIONS.BASELINE_CONFIRMATION

  const cm: CampaignMetrics[] = camps.map(c => {
    const cr = rows.filter(r => r.campaign_id === c.id)
    const t = sum(cr)
    const budget = c.budget_inr
    const show = c.expected_show_rate ?? ASSUMPTIONS.DEFAULT_SHOW_RATE
    const confTD = div(t.confirmed_d + t.cancelled_d, t.new_regs)
    const conf7 = confirmationWindow(cr, asOf, 7, 5)
    const planToDate = c.target_regs ? c.target_regs * share : null
    const pace = planToDate && planToDate > 0 ? t.new_regs / planToDate : null
    // Projection of final registrations: pace-based when there is a plan, curve-based otherwise.
    let projRegs = t.new_regs
    if (!eventStarted && share > 0.05) projRegs = t.new_regs / share
    if (!eventStarted && share <= 0.05 && c.target_regs) projRegs = c.target_regs
    const qTD = Math.min(1, (confTD ?? B) / B)
    const q7 = Math.min(1, (conf7 ?? confTD ?? B) / B)
    const future = Math.max(0, projRegs - t.new_regs)
    let projAtt: number
    if (c.is_system) projAtt = eventStarted ? t.attendees : (c.target_attendees || 0)
    else if (eventStarted) projAtt = t.attendees
    else projAtt = (t.new_regs * qTD + future * q7) * show
    const restored = (c.is_system || eventStarted) ? projAtt : (t.new_regs * qTD + future * 1) * show
    const bought = eventStarted ? t.attendees : t.new_regs * qTD * show
    const cpa = div(t.spend_inr, bought)
    const m: CampaignMetrics = {
      campaign: c, totals: t,
      budgetUsed: budget ? t.spend_inr / budget : null,
      regRate: div(t.new_regs, t.new_people), ctr: div(t.clicks, t.impressions),
      confirmationRate: confTD, confirmation7d: conf7,
      showRate: eventStarted ? div(t.attendees, t.new_regs) : null,
      costPerPerson: div(t.spend_inr, t.new_people), costPerReg: div(t.spend_inr, t.new_regs),
      costPerAttendee: eventStarted ? div(t.spend_inr, t.attendees) : null,
      planToDateRegs: planToDate, paceVsPlan: pace, projectedRegs: projRegs, projectedAttendees: projAtt, projectedIfConfirmationRestored: restored,
      attendeesBoughtToDate: bought, costPerProjectedAttendee: cpa,
      optOutRate: div(t.opt_outs, t.new_people), intentRate: div(t.intent_signals, t.new_people),
      startRate: div(t.reg_starts, t.sessions), formCompletion: t.reg_starts > 0 ? Math.min(1, t.new_regs / t.reg_starts) : null,
      confirmedNow: t.confirmed_d, pendingNow: t.interested_d + t.waitlisted_d, health: 'n/a', healthReason: ''
    }
    return m
  })

  // Health: relative economics within the edition + pace vs plan
  const econ = cm.filter(m => !m.campaign.is_system && m.totals.spend_inr > 0 && m.costPerProjectedAttendee)
  const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0 }
  const med = median(econ.map(m => m.costPerProjectedAttendee!))
  for (const m of cm) {
    if (m.campaign.is_system || (m.totals.new_regs === 0 && m.totals.spend_inr === 0)) continue
    const reasons: string[] = []; let level: CampaignMetrics['health'] = 'good'
    const cpa = m.costPerProjectedAttendee
    if (cpa && med && cpa > med * 1.75) { level = 'bad'; reasons.push(`₹${Math.round(cpa)} per attendee vs ₹${Math.round(med)} for the typical campaign`) }
    else if (cpa && med && cpa > med * 1.25) { level = 'watch'; reasons.push(`₹${Math.round(cpa)} per attendee vs ₹${Math.round(med)} for the typical campaign`) }
    if (m.paceVsPlan !== null && phase === 'in-flight') {
      if (m.paceVsPlan < 0.8) { level = 'bad'; reasons.push(`sign-ups at ${Math.round(m.paceVsPlan * 100)}% of plan`) }
      else if (m.paceVsPlan < 0.95 && level === 'good') { level = 'watch'; reasons.push(`sign-ups at ${Math.round(m.paceVsPlan * 100)}% of plan`) }
    }
    if (m.totals.new_regs === 0 && m.totals.spend_inr > 0 && m.campaign.channel === 'lifecycle') { level = 'n/a' }
    m.health = level; m.healthReason = reasons.join('; ') || 'on plan, and no more expensive than the typical campaign'
  }

  // Targets in force as of the date
  const edT = targets.filter(t => t.edition_id === ed.id && t.effective_at.slice(0, 10) <= asOf)
    .sort((a, b) => a.effective_at.localeCompare(b.effective_at))
  const primary = ed.kind === 'live' ? edT.filter(t => t.scenario === 'base').pop() || null : edT.filter(t => t.scenario === 'goal').pop() || null
  const stretch = edT.filter(t => t.scenario === 'stretch').pop() || null

  const actual = totals.attendees
  const projected = cm.reduce((a, m) => a + m.projectedAttendees, 0)
  const outcome = eventStarted ? actual : projected
  const goal = primary?.attendee_goal ?? null
  const allRows = args.facts.filter(r => r.edition_id === ed.id && ids.has(r.campaign_id) && r.day <= asOf)
  const conf7 = confirmationWindow(allRows, asOf, 7)
  const confPrev = confirmationWindow(allRows, addDays(asOf, -7), 7)

  const stateConfirmed = totals.confirmed_d
  const funnel = [
    { key: 'impressions', label: 'Impressions', value: totals.impressions, rate: null as number | null, rateLabel: '' },
    { key: 'clicks', label: 'Clicks', value: totals.clicks, rate: div(totals.clicks, totals.impressions), rateLabel: 'CTR' },
    { key: 'new_people', label: 'Identified people', value: totals.new_people, rate: div(totals.new_people, totals.clicks), rateLabel: 'per click' },
    { key: 'new_regs', label: 'Registrations', value: totals.new_regs, rate: div(totals.new_regs, totals.new_people), rateLabel: 'of identified' },
    { key: 'confirmed', label: eventStarted ? 'Confirmed at event' : 'Confirmed now', value: stateConfirmed, rate: div(stateConfirmed, totals.new_regs), rateLabel: 'of registered' },
    eventStarted
      ? { key: 'attendees', label: 'Attended (verified, unique)', value: actual, rate: div(actual, totals.new_regs), rateLabel: 'per registration (walk-ins in numerator)' }
      : { key: 'projected', label: 'Projected attendees', value: Math.round(projected), rate: div(projected - cm.filter(m => m.campaign.is_system).reduce((a, m) => a + m.projectedAttendees, 0), cm.filter(m => !m.campaign.is_system).reduce((a, m) => a + m.projectedRegs, 0)), rateLabel: 'of projected final registrations' },
  ]

  const budget = primary?.budget_inr ?? null
  const snap: Snapshot = {
    edition: ed, asOf, phase, daysElapsed: Math.max(0, dayDiff(ed.campaign_start, asOf) + 1), daysTotal: dayDiff(ed.campaign_start, ed.registration_close) + 1,
    planShare: share, totals, targets: { primary, stretch }, funnel, campaigns: cm,
    projectedAttendees: Math.round(outcome), actualAttendees: actual,
    gap: goal !== null ? goal - Math.round(outcome) : null, progress: goal ? outcome / goal : null,
    budget, budgetUsed: budget ? totals.spend_inr / budget : null,
    confirmation7d: conf7, confirmationPrev7d: confPrev, alerts: [],
    form: (() => {
      const w = sum(rows.filter(r => r.day >= addDays(asOf, -6)))
      return { sessions: totals.sessions, starts: totals.reg_starts, regs: totals.new_regs, startRate: div(totals.reg_starts, totals.sessions),
        completion: totals.reg_starts > 0 ? Math.min(1, totals.new_regs / totals.reg_starts) : null,
        completion7d: w.reg_starts >= 50 ? Math.min(1, w.new_regs / w.reg_starts) : null, abandoned: Math.max(0, totals.reg_starts - totals.new_regs) }
    })(),
    formTest: null
  }
  const ft = args.formEvents ? formTest(args.formEvents, ed.id, asOf) : null
  if (ft && ft.arms.A.completion && ft.arms.B.completion !== null && !eventStarted) {
    // Rolling the winning form out to all remaining sign-ups: extra completions on future starts, half of them incremental.
    const ratio = ft.arms.B.completion / ft.arms.A.completion - 1
    let extraRegs = 0, extraAtt = 0
    for (const m of cm) {
      if (m.campaign.is_system) continue
      const future = Math.max(0, m.projectedRegs - m.totals.new_regs)
      const x = future * ratio * ASSUMPTIONS.FORM_INCREMENTALITY
      const q = Math.min(1, (m.confirmation7d ?? m.confirmationRate ?? B) / B)
      extraRegs += x; extraAtt += x * q * (m.campaign.expected_show_rate ?? ASSUMPTIONS.DEFAULT_SHOW_RATE)
    }
    ft.rollout = { extraRegs: Math.round(extraRegs), extraAttendees: Math.round(extraAtt) }
  }
  snap.formTest = ft
  snap.alerts = alerts(snap, eventDone)
  return snap
}

function alerts(s: Snapshot, eventDone: boolean): Alert[] {
  const out: Alert[] = []
  const pct = (x: number) => `${Math.round(x * 100)}%`
  const goal = s.targets.primary?.attendee_goal
  if (goal && s.phase === 'in-flight') {
    const p = s.projectedAttendees / goal
    if (p < 0.9) out.push({ id: 'pace', severity: 'critical', title: `Expected attendees ${s.projectedAttendees.toLocaleString('en-IN')}: ${(goal - s.projectedAttendees).toLocaleString('en-IN')} short of the ${goal.toLocaleString('en-IN')} goal`, detail: `Projection is ${pct(p)} of the ${s.targets.primary!.version.toLowerCase()} goal. Gap: ${(goal - s.projectedAttendees).toLocaleString('en-IN')}.`, metric: 'projected_attendees', value: s.projectedAttendees })
    else if (p < 1) out.push({ id: 'pace', severity: 'warning', title: `Projection ${pct(p)} of goal`, detail: `Gap of ${(goal - s.projectedAttendees).toLocaleString('en-IN')} attendees.`, metric: 'projected_attendees', value: s.projectedAttendees })
  }
  if (s.phase === 'post-event' && goal && eventDone) {
    out.push({ id: 'result', severity: s.actualAttendees >= goal ? 'info' : 'warning', title: `Final: ${s.actualAttendees.toLocaleString('en-IN')} verified unique attendees vs goal ${goal.toLocaleString('en-IN')}`, detail: `${pct(s.actualAttendees / goal)} of goal.`, metric: 'attendees', value: s.actualAttendees })
  }
  if (s.confirmation7d !== null && s.confirmationPrev7d !== null && s.phase === 'in-flight' && s.confirmationPrev7d - s.confirmation7d > 0.08) {
    out.push({ id: 'confirm', severity: 'critical', title: `Only ${pct(s.confirmation7d)} of last week’s sign-ups confirmed (${pct(s.confirmationPrev7d)} the week before)`, detail: 'Drop appears across channels at the same time, which points to a shared step (confirmation flow) rather than a channel problem.', metric: 'confirmation_rate_7d', value: s.confirmation7d })
  }
  if (s.budgetUsed !== null && s.phase === 'in-flight') {
    const timeShare = s.daysElapsed / s.daysTotal
    if (s.budgetUsed - timeShare > 0.15) out.push({ id: 'burn', severity: 'warning', title: `Budget ${pct(s.budgetUsed)} spent at ${pct(timeShare)} of campaign time`, detail: 'Spend is ahead of the calendar.' })
  }
  const ft = s.formTest
  if (s.phase === 'in-flight' && ft && ft.lift !== null && ft.sample >= 200 && ft.lift >= 0.05) {
    out.push({ id: 'form-test', severity: 'info', title: `Short sign-up form finishes ${pct(ft.arms.B.completion ?? 0)} vs ${pct(ft.arms.A.completion ?? 0)} (+${Math.round(ft.lift * 1000) / 10} pts)`, detail: ft.rollout ? `Rolling it out to all sign-ups adds about ${ft.rollout.extraAttendees} projected attendees. Experiment X6 has hit its scale threshold.` : 'Experiment X6 has hit its scale threshold.', metric: 'form_completion_lift', value: ft.lift })
  } else if (s.phase === 'in-flight' && s.form.completion7d !== null && s.form.completion7d < 0.55) {
    out.push({ id: 'form', severity: 'warning', title: `Only ${pct(s.form.completion7d)} of people who start the sign-up form finish it`, detail: `${s.form.abandoned.toLocaleString('en-IN')} abandoned starts so far. Test a shorter form with one-tap sign-in.`, metric: 'form_completion_7d', value: s.form.completion7d })
  }
  for (const m of s.campaigns) {
    if (m.health === 'bad') out.push({ id: 'h-' + m.campaign.id, severity: 'warning', title: `${m.campaign.name}: ${m.healthReason}`, detail: m.experimentHint || '', campaignId: m.campaign.id })
    if (m.budgetUsed !== null && m.budgetUsed > 1) out.push({ id: 'ob-' + m.campaign.id, severity: 'critical', title: `${m.campaign.name} is over budget (${pct(m.budgetUsed)})`, detail: '', campaignId: m.campaign.id })
    if (m.optOutRate !== null && m.optOutRate > 0.08 && m.totals.new_people >= 50) out.push({ id: 'oo-' + m.campaign.id, severity: 'warning', title: `${m.campaign.name}: opt-out rate ${pct(m.optOutRate)}`, detail: 'High opt-outs predict weak attendance and burn the audience.', campaignId: m.campaign.id })
  }
  const order = { critical: 0, warning: 1, info: 2 }
  return out.sort((a, b) => order[a.severity] - order[b.severity])
}

export type ExperimentEval = { exp: Experiment; value: number | null; sample: number; verdict: 'insufficient data' | 'scale' | 'hold' | 'stop'; explanation: string }

export function evaluateExperiment(exp: Experiment, s: Snapshot): ExperimentEval {
  const m = s.campaigns.find(c => c.campaign.id === exp.campaign_id)
  let value: number | null = null
  let sample = 0
  if (exp.metric === 'confirmation_rate_7d') { value = s.confirmation7d; sample = sumWindowRegs(s) }
  else if (exp.metric === 'form_completion_lift') { value = s.formTest?.lift ?? null; sample = s.formTest?.sample ?? 0 }
  else if (m) {
    sample = exp.sample_metric === 'spend_inr' ? m.totals.spend_inr : m.totals.new_regs
    value = exp.metric === 'pace_vs_plan' ? m.paceVsPlan : exp.metric === 'cost_per_reg' ? m.costPerReg : m.costPerProjectedAttendee
  }
  if (value === null || sample < exp.min_sample) return { exp, value, sample, verdict: 'insufficient data', explanation: `Needs ${exp.min_sample.toLocaleString('en-IN')} ${exp.sample_metric === 'spend_inr' ? 'rupees spent' : exp.sample_metric === 'reg_starts' ? 'form starts per variant' : 'registrations'}; has ${sample.toLocaleString('en-IN')}.` }
  const better = exp.direction === 'higher' ? value >= exp.scale_threshold : value <= exp.scale_threshold
  const worse = exp.direction === 'higher' ? value < exp.stop_threshold : value > exp.stop_threshold
  const verdict = better ? 'scale' : worse ? 'stop' : 'hold'
  const cmp = exp.direction === 'higher' ? ['≥', '<'] : ['≤', '>']
  const fmt = (x: number) => exp.metric === 'form_completion_lift' ? (x === 0 ? '0 pts' : `${x > 0 ? '+' : ''}${Math.round(x * 1000) / 10} pts`) : String(x)
  return { exp, value, sample, verdict, explanation: `Scale if ${cmp[0]} ${fmt(exp.scale_threshold)}, stop if ${cmp[1]} ${fmt(exp.stop_threshold)}.` }
}
function sumWindowRegs(s: Snapshot) { return s.campaigns.reduce((a, m) => a + m.totals.new_regs, 0) }

/** Time series for charts: daily rows aggregated by day or ISO week (Monday). */
export function series(facts: Fact[], ed: Edition, campaignIds: Set<string>, asOf: string, grain: 'day' | 'week', from?: string) {
  const start = from || ed.campaign_start
  const byKey = new Map<string, Totals>()
  for (const r of facts) {
    if (r.edition_id !== ed.id || !campaignIds.has(r.campaign_id) || r.day > asOf || r.day < start) continue
    let k = r.day
    if (grain === 'week') { const d = new Date(r.day + 'T00:00:00Z'); const wd = (d.getUTCDay() + 6) % 7; k = addDays(r.day, -wd) }
    const t = byKey.get(k) || zero()
    for (const n of NUMS) t[n] += Number(r[n]) || 0
    byKey.set(k, t)
  }
  return [...byKey.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, t]) => ({ key: k, ...t }))
}

/** Scenario model used by the AI and the planner: extra budget on a channel at rising unit cost (elasticity 0.25). */
export function budgetScenario(m: CampaignMetrics, extraBudget: number, s: Snapshot) {
  const spent = m.totals.spend_inr
  if (spent <= 0 || m.totals.new_people <= 0) return null
  const cpp = spent / m.totals.new_people
  const base = Math.max(m.campaign.budget_inr || spent, spent)
  const newCpp = cpp * Math.pow((base + extraBudget) / base, ASSUMPTIONS.SPEND_ELASTICITY)
  const people = extraBudget / newCpp
  const regs = people * (m.regRate ?? 0)
  const q = Math.min(1, (m.confirmation7d ?? m.confirmationRate ?? ASSUMPTIONS.BASELINE_CONFIRMATION) / ASSUMPTIONS.BASELINE_CONFIRMATION)
  const att = regs * q * (m.campaign.expected_show_rate ?? ASSUMPTIONS.DEFAULT_SHOW_RATE)
  return { extraBudget, costPerPersonNow: cpp, costPerPersonAtScale: newCpp, people, regs, attendees: att, costPerAttendee: extraBudget / Math.max(att, 1e-9), timeShareLeft: 1 - s.planShare }
}
