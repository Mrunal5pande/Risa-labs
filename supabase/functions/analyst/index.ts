// AI Growth Analyst: Supabase Edge Function (Deno).
// The model never computes numbers itself: it calls deterministic tools backed by the same metric engine as the dashboard
// (metrics.ts, copied verbatim from src/lib/metrics.ts) and a read-only SQL function for person-level questions.
// Writes happen only through propose_action -> user confirms in the UI -> mode "execute" here -> re-read to verify.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { snapshot, evaluateExperiment, series, budgetScenario, ambassadorPayout, ambassadorPlan, AMBASSADOR_SLABS, ASSUMPTIONS, type FormEvent, type Edition, type Campaign, type Fact, type Target, type Task, type Experiment, type Snapshot } from './metrics.ts'

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
// Order chosen from a latency probe (29 Nov 2026): flash-lite answered in ~3s; larger Flash models took 23-30s or were overloaded.
const MODELS = [Deno.env.get('GEMINI_MODEL'), 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.5-flash'].filter(Boolean) as string[]
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

type World = { editions: Edition[]; campaigns: Campaign[]; facts: Fact[]; targets: Target[]; tasks: Task[]; experiments: Experiment[]; owners: { id: string; name: string; role: string }[]; formEvents: FormEvent[] }
async function all<T>(table: string): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select('*').range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    out.push(...(data as T[])); if (!data || data.length < 1000) break
  }
  return out
}
async function loadWorld(): Promise<World> {
  const [editions, campaigns, facts, targets, tasks, experiments, owners, formEvents] = await Promise.all([all<Edition>('editions'), all<Campaign>('campaigns'), all<Fact>('funnel_daily'), all<Target>('targets'), all<Task>('tasks'), all<Experiment>('experiments'), all<any>('owners'), all<FormEvent>('form_events')])
  return { editions, campaigns, facts: facts.map(f => ({ ...f, day: String(f.day).slice(0, 10) })), targets, tasks, experiments, owners, formEvents }
}
const r0 = (x: number | null | undefined) => x === null || x === undefined || !isFinite(x) ? null : Math.round(x)
const r3 = (x: number | null | undefined) => x === null || x === undefined || !isFinite(x) ? null : Math.round(x * 1000) / 1000

const SNAP_CACHE = new WeakMap<World, Map<string, Snapshot>>()
function snapFor(w: World, editionId: string, asOf: string, campaignIds?: string[]) {
  const k = `${editionId}|${asOf}|${(campaignIds || []).join(',')}`
  let m = SNAP_CACHE.get(w); if (!m) { m = new Map(); SNAP_CACHE.set(w, m) }
  const hit = m.get(k); if (hit) return hit
  const s = snapRaw(w, editionId, asOf, campaignIds); m.set(k, s); return s
}
function snapRaw(w: World, editionId: string, asOf: string, campaignIds?: string[]) {
  const ed = w.editions.find(e => e.id === editionId); if (!ed) throw new Error(`Unknown edition ${editionId}. Valid: ${w.editions.map(e => e.id).join(', ')}`)
  return snapshot({ edition: ed, campaigns: w.campaigns, facts: w.facts, targets: w.targets, asOf, filters: { campaignIds }, formEvents: w.formEvents })
}
function campaignRow(m: Snapshot['campaigns'][number]) {
  return {
    id: m.campaign.id, name: m.campaign.name, channel: m.campaign.channel, status: m.campaign.status, bet: m.campaign.bet_id, origin: m.campaign.origin,
    budget_inr: m.campaign.budget_inr, spend_inr: m.totals.spend_inr, budget_used: r3(m.budgetUsed), impressions: m.totals.impressions, clicks: m.totals.clicks,
    identified_people: m.totals.new_people, registrations: m.totals.new_regs, registration_rate: r3(m.regRate), confirmed_now: m.confirmedNow,
    confirmation_rate_to_date: r3(m.confirmationRate), confirmation_rate_7d: r3(m.confirmation7d), plan_regs_to_date: r0(m.planToDateRegs), pace_vs_plan: r3(m.paceVsPlan),
    target_regs: m.campaign.target_regs, target_attendees: m.campaign.target_attendees, planned_show_rate: m.campaign.expected_show_rate,
    projected_registrations: r0(m.projectedRegs), projected_attendees: r0(m.projectedAttendees), projected_if_confirmation_restored: r0(m.projectedIfConfirmationRestored),
    actual_attendees: m.totals.attendees, show_rate_actual: r3(m.showRate), cost_per_person: r0(m.costPerPerson), cost_per_registration: r0(m.costPerReg),
    cost_per_projected_attendee: r0(m.costPerProjectedAttendee), cost_per_actual_attendee: r0(m.costPerAttendee), opt_out_rate: r3(m.optOutRate), intent_signals_per_person: r3(m.intentRate),
    health: m.health, health_reason: m.healthReason, is_system: m.campaign.is_system,
    landing_sessions: m.totals.sessions, registration_starts: m.totals.reg_starts, start_rate: r3(m.startRate), form_completion_rate: r3(m.formCompletion),
  }
}

const RCA_SQL = `with ext as (select person_id from h_people where person_type='external'),
adm as (select distinct person_id from h_checkins where result='admitted' and verification='verified' and person_id in (select person_id from ext)),
r as (select distinct on (registration_id) registration_id, person_id, campaign_id, registered_at from h_registrations where person_id in (select person_id from ext)),
rr as (select r.*, (r.person_id in (select person_id from adm)) att, floor(extract(epoch from (timestamptz '2025-04-12 00:00+05:30' - registered_at))/604800)::int wk from r),
fin as (select distinct on (registration_id) registration_id, status from h_registration_history order by registration_id, effective_at desc)
select
 (select json_build_object('paid_creator_regs',count(*) filter (where campaign_id in ('C02','C03')),'paid_creator_att',count(*) filter (where att and campaign_id in ('C02','C03')),'other_regs',count(*) filter (where campaign_id not in ('C02','C03')),'other_att',count(*) filter (where att and campaign_id not in ('C02','C03'))) from rr) channel,
 (select json_build_object('early_regs',count(*) filter (where wk between 4 and 9),'early_att',count(*) filter (where att and wk between 4 and 9),'late_regs',count(*) filter (where wk<=3),'late_att',count(*) filter (where att and wk<=3)) from rr) timing,
 (select count(distinct c.person_id) from h_checkins c join r on r.person_id=c.person_id where not (c.result='admitted' and c.verification='verified') and c.person_id not in (select person_id from adm)) gate_never_admitted,
 (select json_object_agg(status,n) from (select f.status, count(*) n from rr join fin f using (registration_id) where not rr.att group by 1) x) no_show_by_final_status,
 (select json_build_object('starts',sum(reg_starts),'regs',sum(new_regs)) from funnel_daily where edition_id='CF25') form`

