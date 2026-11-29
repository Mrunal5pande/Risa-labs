import { evaluateExperiment, evaluateRules, type Snapshot, type Experiment, type Task, type Alert } from './metrics'

/** One list of "decisions waiting" used by both the Home strip and the menu badge, so the two numbers always agree.
 *  A pause rule that fires on the same campaign as an experiment at its stop line is folded into that experiment's row. */
export function decisionList(d: { experiments: Experiment[]; rules: any[]; alertStates: any[]; tasks: Task[]; editionId: string; asOf: string }, snap: Snapshot) {
  const evals = d.experiments.filter(e => e.edition_id === d.editionId && e.status === 'running').map(e => evaluateExperiment(e, snap)).filter(v => v.verdict === 'scale' || v.verdict === 'stop')
  const allHits = evaluateRules(d.rules, snap).filter(h => h.rule.action === 'pause')
  const stopCamps = new Set(evals.filter(v => v.verdict === 'stop' && v.exp.campaign_id).map(v => v.exp.campaign_id))
  const hits = allHits.filter(h => !stopCamps.has(h.campaignId))
  const alsoRule = (campaignId: string | null) => allHits.filter(h => h.campaignId === campaignId).map(h => h.rule.id)
  const unowned: Alert[] = snap.alerts.filter(a => a.severity === 'critical' && !d.alertStates.find(x => x.alert_key === a.id && x.edition_id === d.editionId && (x.owner_id || x.status !== 'open')))
  const overdueUrgent = d.tasks.filter(t => t.edition_id === d.editionId && t.status !== 'done' && t.priority === 'urgent' && t.due_date && t.due_date < d.asOf)
  return { evals, hits, allHits, alsoRule, unowned, overdueUrgent, n: evals.length + hits.length + unowned.length + overdueUrgent.length }
}
