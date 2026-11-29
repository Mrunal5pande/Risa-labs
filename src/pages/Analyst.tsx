import { useEffect, useRef, useState } from 'react'
import { Sparkles, Send, Wrench, CheckCircle2, XCircle, Loader2, ChevronDown, ChevronRight, ShieldCheck, RotateCcw } from 'lucide-react'
import { useStore } from '../lib/store'
import { FUNCTIONS_URL, PUBLIC_KEY } from '../lib/supabase'
import { cls } from '../lib/format'
import { Card, PageHeader, Button, Badge } from '../components/ui'

type Action = { id: string; kind: string; title: string; payload: any; rationale: string; evidence: any; status: string; verification?: any; error?: string }
type Msg = { role: 'user' | 'assistant'; content: string; trace?: { tool: string; args: any; result: any }[]; actions?: Action[]; model?: string; error?: boolean }

const SUGGESTED_LIVE = [
  'Where do we stand against the base goal, and what is driving the gap?',
  'Where is the biggest funnel bottleneck right now, and why?',
  'Which campaign has the worst acquisition economics? Should we stop it?',
  'How much additional budget would we need to reach the stretch target?',
  'Which experiments have hit a scale or stop threshold?',
  'Is the short sign-up form working, and what is it worth if we roll it out?',
  'How much would an ambassador with 30 verified attendees earn under the slabs?',
  'Which college sent the most registrations?',
]
const SUGGESTED_HIST = [
  'Why did CampusFest 2025 miss its attendee goal?',
  'How many people attended both days, and why does that matter for counting?',
  'Did nurture emails improve attendance?',
  'Which channel had the best and worst cost per attendee?',
  'How many people started the sign-up form but never finished?',
]