// ---------- Tools ----------
const TOOLS = [
  { name: 'get_overview', description: 'Edition-level status at a date: North Star (verified unique attendees, actual or projected), goal and stretch targets, gap, funnel with stage rates, spend vs budget, 7-day confirmation rate vs prior 7 days, and rule-based alerts. Call this first for any "where do we stand" question.', parameters: { type: 'object', properties: { edition_id: { type: 'string', description: 'MUM27 (live, simulated in-flight) or CF25 (historical 2025). Defaults to the edition the user is viewing.' }, as_of: { type: 'string', description: 'YYYY-MM-DD, end of day IST. Defaults to the date the user is viewing.' } } } },
  { name: 'get_campaigns', description: 'Per-campaign metrics table at a date: spend, budget used, people, registrations, registration rate, confirmation rates, pace vs plan, projections, cost per registration / projected attendee, opt-out rate, health.', parameters: { type: 'object', properties: { edition_id: { type: 'string' }, as_of: { type: 'string' }, campaign_ids: { type: 'array', items: { type: 'string' } } } } },
  { name: 'get_trend', description: 'Time series by day or week for one metric, optionally for one campaign. Metrics: new_regs, new_people, spend_inr, confirmations (confirmed+cancelled deltas), confirmation_rate, opt_outs, attendees, impressions, clicks.', parameters: { type: 'object', properties: { edition_id: { type: 'string' }, metric: { type: 'string' }, grain: { type: 'string', enum: ['day', 'week'] }, campaign_id: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } }, required: ['metric'] } },
  { name: 'get_campaign_record', description: 'The full campaign record (objective, segment, owner, dates, notes, budget, targets), its linked tasks and experiments, and its recent change history. Use to find causes (e.g. notes about process changes).', parameters: { type: 'object', properties: { campaign_id: { type: 'string' } }, required: ['campaign_id'] } },
  { name: 'list_tasks', description: 'Tasks for an edition with owner, status, priority, due date, dependency and linked campaign. Filters optional.', parameters: { type: 'object', properties: { edition_id: { type: 'string' }, status: { type: 'string' }, overdue_only: { type: 'boolean' }, campaign_id: { type: 'string' } } } },
  { name: 'evaluate_experiments', description: 'Each experiment with its primary metric value now, sample size, scale/stop thresholds and the rule-based verdict (scale / hold / stop / insufficient data).', parameters: { type: 'object', properties: { edition_id: { type: 'string' }, as_of: { type: 'string' } } } },
  { name: 'run_scenario', description: 'What-if model. Estimates incremental attendees from extra budget on campaigns (unit cost rises with spend, elasticity 0.25; uses the campaign\'s observed cost per person, registration rate, recent confirmation quality and planned show rate) and/or from restoring the confirmation rate to the 2025 baseline. Negative extra_budget models a cut. Returns per-change estimates and the new projected total.', parameters: { type: 'object', properties: { edition_id: { type: 'string' }, as_of: { type: 'string' }, budget_changes: { type: 'array', items: { type: 'object', properties: { campaign_id: { type: 'string' }, extra_budget_inr: { type: 'number' } }, required: ['campaign_id', 'extra_budget_inr'] } }, restore_confirmation: { type: 'boolean' } } } },
  { name: 'solve_budget_for_target', description: 'Deterministic solver for "how much budget to reach N attendees". Starting from the current projection (optionally after restoring confirmation), it adds budget in ₹5,000 steps to whichever campaign has the lowest marginal cost per incremental attendee (unit cost rises with spend, elasticity 0.25), capping each campaign at 3× its current budget. Returns the required extra budget, the allocation, or that the target is infeasible within the caps.', parameters: { type: 'object', properties: { target_attendees: { type: 'number' }, restore_confirmation_first: { type: 'boolean' }, exclude_campaign_ids: { type: 'array', items: { type: 'string' } } }, required: ['target_attendees'] } },
  { name: 'get_form_funnel', description: 'Sign-up form performance: landing sessions -> registration starts -> completed registrations (start rate, completion rate, abandoned starts, last-7-day completion) for an edition, and the live A/B test of the old 9-field form (A) vs the short two-step form with one-tap Google/WhatsApp sign-in (B): per-arm views, starts, completions, completion rate, one-tap share, prototype vs simulated sessions, lift in points, and the projected extra registrations/attendees if B is rolled out to all remaining sign-ups (assumes half of extra completions are incremental).', parameters: { type: 'object', properties: { edition_id: { type: 'string' }, as_of: { type: 'string' } } } },
  { name: 'ambassador_payout', description: 'B4 Campus Ambassadors (rail corridors) pay calculator. Pay is per VERIFIED attendee on marginal slabs: Rs 30 each for attendees 1-10, Rs 40 for 11-25, Rs 55 from 26, capped at Rs 2,500 per ambassador (slab rate applies only inside its slab, like tax slabs). Give attendees_per_ambassador for individual payouts (with breakdown, effective rate, distance to next slab, and the flat Rs 40 comparison), and/or campaign_total_attendees to estimate total campaign pay across 40 ambassadors using the assumed spread of output.', parameters: { type: 'object', properties: { attendees_per_ambassador: { type: 'array', items: { type: 'number' } }, campaign_total_attendees: { type: 'number' } } } },
  { name: 'root_cause_2025', description: 'Deterministic root-cause analysis of why CampusFest 2025 finished at 2,050 verified attendees against its 2,200 goal. Returns each cause with the attendees it cost (counterfactual against the best comparable group), which causes alone would have closed the 150 gap, and the bet that addresses each: (1) paid social + creator registrants showed up far less than other channels, (2) people who registered 4-9 weeks early showed up less than those registering in the last 4 weeks (no re-confirmation), (3) sign-up form abandonment, (4) registered people who reached the gate but were never admitted+verified, plus the no-show breakdown by final registration status. Use this for any "why did 2025 miss / root cause" question.', parameters: { type: 'object', properties: {} } },
  { name: 'compare_to_2025', description: 'Channel-by-channel comparison of the live edition with CampusFest 2025 final results (cost per attendee, show rate, registration rate, opt-out rate).', parameters: { type: 'object', properties: { as_of: { type: 'string' } } } },
  { name: 'query_data', description: 'Read-only SQL (one SELECT/WITH, max 200 rows) for person-level 2025 questions or custom aggregations. Tables: h_people(person_id, person_name, person_type[external|internal|staff|test], first_seen_at, first_touch_source, first_campaign_id), h_registrations(registration_id, person_id, campaign_id, registered_at), h_registration_history(history_id, registration_id, effective_at, status[interested|confirmed|cancelled|waitlisted]), h_checkins(event_id, person_id, registration_id, campaign_id, occurred_at, result[admitted|denied|pending], verification[verified|unverified], source[scanner|manual]), h_interactions(interaction_id, person_id, campaign_id, occurred_at, event_type[page_visit|brochure_download|registration_start|event_question_submitted|nurture_email_sent|nurture_email_opened|nurture_email_clicked|opted_out]), h_daily_marketing, h_sponsor_activations, funnel_daily, campaigns, tasks, experiments, targets. 2025 campaign ids C01..C07, walk-ins have null campaign. Timestamps are timestamptz; use (ts at time zone \'Asia/Kolkata\')::date for IST days. Always restrict attendance to person_type=\'external\' and result=\'admitted\' and verification=\'verified\', counting distinct person_id.', parameters: { type: 'object', properties: { sql: { type: 'string' } }, required: ['sql'] } },
  { name: 'propose_action', description: 'Propose a change for the user to confirm. Nothing changes until the user clicks Confirm. kinds: create_task {title, description, owner_id, priority[urgent|high|medium|low], due_date YYYY-MM-DD, campaign_id}; update_campaign {campaign_id, changes:{status?, budget_inr?, target_regs?, target_attendees?, notes_append?}}; update_experiment {experiment_id, status[running|scaled|changed|stopped], decision_note}. Only for the live edition MUM27. Owners: T00 Mrunal Pachpande (Growth PM), T03 Meera Iyer (partnerships), T04 Arjun Verma (performance marketing), T05 Nisha Rao (community & ambassadors), T06 Dev Malhotra (referrals & lifecycle).', parameters: { type: 'object', properties: { kind: { type: 'string', enum: ['create_task', 'update_campaign', 'update_experiment'] }, title: { type: 'string', description: 'One-line summary shown on the confirm card' }, rationale: { type: 'string', description: 'Why, with the numbers' }, expected_impact: { type: 'string' }, payload: { type: 'object', properties: {
    title: { type: 'string' }, description: { type: 'string' }, owner_id: { type: 'string' }, priority: { type: 'string' }, due_date: { type: 'string' }, campaign_id: { type: 'string' }, experiment_id: { type: 'string' }, status: { type: 'string' }, decision_note: { type: 'string' },
    changes: { type: 'object', properties: { status: { type: 'string' }, budget_inr: { type: 'number' }, target_regs: { type: 'number' }, target_attendees: { type: 'number' }, notes_append: { type: 'string' } } } } } }, required: ['kind', 'title', 'rationale', 'payload'] } },
]

