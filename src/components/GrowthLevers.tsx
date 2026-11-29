import { useEffect, useState } from 'react'
import { FUNCTIONS_URL, PUBLIC_KEY } from '../lib/supabase'
import { ExternalLink } from 'lucide-react'
import { ambassadorPayout, ambassadorPlan, AMBASSADOR_SLABS, type Snapshot } from '../lib/metrics'
import { inr, num, pct, cls } from '../lib/format'
import { Card, Badge, Tip, Input, Th, Td } from './ui'
import { DEF } from '../lib/useSnap'

/** Sign-up form: where people drop out between landing on the page and finishing registration, plus the A/B test of the short form (X6). */
export function SignupFormCard({ snap, bench }: { snap: Snapshot; bench?: { completion: number | null; startRate: number | null } }) {
  const f = snap.form, t = snap.formTest
  const steps = [
    { label: 'Landing-page sessions', value: f.sessions, rate: null as number | null, note: '' },
    { label: 'Started the form', value: f.starts, rate: f.startRate, note: 'of sessions' },
    { label: 'Finished registration', value: f.regs, rate: f.completion, note: 'of starts' },
  ]
  const max = Math.max(1, f.sessions)
  return <Card title="Sign-up form" subtitle="Where people give up between landing on the page and finishing registration (bet B2)"
    action={<a href="#/register" className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">Open the form prototype <ExternalLink size={12} /></a>}>
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        {steps.map((s, i) => <div key={s.label} className="mb-2.5">
          <div className="flex justify-between text-xs"><span className="text-ink-700">{s.label}</span><span className="tnum font-medium text-ink-900">{num(s.value)}</span></div>
          <div className="h-2 rounded bg-ink-100 mt-1"><div className={cls('h-2 rounded', i === 2 && (f.completion ?? 1) < 0.6 ? 'bg-bad-600' : 'bg-brand-600')} style={{ width: `${(s.value / max) * 100}%` }} /></div>
          {s.rate !== null && <div className="text-[11px] text-ink-500 mt-0.5">{pct(s.rate, 1)} {s.note}{bench && i === 1 && bench.startRate ? ` · 2025: ${pct(bench.startRate, 1)}` : ''}{bench && i === 2 && bench.completion ? ` · 2025: ${pct(bench.completion, 1)}` : ''}</div>}
        </div>)}
        <p className="text-[12px] text-ink-600 leading-relaxed mt-3"><strong className="tnum text-bad-700">{num(f.abandoned)}</strong> people started registering and gave up. That is the largest single leak before the event{f.completion7d !== null ? <>; last 7 days {pct(f.completion7d, 1)} finished</> : null}. <Tip text={DEF.formCompletion} /></p>
      </div>
      <div>
        {t ? <>
          <div className="flex items-center justify-between mb-2"><div className="text-xs font-medium text-ink-700">A/B test X6 · {t.from} to {t.to}</div>
            {t.lift !== null && <Badge tone={t.lift >= 0.05 ? 'good' : t.lift < 0 ? 'bad' : 'watch'}>{t.lift >= 0 ? '+' : ''}{(t.lift * 100).toFixed(1)} pts</Badge>}</div>
          <table className="w-full"><thead><tr><Th>Form</Th><Th className="text-right">Starts</Th><Th className="text-right">Finished</Th><Th className="text-right">Rate</Th></tr></thead>
            <tbody>
              {(['A', 'B'] as const).map(v => { const a = t.arms[v]; return <tr key={v}>
                <Td><div className="font-medium">{v === 'A' ? 'A · typical long form (assumed)' : 'B · short form, one-tap'}</div><div className="text-[11px] text-ink-500">{num(a.views)} views{v === 'B' ? ` · ${num(a.oneTap)} one-tap sign-ins` : ''}{a.prototype ? ` · ${a.prototype} live prototype` : ''}</div></Td>
                <Td className="text-right tnum">{num(a.starts)}</Td><Td className="text-right tnum">{num(a.completes)}</Td><Td className="text-right tnum font-medium">{pct(a.completion, 1)}</Td></tr> })}
            </tbody></table>
          <div className="mt-3 space-y-2">{(['A', 'B'] as const).map(v => { const x = t.arms[v]; const steps = v === 'A' ? [['Opened', x.views], ['Started', x.starts], ['Finished', x.completes]] : [['Opened', x.views], ['Started', x.starts], ['Step 2', x.step2], ['Finished', x.completes]]
            return <div key={v}><div className="text-[11px] text-ink-500 mb-0.5">Form {v}: where people drop out</div><div className="flex gap-1 items-end h-10">{steps.map(([l, n]) => <div key={l as string} className="flex-1 flex flex-col items-center justify-end h-full" title={`${l}: ${num(n as number)}`}><div className={cls('w-full rounded-t', v === 'A' ? 'bg-ink-300' : 'bg-brand-600')} style={{ height: `${Math.max(4, (n as number) / Math.max(1, x.views) * 100)}%` }} /></div>)}</div>
              <div className="flex gap-1">{steps.map(([l, n], i) => <div key={l as string} className="flex-1 text-center text-[10px] text-ink-500 leading-tight">{l}<br /><span className="tnum text-ink-700">{i === 0 ? num(n as number) : pct((n as number) / Math.max(1, steps[i - 1][1] as number))}</span></div>)}</div></div> })}</div>
          {t.rollout && <p className="text-[12px] text-ink-600 leading-relaxed mt-3">Rolling form B out to every remaining sign-up adds about <strong className="tnum text-good-700">{num(t.rollout.extraRegs)}</strong> registrations and <strong className="tnum text-good-700">{num(t.rollout.extraAttendees)}</strong> projected attendees, assuming half of the extra completions are new people. <Tip text={DEF.formRollout} /></p>}
          <p className="text-[11px] text-ink-500 mt-2">Pilot sessions are simulated; anyone who uses the prototype adds real, anonymous sessions (no personal data is stored).</p>
        </> : <p className="text-[13px] text-ink-600">No variant test for this edition. 2025 only has total starts and registrations, which is how the leak was found.</p>}
      </div>
    </div>
  </Card>
}

/** B4: slab-based ambassador pay. Calculator for one ambassador plus the campaign-level estimate. */
export function AmbassadorPayoutCard({ projectedAttendees }: { projectedAttendees: number }) {
  const [n, setN] = useState('18')
  const p = ambassadorPayout(Number(n) || 0)
  const plan = ambassadorPlan(Math.round(projectedAttendees))
  return <Card title="Ambassador pay slabs" subtitle="Paid only on verified check-ins. Each slab's rate applies only to the attendees inside it, so there is no cliff at a threshold.">
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        <table className="w-full"><thead><tr><Th>Verified attendees</Th><Th className="text-right">Pay each</Th></tr></thead><tbody>
          {AMBASSADOR_SLABS.slabs.map(s => <tr key={s.from}><Td>{s.to ? `${s.from}–${s.to}` : `${s.from} and above`}</Td><Td className="text-right tnum">₹{s.rate}</Td></tr>)}
          <tr><Td className="text-ink-500">Cap per ambassador</Td><Td className="text-right tnum text-ink-500">{inr(AMBASSADOR_SLABS.cap)}</Td></tr>
        </tbody></table>
        <div className="mt-3 flex items-end gap-3">
          <label className="text-xs"><span className="block font-medium text-ink-700 mb-1">One ambassador brings</span><Input type="number" min={0} value={n} onChange={e => setN(e.target.value)} className="w-24" aria-label="Verified attendees for one ambassador" /></label>
          <div className="text-[13px] text-ink-700 pb-1.5">earns <strong className="tnum text-ink-900">{inr(p.payout)}</strong>{p.effectiveRate ? <> (₹{Math.round(p.effectiveRate)} each)</> : null}</div>
        </div>
        <p className="text-[11px] text-ink-500 mt-1.5">{p.lines.filter(l => l.count).map(l => `${l.count} × ₹${l.rate}`).join(' + ') || 'No attendees yet'}{p.capped ? ' (capped)' : ''}. Flat ₹{AMBASSADOR_SLABS.flatRate} would pay {inr(p.flat)}.{p.toNextSlab ? ` ${p.toNextSlab} more to reach ₹${p.nextRate}.` : ''}</p>
      </div>
      <div className="text-[13px] text-ink-700 leading-relaxed">
        <div className="text-xs font-medium text-ink-700 mb-2">This campaign at its current projection</div>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div className="rounded-md border border-line p-2.5"><div className="text-[11px] text-ink-500">Slab pay, {plan.ambassadors} ambassadors</div><div className="text-lg font-semibold tnum">{inr(plan.slabTotal)}</div></div>
          <div className="rounded-md border border-line p-2.5"><div className="text-[11px] text-ink-500">Flat ₹{AMBASSADOR_SLABS.flatRate} would cost</div><div className="text-lg font-semibold tnum">{inr(plan.flatTotal)}</div></div>
        </div>
        <p>For {num(plan.attendees)} projected attendees: {plan.pastSlab1} {plan.pastSlab1 === 1 ? 'ambassador reaches' : 'ambassadors reach'} the ₹40 slab and {plan.pastSlab2} {plan.pastSlab2 === 1 ? 'reaches' : 'reach'} ₹55. Average pay ₹{Math.round(plan.slabTotal / Math.max(1, plan.attendees))} per attendee. Money moves to the people who bring the most, without raising the total. <Tip text={DEF.slabs} /></p>
      </div>
    </div>
  </Card>
}

type Cause = { cause: string; evidence: string; attendees_lost: number; closes_gap_alone: boolean; label: string; addressed_by: string }
/** 2025 root-cause analysis: the same deterministic tool the AI analyst uses (person-level SQL, read-only). */
export function RootCauseCard() {
  const [d, setD] = useState<{ gap: number; causes: Cause[]; note: string; no_show_by_final_status: Record<string, number> } | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    fetch(`${FUNCTIONS_URL}/analyst`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${PUBLIC_KEY}`, apikey: PUBLIC_KEY }, body: JSON.stringify({ mode: 'tool', name: 'root_cause_2025', args: {} }) })
      .then(r => r.json()).then(j => j.causes ? setD(j) : setErr(j.error || 'Unavailable')).catch(e => setErr(String(e.message || e)))
  }, [])
  const max = d ? Math.max(...d.causes.map(c => c.attendees_lost)) : 1
  return <Card title="Why 2025 missed its goal: root causes" subtitle="Each cause measured as attendees lost against the best comparable group, from person-level records">
    {!d ? <p className="text-[13px] text-ink-500">{err ? `Root-cause analysis unavailable (${err}).` : 'Calculating from person-level records…'}</p> : <>
      <div className="space-y-3">
        {[...d.causes].sort((a, b) => b.attendees_lost - a.attendees_lost).map(c => <div key={c.cause}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]"><span className="font-medium text-ink-900">{c.cause}</span><span className="tnum font-semibold text-bad-700 whitespace-nowrap">−{num(c.attendees_lost)}{c.closes_gap_alone && <Badge tone="bad" className="ml-2">closes the gap alone</Badge>}</span></div>
          <div className="h-1.5 rounded bg-ink-100 mt-1"><div className="h-1.5 rounded bg-bad-600" style={{ width: `${(c.attendees_lost / max) * 100}%` }} /></div>
          <div className="text-[11px] text-ink-500 mt-1">{c.evidence}. <span className="text-ink-600">Fix: {c.addressed_by}.</span> <span className="italic">{c.label}</span></div>
        </div>)}
      </div>
      <p className="text-[11px] text-ink-500 mt-3">Goal 2,200, actual 2,050, gap {num(d.gap)}. {d.note} Registered no-shows by final status: {Object.entries(d.no_show_by_final_status).map(([k, v]) => `${k} ${v}`).join(', ')}.</p>
    </>}
  </Card>
}
