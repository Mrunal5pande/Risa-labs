import { useEffect, useState } from 'react'
import { FlaskConical, Plus, Pencil, Lightbulb, ListPlus } from 'lucide-react'
import { useStore, mutate } from '../lib/store'
import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'
import { useExperimentEvals, useSnap } from '../lib/useSnap'
import { confidenceWords, type Experiment, type ExperimentEval, type MetricKey } from '../lib/metrics'
import { inr, pct, num, cls, date, dateLong } from '../lib/format'
import { Card, PageHeader, Button, Badge, Modal, Field, Input, Select, Textarea, Empty, Progress, Tabs, Source } from '../components/ui'
import { routeQuery } from '../components/Shell'
import { TaskForm, type TaskPrefill } from './Tasks'

const fmtMetric = (m: MetricKey, v: number | null) => v === null ? '—' : m === 'form_completion_lift' ? (Math.abs(v) < 1e-9 ? '0 pts' : `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)} pts`) : m === 'cost_per_reg' || m === 'cost_per_projected_attendee' ? (v < 100 ? `₹${v.toFixed(1).replace(/\.0$/, '')}` : inr(v)) : pct(v, 1)
const verdictTone = { scale: 'good', hold: 'watch', stop: 'bad', 'insufficient data': 'neutral' } as const
const verdictLabel = { scale: 'Scale', hold: 'Hold / change', stop: 'Stop or fix', 'insufficient data': 'Not enough data' }