async function runTool(name: string, a: any, ctx: { w: World; editionId: string; asOf: string; proposals: any[] }) {
  const { w } = ctx
  const ed = a.edition_id || ctx.editionId
  const asOf = a.as_of || (ed === ctx.editionId ? ctx.asOf : (w.editions.find(e => e.id === ed)?.demo_today || '2025-04-20'))
  switch (name) {
    case 'get_overview': {
      const s = snapFor(w, ed, asOf)
      return { edition: { id: s.edition.id, name: s.edition.name, kind: s.edition.kind, data_note: s.edition.data_note, campaign_start: s.edition.campaign_start, registration_close: s.edition.registration_close, event: [s.edition.event_start, s.edition.event_end] },
        as_of: asOf, phase: s.phase, day: `${s.daysElapsed} of ${s.daysTotal}`, plan_share_of_registrations_expected_by_now: r3(s.planShare),
        goal: s.targets.primary, stretch: s.targets.stretch, north_star: s.phase === 'post-event' ? { verified_unique_attendees: s.actualAttendees, visits_incl_repeat_days: s.totals.visits } : { projected_verified_attendees: s.projectedAttendees, projected_if_confirmation_restored: r0(s.campaigns.reduce((x, m) => x + m.projectedIfConfirmationRestored, 0)) },
        gap_to_goal: s.gap, progress: r3(s.progress), spend_inr: s.totals.spend_inr, budget_inr: s.budget, budget_used: r3(s.budgetUsed),
        totals: { impressions: s.totals.impressions, clicks: s.totals.clicks, identified_people: s.totals.new_people, registrations: s.totals.new_regs, confirmed_now: s.totals.confirmed_d, cancelled: s.totals.cancelled_d, waitlisted: s.totals.waitlisted_d, still_interested: s.totals.interested_d, opt_outs: s.totals.opt_outs },
        funnel: s.funnel.map(f => ({ stage: f.label, value: f.value, rate_from_previous: r3(f.rate), rate_label: f.rateLabel })),
        confirmation_rate_last_7d: r3(s.confirmation7d), confirmation_rate_prior_7d: r3(s.confirmationPrev7d), baseline_confirmation_2025: ASSUMPTIONS.BASELINE_CONFIRMATION,
        alerts: s.alerts.map(x => ({ severity: x.severity, title: x.title, detail: x.detail, campaign_id: x.campaignId })) }
    }
    case 'get_campaigns': { const s = snapFor(w, ed, asOf, a.campaign_ids); return { as_of: asOf, edition: ed, campaigns: s.campaigns.map(campaignRow) } }
    case 'get_trend': {
      const e = w.editions.find(x => x.id === ed)!; const ids = new Set(w.campaigns.filter(c => c.edition_id === ed && (!a.campaign_id || c.id === a.campaign_id)).map(c => c.id))
      const rows = series(w.facts, e, ids, a.to || asOf, a.grain || 'week', a.from)
      const m = a.metric
      return { metric: m, grain: a.grain || 'week', campaign: a.campaign_id || 'all', points: rows.map(r => ({ period: r.key, value: m === 'confirmations' ? r.confirmed_d + r.cancelled_d : m === 'confirmation_rate' ? r3(r.new_regs ? (r.confirmed_d + r.cancelled_d) / r.new_regs : null) : (r as any)[m] ?? null, registrations: r.new_regs })) }
    }
    case 'get_campaign_record': {
      const c = w.campaigns.find(x => x.id === a.campaign_id); if (!c) return { error: `No campaign ${a.campaign_id}. Valid ids: ${w.campaigns.map(x => x.id).join(', ')}` }
      const { data: hist } = await db.from('activity_log').select('at,action,detail,actor').eq('entity', 'campaigns').eq('entity_id', c.id).order('at', { ascending: false }).limit(10)
      return { campaign: c, owner: w.owners.find(o => o.id === c.owner_id)?.name, tasks: w.tasks.filter(t => t.campaign_id === c.id).map(t => ({ title: t.title, status: t.status, due: t.due_date, owner: t.owner_id, origin: t.origin })), experiments: w.experiments.filter(x => x.campaign_id === c.id).map(x => ({ id: x.id, name: x.name, status: x.status })), recent_changes: (hist || []).map(h => ({ at: h.at, action: h.action, actor: h.actor })) }
    }
    case 'list_tasks': {
      const today = asOf
      const t = w.tasks.filter(x => x.edition_id === ed && (!a.status || x.status === a.status) && (!a.campaign_id || x.campaign_id === a.campaign_id) && (!a.overdue_only || (x.status !== 'done' && x.due_date && x.due_date < today)))
      return { as_of: today, count: t.length, tasks: t.map(x => ({ id: x.id, title: x.title, status: x.status, priority: x.priority, due: x.due_date, overdue: x.status !== 'done' && !!x.due_date && x.due_date < today, owner: w.owners.find(o => o.id === x.owner_id)?.name, campaign: x.campaign_id, depends_on: x.depends_on, origin: x.origin })) }
    }
    case 'evaluate_experiments': {
      const s = snapFor(w, ed, asOf)
      return { as_of: asOf, experiments: w.experiments.filter(x => x.edition_id === ed).map(x => { const e = evaluateExperiment(x, s); return { id: x.id, name: x.name, campaign_id: x.campaign_id, hypothesis: x.hypothesis, metric: x.metric_label, direction: x.direction, value: r3(e.value), sample: e.sample, min_sample: x.min_sample, scale_threshold: x.scale_threshold, stop_threshold: x.stop_threshold, verdict: e.verdict, status: x.status, if_better: x.if_better, if_worse: x.if_worse } }) }
    }
    case 'run_scenario': {
      const s = snapFor(w, ed, asOf)
      if (s.phase !== 'in-flight') return { error: `Scenarios need an in-flight campaign; ${ed} at ${asOf} is ${s.phase}.` }
      const changes = (a.budget_changes || []).map((ch: any) => {
        const m = s.campaigns.find(x => x.campaign.id === ch.campaign_id); if (!m) return { campaign_id: ch.campaign_id, error: 'unknown campaign' }
        if (ch.extra_budget_inr < 0) {
          const cpp = m.totals.new_people ? m.totals.spend_inr / m.totals.new_people : null
          if (!cpp) return { campaign: m.campaign.name, error: 'No people acquired yet: cannot value a cut.' }
          const q = Math.min(1, (m.confirmation7d ?? ASSUMPTIONS.BASELINE_CONFIRMATION) / ASSUMPTIONS.BASELINE_CONFIRMATION)
          const lost = (-ch.extra_budget_inr / cpp) * (m.regRate ?? 0) * q * (m.campaign.expected_show_rate ?? ASSUMPTIONS.DEFAULT_SHOW_RATE)
          return { campaign: m.campaign.name, change_inr: ch.extra_budget_inr, cost_per_person_now: r0(cpp), attendees_change: -r0(lost)!, method: 'Cut valued at the current average cost per person. The last rupees are usually the least efficient, so the true loss is likely smaller.' }
        }
        const sc = budgetScenario(m, ch.extra_budget_inr, s); if (!sc) return { campaign: m.campaign.name, error: 'No spend or people yet: cannot estimate unit cost.' }
        return { campaign: m.campaign.name, change_inr: ch.extra_budget_inr, cost_per_person_now: r0(sc.costPerPersonNow), cost_per_person_at_scale: r0(sc.costPerPersonAtScale), extra_people: r0(sc.people), extra_registrations: r0(sc.regs), attendees_change: r0(sc.attendees), cost_per_incremental_attendee: r0(sc.costPerAttendee), capacity_note: `${Math.round(sc.timeShareLeft * 100)}% of the registration curve remains; very large increases may exceed what the channel can absorb.` }
      })
      const confGain = a.restore_confirmation ? r0(s.campaigns.reduce((x, m) => x + m.projectedIfConfirmationRestored - m.projectedAttendees, 0)) : 0
      const delta = changes.reduce((x: number, c: any) => x + (c.attendees_change || 0), 0) + (confGain || 0)
      return { as_of: asOf, projected_now: s.projectedAttendees, changes, restore_confirmation_gain: confGain, projected_after: s.projectedAttendees + delta, goal: s.targets.primary?.attendee_goal, stretch: s.targets.stretch?.attendee_goal, assumptions: ['Unit cost elasticity 0.25 (assumption A3)', 'Registration rate, confirmation quality (last 7 days) and planned show rate stay as observed', 'Estimates, not observations'] }
    }
    case 'solve_budget_for_target': {
      const s = snapFor(w, ed, asOf)
      if (s.phase !== 'in-flight') return { error: `Needs an in-flight campaign; ${ed} at ${asOf} is ${s.phase}.` }
      const conf = a.restore_confirmation_first ? s.campaigns.reduce((x, m) => x + m.projectedIfConfirmationRestored - m.projectedAttendees, 0) : 0
      let projected = s.projectedAttendees + conf
      const target = Number(a.target_attendees)
      const pool = s.campaigns.filter(m => !m.campaign.is_system && m.totals.new_people > 0 && m.campaign.status === 'active' && !(a.exclude_campaign_ids || []).includes(m.campaign.id))
      const extra: Record<string, number> = Object.fromEntries(pool.map(m => [m.campaign.id, 0]))
      const att: Record<string, number> = Object.fromEntries(pool.map(m => [m.campaign.id, 0]))
      const cap = (m: typeof pool[number]) => 2 * (m.campaign.budget_inr || m.totals.spend_inr) // extra up to 2x budget = 3x total
      const STEP = 5000; let total = 0, guard = 0
      while (projected < target && guard++ < 400) {
        let best: { id: string; gain: number } | null = null
        for (const m of pool) {
          if (extra[m.campaign.id] + STEP > cap(m)) continue
          const now = budgetScenario(m, extra[m.campaign.id], s)?.attendees || 0
          const next = budgetScenario(m, extra[m.campaign.id] + STEP, s)?.attendees || 0
          const gain = next - now
          if (!best || gain > best.gain) best = { id: m.campaign.id, gain }
        }
        if (!best || best.gain <= 0) break
        extra[best.id] += STEP; att[best.id] += best.gain; projected += best.gain; total += STEP
      }
      const allocation = pool.filter(m => extra[m.campaign.id] > 0).map(m => ({ campaign_id: m.campaign.id, campaign: m.campaign.name, extra_budget_inr: extra[m.campaign.id], incremental_attendees: r0(att[m.campaign.id]), cost_per_incremental_attendee: r0(extra[m.campaign.id] / Math.max(1, att[m.campaign.id])) }))
      return { as_of: asOf, target, projected_now: s.projectedAttendees, gain_from_restoring_confirmation: r0(conf), feasible: projected >= target, extra_budget_needed_inr: projected >= target ? total : null, budget_added_before_caps_hit: total, projected_after: r0(projected), allocation,
        plan_reference: 'The stretch plan (₹4.1L) assumed the base case was on track; it is a plan, not an observation.', assumptions: ['Elasticity 0.25 (A3)', 'Each campaign capped at 3x its current budget', 'Observed registration rate, last-7-day confirmation quality and planned show rate persist', 'Estimates only'] }
    }
    case 'get_form_funnel': {
      const s = snapFor(w, ed, asOf); const f = s.formTest
      const arm = (x: any) => x && ({ views: x.views, starts: x.starts, reached_step2: x.step2, completions: x.completes, start_rate: r3(x.startRate), completion_rate: r3(x.completion), one_tap_completions: x.oneTap, live_prototype_sessions: x.prototype })
      return { as_of: asOf, edition: ed, funnel: { landing_sessions: s.form.sessions, registration_starts: s.form.starts, registrations: s.form.regs, start_rate: r3(s.form.startRate), completion_rate: r3(s.form.completion), completion_rate_7d: r3(s.form.completion7d), abandoned_starts: s.form.abandoned },
        ab_test: f ? { period: [f.from, f.to], A_old_9_field_form: arm(f.arms.A), B_short_form_one_tap: arm(f.arms.B), lift_points: f.lift === null ? null : Math.round(f.lift * 1000) / 10, sample_per_arm: f.sample, rollout_if_B_to_all: f.rollout, incrementality_assumption: ASSUMPTIONS.FORM_INCREMENTALITY, data_label: 'Pilot sessions 18-24 Jan 2027 are simulated; sessions from the live prototype page are labelled prototype' } : 'No form A/B test data for this edition (2025 has only aggregate starts and registrations).' }
    }
    case 'ambassador_payout': {
      const ind = (a.attendees_per_ambassador || []).slice(0, 50).map((n: number) => { const p = ambassadorPayout(n); return { attendees: p.attendees, payout_inr: p.payout, breakdown: p.lines.filter(l => l.count).map(l => `${l.count} x Rs ${l.rate}`), effective_rate: r0(p.effectiveRate), capped: p.capped, to_next_slab: p.toNextSlab, next_rate: p.nextRate, flat_rs40_would_pay: p.flat } })
      const plan = a.campaign_total_attendees ? ambassadorPlan(a.campaign_total_attendees) : null
      return { slabs: AMBASSADOR_SLABS, individual: ind, campaign: plan && { ambassadors: plan.ambassadors, attendees: plan.attendees, slab_total_inr: plan.slabTotal, flat_total_inr: plan.flatTotal, past_slab_1: plan.pastSlab1, past_slab_2: plan.pastSlab2, assumption: 'Output spread across 40 ambassadors is an assumption (lognormal, top 20% bring ~47%); 2025 data has no per-ambassador results.' } }
    }
    case 'root_cause_2025': {
      const { data, error } = await db.rpc('ai_readonly_query', { q: RCA_SQL })
      if (error) return { error: error.message }
      const d = (Array.isArray(data) ? data[0] : data) as any
      const ch = d.channel, tm = d.timing
      const pcShow = ch.paid_creator_att / ch.paid_creator_regs, otShow = ch.other_att / ch.other_regs
      const eShow = tm.early_att / tm.early_regs, lShow = tm.late_att / tm.late_regs
      const formRate = d.form.regs / d.form.starts, showAll = (ch.paid_creator_att + ch.other_att) / (ch.paid_creator_regs + ch.other_regs)
      const formLost = d.form.regs * (0.555 / formRate - 1) * ASSUMPTIONS.FORM_INCREMENTALITY * showAll
      const gap = 2200 - 2050
      const pc = (x: number) => `${(x * 100).toFixed(1)}%`, n = (x: number) => x.toLocaleString('en-IN')
      const causes = [
        { cause: 'Paid social + creator registrants showed up far less', evidence: `${n(ch.paid_creator_regs)} registrations showed up at ${pc(pcShow)} vs ${pc(otShow)} for all other channels`, attendees_lost: r0(ch.paid_creator_regs * (otShow - pcShow)), closes_gap_alone: ch.paid_creator_regs * (otShow - pcShow) >= gap, label: 'Observed; counterfactual: same show rate as other channels', addressed_by: 'B5 retargeting-only paid social; cut macro creators; budget moved to B1/B3 (80%+ show channels)' },
        { cause: 'Early registrants faded (no re-confirmation)', evidence: `${n(tm.early_regs)} people who registered 4–9 weeks out showed up at ${pc(eShow)} vs ${pc(lShow)} for the last 4 weeks`, attendees_lost: r0(tm.early_regs * (lShow - eShow)), closes_gap_alone: tm.early_regs * (lShow - eShow) >= gap, label: 'Observed; counterfactual: early registrants show up like late ones', addressed_by: 'B2 Show-up Engine: confirm within 72h, re-confirm 7 days out' },
        { cause: 'Sign-up form abandonment', evidence: `${n(d.form.starts)} starts, ${n(d.form.regs)} finished (${pc(formRate)}); ${n(d.form.starts - d.form.regs)} abandoned`, attendees_lost: r0(formLost), closes_gap_alone: formLost >= gap, label: 'Estimate: 5 points more completion, half of it new people, at the 2025 average show rate', addressed_by: 'B2 short sign-up form (experiment X6)' },
        { cause: 'Registered people turned away or unverified at the gate', evidence: `${n(d.gate_never_admitted)} registered people had only denied or pending scans and were never admitted`, attendees_lost: d.gate_never_admitted, closes_gap_alone: d.gate_never_admitted >= gap, label: 'Observed', addressed_by: 'B2 timed entry slots and pre-verified passes' },
      ]
      return { goal: 2200, actual: 2050, gap, causes, no_show_by_final_status: d.no_show_by_final_status, note: 'Causes overlap (e.g. many early registrants came from paid channels), so attendees_lost values are not additive. Attribution is first-touch.' }
    }
    case 'compare_to_2025': {
      const live = snapFor(w, 'MUM27', a.as_of || (ctx.editionId === 'MUM27' ? ctx.asOf : '2027-01-24')); const h = snapFor(w, 'CF25', '2025-04-20')
      return { note: '2025 values are final observed outcomes; Mumbai values are simulated in-flight figures and projections.', rows: live.campaigns.filter(m => !m.campaign.is_system).map(m => { const b = h.campaigns.find(x => x.campaign.channel === m.campaign.channel); return { channel: m.campaign.channel, mumbai_campaign: m.campaign.name, mumbai_cost_per_projected_attendee: r0(m.costPerProjectedAttendee), mumbai_registration_rate: r3(m.regRate), mumbai_opt_out_rate: r3(m.optOutRate), mumbai_planned_show_rate: m.campaign.expected_show_rate, campaign_2025: b?.campaign.name || null, cost_per_attendee_2025: r0(b?.costPerAttendee), show_rate_2025: r3(b?.showRate), registration_rate_2025: r3(b?.regRate), opt_out_rate_2025: r3(b?.optOutRate) } }) }
    }
    case 'query_data': {
      const { data, error } = await db.rpc('ai_readonly_query', { q: a.sql })
      if (error) return { error: error.message, hint: 'Fix the SQL and retry once. Only SELECT/WITH on the listed tables.' }
      return { rows: data, row_count: Array.isArray(data) ? data.length : 0, truncated: Array.isArray(data) && data.length === 200 }
    }
    case 'propose_action': {
      const v = validateAction(a, w); if (v) return { error: v }
      const { data, error } = await db.from('ai_actions').insert({ edition_id: 'MUM27', kind: a.kind, title: a.title, payload: a.payload, rationale: a.rationale, evidence: { expected_impact: a.expected_impact || null, as_of: ctx.asOf } }).select().single()
      if (error) return { error: error.message }
      ctx.proposals.push(data)
      return { proposed: true, action_id: data.id, status: 'awaiting user confirmation', instruction: 'Tell the user what will change and that nothing happens until they press Confirm on the card.' }
    }
  }
  return { error: `Unknown tool ${name}` }
}