async function call(body: any) {
  const r = await fetch(`${FUNCTIONS_URL}/analyst`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${PUBLIC_KEY}`, apikey: PUBLIC_KEY }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }))
  if (!r.ok && !j.reply) throw new Error(j.error || `HTTP ${r.status}`)
  return j
}

export default function Analyst({ initialQ }: { initialQ?: string }) {
  const s = useStore()
  const [msgs, setMsgs] = useState<Msg[]>(() => { try { return JSON.parse(sessionStorage.getItem('analyst:' + s.editionId) || '[]') } catch { return [] } })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [phase, setPhase] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const sentInitial = useRef(false)
  useEffect(() => { try { sessionStorage.setItem('analyst:' + s.editionId, JSON.stringify(msgs.slice(-30))) } catch { /* ignore */ } end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, s.editionId])
  useEffect(() => { try { setMsgs(JSON.parse(sessionStorage.getItem('analyst:' + s.editionId) || '[]')) } catch { setMsgs([]) } }, [s.editionId])
  useEffect(() => { if (initialQ && !sentInitial.current) { sentInitial.current = true; send(initialQ); history.replaceState(null, '', '#/analyst') } }, [initialQ]) // eslint-disable-line

  async function send(text: string) {
    const q = text.trim(); if (!q || busy) return
    const next = [...msgs, { role: 'user' as const, content: q }]
    setMsgs(next); setInput(''); setBusy(true); setPhase('Reading campaign data')
    const t = setTimeout(() => setPhase('Running calculations'), 2500)
    try {
      const r = await call({ messages: next.map(m => ({ role: m.role, content: m.content + (m.actions?.length ? `\n[Proposed actions: ${m.actions.map(a => `${a.title} (${a.status})`).join('; ')}]` : '') })), edition_id: s.editionId, as_of: s.asOf })
      setMsgs(m => [...m, { role: 'assistant', content: r.reply || r.error || 'No reply.', trace: r.trace, actions: r.actions, model: r.model, error: !!r.error && !r.trace?.length }])
    } catch (e: any) {
      setMsgs(m => [...m, { role: 'assistant', content: `I could not reach the analyst service (${e.message}). The dashboard still works; try again shortly.`, error: true }])
    } finally { clearTimeout(t); setBusy(false); setPhase('') }
  }

  async function decide(mi: number, a: Action, confirm: boolean) {
    setMsgs(m => m.map((x, i) => i !== mi ? x : { ...x, actions: x.actions?.map(y => y.id === a.id ? { ...y, status: confirm ? 'executing' : 'rejected' } : y) }))
    if (!confirm) { await call({ mode: 'reject', action_id: a.id }).catch(() => null); return }
    try {
      const r = await call({ mode: 'execute', action_id: a.id })
      await s.reload()
      setMsgs(m => m.map((x, i) => i !== mi ? x : { ...x, actions: x.actions?.map(y => y.id === a.id ? { ...y, status: r.ok ? 'executed' : 'failed', verification: r.verification, error: r.error } : y) }))
      if (r.ok) {
        s.toast('success', 'Change applied and verified against the database.')
        const v = r.verification || {}
        const summary = a.kind === 'create_task' ? `Task created and verified: “${v.record?.title}” (status ${v.record?.status}, due ${v.record?.due_date || 'not set'}). Open tasks now: ${v.open_tasks_now}.`
          : a.kind === 'update_campaign' ? `Campaign updated and verified (${Object.entries(v.after || {}).map(([k, val]) => `${k}: ${String((v.before || {})[k])} → ${String(val)}`).join(', ')}). Projected attendees ${v.projected_attendees_before} → ${v.projected_attendees_after}. ${v.note || ''}`
          : `Experiment decision recorded: ${v.record?.status}.`
        setMsgs(m => [...m, { role: 'assistant', content: `**Done.** ${summary}` }])
      } else s.toast('error', r.error || 'Action failed')
    } catch (e: any) { s.toast('error', e.message) }
  }

  const suggestions = s.isLive ? SUGGESTED_LIVE : SUGGESTED_HIST
  return (
    <>
      <PageHeader title="AI Growth Analyst" description={<>Answers from this app's live data through deterministic tools: the same metric engine as the dashboard, plus read-only SQL. It labels observed, simulated, calculated and assumed figures, and proposes changes you confirm. Context: <strong>{s.edition?.name}</strong> as of {s.asOf}.</>}
        actions={msgs.length > 0 && <Button variant="ghost" onClick={() => setMsgs([])}><RotateCcw className="size-3.5" />New conversation</Button>} />
      <div className="grid gap-4 grid-cols-1 xl:grid-cols-[1fr_300px]">
        <Card pad={false} className="flex flex-col min-h-[60vh]">
          <div className="flex-1 overflow-y-auto p-4 space-y-5 scrollbar-thin" aria-live="polite">
            {msgs.length === 0 && <div className="text-center py-10"><Sparkles className="size-6 text-brand-600 mx-auto" /><p className="text-[13px] font-medium mt-2">Ask about performance, bottlenecks, budget or what to do next</p><p className="text-xs text-ink-500 mt-1">Try a question on the right, or something the data cannot answer to see how it responds.</p></div>}
            {msgs.map((m, i) => <Message key={i} m={m} onDecide={(a, c) => decide(i, a, c)} />)}
            {busy && <div className="flex items-center gap-2 text-xs text-ink-500"><Loader2 className="size-3.5 animate-spin" />{phase}…</div>}
            <div ref={end} />
          </div>
          <form onSubmit={e => { e.preventDefault(); send(input) }} className="border-t border-line p-3 flex gap-2">
            <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }} rows={1} placeholder="Ask a question about the campaign…" aria-label="Message"
              className="flex-1 resize-none rounded-md border border-line px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600 max-h-32" />
            <Button variant="primary" type="submit" disabled={!input.trim() || busy} aria-label="Send"><Send className="size-3.5" /></Button>
          </form>
        </Card>
        <div className="space-y-4">
          <Card title="Try asking">
            <ul className="space-y-1.5">{suggestions.map(q => <li key={q}><button onClick={() => send(q)} disabled={busy} className="text-left text-[13px] text-ink-700 hover:text-brand-700 leading-snug disabled:opacity-50">{q}</button></li>)}</ul>
          </Card>
          <Card title="How it stays grounded">
            <ul className="text-xs text-ink-600 space-y-1.5 leading-relaxed">
              <li>Numbers come only from tool results. Open “Evidence” under any answer to see each call and its raw output.</li>
              <li>Changes are proposals until you press Confirm. They are then written, re-read from the database and verified.</li>
              <li>Historical 2025 data is read-only, for the AI as well.</li>
              <li>Model: Gemini via a Supabase Edge Function. The API key stays server-side.</li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}

function Message({ m, onDecide }: { m: Msg; onDecide: (a: Action, confirm: boolean) => void }) {
  const [open, setOpen] = useState(false)
  if (m.role === 'user') return <div className="flex justify-end"><div className="max-w-[80%] rounded-lg bg-brand-700 text-white px-3.5 py-2 text-[13px] whitespace-pre-wrap">{m.content}</div></div>
  return <div className="flex gap-3">
    <div className={cls('size-7 rounded-md grid place-items-center shrink-0', m.error ? 'bg-bad-50' : 'bg-brand-50')}><Sparkles className={cls('size-3.5', m.error ? 'text-bad-600' : 'text-brand-700')} /></div>
    <div className="min-w-0 flex-1">
      <div className="prose-ai text-[13px] text-ink-800 leading-relaxed" dangerouslySetInnerHTML={{ __html: md(m.content) }} />
      {m.actions?.map(a => <ActionCard key={a.id} a={a} onDecide={onDecide} />)}
      {!!m.trace?.length && <div className="mt-2">
        <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-[11px] text-ink-500 hover:text-ink-800">{open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}<Wrench className="size-3" />Evidence · {m.trace.length} tool call{m.trace.length > 1 ? 's' : ''}{m.model && ` · ${m.model}`}</button>
        {open && <div className="mt-2 space-y-2">{m.trace.map((t, i) => <details key={i} className="rounded border border-line bg-ink-50/60 text-[11px]"><summary className="px-2.5 py-1.5 cursor-pointer font-mono text-ink-700">{t.tool}({Object.keys(t.args || {}).length ? JSON.stringify(t.args).slice(0, 140) : ''})</summary>
          <pre className="px-2.5 pb-2 max-h-64 overflow-auto whitespace-pre-wrap text-ink-600 scrollbar-thin">{JSON.stringify(t.result, null, 1).slice(0, 6000)}</pre></details>)}</div>}
      </div>}
    </div>
  </div>
}

function ActionCard({ a, onDecide }: { a: Action; onDecide: (a: Action, confirm: boolean) => void }) {
  const p = a.payload || {}
  const s = useStore()
  const camp = (id?: string) => id ? (s.campaigns.find(c => c.id === id)?.name || id) : undefined
  const rows: [string, any][] = a.kind === 'create_task' ? [['Task', p.title], ['Owner', p.owner_id ? s.ownerName(p.owner_id) : undefined], ['Priority', p.priority], ['Due', p.due_date], ['Campaign', camp(p.campaign_id)]]
    : a.kind === 'update_campaign' ? [['Campaign', camp(p.campaign_id)], ...Object.entries(p.changes || {}).map(([k, v]) => [k.replace(/_/g, ' '), v] as [string, any])]
      : [['Experiment', p.experiment_id], ['Decision', p.status], ['Note', p.decision_note]]
  return <div className="mt-3 rounded-lg border border-brand-200 bg-brand-50/40 p-3">
    <div className="flex items-center gap-2"><Badge tone="brand">Proposed change</Badge><span className="text-[13px] font-medium text-ink-900">{a.title}</span></div>
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs mt-2">{rows.filter(([, v]) => v !== undefined && v !== null && v !== '').flatMap(([k, v]) => [<dt key={k + 'k'} className="text-ink-500 capitalize">{k}</dt>, <dd key={k + 'v'} className="text-ink-800 tnum">{String(v)}</dd>])}</dl>
    {a.rationale && <p className="text-xs text-ink-600 mt-2 leading-relaxed"><span className="font-medium text-ink-700">Why:</span> {a.rationale}</p>}
    {a.evidence?.expected_impact && <p className="text-xs text-ink-600 mt-1"><span className="font-medium text-ink-700">Expected impact:</span> {a.evidence.expected_impact}</p>}
    <div className="mt-3 flex items-center gap-2">
      {a.status === 'proposed' && <><Button size="sm" variant="primary" onClick={() => onDecide(a, true)}><CheckCircle2 className="size-3.5" />Confirm</Button><Button size="sm" onClick={() => onDecide(a, false)}>Dismiss</Button><span className="text-[11px] text-ink-500">Nothing changes until you confirm.</span></>}
      {a.status === 'executing' && <span className="text-xs text-ink-600 inline-flex items-center gap-1"><Loader2 className="size-3.5 animate-spin" />Applying and verifying…</span>}
      {a.status === 'executed' && <span className="text-xs text-good-700 inline-flex items-center gap-1"><ShieldCheck className="size-3.5" />Applied · verified in database{a.verification?.verified === false && ' (verification mismatch)'}</span>}
      {a.status === 'rejected' && <span className="text-xs text-ink-500 inline-flex items-center gap-1"><XCircle className="size-3.5" />Dismissed</span>}
      {a.status === 'failed' && <span className="text-xs text-bad-700">Failed: {a.error}</span>}
    </div>
  </div>
}

/** Minimal, safe markdown: escape everything first, then add a small set of formats. */
function md(src: string) {
  const esc = src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const lines = esc.split('\n'); const out: string[] = []; let i = 0
  const inline = (t: string) => t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[(Observed|Simulated|Calculated|Assumption|Estimate)\]/g, '<span style="font-size:10.5px;color:#55555f;background:#efeff1;border-radius:3px;padding:0 4px">$1</span>')
  while (i < lines.length) {
    const l = lines[i]
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const row = (x: string) => x.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()))
      const head = row(l); i += 2; const body: string[][] = []
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) body.push(row(lines[i++]))
      out.push(`<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue
    }
    if (/^\s*[-*] /.test(l)) { const items: string[] = []; while (i < lines.length && /^\s*[-*] /.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(/^\s*[-*] /, ''))}</li>`); out.push(`<ul>${items.join('')}</ul>`); continue }
    if (/^\s*\d+\. /.test(l)) { const items: string[] = []; while (i < lines.length && /^\s*\d+\. /.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(/^\s*\d+\. /, ''))}</li>`); out.push(`<ol>${items.join('')}</ol>`); continue }
    if (/^#{1,4} /.test(l)) { out.push(`<h4>${inline(l.replace(/^#{1,4} /, ''))}</h4>`); i++; continue }
    if (!l.trim()) { i++; continue }
    const para: string[] = []; while (i < lines.length && lines[i].trim() && !/^\s*([-*] |\d+\. |\||#{1,4} )/.test(lines[i])) para.push(inline(lines[i++]))
    out.push(`<p>${para.join('<br/>')}</p>`)
  }
  return out.join('')
}