export default function Experiments() {
  const s = useStore(); const { can } = useSession(); const snap = useSnap()
  const evals = useExperimentEvals()
  const q = routeQuery()
  const [decide, setDecide] = useState<{ ev: ExperimentEval; outcome?: string } | null>(() => { const id = q.get('decide'); const ev = id ? evals.find(v => v.exp.id === id) : null; return ev ? { ev, outcome: q.get('outcome') || undefined } : null })
  const [edit, setEdit] = useState<Experiment | 'new' | null>(() => q.get('new') ? 'new' : null)
  const [tab, setTab] = useState<'board' | 'learnings'>('board')
  useEffect(() => { const id = routeQuery().get('decide'); if (id && !decide) { const ev = evals.find(v => v.exp.id === id); if (ev) setDecide({ ev, outcome: routeQuery().get('outcome') || undefined }) } }, [evals.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const stage = (v: ExperimentEval) => v.exp.status !== 'running' ? 'decided' : (v.verdict === 'scale' || v.verdict === 'stop' || (v.exp.review_date && v.exp.review_date <= s.asOf)) ? 'due' : (v.exp.start_date && v.exp.start_date > s.asOf) ? 'planned' : 'running'
  const groups = [['due', 'Decision due', 'Past a line, or the review date has arrived'], ['running', 'Running', 'Collecting data'], ['planned', 'Planned', 'Not started yet'], ['decided', 'Decided', 'A decision has been recorded']] as const
  if (!s.isLive) return <><PageHeader title="Experiments" description="Scale, change and stop thresholds for each bet." /><Card><Empty icon={<FlaskConical className="size-6" />} title="Experiments run on the live Mumbai 2027 edition" body="2025 data is the baseline these thresholds were set from." action={<Button onClick={() => s.setEditionId('MUM27')}>Switch to Mumbai 2027</Button>} /></Card></>
  return (
    <>
      <PageHeader title="Experiments" description="Every bet has one main number with scale and stop lines agreed in advance. Verdicts update with the data and only appear once there is enough of it."
        actions={can.decide && <Button variant="primary" onClick={() => setEdit('new')}><Plus className="size-3.5" />New experiment</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'board', label: 'Experiments', count: evals.length }, { value: 'learnings', label: 'Learnings' }]} />
      {tab === 'learnings' ? <Learnings evals={evals} /> : groups.map(([g, label, sub]) => { const list = evals.filter(v => stage(v) === g); if (!list.length) return null; return <section key={g} className="mb-6">
        <div className="flex items-baseline gap-2 mb-2"><h2 className={cls('text-[13px] font-semibold', g === 'due' ? 'text-bad-700' : 'text-ink-900')}>{label} · {list.length}</h2><span className="text-[11px] text-ink-500">{sub}</span></div>
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
        {list.map(ev => { const e = ev.exp; const camp = s.campaigns.find(c => c.id === e.campaign_id); const ft = e.metric === 'form_completion_lift' ? snap?.formTest : null; return (
          <Card key={e.id} title={<span className="flex items-center gap-2">{e.id} · {e.name}<Badge tone={verdictTone[ev.verdict]}>{verdictLabel[ev.verdict]}</Badge>{e.status !== 'running' && <Badge tone="brand">Decision: {e.status}</Badge>}</span>}
            subtitle={<>{camp ? <a href={`#/campaigns/${camp.id}`} className="hover:text-brand-700">{camp.name}</a> : 'Edition-wide'}{e.bet_id && ` · bet ${e.bet_id}`} · review {e.review_cadence?.toLowerCase()} · next {date(e.review_date)}</>}
            action={can.decide && <button onClick={() => setEdit(e)} aria-label={`Edit ${e.id}`} className="p-1 rounded hover:bg-ink-100 text-ink-500"><Pencil className="size-3.5" /></button>}>
            <p className="text-[13px] text-ink-700 leading-relaxed">{e.hypothesis}</p>
            <div className="mt-4"><Gauge ev={ev} /></div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div><div className="text-ink-500">Leading indicators</div><div className="text-ink-800 mt-0.5">{e.leading_indicator}</div></div>
              <div><div className="text-ink-500">Enough data?</div><div className="text-ink-800 mt-0.5 tnum">{e.sample_metric === 'spend_inr' ? inr(ev.sample) : num(ev.sample)} of {e.sample_metric === 'spend_inr' ? inr(e.min_sample) : num(e.min_sample)} {e.sample_metric === 'spend_inr' ? 'spent' : e.sample_metric === 'reg_starts' ? 'form starts per version' : 'sign-ups'} {ev.sample >= e.min_sample ? '✓' : ''}</div><div className="mt-1 w-32"><Progress value={e.min_sample ? ev.sample / e.min_sample : 1} tone={ev.sample >= e.min_sample ? 'good' : 'watch'} /></div>
                {ft && <div className="text-[11px] mt-1">A/B difference is <b>{confidenceWords(ft.pValue)}</b>{ft.pValue !== null && <span className="text-ink-500"> (p = {ft.pValue < 0.001 ? '<0.001' : ft.pValue.toFixed(3)})</span>}</div>}</div>
              <div><div className="text-ink-500">If better than scale threshold</div><div className="text-good-700 mt-0.5">{e.if_better}</div></div>
              <div><div className="text-ink-500">If worse than stop threshold</div><div className="text-bad-700 mt-0.5">{e.if_worse}</div></div>
            </div>
            {e.decision_note && <p className="mt-3 text-xs bg-ink-50 rounded px-2.5 py-2 text-ink-700"><span className="font-medium">Decision{e.decided_by ? ` by ${e.decided_by}` : ''}{e.decided_at ? ` on ${dateLong(e.decided_at)}` : ''}:</span> {e.decision_note}</p>}
            <div className="mt-4 flex justify-end gap-2">{can.decide ? <>{(ev.verdict === 'scale' || ev.verdict === 'stop') && e.status === 'running' && <Button size="sm" variant={ev.verdict === 'scale' ? 'primary' : 'danger'} onClick={() => setDecide({ ev, outcome: ev.verdict === 'scale' ? 'scaled' : 'stopped' })}>{ev.verdict === 'scale' ? 'Scale it' : 'Stop it'}</Button>}<Button size="sm" onClick={() => setDecide({ ev })}>Record decision</Button></> : <span className="text-[11px] text-ink-500">The marketing head records decisions.</span>}</div>
          </Card>) })}
      </div></section> })}
      {decide && <DecisionModal ev={decide.ev} outcome={decide.outcome} onClose={() => { setDecide(null); if (routeQuery().get('decide')) history.replaceState(null, '', '#/experiments') }} />}
      {edit && <ExperimentForm initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </>
  )
}

function Gauge({ ev }: { ev: ExperimentEval }) {
  const e = ev.exp
  const vals = [e.scale_threshold, e.stop_threshold, ev.value ?? e.scale_threshold, e.baseline ?? e.scale_threshold]
  const mn = Math.min(...vals), mx = Math.max(...vals), span = (mx - mn) || Math.abs(mx) || 1
  const lo = mn - span * 0.18, hi = mx + span * 0.18
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`
  const higher = e.direction === 'higher'
  const [badEnd, goodStart] = higher ? [e.stop_threshold, e.scale_threshold] : [e.scale_threshold, e.stop_threshold]
  return <div>
    <div className="flex items-baseline justify-between text-xs"><span className="text-ink-500">{e.metric_label}</span><span className="text-lg font-semibold tnum text-ink-900">{fmtMetric(e.metric, ev.value)}</span></div>
    <div className="relative h-2.5 mt-2 rounded-full overflow-hidden bg-ink-100">
      <div className={cls('absolute inset-y-0', higher ? 'bg-bad-200' : 'bg-good-200')} style={{ left: 0, width: x(badEnd) }} />
      <div className="absolute inset-y-0 bg-watch-200" style={{ left: x(badEnd), width: `calc(${x(goodStart)} - ${x(badEnd)})` }} />
      <div className={cls('absolute inset-y-0 right-0', higher ? 'bg-good-200' : 'bg-bad-200')} style={{ left: x(goodStart) }} />
    </div>
    <div className="relative h-5">
      {ev.value !== null && <div className="absolute -top-4 -translate-x-1/2" style={{ left: x(ev.value) }}><div className="w-0.5 h-4 bg-ink-900 mx-auto" /></div>}
      <span className="absolute text-[10px] text-ink-500 -translate-x-1/2 top-0.5 tnum" style={{ left: x(e.stop_threshold) }}>stop {fmtMetric(e.metric, e.stop_threshold)}</span>
      <span className="absolute text-[10px] text-ink-500 -translate-x-1/2 top-0.5 tnum" style={{ left: x(e.scale_threshold) }}>scale {fmtMetric(e.metric, e.scale_threshold)}</span>
    </div>
    <p className="text-[11px] text-ink-500">{ev.verdict === 'insufficient data' ? ev.explanation : `Scale if ${higher ? '≥' : '≤'} ${fmtMetric(e.metric, e.scale_threshold)}, stop if ${higher ? '<' : '>'} ${fmtMetric(e.metric, e.stop_threshold)}.`}{e.baseline !== null && <> Baseline {fmtMetric(e.metric, e.baseline)}.</>}</p>
  </div>
}

function DecisionModal({ ev, outcome, onClose }: { ev: ExperimentEval; outcome?: string; onClose: () => void }) {
  const s = useStore(); const { persona } = useSession()
  const suggested = outcome || (ev.verdict === 'scale' ? 'scaled' : ev.verdict === 'stop' ? 'stopped' : ev.verdict === 'hold' ? 'changed' : 'running')
  const [status, setStatus] = useState(suggested)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [follow, setFollow] = useState<TaskPrefill | null>(null)
  const [task, setTask] = useState<TaskPrefill | null>(null)
  async function save() {
    if (!note.trim()) { s.toast('error', 'Add a short reason, so anyone can see later why this was decided.'); return }
    setBusy(true)
    try { await mutate(supabase.from('experiments').update({ status, decision_note: `${note.trim()} (value ${fmtMetric(ev.exp.metric, ev.value)}, data to ${date(s.asOf)})`, decided_by: persona?.name || null, decided_at: new Date().toISOString(), decision_snapshot: { value: ev.value, sample: ev.sample, verdict: ev.verdict, as_of: s.asOf } }).eq('id', ev.exp.id).select()); await s.reload(['experiments'])
      s.toast('success', `Decision recorded: ${ev.exp.id} ${status}.`)
      const action = status === 'scaled' ? ev.exp.if_better : status === 'stopped' || status === 'changed' ? ev.exp.if_worse : ''
      if (action) setFollow({ title: action.length > 90 ? action.slice(0, 88) + '…' : action, description: `Follow-up to ${ev.exp.id} · ${ev.exp.name}: ${note.trim()}`, campaign_id: ev.exp.campaign_id, priority: 'high', source: 'experiment:' + ev.exp.id, owner_id: s.campaigns.find(c => c.id === ev.exp.campaign_id)?.owner_id || undefined })
      else onClose() }
    catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  if (follow) return <Modal open onClose={onClose} title="Turn the decision into work?" footer={<><Button onClick={onClose}>Not now</Button><Button variant="primary" onClick={() => { const f = follow; setFollow(null); setTimeout(() => setTask(f), 0) }}><ListPlus className="size-3.5" />Create the task</Button></>}>
    <p className="text-[13px] text-ink-700">The plan for this outcome was: <b>{follow.title}</b>. Create a task for it so someone owns it?</p></Modal>
  if (task) return <TaskForm initial={null} prefill={task} onClose={onClose} />
  return <Modal open onClose={onClose} title={`Decision · ${ev.exp.name}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>Save decision</Button></>}>
    <p className="text-[13px] text-ink-600 mb-3">Current value {fmtMetric(ev.exp.metric, ev.value)} on {num(ev.sample)} {ev.exp.sample_metric === 'spend_inr' ? 'rupees' : 'data points'}. The rules suggest <strong>{verdictLabel[ev.verdict].toLowerCase()}</strong>. The evidence is saved with your decision, with your name.</p>
    <Field label="Decision"><Select value={status} onChange={e => setStatus(e.target.value)}><option value="running">Keep running</option><option value="scaled">Scale</option><option value="changed">Change approach</option><option value="stopped">Stop</option></Select></Field>
    <Field label="Reason" className="mt-3"><Textarea value={note} onChange={e => setNote(e.target.value)} placeholder="What you saw and what changes next" /></Field>
  </Modal>
}