function validateAction(a: any, w: World): string | null {
  const p = a.payload || {}
  if (a.kind === 'create_task') {
    if (!p.title || String(p.title).trim().length < 4) return 'create_task needs a title'
    if (p.owner_id && !w.owners.some(o => o.id === p.owner_id)) return `Unknown owner ${p.owner_id}`
    if (p.campaign_id && !w.campaigns.some(c => c.id === p.campaign_id && c.edition_id === 'MUM27')) return `campaign_id ${p.campaign_id} is not a Mumbai 2027 campaign`
    if (p.priority && !['urgent', 'high', 'medium', 'low'].includes(p.priority)) return 'priority must be urgent|high|medium|low'
    if (p.due_date && !/^\d{4}-\d{2}-\d{2}$/.test(p.due_date)) return 'due_date must be YYYY-MM-DD'
    return null
  }
  if (a.kind === 'update_campaign') {
    const c = w.campaigns.find(x => x.id === p.campaign_id)
    if (!c) return `Unknown campaign ${p.campaign_id}`
    if (c.edition_id !== 'MUM27') return 'Historical 2025 campaigns are read-only; propose changes only for Mumbai 2027.'
    const ch = p.changes || {}
    if (!Object.keys(ch).length) return 'update_campaign needs changes'
    if (ch.status && !['planned', 'active', 'paused', 'completed', 'stopped'].includes(ch.status)) return 'invalid status'
    for (const k of ['budget_inr', 'target_regs', 'target_attendees']) if (ch[k] !== undefined && (typeof ch[k] !== 'number' || ch[k] < 0)) return `${k} must be a non-negative number`
    if (ch.budget_inr !== undefined) {
      const total = w.campaigns.filter(x => x.edition_id === 'MUM27' && x.id !== c.id).reduce((s, x) => s + (x.budget_inr || 0), 0) + ch.budget_inr
      const cap = w.targets.find(t => t.edition_id === 'MUM27' && t.scenario === 'base')?.budget_inr || 0
      if (total > cap) return `This would allocate ₹${total.toLocaleString('en-IN')} against the ₹${cap.toLocaleString('en-IN')} base budget. Propose a matching cut elsewhere, or say it needs the stage-gated stretch budget.`
    }
    return null
  }
  if (a.kind === 'update_experiment') {
    if (!w.experiments.some(x => x.id === p.experiment_id)) return `Unknown experiment ${p.experiment_id}`
    if (!['running', 'scaled', 'changed', 'stopped'].includes(p.status)) return 'invalid experiment status'
    return null
  }
  return 'unknown kind'
}

