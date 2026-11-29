import { useState } from 'react'
import { FlaskConical, Plus, Pencil } from 'lucide-react'
import { useStore, mutate } from '../lib/store'
import { supabase } from '../lib/supabase'
import { useExperimentEvals } from '../lib/useSnap'
import type { Experiment, ExperimentEval, MetricKey } from '../lib/metrics'
import { inr, pct, num, cls, date } from '../lib/format'
import { Card, PageHeader, Button, Badge, Modal, Field, Input, Select, Textarea, Empty } from '../components/ui'

const fmtMetric = (m: MetricKey, v: number | null) => v === null ? '—' : m === 'form_completion_lift' ? (Math.abs(v) < 1e-9 ? '0 pts' : `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)} pts`) : m === 'cost_per_reg' || m === 'cost_per_projected_attendee' ? (v < 100 ? `₹${v.toFixed(1).replace(/\.0$/, '')}` : inr(v)) : pct(v, 1)
const verdictTone = { scale: 'good', hold: 'watch', stop: 'bad', 'insufficient data': 'neutral' } as const
const verdictLabel = { scale: 'Scale', hold: 'Hold / change', stop: 'Stop or fix', 'insufficient data': 'Not enough data' }

export default function Experiments() {
  const s = useStore()
  const evals = useExperimentEvals()
  const [decide, setDecide] = useState<ExperimentEval | null>(null)
  const [edit, setEdit] = useState<Experiment | 'new' | null>(null)
  if (!s.isLive) return <><PageHeader title="Experiments" description="Scale, change and stop thresholds for each bet." /><Card><Empty icon={<FlaskConical className="size-6" />} title="Experiments run on the live Mumbai 2027 edition" body="2025 data is the baseline these thresholds were set from." action={<Button onClick={() => s.setEditionId('MUM27')}>Switch to Mumbai 2027</Button>} /></Card></>
  return (
    <>
      <PageHeader title="Experiments" description="Each bet has one primary metric with pre-registered thresholds. The verdict is recomputed from live data on every change and is only shown once the minimum sample is reached."
        actions={<Button variant="primary" onClick={() => setEdit('new')}><Plus className="size-3.5" />New experiment</Button>} />
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
        {evals.map(ev => { const e = ev.exp; const camp = s.campaigns.find(c => c.id === e.campaign_id); return (
          <Card key={e.id} title={<span className="flex items-center gap-2">{e.id} · {e.name}<Badge tone={verdictTone[ev.verdict]}>{verdictLabel[ev.verdict]}</Badge>{e.status !== 'running' && <Badge tone="brand">Decision: {e.status}</Badge>}</span>}
            subtitle={<>{camp ? <a href={`#/campaigns/${camp.id}`} className="hover:text-brand-700">{camp.name}</a> : 'Edition-wide'}{e.bet_id && ` · bet ${e.bet_id}`} · review {e.review_cadence?.toLowerCase()} · next {date(e.review_date)}</>}
            action={<button onClick={() => setEdit(e)} aria-label="Edit experiment" className="p-1 rounded hover:bg-ink-100 text-ink-500"><Pencil className="size-3.5" /></button>}>
            <p className="text-[13px] text-ink-700 leading-relaxed">{e.hypothesis}</p>
            <div className="mt-4"><Gauge ev={ev} /></div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div><div className="text-ink-500">Leading indicators</div><div className="text-ink-800 mt-0.5">{e.leading_indicator}</div></div>
              <div><div className="text-ink-500">Sample</div><div className="text-ink-800 mt-0.5 tnum">{e.sample_metric === 'spend_inr' ? inr(ev.sample) : e.sample_metric === 'reg_starts' ? `${num(ev.sample)} form starts per variant` : `${num(ev.sample)} registrations`} (min {e.sample_metric === 'spend_inr' ? inr(e.min_sample) : num(e.min_sample)})</div></div>
              <div><div className="text-ink-500">If better than scale threshold</div><div className="text-good-700 mt-0.5">{e.if_better}</div></div>
              <div><div className="text-ink-500">If worse than stop threshold</div><div className="text-bad-700 mt-0.5">{e.if_worse}</div></div>
            </div>
            {e.decision_note && <p className="mt-3 text-xs bg-ink-50 rounded px-2.5 py-2 text-ink-700"><span className="font-medium">Decision note:</span> {e.decision_note}</p>}
            <div className="mt-4 flex justify-end"><Button size="sm" onClick={() => setDecide(ev)}>Record decision</Button></div>
          </Card>) })}
      </div>
      {decide && <DecisionModal ev={decide} onClose={() => setDecide(null)} />}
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

function DecisionModal({ ev, onClose }: { ev: ExperimentEval; onClose: () => void }) {
  const s = useStore()
  const suggested = ev.verdict === 'scale' ? 'scaled' : ev.verdict === 'stop' ? 'stopped' : ev.verdict === 'hold' ? 'changed' : 'running'
  const [status, setStatus] = useState(suggested)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  async function save() {
    if (!note.trim()) { s.toast('error', 'Add a short reason so the decision is auditable.'); return }
    setBusy(true)
    try { await mutate(supabase.from('experiments').update({ status, decision_note: `${date(s.asOf)}: ${note.trim()} (metric ${fmtMetric(ev.exp.metric, ev.value)})` }).eq('id', ev.exp.id).select()); await s.reload(['experiments']); s.toast('success', 'Decision recorded.'); onClose() }
    catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  return <Modal open onClose={onClose} title={`Decision · ${ev.exp.name}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>Save decision</Button></>}>
    <p className="text-[13px] text-ink-600 mb-3">Current value {fmtMetric(ev.exp.metric, ev.value)}. The rules suggest <strong>{verdictLabel[ev.verdict].toLowerCase()}</strong>.</p>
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
      <Field label="Minimum sample"><Input value={f.min_sample} onChange={set('min_sample')} /></Field>
      <Field label="Sample measured in"><Select value={f.sample_metric} onChange={set('sample_metric')}><option value="new_regs">Registrations</option><option value="spend_inr">Rupees spent</option><option value="reg_starts">Form starts per variant</option></Select></Field>
      <Field label="Leading indicators" className="col-span-2"><Input value={f.leading_indicator} onChange={set('leading_indicator')} /></Field>
      <Field label="Action if better"><Input value={f.if_better} onChange={set('if_better')} /></Field>
      <Field label="Action if worse"><Input value={f.if_worse} onChange={set('if_worse')} /></Field>
    </div>
    {err && <p className="text-xs text-bad-700 mt-3">{err}</p>}
  </Modal>
}