function ExperimentForm({ initial, onClose }: { initial: Experiment | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ name: initial?.name || '', hypothesis: initial?.hypothesis || '', campaign_id: initial?.campaign_id || '', metric: initial?.metric || 'cost_per_reg', direction: initial?.direction || 'lower',
    baseline: initial?.baseline?.toString() || '', scale_threshold: initial?.scale_threshold?.toString() || '', stop_threshold: initial?.stop_threshold?.toString() || '', min_sample: initial?.min_sample?.toString() || '100',
    sample_metric: initial?.sample_metric || 'new_regs', leading_indicator: initial?.leading_indicator || '', review_cadence: initial?.review_cadence || 'Weekly', if_better: initial?.if_better || '', if_worse: initial?.if_worse || '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  const labels: Record<string, string> = { pace_vs_plan: 'Registrations vs plan-to-date', confirmation_rate_7d: 'Confirmation rate, last 7 days', cost_per_reg: 'Cost per registration (Rs)', cost_per_projected_attendee: 'Cost per projected attendee (Rs)', form_completion_lift: 'Completion lift, short vs old form (pts)' }
  async function save() {
    const sc = Number(f.scale_threshold), st = Number(f.stop_threshold)
    if (!f.name.trim() || !f.hypothesis.trim()) return setErr('Name and hypothesis are required.')
    if (!isFinite(sc) || !isFinite(st) || f.scale_threshold === '' || f.stop_threshold === '') return setErr('Thresholds must be numbers.')
    if (f.direction === 'higher' ? sc <= st : sc >= st) return setErr(f.direction === 'higher' ? 'For "higher is better", the scale threshold must be above the stop threshold.' : 'For "lower is better", the scale threshold must be below the stop threshold.')
    if (f.metric !== 'confirmation_rate_7d' && f.metric !== 'form_completion_lift' && !f.campaign_id) return setErr('Pick the campaign this metric is measured on.')
    setBusy(true)
    const row = { name: f.name.trim(), hypothesis: f.hypothesis.trim(), campaign_id: f.campaign_id || null, metric: f.metric, metric_label: labels[f.metric], direction: f.direction, baseline: f.baseline === '' ? null : Number(f.baseline),
      scale_threshold: sc, stop_threshold: st, min_sample: Math.max(0, parseInt(f.min_sample) || 0), sample_metric: f.sample_metric, leading_indicator: f.leading_indicator, review_cadence: f.review_cadence, if_better: f.if_better, if_worse: f.if_worse }
    try {
      if (initial) await mutate(supabase.from('experiments').update(row).eq('id', initial.id).select())
      else await mutate(supabase.from('experiments').insert({ ...row, id: 'X' + Date.now().toString(36).toUpperCase(), edition_id: s.editionId, status: 'running', start_date: s.asOf, origin: 'user' }).select())
      await s.reload(['experiments']); s.toast('success', 'Experiment saved. Verdict recalculated.'); onClose()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <Modal open onClose={onClose} wide title={initial ? `Edit ${initial.id}` : 'New experiment'} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>Save</Button></>}>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Name" className="col-span-2"><Input value={f.name} onChange={set('name')} /></Field>
      <Field label="Hypothesis" className="col-span-2"><Textarea value={f.hypothesis} onChange={set('hypothesis')} rows={2} placeholder="If we do X for segment Y, metric Z moves by N because…" /></Field>
      <Field label="Campaign"><Select value={f.campaign_id} onChange={set('campaign_id')}><option value="">Edition-wide</option>{s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      <Field label="Primary metric"><Select value={f.metric} onChange={set('metric')}>{Object.entries(labels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <Field label="Better when"><Select value={f.direction} onChange={set('direction')}><option value="higher">Higher</option><option value="lower">Lower</option></Select></Field>
      <Field label="Baseline" hint="Ratios as decimals, e.g. 0.95"><Input value={f.baseline} onChange={set('baseline')} /></Field>
      <Field label="Scale threshold"><Input value={f.scale_threshold} onChange={set('scale_threshold')} /></Field>
      <Field label="Stop threshold"><Input value={f.stop_threshold} onChange={set('stop_threshold')} /></Field>
      <Field label="Minimum sample" hint={f.sample_metric === 'spend_inr' ? 'Rule of thumb: enough spend for about 100 sign-ups' : 'Rule of thumb: at least 100 per group to read a 10-point change'}><Input value={f.min_sample} onChange={set('min_sample')} /></Field>
      <Field label="Sample measured in"><Select value={f.sample_metric} onChange={set('sample_metric')}><option value="new_regs">Registrations</option><option value="spend_inr">Rupees spent</option><option value="reg_starts">Form starts per variant</option></Select></Field>
      <Field label="Leading indicators" className="col-span-2"><Input value={f.leading_indicator} onChange={set('leading_indicator')} /></Field>
      <Field label="Action if better"><Input value={f.if_better} onChange={set('if_better')} /></Field>
      <Field label="Action if worse"><Input value={f.if_worse} onChange={set('if_worse')} /></Field>
    </div>
    {err && <p className="text-xs text-bad-700 mt-3">{err}</p>}
  </Modal>
}

const LESSONS_2025 = [
  { title: 'Paid and creator sign-ups show up half as often', body: '1,030 sign-ups from paid social and creators came at 50.0%, against 79.7% for every other channel. That cost 306 attendees, twice the 2025 shortfall.', fix: 'B5 retargeting only; macro creators cut' },
  { title: 'Early sign-ups fade without a reminder', body: 'People who registered 4–9 weeks out attended at 64.3%, against 72.8% for the last 4 weeks (−119 attendees).', fix: 'B2 confirm within 72 hours and re-confirm 7 days out' },
  { title: 'Half of form starts never finish', body: '2,748 of 5,548 people who started the form gave up (50.5% finished).', fix: 'B2 short sign-up form (X6)' },
  { title: 'Gates turn real people away', body: '60 registered people had only denied or pending scans; 88 waitlisted people were never released.', fix: 'Pre-verified passes, waitlist release 48 hours out' },
]
function Learnings({ evals }: { evals: ExperimentEval[] }) {
  const decided = evals.filter(v => v.exp.status !== 'running')
  return <div className="grid gap-4 lg:grid-cols-2">
    <Card title="Decided this edition" subtitle="Every experiment with a recorded decision, and the evidence at that moment">
      {decided.length === 0 ? <p className="text-[13px] text-ink-500">No decisions recorded yet. Decisions show up here with who made them and the numbers they saw.</p> :
        <ul className="space-y-3">{decided.map(v => { const snap = v.exp.decision_snapshot; return <li key={v.exp.id} className="rounded-md border border-line p-3"><div className="flex items-center gap-2"><span className="text-[13px] font-medium flex-1">{v.exp.id} · {v.exp.name}</span><Badge tone={v.exp.status === 'scaled' ? 'good' : v.exp.status === 'stopped' ? 'bad' : 'watch'}>{v.exp.status}</Badge></div>
          <p className="text-[12px] text-ink-600 mt-1">{v.exp.decision_note}</p>{snap && <p className="text-[11px] text-ink-500 mt-1">At decision: {fmtMetric(v.exp.metric, snap.value)} · verdict {snap.verdict} · data to {date(snap.as_of)}{v.exp.decided_by ? ` · ${v.exp.decided_by}` : ''}</p>}</li> })}</ul>}
    </Card>
    <Card title={<span className="inline-flex items-center gap-1.5"><Lightbulb className="size-3.5" />What 2025 taught us <Source kind="observed" /></span>} subtitle="Carried into this year’s plan">
      <ul className="space-y-3">{LESSONS_2025.map(l => <li key={l.title}><div className="text-[13px] font-medium text-ink-900">{l.title}</div><p className="text-[12px] text-ink-600">{l.body}</p><p className="text-[11px] text-brand-700 mt-0.5">Now: {l.fix}</p></li>)}</ul>
    </Card>
  </div>
}