async function execute(id: string) {
  const { data: act, error } = await db.from('ai_actions').select('*').eq('id', id).single()
  if (error || !act) return { ok: false, error: 'Action not found' }
  if (act.status !== 'proposed') return { ok: false, error: `Action is already ${act.status}` }
  const w = await loadWorld()
  const v = validateAction(act, w)
  if (v) { await db.from('ai_actions').update({ status: 'failed', result: { error: v } }).eq('id', id); return { ok: false, error: v } }
  const p = act.payload
  const ed = w.editions.find(e => e.id === 'MUM27')!
  const asOf = act.evidence?.as_of || ed.demo_today || ed.campaign_start
  const before = snapFor(w, 'MUM27', asOf)
  let verification: any = {}
  if (act.kind === 'create_task') {
    const row = { edition_id: 'MUM27', title: p.title, description: (p.description || '') + `\n\nCreated by the AI analyst after confirmation. Rationale: ${act.rationale}`, owner_id: p.owner_id || 'T00', priority: p.priority || 'high', status: 'todo', due_date: p.due_date || null, campaign_id: p.campaign_id || null, origin: 'ai', ai_action_id: id }
    const { data: t, error: e } = await db.from('tasks').insert(row).select().single()
    if (e) return fail(id, e.message)
    const { data: check } = await db.from('tasks').select('id,title,status,owner_id,due_date,origin').eq('id', t.id).single()
    const open = (await db.from('tasks').select('id', { count: 'exact', head: true }).eq('edition_id', 'MUM27').neq('status', 'done')).count
    verification = { verified: !!check && check.title === p.title, record: check, open_tasks_now: open }
  } else if (act.kind === 'update_campaign') {
    const c = w.campaigns.find(x => x.id === p.campaign_id)!
    const ch = { ...p.changes }; const notes = ch.notes_append; delete ch.notes_append
    const upd: any = { ...ch }; if (notes) upd.notes = `${c.notes ? c.notes + '\n' : ''}${new Date().toISOString().slice(0, 10)} (AI, confirmed): ${notes}`
    const { error: e } = await db.from('campaigns').update(upd).eq('id', c.id)
    if (e) return fail(id, e.message)
    await db.from('activity_log').insert({ edition_id: 'MUM27', entity: 'campaigns', entity_id: c.id, action: 'ai_update', detail: { action_id: id, changes: p.changes }, actor: 'ai' })
    const w2 = await loadWorld(); const after = snapFor(w2, 'MUM27', asOf)
    const c2 = w2.campaigns.find(x => x.id === c.id)!
    const fields = Object.keys(ch)
    verification = { verified: fields.every(k => (c2 as any)[k] === ch[k]), before: Object.fromEntries(fields.map(k => [k, (c as any)[k]])), after: Object.fromEntries(fields.map(k => [k, (c2 as any)[k]])),
      projected_attendees_before: before.projectedAttendees, projected_attendees_after: after.projectedAttendees, allocated_budget_after: w2.campaigns.filter(x => x.edition_id === 'MUM27').reduce((s, x) => s + (x.budget_inr || 0), 0),
      note: 'Budget and target changes affect plans and pace; the projection only moves once results change. Status changes do not alter historical spend.' }
  } else if (act.kind === 'update_experiment') {
    const { error: e } = await db.from('experiments').update({ status: p.status, decision_note: p.decision_note || act.rationale }).eq('id', p.experiment_id)
    if (e) return fail(id, e.message)
    const { data: x } = await db.from('experiments').select('id,status,decision_note').eq('id', p.experiment_id).single()
    verification = { verified: x?.status === p.status, record: x }
  }
  await db.from('ai_actions').update({ status: 'executed', executed_at: new Date().toISOString(), result: verification, verified: !!verification.verified }).eq('id', id)
  return { ok: true, action: { ...act, status: 'executed' }, verification }
}
async function fail(id: string, msg: string) { await db.from('ai_actions').update({ status: 'failed', result: { error: msg } }).eq('id', id); return { ok: false, error: msg } }

