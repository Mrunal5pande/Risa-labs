import { useEffect, useMemo, useRef, useState } from 'react'
import { Sparkles, Send, Wrench, CheckCircle2, XCircle, Loader2, ChevronDown, ChevronRight, ShieldCheck, RotateCcw, Pin, Copy, History, Pencil } from 'lucide-react'
import { useStore } from '../lib/store'
import { useSession, usePref } from '../lib/session'
import { useSnap } from '../lib/useSnap'
import { FUNCTIONS_URL, PUBLIC_KEY } from '../lib/supabase'
import { cls, date } from '../lib/format'
import { PageHeader, Button, Badge, MenuButton, Empty, Card } from '../components/ui'
import { TaskForm, type TaskPrefill } from './Tasks'

type Action = { id: string; kind: string; title: string; payload: any; rationale: string; evidence: any; status: string; verification?: any; error?: string }
type Msg = { role: 'user' | 'assistant'; content: string; trace?: { tool: string; args: any; result: any }[]; actions?: Action[]; model?: string; error?: boolean }


async function call(body: any) {
  const r = await fetch(`${FUNCTIONS_URL}/analyst`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${PUBLIC_KEY}`, apikey: PUBLIC_KEY }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }))
  if (!r.ok && !j.reply) throw new Error(j.error || `HTTP ${r.status}`)
  return j
}

type Convo = { id: string; edition: string; title: string; at: string; msgs: Msg[] }
const PHASES: [number, string][] = [[0, 'Reading the campaign data'], [3000, 'Running the forecast and the experiments'], [9000, 'Checking the numbers against the rules'], [16000, 'Writing the answer'], [30000, 'Still working: the AI service is busy']]

export default function Analyst({ initialQ }: { initialQ?: string }) {
  const s = useStore(); const { persona, can } = useSession(); const snap = useSnap()
  const [history, setHistory] = usePref<Convo[]>('analystHistory', [])
  const [pins, setPins] = usePref<{ q: string; a: string; at: string }[]>('pins', [])
  const [convoId, setConvoId] = useState<string>(() => 'c' + Date.now())
  const [msgs, setMsgs] = useState<Msg[]>(() => { try { return JSON.parse(sessionStorage.getItem('analyst:' + s.editionId) || '[]') } catch { return [] } })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [phase, setPhase] = useState('')
  const [secs, setSecs] = useState(0)
  const end = useRef<HTMLDivElement>(null)
  const sentInitial = useRef(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { try { sessionStorage.setItem('analyst:' + s.editionId, JSON.stringify(msgs.slice(-30))) } catch { /* ignore */ } if (msgs.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, s.editionId])
  useEffect(() => { try { setMsgs(JSON.parse(sessionStorage.getItem('analyst:' + s.editionId) || '[]')) } catch { setMsgs([]) } }, [s.editionId])
  useEffect(() => { if (initialQ && !sentInitial.current) { sentInitial.current = true; send(initialQ); window.history.replaceState(null, '', '#/analyst') } }, [initialQ]) // eslint-disable-line
  useEffect(() => { if (!msgs.length || busy) return; const title = msgs.find(m => m.role === 'user')?.content.slice(0, 80) || 'Conversation'
    setHistory([{ id: convoId, edition: s.editionId, title, at: new Date().toISOString(), msgs: msgs.slice(-20) }, ...history.filter(h => h.id !== convoId)].slice(0, 12)) }, [msgs, busy]) // eslint-disable-line

  // Starters that change with the role and with what is going on (AI6).
  const starters = useMemo(() => {
    if (!s.isLive) return ['Why did CampusFest 2025 miss its attendee goal?', 'Which channel had the best and worst cost per attendee?', 'How many people attended both days, and why does that matter for counting?', 'How many people started the sign-up form but never finished?', 'Did nurture emails improve attendance?']
    const out: string[] = []
    const mine = s.campaigns.filter(c => c.edition_id === s.editionId && c.owner_id === persona?.ownerId && !c.is_system)
    if (persona?.role === 'coordinator' && mine.length) out.push(`How are my campaigns (${mine.map(c => c.name).join(', ')}) doing, and what should I do this week?`)
    const top = snap?.alerts.find(a => a.severity === 'critical'); if (top) out.push(`Why is this happening, and what should we do: ${top.title}?`)
    if (persona?.role === 'finance') out.push('Where is money being spent least efficiently, and how much would moving it save?')
    if (persona?.role === 'ops') out.push('How many people should we expect on each day, and is the venue big enough?')
    out.push('Where do we stand against the base goal, and what is driving the gap?', 'Where is the biggest funnel bottleneck right now, and why?', 'Which experiments have hit a scale or stop threshold?', 'How much additional budget would we need to reach the stretch target?', 'Is the short sign-up form working, and what is it worth if we roll it out?', 'How much would an ambassador with 30 verified attendees earn under the slabs?', 'Which campaign has the worst acquisition economics? Should we stop it?')
    return [...new Set(out)].slice(0, 7)
  }, [s.isLive, s.campaigns, s.editionId, persona, snap])

  async function send(text: string) {
    const q = text.trim(); if (!q || busy) return
    const next = [...msgs, { role: 'user' as const, content: q }]
    setMsgs(next); setInput(''); setBusy(true); setSecs(0)
    const t0 = Date.now(); setPhase(PHASES[0][1])
    const timer = setInterval(() => { const el = Date.now() - t0; setSecs(Math.round(el / 1000)); setPhase([...PHASES].reverse().find(([ms]) => el >= ms)![1]) }, 500)
    try {
      const r = await call({ messages: next.map(m => ({ role: m.role, content: m.content + (m.actions?.length ? `\n[Proposed actions: ${m.actions.map(a => `${a.title} (${a.status})`).join('; ')}]` : '') })), edition_id: s.editionId, as_of: s.asOf })
      setMsgs(m => [...m, { role: 'assistant', content: r.reply || r.error || 'No reply.', trace: r.trace, actions: r.actions, model: r.model, error: !!r.error && !r.trace?.length }])
    } catch (e: any) {
      setMsgs(m => [...m, { role: 'assistant', content: `I couldn’t reach the analyst service (${e.message}). The dashboard still works; try again in a moment.`, error: true }])
    } finally { clearInterval(timer); setBusy(false); setPhase('') }
  }
  async function decide(mi: number, a: Action, confirm: boolean) {
    setMsgs(m => m.map((x, i) => i !== mi ? x : { ...x, actions: x.actions?.map(y => y.id === a.id ? { ...y, status: confirm ? 'executing' : 'rejected' } : y) }))
    if (!confirm) { await call({ mode: 'reject', action_id: a.id }).catch(() => null); return }
    try {
      const r = await call({ mode: 'execute', action_id: a.id })
      await s.reload()
      setMsgs(m => m.map((x, i) => i !== mi ? x : { ...x, actions: x.actions?.map(y => y.id === a.id ? { ...y, status: r.ok ? 'executed' : 'failed', verification: r.verification, error: r.error } : y) }))
      if (r.ok) {
        s.toast('success', 'Change applied and checked against the database.')
        const v = r.verification || {}
        const summary = a.kind === 'create_task' ? `Task created and checked: “${v.record?.title}” (status ${v.record?.status}, due ${v.record?.due_date || 'not set'}). Open tasks now: ${v.open_tasks_now}.`
          : a.kind === 'update_campaign' ? `Campaign updated and checked (${Object.entries(v.after || {}).map(([k, val]) => `${k}: ${String((v.before || {})[k])} → ${String(val)}`).join(', ')}). Expected attendees ${v.projected_attendees_before} → ${v.projected_attendees_after}. ${v.note || ''}`
          : `Experiment decision recorded: ${v.record?.status}.`
        setMsgs(m => [...m, { role: 'assistant', content: `**Done.** ${summary}` }])
      } else s.toast('error', r.error || 'The change failed')
    } catch (e: any) { s.toast('error', e.message) }
  }
  async function editInstead(mi: number, a: Action, saved: boolean) {
    if (!saved) return
    await call({ mode: 'reject', action_id: a.id }).catch(() => null)
    setMsgs(m => m.map((x, i) => i !== mi ? x : { ...x, actions: x.actions?.map(y => y.id === a.id ? { ...y, status: 'edited' } : y) }))
  }
  const newConvo = () => { setMsgs([]); setConvoId('c' + Date.now()); setTimeout(() => inputRef.current?.focus(), 50) }
  const pin = (q: string, a: string) => { setPins([{ q, a, at: s.asOf }, ...pins].slice(0, 6)); s.toast('success', 'Pinned to Home.') }
  if (!can.askAI) return <><PageHeader title="AI analyst" description="Ask questions in plain English." /><Card><Empty title="The analyst isn’t part of the read-only view" body="Open the status summary instead." /></Card></>
  const lastUser = [...msgs].reverse().find(m => m.role === 'user')?.content
  const composer = (big: boolean) => <form onSubmit={e => { e.preventDefault(); send(input) }} className={cls('flex gap-2', big && 'mt-4')}>
    <textarea ref={inputRef} autoFocus={big} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }} rows={big ? 2 : 1} placeholder={big ? 'Ask anything about the campaign, for example “Why did confirmations drop?”' : 'Ask a follow-up…'} aria-label="Message"
      className={cls('flex-1 resize-none rounded-md border border-line px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600 max-h-32 bg-white', big ? 'text-[14px]' : 'text-[13px]')} />
    <Button variant="primary" type="submit" disabled={!input.trim() || busy} aria-label="Send" className={big ? 'h-auto px-4' : ''}><Send className="size-3.5" />{big && 'Ask'}</Button>
  </form>
  return (
    <>
      <PageHeader title="AI analyst" description={<>Answers from this app’s data through the same calculation engine as the dashboard. It labels each number by source, and nothing changes until you confirm. Looking at <strong>{s.edition?.name}</strong>, data up to {date(s.asOf, { day: 'numeric', month: 'short', year: 'numeric' })}.</>}
        actions={<>{history.filter(h => h.edition === s.editionId && h.id !== convoId).length > 0 && <MenuButton label={<><History className="size-3.5" />Recent</>} items={history.filter(h => h.edition === s.editionId && h.id !== convoId).map(h => ({ label: h.title, hint: new Date(h.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), onClick: () => { setConvoId(h.id); setMsgs(h.msgs) } }))} />}
          {msgs.length > 0 && <Button variant="ghost" onClick={newConvo}><RotateCcw className="size-3.5" />New conversation</Button>}</>} />
      {msgs.length === 0 ? <div className="max-w-3xl">
        <div className="rounded-lg border border-line bg-white p-5">
          <div className="flex items-center gap-2"><Sparkles className="size-5 text-brand-600" /><h2 className="text-[15px] font-semibold">What do you want to know{persona ? `, ${persona.short}` : ''}?</h2></div>
          {composer(true)}
          <div className="mt-4"><div className="text-[11px] font-medium text-ink-500 uppercase tracking-wide mb-2">Try one of these</div>
            <div className="flex flex-wrap gap-2">{starters.map((q, i) => <button key={q} onClick={() => send(q)} className={`${i >= 4 ? "hidden sm:inline-block " : ""}text-left text-[12px] text-ink-700 rounded-full border border-line px-3 py-1.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800`}>{q}</button>)}</div></div>
        </div>
        <p className="text-[11px] text-ink-500 mt-3">Answers take 20–40 seconds. Every number comes from a tool result: open “Evidence” under an answer to check it. Proposed changes wait for your Confirm, then get checked against the database. The 2025 data is read-only, for the AI too.</p>
      </div> : <div className="max-w-4xl">
        <div className="space-y-5 pb-4" aria-live="polite">
          {msgs.map((m, i) => <Message key={i} m={m} canConfirm={can.confirmAI} onDecide={(a, c) => decide(i, a, c)} onEdited={(a, saved) => editInstead(i, a, saved)}
            onPin={m.role === 'assistant' && !m.error ? () => pin(msgs[i - 1]?.content || 'Answer', m.content) : undefined} />)}
          {busy && <div className="flex items-center gap-2 text-xs text-ink-600 bg-ink-50 rounded-md px-3 py-2 w-fit"><Loader2 className="size-3.5 animate-spin" />{phase}… <span className="text-ink-400 tnum">{secs}s</span></div>}
          <div ref={end} />
        </div>
        <div className="sticky bottom-16 lg:bottom-0 z-10 bg-ink-50/95 backdrop-blur pt-2 pb-3 -mx-1 px-1 border-t border-line">
          {!busy && <div className="flex gap-1.5 overflow-x-auto scrollbar-thin pb-2">{starters.filter(q => q !== lastUser).slice(0, 4).map(q => <button key={q} onClick={() => send(q)} className="shrink-0 text-[11px] text-ink-700 rounded-full border border-line bg-white px-2.5 py-1 hover:border-brand-300 hover:text-brand-800 max-w-xs truncate">{q}</button>)}</div>}
          {composer(false)}
        </div>
      </div>}
    </>
  )
}

function Message({ m, onDecide, onEdited, onPin, canConfirm }: { m: Msg; onDecide: (a: Action, confirm: boolean) => void; onEdited: (a: Action, saved: boolean) => void; onPin?: () => void; canConfirm: boolean }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  if (m.role === 'user') return <div className="flex justify-end"><div className="max-w-[80%] rounded-lg bg-brand-700 text-white px-3.5 py-2 text-[13px] whitespace-pre-wrap">{m.content}</div></div>
  return <div className="flex gap-3">
    <div className={cls('size-7 rounded-md grid place-items-center shrink-0', m.error ? 'bg-bad-50' : 'bg-brand-50')}><Sparkles className={cls('size-3.5', m.error ? 'text-bad-600' : 'text-brand-700')} /></div>
    <div className="min-w-0 flex-1">
      <div className="prose-ai text-[13px] text-ink-800 leading-relaxed" dangerouslySetInnerHTML={{ __html: md(m.content) }} />
      {(m.actions?.filter(a => a.status === 'proposed').length || 0) > 1 && canConfirm && <div className="mt-2"><Button size="sm" variant="primary" onClick={() => m.actions!.filter(a => a.status === 'proposed').forEach(a => onDecide(a, true))}><CheckCircle2 className="size-3.5" />Confirm all {m.actions!.filter(a => a.status === 'proposed').length}</Button></div>}
      {m.actions?.map(a => <ActionCard key={a.id} a={a} onDecide={onDecide} onEdited={onEdited} canConfirm={canConfirm} />)}
      {onPin && <div className="flex gap-3 mt-1.5"><button onClick={onPin} className="inline-flex items-center gap-1 text-[11px] text-ink-500 hover:text-ink-800"><Pin className="size-3" />Pin to Home</button>
        <button onClick={() => { navigator.clipboard?.writeText(m.content).catch(() => undefined); setCopied(true); setTimeout(() => setCopied(false), 1500) }} className="inline-flex items-center gap-1 text-[11px] text-ink-500 hover:text-ink-800"><Copy className="size-3" />{copied ? 'Copied' : 'Copy'}</button></div>}
      {!!m.trace?.length && <div className="mt-2">
        <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-[11px] text-ink-500 hover:text-ink-800">{open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}<Wrench className="size-3" />Evidence · {m.trace.length} tool call{m.trace.length > 1 ? 's' : ''}{m.model && ` · ${m.model}`}</button>
        {open && <div className="mt-2 space-y-2">{m.trace.map((t, i) => <details key={i} className="rounded border border-line bg-ink-50/60 text-[11px]"><summary className="px-2.5 py-1.5 cursor-pointer font-mono text-ink-700">{t.tool}({Object.keys(t.args || {}).length ? JSON.stringify(t.args).slice(0, 140) : ''})</summary>
          <pre className="px-2.5 pb-2 max-h-64 overflow-auto whitespace-pre-wrap text-ink-600 scrollbar-thin">{JSON.stringify(t.result, null, 1).slice(0, 6000)}</pre></details>)}</div>}
      </div>}
    </div>
  </div>
}

function ActionCard({ a, onDecide, onEdited, canConfirm }: { a: Action; onDecide: (a: Action, confirm: boolean) => void; onEdited: (a: Action, saved: boolean) => void; canConfirm: boolean }) {
  const p = a.payload || {}
  const s = useStore()
  const [edit, setEdit] = useState<TaskPrefill | null>(null)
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
      {a.status === 'proposed' && (canConfirm ? <><Button size="sm" variant="primary" onClick={() => onDecide(a, true)}><CheckCircle2 className="size-3.5" />Confirm</Button>
        {a.kind === 'create_task' && <Button size="sm" onClick={() => setEdit({ title: p.title, description: [p.description, a.rationale].filter(Boolean).join('\n\n'), owner_id: p.owner_id, priority: p.priority, due_date: p.due_date, campaign_id: p.campaign_id, source: 'ai' })}><Pencil className="size-3.5" />Edit first</Button>}
        <Button size="sm" onClick={() => onDecide(a, false)}>Dismiss</Button><span className="text-[11px] text-ink-500">Nothing changes until you confirm.</span></> : <span className="text-[11px] text-ink-500">A coordinator or the marketing head can confirm this.</span>)}
      {a.status === 'edited' && <span className="text-xs text-good-700 inline-flex items-center gap-1"><ShieldCheck className="size-3.5" />Created with your edits</span>}
      {a.status === 'executing' && <span className="text-xs text-ink-600 inline-flex items-center gap-1"><Loader2 className="size-3.5 animate-spin" />Applying and verifying…</span>}
      {a.status === 'executed' && <span className="text-xs text-good-700 inline-flex items-center gap-1"><ShieldCheck className="size-3.5" />Applied · verified in database{a.verification?.verified === false && ' (verification mismatch)'}</span>}
      {a.status === 'rejected' && <span className="text-xs text-ink-500 inline-flex items-center gap-1"><XCircle className="size-3.5" />Dismissed</span>}
      {a.status === 'failed' && <span className="text-xs text-bad-700">Failed: {a.error}</span>}
    </div>
    {edit && <TaskForm initial={null} prefill={edit} onClose={() => setEdit(null)} onSaved={() => onEdited(a, true)} />}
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