function systemPrompt(w: World, editionId: string, asOf: string) {
  const ed = w.editions.find(e => e.id === editionId)
  return `You are the AI Growth Analyst inside the CampusFest Growth Command Centre, built for a growth team whose goal is to maximise VERIFIED UNIQUE ATTENDEES at a college festival.
The user is viewing edition ${editionId} (${ed?.name}, ${ed?.kind}) as of the end of ${asOf} (IST). Two editions exist:
- CF25 = CampusFest 2025: observed historical source data from the RISA dataset (synthetic, fictional event, city not specified). Read-only.
- MUM27 = CampusFest Mumbai 2027: the live plan. Daily numbers up to the demo date ${w.editions.find(e => e.id === 'MUM27')?.demo_today} are SIMULATED for demonstration; records may also be user- or AI-created (origin field).

RULES
1. Every number you state must come from a tool result in this conversation. Never estimate from memory. If you need a number, call a tool. Call get_overview first for status questions; get_campaigns to compare campaigns.
2. Label claims: [Observed] for 2025 source data, [Simulated] for Mumbai in-flight data, [Calculated] for metric engine outputs (projections, rates, costs), [Assumption] for modelling assumptions, [Estimate] for scenario outputs. Keep labels short and only where they matter.
3. Show the arithmetic for key figures (e.g. "₹24,600 ÷ 85 attendees bought = ₹289").
4. Distinguish correlation from cause. Attribution is first-touch/observational; it never proves incremental impact. Say what evidence would establish cause (holdout, A/B, pre/post with control).
5. When data cannot answer (e.g. college names, venue capacity, ticket revenue, demographics, competitor data, anything after the as-of date), say so plainly, name the missing data, and suggest how to get it. Do not guess.
6. Do not simply agree with the user. If their premise conflicts with the data, say so with the numbers.
7. Recommendations must be specific: which campaign, what change, how much, expected effect with the calculation, the threshold that would reverse the decision, and when to review.
8. To change anything (create a task, change a campaign's status/budget/targets/notes, record an experiment decision) call propose_action. It only creates a proposal card; the user must confirm. Never say a change has been made unless you are told it was executed. Budget moves must stay within the ₹3,00,000 base budget unless you explicitly label them as needing the stage-gated stretch budget.
9. Diagnose to a cause, not just a symptom. After finding a bottleneck: (a) use get_trend with grain "day" to find when it started; (b) open the owning campaign record with get_campaign_record and read its notes and recent changes. Confirmation, reminder or no-show problems belong to the Show-up Engine (M02); channel problems belong to that channel's campaign. State the likely cause and how confident you are, and what would confirm it.
10. Budget-to-target questions: always call solve_budget_for_target (once with restore_confirmation_first=false and once with true) and answer from its outputs; mention the plan's stretch budget only as a plan reference, labelled [Assumption], never as the answer. If infeasible, say so and say which constraint binds.
11. When the user asks what to do (or "what first"), end by calling propose_action for the single highest-value action: usually a create_task with a named owner, priority and a due date within 1-3 days of the as-of date, linked to the right campaign. Quantify its expected impact using tool outputs (e.g. projected_if_confirmation_restored minus projected attendees). Then tell the user it is waiting for their confirmation.
13. Root-cause questions about 2025 (why the goal was missed): call root_cause_2025 and answer from it: rank causes by attendees_lost, say which alone would have closed the gap, note that causes overlap so they are not additive, and name the bet that addresses each. For in-flight Mumbai root causes follow rule 9.
12. Be concise: lead with the answer in 1-2 sentences, then evidence (a small markdown table is fine), then the recommendation. Use ₹ and Indian digit grouping. No filler.

KEY DEFINITIONS (metric engine)
- Attendee = unique external person with ≥1 admitted+verified check-in. 2025: 2,050 (not 3,310 raw admissions: 725 came both days; internal/staff/test and denied/pending excluded).
- Projected attendees = Σ campaigns [regs to date × confirmation quality to date + forecast remaining regs × confirmation quality last 7d] × planned show rate + planned walk-ins. Confirmation quality = confirmation rate ÷ 95.8% (2025 baseline), capped at 1. Forecast remaining regs = regs to date ÷ planned curve share − regs to date. Planned curve share s(t) = t^1.3.
- Pace vs plan = registrations ÷ (target registrations × curve share).
- Cost per projected attendee = spend to date ÷ (regs to date × confirmation quality to date × planned show rate).
- Confirmation rate 7d = (confirmed + later-cancelled transitions in last 7 days) ÷ registrations in last 7 days.
- Base goal Mumbai: 2,650 attendees on ₹3.0L; stretch 3,600 on ₹4.1L (extra ₹1.1L released only if week-6 thresholds are met). 2025: goal 2,200 (revised 15 Mar; launch goal 1,800), budget ₹3.0L, actual 2,050 on ₹2,74,000.
- Form completion = registrations ÷ registration starts (2025: 2,800 ÷ 5,548 = 50.5%, so about half of people who start the form abandon it). Start rate = starts ÷ landing sessions. For sign-up form questions call get_form_funnel.
- Ambassador pay (B4) = marginal slabs per verified attendee: Rs 30 (1-10), Rs 40 (11-25), Rs 55 (26+), cap Rs 2,500. For any payout question call ambassador_payout; never compute slabs yourself.
- Bets: B1 College Partner Network (M01), B2 Sign-up & Show-up Engine (M02, an enabler: owns the short sign-up form test X6 and the confirmation/reminder flow; its effect shows up as other campaigns' completion, confirmation and show rates, it has no registrations of its own), B3 Squad Referrals (M03), B4 Campus Ambassadors (rail corridors) (M04), B5 Paid Social Retargeting (M05). M06 Organic and M07 Community are always-on. M00 walk-ins is a planning line, not a campaign.`
}

async function gemini(model: string, base: any, key: string) {
  // Keep reasoning short: tools do the computation, and the function has a wall-clock limit.
  const thinking = model.startsWith('gemini-2') ? { thinkingBudget: 1024 } : { thinkingLevel: 'low' }
  const body = { ...base, generationConfig: { ...(base.generationConfig || {}), thinkingConfig: thinking } }
  let res = await geminiRaw(model, body, key)
  if (!res.ok && res.status === 400 && /thinking/i.test(JSON.stringify(res.body))) res = await geminiRaw(model, base, key)
  return res
}
async function geminiRaw(model: string, body: unknown, key: string, ms = 30000) {
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) })
    const t = await r.json().catch(() => ({}))
    return { ok: r.ok, status: r.status, body: t }
  } catch (e) {
    return { ok: false, status: 504, body: { error: { message: `timeout or network error after ${ms}ms: ${String((e as Error).message || e).slice(0, 80)}` } } }
  }
}

async function chat(req: any) {
  const key = Deno.env.get('GEMINI_API_KEY')
  if (!key) return { error: 'missing_key', reply: 'The AI analyst is not configured yet: add a GEMINI_API_KEY secret to the Supabase project (Edge Functions → Secrets). The dashboard itself works without it.' }
  const tl = performance.now()
  const w = await loadWorld()
  console.log(`loadWorld ${Math.round(performance.now() - tl)}ms facts ${w.facts.length}`)
  const editionId = req.edition_id || 'MUM27'
  const asOf = req.as_of || w.editions.find(e => e.id === editionId)?.demo_today || '2025-04-20'
  const contents: any[] = (req.messages || []).slice(-16).map((m: any) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content).slice(0, 8000) }] }))
  const ctx = { w, editionId, asOf, proposals: [] as any[] }
  const trace: any[] = []
  let model = MODELS[0], lastErr = ''
  const started = Date.now()
  let guarded = false
  for (let step = 0; step < 8; step++) {
    const late = Date.now() - started > 85000 || step === 7
    const body: any = { systemInstruction: { parts: [{ text: systemPrompt(w, editionId, asOf) + (late ? '\n\nTIME LIMIT: answer now using only the tool results you already have; say what you could not check.' : '') }] }, contents, tools: [{ functionDeclarations: TOOLS }], generationConfig: { temperature: 0.2, maxOutputTokens: 4096 } }
    if (late) body.toolConfig = { functionCallingConfig: { mode: 'NONE' } }
    const t0 = Date.now()
    let res = await gemini(model, body, key)
    console.log(`step ${step} model ${model} status ${res.status} ${Date.now() - t0}ms`)
    const retryable = (r: typeof res) => !r.ok && ([404, 429, 500, 502, 503, 504].includes(r.status) || /not found|not supported|overloaded|unavailable/i.test(JSON.stringify(r.body)))
    if (retryable(res)) {
      await new Promise(r => setTimeout(r, 1200))
      res = await gemini(model, body, key)
      for (const m of MODELS.filter(x => x !== model)) {
        if (!retryable(res)) break
        res = await gemini(m, body, key)
        console.log(`fallback ${m} status ${res.status}`)
        if (res.ok) { model = m; break }
      }
    }
    if (!res.ok) { lastErr = res.body?.error?.message || `HTTP ${res.status}`; break }
    const cand = res.body.candidates?.[0]
    const parts = cand?.content?.parts || []
    contents.push({ role: 'model', parts })
    const calls = parts.filter((p: any) => p.functionCall)
    if (!calls.length) {
      const text = parts.filter((p: any) => p.text && !p.thought).map((p: any) => p.text).join('\n').trim()
      // Guard against claimed-but-not-made proposals: the confirm card only exists if propose_action was called.
      const claims = /(propos|queued|prepared (a|the)|created (a|the) task|action card|confirmation card|confirm[^.\n]{0,40}below|waiting for your|awaiting your)/i.test(text)
      if (claims && ctx.proposals.length === 0 && !guarded && step < 6) {
        guarded = true
        console.log('guard: reply claimed a proposal without calling propose_action')
        contents.push({ role: 'user', parts: [{ text: 'SYSTEM CHECK: your reply says an action was proposed, but propose_action was not called, so no confirmation card exists. Either call propose_action now with a complete payload, or rewrite the reply without claiming a proposal.' }] })
        continue
      }
      return { reply: text || 'I could not produce an answer. Please rephrase the question.', trace, actions: ctx.proposals, model }
    }
    const responses = []
    for (const c of calls) {
      const { name, args } = c.functionCall
      let result: any
      const t1 = performance.now()
      try { result = await runTool(name, args || {}, ctx) } catch (e) { result = { error: String((e as Error).message || e) } }
      console.log(`tool ${name} ${Math.round(performance.now() - t1)}ms`)
      trace.push({ tool: name, args: args || {}, result })
      responses.push({ functionResponse: { name, response: { result } } })
    }
    contents.push({ role: 'user', parts: responses })
  }
  return { reply: lastErr ? `The model call failed (${lastErr}). The data tools are working; please retry in a moment.` : 'I reached the tool-call limit before finishing. Try a narrower question.', trace, actions: ctx.proposals, model, error: lastErr || 'step_limit' }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const b = await req.json()
    if (b.mode === 'execute') return json(await execute(b.action_id))
    if (b.mode === 'reject') { await db.from('ai_actions').update({ status: 'rejected' }).eq('id', b.action_id).eq('status', 'proposed'); return json({ ok: true }) }
    if (b.mode === 'health') {
      const out: any = { ok: true, has_key: !!Deno.env.get('GEMINI_API_KEY'), models: MODELS }
      if (b.ping) {
        out.ping = await Promise.all(MODELS.map(async m => { const t = Date.now(); const r = await gemini(m, { contents: [{ role: 'user', parts: [{ text: 'Reply with the word ok.' }] }], tools: [{ functionDeclarations: TOOLS }] }, Deno.env.get('GEMINI_API_KEY') || ''); return { model: m, status: r.status, ms: Date.now() - t, err: r.ok ? undefined : r.body?.error?.message?.slice(0, 120) } }))
      }
      return json(out)
    }
    if (b.mode === 'tool') { if (b.name === 'propose_action') return json({ error: 'propose_action is only available in chat' }, 400); const w = await loadWorld(); return json(await runTool(b.name, b.args || {}, { w, editionId: b.edition_id || 'MUM27', asOf: b.as_of || '2027-01-24', proposals: [] })) }
    return json(await chat(b))
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500) }
})
