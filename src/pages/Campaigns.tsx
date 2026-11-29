import { AmbassadorPayoutCard } from '../components/GrowthLevers'
import { useMemo, useState } from 'react'
import { Plus, Search, Pencil, Trash2, Lock, ClipboardPlus, Copy, Download, Columns3, X, Sparkles, Trophy, Zap } from 'lucide-react'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceLine } from 'recharts'
import { useStore, mutate } from '../lib/store'
import { useSession, usePref } from '../lib/session'
import { supabase } from '../lib/supabase'
import { useSnap, DEF } from '../lib/useSnap'
import { series, snapshot, addDays, evaluateRules, ambassadorPayout, type Campaign, type CampaignMetrics, type Rule } from '../lib/metrics'
import { inr, num, pct, date, channelLabel, CHANNEL_LABEL, cls, dateLong } from '../lib/format'
import { Card, PageHeader, Button, Badge, OriginBadge, Modal, Confirm, Field, Input, Select, Textarea, Th, Td, Empty, Tip, Progress, Tabs, Breadcrumbs, Sparkline, Toggle, MenuButton, Segmented, downloadCsv } from '../components/ui'
import { HealthBadge } from '../components/charts'
import { go, routeQuery } from '../components/Shell'
import { ChartTip } from './Overview'
import { TaskForm } from './Tasks'

const STATUSES = ['planned', 'active', 'paused', 'completed', 'stopped'] as const
const statusTone = (s: string) => s === 'active' ? 'good' : s === 'paused' ? 'watch' : s === 'stopped' ? 'bad' : 'neutral'

export default function Campaigns({ id }: { id?: string }) {
  return id ? <CampaignDetail id={id} /> : <CampaignHub />
}

type Preset = 'performance' | 'cost' | 'funnel' | 'showup'
type Col = { k: string; label: string; tip?: string; v: (m: CampaignMetrics) => number | null; f: (m: CampaignMetrics) => string }
const COLS: Record<string, Col> = {
  spend: { k: 'spend', label: 'Spent', v: m => m.totals.spend_inr, f: m => inr(m.totals.spend_inr) },
  regs: { k: 'regs', label: 'Sign-ups', v: m => m.totals.new_regs, f: m => num(m.totals.new_regs) },
  pace: { k: 'pace', label: 'Pace', tip: DEF.pace, v: m => m.paceVsPlan, f: m => pct(m.paceVsPlan) },
  proj: { k: 'proj', label: 'Expected', tip: DEF.projected, v: m => m.projectedAttendees, f: m => num(m.projectedAttendees) },
  target: { k: 'target', label: 'Target', v: m => m.campaign.target_attendees, f: m => num(m.campaign.target_attendees) },
  cpa: { k: 'cpa', label: 'Cost / attendee', tip: DEF.cpa, v: m => m.costPerProjectedAttendee, f: m => inr(m.costPerProjectedAttendee) },
  cpr: { k: 'cpr', label: 'Cost / sign-up', tip: DEF.cpr, v: m => m.costPerReg, f: m => inr(m.costPerReg) },
  used: { k: 'used', label: 'Budget used', tip: DEF.budgetUsed, v: m => m.budgetUsed, f: m => pct(m.budgetUsed) },
  people: { k: 'people', label: 'People', v: m => m.totals.new_people, f: m => num(m.totals.new_people) },
  regRate: { k: 'regRate', label: 'Sign-up rate', tip: DEF.regRate, v: m => m.regRate, f: m => pct(m.regRate) },
  form: { k: 'form', label: 'Form done', tip: DEF.formCompletion, v: m => m.formCompletion, f: m => pct(m.formCompletion) },
  conf: { k: 'conf', label: 'Confirmed 7d', tip: DEF.confirmation7d, v: m => m.confirmation7d, f: m => pct(m.confirmation7d) },
  show: { k: 'show', label: 'Planned show rate', v: m => m.campaign.expected_show_rate, f: m => pct(m.campaign.expected_show_rate) },
  optout: { k: 'optout', label: 'Opt-out', tip: DEF.optOut, v: m => m.optOutRate, f: m => pct(m.optOutRate, 1) },
}
const PRESETS: Record<Preset, string[]> = { performance: ['regs', 'pace', 'proj', 'cpa'], cost: ['spend', 'used', 'cpr', 'cpa', 'proj'], funnel: ['people', 'regRate', 'form', 'regs', 'conf'], showup: ['regs', 'conf', 'show', 'proj', 'optout'] }

function deliveryReason(m: CampaignMetrics, s: { ruleHit?: boolean }) {
  const c = m.campaign
  if (c.status === 'paused') return s.ruleHit ? 'Paused by rule' : 'Paused'
  if (c.status === 'planned') return 'Not started'
  if (c.status !== 'active') return c.status
  if (c.channel === 'lifecycle') return 'Running (no sign-ups of its own)'
  if (m.totals.new_regs === 0) return 'Waiting for results'
  if ((m.paceVsPlan ?? 1) < 0.85) return `Behind plan · ${pct(m.paceVsPlan)}`
  if ((m.paceVsPlan ?? 0) > 1.1) return `Ahead of plan · ${pct(m.paceVsPlan)}`
  return 'On plan'
}

function CampaignHub() {
  const s = useStore()
  const [tab, setTab] = useState<'list' | 'rules' | 'compare'>(() => (routeQuery().get('tab') as any) || 'list')
  return <>
    <PageHeader title="Campaigns" description={s.isLive ? 'Run every campaign from one table. Switch a campaign on or off, edit budgets inline, then review and publish. Rules watch the guardrails for you.' : 'CampusFest 2025 campaigns are historical records and can’t be edited.'} />
    <Tabs value={tab} onChange={setTab} tabs={[{ value: 'list', label: 'All campaigns' }, ...(s.isLive ? [{ value: 'rules' as const, label: 'Automated rules', count: s.rules.filter(r => r.edition_id === s.editionId && r.enabled).length }] : []), { value: 'compare', label: 'Compare' }]} />
    {tab === 'list' ? <CampaignList /> : tab === 'rules' ? <RulesTab /> : <CompareTab />}
  </>
}

function CampaignList() {
  const s = useStore(); const snap = useSnap(); const { persona, can } = useSession()
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [owner, setOwner] = useState(persona?.role === 'coordinator' ? (persona.ownerId || '') : '')
  const [preset, setPreset] = usePref<Preset>('campaignPreset', persona?.role === 'finance' ? 'cost' : 'performance')
  const [custom, setCustom] = usePref<string[] | null>('campaignCols', null)
  const cols = (custom || PRESETS[preset]).map(k => COLS[k]).filter(Boolean)
  const [sort, setSort] = useState<{ k: string; dir: 'asc' | 'desc' }>({ k: 'name', dir: 'asc' })
  const [edit, setEdit] = useState<Campaign | 'new' | null>(() => routeQuery().get('new') ? 'new' : null)
  const [dup, setDup] = useState<Campaign | null>(null)
  const [del, setDel] = useState<Campaign | null>(null)
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [draft, setDraft] = useState<Record<string, Partial<Campaign>>>({})
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)
  const hits = useMemo(() => snap ? evaluateRules(s.rules, snap) : [], [snap, s.rules])
  const spark = useMemo(() => { const o: Record<string, number[]> = {}; if (!snap) return o; for (const m of snap.campaigns) o[m.campaign.id] = series(s.facts, snap.edition, new Set([m.campaign.id]), s.asOf, 'day', addDays(s.asOf, -13)).map(r => r.new_regs); return o }, [snap, s.facts, s.asOf])
  const rows = useMemo(() => {
    const ms = (snap?.campaigns || []).filter(m => !m.campaign.is_system)
    const f = ms.filter(m => (!q || (m.campaign.name + ' ' + m.campaign.channel + ' ' + (m.campaign.segment || '')).toLowerCase().includes(q.toLowerCase())) && (!st || m.campaign.status === st) && (!owner || m.campaign.owner_id === owner))
    const v = (m: CampaignMetrics): any => sort.k === 'name' ? m.campaign.name : sort.k === 'owner' ? s.ownerName(m.campaign.owner_id) : sort.k === 'budget' ? (m.campaign.budget_inr ?? -1) : (COLS[sort.k]?.v(m) ?? -1e12)
    return [...f].sort((a, b) => { const x = v(a), y = v(b); const c = typeof x === 'string' ? x.localeCompare(y) : x - y; return sort.dir === 'asc' ? c : -c })
  }, [snap, q, st, owner, sort, s])
  const th = (k: string, l: string, right = true, tip?: string) => <Th className={cls(right && 'text-right', 'sticky top-0')} onClick={() => setSort(p => ({ k, dir: p.k === k && p.dir === 'desc' ? 'asc' : 'desc' }))} sorted={sort.k === k ? sort.dir : null}>{l}{tip && <span className="ml-0.5 inline-block align-middle" onClick={e => e.stopPropagation()}><Tip text={tip} /></span>}</Th>
  const nDraft = Object.keys(draft).length
  const val = (c: Campaign, k: keyof Campaign) => (draft[c.id]?.[k] ?? c[k]) as any
  const setD = (c: Campaign, k: keyof Campaign, v: any) => setDraft(d => { const n = { ...d, [c.id]: { ...(d[c.id] || {}), [k]: v } }; if (n[c.id][k] === c[k]) { delete n[c.id][k]; if (!Object.keys(n[c.id]).length) delete n[c.id] } return n })
  async function setStatus(c: Campaign, status: string, quiet = false) {
    const prev = c.status
    try { await mutate(supabase.from('campaigns').update({ status }).eq('id', c.id).select()); await s.reload(['campaigns', 'activity'])
      if (!quiet) s.toast('success', `${c.name} is now ${status}.`, { label: 'Undo', run: async () => { await mutate(supabase.from('campaigns').update({ status: prev }).eq('id', c.id).select()); await s.reload(['campaigns', 'activity']) } }) }
    catch (e: any) { s.toast('error', e.message) }
  }
  async function bulk(status: string) {
    const list = s.campaigns.filter(c => sel.has(c.id) && can.editCampaign(c))
    for (const c of list) await setStatus(c, status, true)
    s.toast('success', `${list.length} campaign${list.length > 1 ? 's' : ''} set to ${status}.`); setSel(new Set())
  }
  async function bulkOwner(o: string) {
    const list = s.campaigns.filter(c => sel.has(c.id) && can.editCampaign(c))
    try { for (const c of list) await mutate(supabase.from('campaigns').update({ owner_id: o }).eq('id', c.id).select()); await s.reload(['campaigns', 'activity']); s.toast('success', `${list.length} campaign${list.length > 1 ? 's' : ''} now owned by ${s.ownerName(o)}.`); setSel(new Set()) } catch (e: any) { s.toast('error', e.message) }
  }
  async function publish() {
    setBusy(true)
    try { for (const [cid, patch] of Object.entries(draft)) await mutate(supabase.from('campaigns').update(patch).eq('id', cid).select()); await s.reload(['campaigns', 'activity']); s.toast('success', `Published ${nDraft} change${nDraft > 1 ? 's' : ''}. Every chart has recalculated.`); setDraft({}); setReview(false) }
    catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  async function remove() {
    if (!del) return; setBusy(true)
    try { await mutate(supabase.from('campaigns').delete().eq('id', del.id).select()); await s.reload(['campaigns', 'facts', 'tasks', 'experiments', 'activity']); s.toast('success', `Deleted ${del.name}.`); setDel(null) }
    catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  const total = (k: string) => { const c = COLS[k]; if (!['spend', 'regs', 'proj', 'target', 'people'].includes(k)) return ''; const t = rows.reduce((a, m) => a + (c.v(m) || 0), 0); return k === 'spend' ? inr(t) : num(t) }
  const exportRows = () => downloadCsv(`campaigns-${s.editionId}-${s.asOf}`, rows.map(m => ({ campaign: m.campaign.name, status: m.campaign.status, owner: s.ownerName(m.campaign.owner_id), budget_inr: m.campaign.budget_inr ?? '', ...Object.fromEntries(cols.map(c => [c.label, c.v(m) ?? ''])) })))
  return <>
    <div className="flex flex-wrap gap-2 mb-3 items-center">
      <div className="relative flex-1 min-w-48 max-w-xs"><Search className="size-3.5 absolute left-2.5 top-2.5 text-ink-400" /><Input placeholder="Search name, channel, segment" value={q} onChange={e => setQ(e.target.value)} className="pl-8" aria-label="Search campaigns" /></div>
      <Select value={st} onChange={e => setSt(e.target.value)} className="w-32" aria-label="Status filter"><option value="">All statuses</option>{STATUSES.map(x => <option key={x}>{x}</option>)}</Select>
      <Select value={owner} onChange={e => setOwner(e.target.value)} className="w-40" aria-label="Owner filter"><option value="">All owners</option>{s.owners.map(o => <option key={o.id} value={o.id}>{o.id === persona?.ownerId ? 'Mine' : o.name}</option>)}</Select>
      <Segmented value={custom ? ('custom' as any) : preset} onChange={v => { setCustom(null); setPreset(v as Preset) }} options={[{ value: 'performance', label: 'Performance' }, { value: 'cost', label: 'Cost' }, { value: 'funnel', label: 'Funnel' }, { value: 'showup', label: 'Show-up' }]} />
      <MenuButton size="md" label={<><Columns3 className="size-3.5" />Columns</>} items={Object.values(COLS).map(c => { const on = cols.some(x => x.k === c.k); return { label: `${on ? '✓ ' : '   '}${c.label}`, onClick: () => { const cur = cols.map(x => x.k); setCustom(on ? cur.filter(k => k !== c.k) : [...cur, c.k]) } } })} />
      <Button onClick={exportRows}><Download className="size-3.5" />Export</Button>
      {can.createCampaign && <Button variant="primary" className="ml-auto" onClick={() => setEdit('new')}><Plus className="size-3.5" />New campaign</Button>}
    </div>
    {sel.size > 0 && <div className="flex flex-wrap items-center gap-2 mb-2 rounded-md bg-ink-900 text-white px-3 py-2 text-[13px]">
      <span className="font-medium">{sel.size} selected</span>
      <Button size="sm" onClick={() => bulk('paused')}>Pause</Button><Button size="sm" onClick={() => bulk('active')}>Switch on</Button>
      {can.editAny && <Select className="h-7 text-xs w-40 text-ink-900" value="" onChange={e => e.target.value && bulkOwner(e.target.value)} aria-label="Change owner"><option value="">Change owner…</option>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>}
      {sel.size >= 2 && sel.size <= 3 && <Button size="sm" onClick={() => go('campaigns?tab=compare&ids=' + [...sel].join(','))}>Compare</Button>}
      <button className="ml-auto text-white/70 hover:text-white" onClick={() => setSel(new Set())} aria-label="Clear selection"><X className="size-4" /></button></div>}
    <Card pad={false}>
      {rows.length === 0 ? <Empty title="No campaigns match" body="Change the search or filters." action={<Button onClick={() => { setQ(''); setSt(''); setOwner('') }}>Clear filters</Button>} /> :
        <div className="overflow-auto max-h-[70vh] scrollbar-thin"><table className="w-full">
          <thead className="sticky top-0 z-10"><tr>
            <Th className="sticky left-0 z-20 w-8">{s.isLive && <input type="checkbox" aria-label="Select all" checked={sel.size > 0 && sel.size === rows.length} onChange={e => setSel(e.target.checked ? new Set(rows.map(m => m.campaign.id)) : new Set())} />}</Th>
            {th('name', 'Campaign', false)}<Th>Health and delivery</Th>{th('owner', 'Owner', false)}{th('budget', 'Budget and spent')}{cols.map(c => th(c.k, c.label, true, c.tip))}<Th className="text-right hidden 2xl:table-cell">14 days</Th><Th></Th></tr></thead>
          <tbody>{rows.map(m => { const c = m.campaign; const ed = can.editCampaign(c); const hit = hits.find(h => h.campaignId === c.id && h.rule.action === 'pause'); const dirty = !!draft[c.id]
            return <tr key={c.id} className={cls('hover:bg-ink-50/60 group', dirty && 'bg-watch-50/50')}>
              <Td className="sticky left-0 bg-white group-hover:bg-ink-50">{s.isLive && <input type="checkbox" aria-label={`Select ${c.name}`} checked={sel.has(c.id)} onChange={e => setSel(x => { const n = new Set(x); e.target.checked ? n.add(c.id) : n.delete(c.id); return n })} />}</Td>
              <Td><div className="flex items-start gap-2.5">{s.isLive && <span className="mt-0.5"><Toggle label={`${c.name} on or off`} checked={c.status === 'active'} disabled={!ed || !['active', 'paused'].includes(c.status)} onChange={on => setStatus(c, on ? 'active' : 'paused')} /></span>}<div><a href={`#/campaigns/${c.id}`} className="font-medium text-ink-900 hover:text-brand-700">{c.name}</a>
                <div className="flex items-center gap-1.5 mt-0.5"><span className="text-[11px] text-ink-500">{channelLabel(c.channel)}</span>{c.bet_id && <Badge tone="brand">{c.bet_id}</Badge>}{c.origin !== 'simulated' && c.origin !== 'historical' && <OriginBadge origin={c.origin} />}</div></div></div></Td>
              <Td className="text-[12px] min-w-32 max-w-44 whitespace-normal"><div className="mb-0.5"><HealthBadge m={m} /></div><span className={cls(c.status !== 'active' && 'text-ink-500', (m.paceVsPlan ?? 1) < 0.85 && c.status === 'active' && 'text-watch-700')}>{deliveryReason(m, { ruleHit: !!s.ruleLog.find(r => r.campaign_id === c.id) })}</span>{hit && c.status === 'active' && <div className="text-[11px] text-bad-700">Rule {hit.rule.id} says pause</div>}</Td>
              <Td>{ed && can.editAny ? <Select value={val(c, 'owner_id') || ''} onChange={e => setD(c, 'owner_id', e.target.value)} className="h-7 text-xs w-28 border-transparent hover:border-line bg-transparent" aria-label={`Owner of ${c.name}`} title={s.ownerName(val(c, 'owner_id'))}>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name.split(' ')[0]}</option>)}</Select> : <span className="text-ink-600 whitespace-nowrap">{s.ownerName(c.owner_id).split(' ')[0]}</span>}</Td>
              <Td className="text-right tnum">{ed && c.budget_inr !== null ? <BudgetCell name={c.name} value={val(c, 'budget_inr') ?? 0} onChange={v => setD(c, 'budget_inr', v)} />
                : c.budget_inr === null ? <Tip text="The 2025 source data has only an edition-level budget, not one per campaign."><span className="text-ink-400 cursor-help">not in source</span></Tip> : inr(c.budget_inr)}
                {m.budgetUsed !== null && <div className="w-16 ml-auto mt-1"><Progress value={m.budgetUsed} tone={m.budgetUsed > 1 ? 'bad' : 'brand'} /></div>}<div className="text-[11px] text-ink-500 mt-0.5 whitespace-nowrap">{inr(m.totals.spend_inr)} spent</div></Td>
              {cols.map(col => <Td key={col.k} className={cls('text-right tnum', col.k === 'cpa' && (m.health === 'bad') && 'text-bad-700 font-medium')}>{col.f(m)}</Td>)}
              <Td className="text-right hidden 2xl:table-cell"><Sparkline values={spark[c.id] || []} /></Td>
              <Td className="text-right">{ed ? <span className="inline-flex gap-0.5 opacity-60 group-hover:opacity-100">
                {can.logResults(c) && <button aria-label={`Log results for ${c.name}`} title="Log results" onClick={() => go(`mywork?log=1&c=${c.id}`)} className="p-1 rounded hover:bg-ink-100"><ClipboardPlus className="size-3.5" /></button>}
                <button aria-label={`Edit ${c.name}`} title="Edit" onClick={() => setEdit(c)} className="p-1 rounded hover:bg-ink-100"><Pencil className="size-3.5" /></button>
                {can.createCampaign && <button aria-label={`Duplicate ${c.name}`} title="Duplicate" onClick={() => setDup(c)} className="p-1 rounded hover:bg-ink-100"><Copy className="size-3.5" /></button>}
                {can.editAny && <button aria-label={`Delete ${c.name}`} title="Delete" onClick={() => setDel(c)} className="p-1 rounded hover:bg-bad-50 text-bad-700"><Trash2 className="size-3.5" /></button>}</span>
                : <Lock className="size-3.5 text-ink-300 inline" aria-label={s.isLive ? 'You can view but not edit this campaign' : 'Read-only'} />}</Td></tr> })}
            <tr className="bg-ink-50/70 font-semibold"><Td className="sticky left-0 bg-ink-50" /><Td>Total · {rows.length} campaigns</Td><Td /><Td /><Td className="text-right tnum">{inr(rows.reduce((a, m) => a + (m.campaign.budget_inr || 0), 0))}</Td>{cols.map(col => <Td key={col.k} className="text-right tnum">{total(col.k)}</Td>)}<Td className="hidden 2xl:table-cell" /><Td /></tr>
          </tbody>
        </table></div>}
    </Card>
    {nDraft > 0 && <div className="sticky bottom-20 lg:bottom-4 z-20 mt-3 flex items-center gap-3 rounded-lg bg-ink-900 text-white px-4 py-3 shadow-xl">
      <span className="text-[13px] font-medium">{nDraft} campaign{nDraft > 1 ? 's' : ''} with unsaved changes</span><span className="text-[12px] text-white/60">Nothing changes until you publish.</span>
      <Button size="sm" className="ml-auto" onClick={() => setDraft({})}>Discard</Button><Button size="sm" variant="primary" onClick={() => setReview(true)}>Review and publish</Button></div>}
    <Modal open={review} onClose={() => setReview(false)} title={`Publish ${nDraft} change${nDraft > 1 ? 's' : ''}?`} footer={<><Button onClick={() => setReview(false)}>Keep editing</Button><Button variant="primary" onClick={publish} loading={busy}>Publish</Button></>}>
      <ul className="space-y-2 text-[13px]">{Object.entries(draft).map(([cid, p]) => { const c = s.campaigns.find(x => x.id === cid)!; return <li key={cid}><b>{c.name}</b>{Object.entries(p).map(([k, v]) => <div key={k} className="text-ink-600">{k === 'budget_inr' ? `Budget ${inr(c.budget_inr)} → ${inr(v as number)}` : k === 'owner_id' ? `Owner ${s.ownerName(c.owner_id)} → ${s.ownerName(v as string)}` : `${k}: ${(c as any)[k]} → ${v}`}</div>)}</li> })}</ul>
      {(() => { const delta = Object.entries(draft).reduce((a, [cid, p]) => a + (p.budget_inr !== undefined ? (p.budget_inr as number) - (s.campaigns.find(x => x.id === cid)?.budget_inr || 0) : 0), 0); return delta !== 0 ? <p className={cls('text-[12px] mt-3', delta > 0 ? 'text-watch-700' : 'text-ink-600')}>Total budget {delta > 0 ? 'rises' : 'falls'} by {inr(Math.abs(delta))}.</p> : null })()}
    </Modal>
    {edit === 'new' && <CampaignWizard onClose={() => { setEdit(null); if (routeQuery().get('new')) history.replaceState(null, '', '#/campaigns') }} />}
    {dup && <CampaignWizard template={dup} onClose={() => setDup(null)} />}
    {edit && edit !== 'new' && <CampaignForm initial={edit} onClose={() => setEdit(null)} />}
    <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} title={`Delete ${del?.name}?`}
      body={<>This removes {del?.name} and its {s.facts.filter(f => f.campaign_id === del?.id).length} days of results. Linked tasks stay but lose their campaign link. To get it back, use <strong>Reset demo</strong> in Data &amp; settings.</>} />
  </>
}

/** Guided 3-step campaign creation that suggests targets from 2025 rates for the channel. */
function CampaignWizard({ template, onClose }: { template?: Campaign; onClose: () => void }) {
  const s = useStore(); const { persona } = useSession()
  const [step, setStep] = useState(0)
  const [f, setF] = useState({ name: template ? `${template.name} (copy)` : '', channel: template?.channel || 'referrals', owner_id: template?.owner_id || persona?.ownerId || 'T00', segment: template?.segment || '', objective: template?.objective || '', budget: String(template?.budget_inr ?? 20000), target_regs: template?.target_regs ? String(template.target_regs) : '', target_attendees: template?.target_attendees ? String(template.target_attendees) : '', show: template?.expected_show_rate ? String(Math.round(template.expected_show_rate * 100)) : '', start: s.asOf, end: s.edition?.event_end || '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const bench = useMemo(() => { const cf = s.editions.find(e => e.id === 'CF25'); if (!cf) return null; const b = snapshot({ edition: cf, campaigns: s.campaigns, facts: s.facts, targets: s.targets, asOf: '2025-04-20' }); const map: Record<string, CampaignMetrics> = {}; for (const m of b.campaigns) map[m.campaign.channel] = m; return map }, [s.editions, s.campaigns, s.facts, s.targets])
  const b = bench?.[f.channel === 'paid_social' ? 'paid_social' : f.channel]
  const budget = Number(f.budget) || 0
  const sugAtt = b?.costPerProjectedAttendee ? Math.round(budget / b.costPerProjectedAttendee) : null
  const sugShow = b?.showRate ?? null
  const sugRegs = sugAtt && sugShow ? Math.round(sugAtt / sugShow) : null
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  function next() {
    if (step === 0) { if (!f.name.trim()) return setErr('Give the campaign a name.'); if (s.campaigns.some(c => c.edition_id === s.editionId && c.name.toLowerCase() === f.name.trim().toLowerCase())) return setErr('Another campaign already uses this name.') }
    if (step === 1) { if (!/^\d+$/.test(f.budget)) return setErr('Budget must be a whole number of rupees.'); if (f.end && f.start && f.end < f.start) return setErr('End date must be after the start date.') }
    setErr(''); setStep(step + 1)
  }
  async function create() {
    setBusy(true)
    const regs = f.target_regs ? Number(f.target_regs) : sugRegs, att = f.target_attendees ? Number(f.target_attendees) : sugAtt, show = f.show ? Number(f.show) / 100 : sugShow
    try { await mutate(supabase.from('campaigns').insert({ id: 'U' + Date.now().toString(36).toUpperCase(), edition_id: s.editionId, origin: 'user', name: f.name.trim(), channel: f.channel, owner_id: f.owner_id, segment: f.segment || null, objective: f.objective || null, status: 'planned', budget_inr: budget, target_regs: regs, target_attendees: att, target_people: regs && b?.regRate ? Math.round(regs / b.regRate) : null, expected_show_rate: show ? Math.round(show * 1000) / 1000 : null, start_date: f.start, end_date: f.end, notes: template ? `Duplicated from ${template.name}.` : '' }).select())
      await s.reload(['campaigns', 'activity']); s.toast('success', `Created ${f.name.trim()} as planned. Switch it on in the table when it goes live.`); onClose() }
    catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  const labels = ['Basics', 'Budget and targets', 'Review']
  return <Modal open onClose={onClose} title={template ? `Duplicate ${template.name}` : 'New campaign'} wide footer={<>{step > 0 && <Button onClick={() => setStep(step - 1)}>Back</Button>}<Button onClick={onClose}>Cancel</Button>{step < 2 ? <Button variant="primary" onClick={next}>Next</Button> : <Button variant="primary" onClick={create} loading={busy}>Create campaign</Button>}</>}>
    <ol className="flex gap-2 mb-4">{labels.map((l, i) => <li key={l} className={cls('flex-1 text-[11px] font-medium pb-1.5 border-b-2', i <= step ? 'border-brand-700 text-brand-800' : 'border-line text-ink-400')}>{i + 1}. {l}</li>)}</ol>
    {step === 0 && <div className="grid grid-cols-2 gap-3">
      <Field label="Name" className="col-span-2"><Input value={f.name} onChange={set('name')} placeholder="e.g. Hostel night activations" autoFocus /></Field>
      <Field label="Channel"><Select value={f.channel} onChange={set('channel')}>{Object.entries(CHANNEL_LABEL).filter(([k]) => k !== 'walk_in').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <Field label="Owner"><Select value={f.owner_id} onChange={set('owner_id')}>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
      <Field label="Who it reaches" className="col-span-2"><Input value={f.segment} onChange={set('segment')} placeholder="e.g. First-years in hostels near Andheri" /></Field>
      <Field label="What success looks like" className="col-span-2"><Input value={f.objective} onChange={set('objective')} /></Field>
    </div>}
    {step === 1 && <div className="grid grid-cols-2 gap-3">
      <Field label="Budget (₹)"><Input inputMode="numeric" value={f.budget} onChange={set('budget')} autoFocus /></Field>
      <div className="rounded-md bg-brand-50 border border-brand-100 p-3 text-[12px] text-ink-700 row-span-2">{b ? <>In 2025, {channelLabel(b.campaign.channel).toLowerCase()} cost <b>{inr(b.costPerProjectedAttendee)}</b> per attendee with a <b>{pct(b.showRate)}</b> show rate. At {inr(budget)} that suggests about <b>{num(sugAtt)}</b> attendees from <b>{num(sugRegs)}</b> sign-ups.</> : 'No 2025 campaign used this channel, so set targets by hand.'}</div>
      <Field label="Target sign-ups" hint={sugRegs ? `Suggested ${num(sugRegs)}` : 'Used for pace vs plan'}><Input inputMode="numeric" value={f.target_regs} onChange={set('target_regs')} placeholder={sugRegs ? String(sugRegs) : ''} /></Field>
      <Field label="Target attendees" hint={sugAtt ? `Suggested ${num(sugAtt)}` : undefined}><Input inputMode="numeric" value={f.target_attendees} onChange={set('target_attendees')} placeholder={sugAtt ? String(sugAtt) : ''} /></Field>
      <Field label="Planned show rate (%)" hint={sugShow ? `2025: ${pct(sugShow)}` : 'Default 70%'}><Input inputMode="decimal" value={f.show} onChange={set('show')} placeholder={sugShow ? String(Math.round(sugShow * 100)) : '70'} /></Field>
      <Field label="Start"><Input type="date" value={f.start} onChange={set('start')} /></Field>
      <Field label="End"><Input type="date" value={f.end} onChange={set('end')} /></Field>
    </div>}
    {step === 2 && <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
      {[['Name', f.name], ['Channel', channelLabel(f.channel)], ['Owner', s.ownerName(f.owner_id)], ['Budget', inr(budget)], ['Target sign-ups', num(f.target_regs ? Number(f.target_regs) : sugRegs)], ['Target attendees', num(f.target_attendees ? Number(f.target_attendees) : sugAtt)], ['Dates', `${dateLong(f.start)} – ${dateLong(f.end)}`], ['Starts as', 'Planned (switch it on when live)']].map(([k, v]) => <div key={k}><dt className="text-[11px] text-ink-500">{k}</dt><dd className="font-medium">{v}</dd></div>)}
    </dl>}
    {err && <p className="text-xs text-bad-700 mt-3">{err}</p>}
  </Modal>
}

function RulesTab() {
  const s = useStore(); const snap = useSnap(); const { persona, can } = useSession()
  const [form, setForm] = useState(false)
  const [openRules, setOpenRules] = useState<Set<string>>(new Set())
  const rules = s.rules.filter(r => r.edition_id === s.editionId)
  const hits = snap ? evaluateRules(rules, snap) : []
  const fmtV = (r: Rule, v: number) => r.metric === 'cost_per_projected_attendee' ? inr(v) : pct(v, 1)
  const metricLabel: Record<Rule['metric'], string> = { cost_per_projected_attendee: 'cost per expected attendee', pace_vs_plan: 'pace vs plan', confirmation_rate_7d: '7-day confirmation', opt_out_rate: 'opt-out rate' }
  async function toggle(r: Rule, on: boolean) { try { await mutate(supabase.from('rules').update({ enabled: on }).eq('id', r.id).select()); await s.reload(['rules']); s.toast('success', `${on ? 'Turned on' : 'Turned off'}: ${r.name}`) } catch (e: any) { s.toast('error', e.message) } }
  async function apply(r: Rule, cid: string, v: number) {
    const c = s.campaigns.find(x => x.id === cid)!
    try { await mutate(supabase.from('campaigns').update({ status: 'paused' }).eq('id', cid).select()); await mutate(supabase.from('rule_log').insert({ rule_id: r.id, edition_id: s.editionId, campaign_id: cid, as_of: s.asOf, value: v, action: 'paused', actor: persona?.name || 'user' }).select()); await s.reload(['campaigns', 'ruleLog', 'activity'])
      s.toast('success', `Paused ${c.name} (rule ${r.id}).`, { label: 'Undo', run: async () => { await mutate(supabase.from('campaigns').update({ status: 'active' }).eq('id', cid).select()); await s.reload(['campaigns']) } }) } catch (e: any) { s.toast('error', e.message) }
  }
  return <>
    <div className="flex items-center gap-2 mb-3"><p className="text-[13px] text-ink-600 flex-1">Rules check every campaign each time the data changes. A pause rule asks before it pauses anything, so a person always confirms.</p>{can.decide && <Button variant="primary" onClick={() => setForm(true)}><Plus className="size-3.5" />New rule</Button>}</div>
    <div className="grid gap-3">{rules.map(r => { const h = hits.filter(x => x.rule.id === r.id)
      return <Card key={r.id}><div className="flex items-start gap-3 pt-3">
        <Toggle label={`Rule ${r.id} on or off`} checked={r.enabled} disabled={!can.decide} onChange={on => toggle(r, on)} />
        <div className="flex-1 min-w-0"><div className="text-[13px] font-semibold text-ink-900">{r.id} · {r.name}</div>
          <div className="text-[12px] text-ink-500">If {metricLabel[r.metric]} is {r.op === '>' ? 'above' : 'below'} {fmtV(r, r.threshold)}{r.min_spend ? ` after ${inr(r.min_spend)} spend` : ''} on {r.campaign_id ? s.campaigns.find(c => c.id === r.campaign_id)?.name : 'any active campaign'} → {r.action === 'pause' ? 'propose pausing it' : 'flag it'}</div>
          {r.enabled && <div className="mt-2">{h.length === 0 ? <span className="text-[12px] text-good-700">✓ Nothing triggers this rule today</span> : <>{h.length >= 4 && <p className="text-[12px] text-watch-700 mb-1">Fires on {h.length} campaigns at once, so the cause is probably shared (for example the confirmation message), not any one campaign.</p>}<ul className="space-y-1">{(h.length >= 4 && !openRules.has(r.id) ? h.slice(0, 3) : h).map(x => <li key={x.campaignId} className="flex items-center gap-2 text-[12px]"><Zap className="size-3.5 text-bad-600" /><span className="flex-1"><b>{x.campaignName}</b> is at {fmtV(r, x.value)}</span>{r.action === 'pause' && can.decide && s.campaigns.find(c => c.id === x.campaignId)?.status === 'active' && <Button size="sm" variant="danger" onClick={() => apply(r, x.campaignId, x.value)}>Pause now</Button>}</li>)}</ul>{h.length >= 4 && <button className="text-[12px] text-brand-700 hover:underline mt-1" onClick={() => setOpenRules(o => { const n = new Set(o); n.has(r.id) ? n.delete(r.id) : n.add(r.id); return n })}>{openRules.has(r.id) ? 'Show fewer' : `Show all ${h.length}`}</button>}</>}</div>}
        </div></div></Card> })}</div>
    <Card className="mt-4" title="Rule log" subtitle="Every action a rule led to">{s.ruleLog.filter(l => l.edition_id === s.editionId).length === 0 ? <p className="text-[13px] text-ink-500">No rule actions yet.</p> :
      <ul className="text-[12px] space-y-1">{s.ruleLog.filter(l => l.edition_id === s.editionId).map(l => <li key={l.id}><span className="text-ink-500 tnum">{new Date(l.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span> · Rule {l.rule_id} {l.action} {s.campaigns.find(c => c.id === l.campaign_id)?.name} (data as of {date(l.as_of)}) · by {l.actor}</li>)}</ul>}</Card>
    {form && <RuleForm onClose={() => setForm(false)} />}
  </>
}
function RuleForm({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ campaign_id: '', metric: 'cost_per_projected_attendee', op: '>', threshold: '200', min_spend: '10000', action: 'alert' })
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  const pctMetric = f.metric !== 'cost_per_projected_attendee'
  async function save() {
    const t = Number(f.threshold); if (!isFinite(t) || t < 0) return setErr('Threshold must be a number.')
    const id = 'R' + (Math.max(0, ...s.rules.map(r => Number(r.id.slice(1)) || 0)) + 1)
    const camp = s.campaigns.find(c => c.id === f.campaign_id)?.name || 'any campaign'
    const name = `${f.action === 'pause' ? 'Pause' : 'Flag'} ${camp} if ${f.metric.replace(/_/g, ' ')} ${f.op === '>' ? 'above' : 'below'} ${pctMetric ? f.threshold + '%' : '₹' + f.threshold}`
    try { await mutate(supabase.from('rules').insert({ id, edition_id: s.editionId, name, campaign_id: f.campaign_id || null, metric: f.metric, op: f.op, threshold: pctMetric ? t / 100 : t, min_spend: Number(f.min_spend) || 0, action: f.action, enabled: true, origin: 'user' }).select()); await s.reload(['rules']); s.toast('success', `Rule ${id} created.`); onClose() } catch (e: any) { setErr(e.message) }
  }
  return <Modal open onClose={onClose} title="New automated rule" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Create rule</Button></>}>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Campaign" className="col-span-2"><Select value={f.campaign_id} onChange={set('campaign_id')}><option value="">Any active campaign</option>{s.campaigns.filter(c => c.edition_id === s.editionId && !c.is_system).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      <Field label="Metric"><Select value={f.metric} onChange={set('metric')}><option value="cost_per_projected_attendee">Cost per expected attendee (₹)</option><option value="pace_vs_plan">Pace vs plan (%)</option><option value="confirmation_rate_7d">7-day confirmation (%)</option><option value="opt_out_rate">Opt-out rate (%)</option></Select></Field>
      <Field label="Condition"><Select value={f.op} onChange={set('op')}><option value=">">is above</option><option value="<">is below</option></Select></Field>
      <Field label={pctMetric ? 'Threshold (%)' : 'Threshold (₹)'}><Input inputMode="decimal" value={f.threshold} onChange={set('threshold')} /></Field>
      <Field label="Only after spend of (₹)"><Input inputMode="numeric" value={f.min_spend} onChange={set('min_spend')} /></Field>
      <Field label="Then" className="col-span-2"><Select value={f.action} onChange={set('action')}><option value="alert">Flag it in the inbox</option><option value="pause">Propose pausing it (a person confirms)</option></Select></Field>
    </div>{err && <p className="text-xs text-bad-700 mt-3">{err}</p>}
  </Modal>
}

function CompareTab() {
  const s = useStore(); const snap = useSnap()
  const all = (snap?.campaigns || []).filter(m => !m.campaign.is_system)
  const [ids, setIds] = useState<string[]>(() => (routeQuery().get('ids') || '').split(',').filter(Boolean).slice(0, 3).concat(all.slice(0, 2).map(m => m.campaign.id)).filter((v, i, a) => a.indexOf(v) === i).slice(0, Math.max(2, (routeQuery().get('ids') || '').split(',').filter(Boolean).length)))
  const pick = ids.map(id => all.find(m => m.campaign.id === id)).filter(Boolean) as CampaignMetrics[]
  const metrics = ['spend', 'regs', 'pace', 'proj', 'cpr', 'cpa', 'regRate', 'form', 'conf', 'optout']
  const better = (k: string, a: number | null, b: number | null) => a !== null && b !== null && (['cpa', 'cpr', 'optout', 'spend'].includes(k) ? a < b : a > b)
  return <Card title="Compare campaigns side by side" subtitle="Green marks the better value in each row.">
    <div className="flex flex-wrap gap-2 mb-3">{[0, 1, 2].map(i => <Select key={i} value={ids[i] || ''} onChange={e => setIds(x => { const n = [...x]; n[i] = e.target.value; return n.filter(Boolean) })} className="w-56" aria-label={`Campaign ${i + 1}`}><option value="">{i === 2 ? 'Add a third (optional)' : 'Choose a campaign'}</option>{all.map(m => <option key={m.campaign.id} value={m.campaign.id}>{m.campaign.name}</option>)}</Select>)}</div>
    {pick.length < 2 ? <Empty title="Pick two or three campaigns" /> : <table className="w-full"><thead><tr><Th>Metric</Th>{pick.map(m => <Th key={m.campaign.id} className="text-right">{m.campaign.name}</Th>)}</tr></thead>
      <tbody>{metrics.map(k => { const c = COLS[k]; const vals = pick.map(m => c.v(m)); const best = vals.reduce<number | null>((b, v, i) => b === null || better(k, v, vals[b]) ? (v === null ? b : i) : b, null)
        return <tr key={k}><Td className="text-ink-600">{c.label}{c.tip && <span className="ml-1 inline-block align-middle"><Tip text={c.tip} /></span>}</Td>{pick.map((m, i) => <Td key={m.campaign.id} className={cls('text-right tnum', best === i && 'text-good-700 font-semibold')}>{c.f(m)}</Td>)}</tr> })}
        <tr><Td className="text-ink-600">Health</Td>{pick.map(m => <Td key={m.campaign.id} className="text-right"><HealthBadge m={m} /></Td>)}</tr></tbody></table>}
    {pick.length >= 2 && s.isLive && <Button className="mt-3" size="sm" onClick={() => go('analyst?q=' + encodeURIComponent(`Compare ${pick.map(m => m.campaign.name).join(' and ')}: which should get more budget and why?`))}><Sparkles className="size-3.5" />Ask which deserves more budget</Button>}
  </Card>
}

function CampaignDetail({ id }: { id: string }) {
  const s = useStore()
  const snap = useSnap(); const { can } = useSession()
  const [tab, setTab] = useState<string>(() => routeQuery().get('tab') || 'summary')
  const [edit, setEdit] = useState(false)
  const [log, setLog] = useState(false)
  const [newTask, setNewTask] = useState(false)
  const [notes, setNotes] = useState<string | null>(null)
  const m = snap?.campaigns.find(x => x.campaign.id === id)
  const c = s.campaigns.find(x => x.id === id)
  const weekly = useMemo(() => c && s.edition ? series(s.facts, s.edition, new Set([id]), s.asOf, 'week') : [], [c, s.facts, s.edition, s.asOf, id])
  if (!c) return <Card><Empty title="Campaign not found" body="It may have been deleted, or it belongs to the other edition." action={<Button onClick={() => go('campaigns')}>Back to campaigns</Button>} /></Card>
  if (c.edition_id !== s.editionId) return <Card><Empty title={`${c.name} belongs to the other edition`} action={<Button onClick={() => s.setEditionId(c.edition_id)}>Switch edition</Button>} /></Card>
  const tasks = s.tasks.filter(t => t.campaign_id === id)
  const exps = s.experiments.filter(e => e.campaign_id === id)
  const hist = s.activity.filter(a => a.entity === 'campaigns' && a.entity_id === id).slice(0, 12)
  const notesOnDates = s.annotations.filter(a => a.edition_id === s.editionId && (a.campaign_id === id || !a.campaign_id))
  const days = s.facts.filter(f => f.campaign_id === id && f.day <= s.asOf).sort((a, b) => b.day.localeCompare(a.day))
  const editable = can.editCampaign(c)
  const amb = c.channel === 'ambassadors'
  async function saveNotes() {
    try { await mutate(supabase.from('campaigns').update({ notes }).eq('id', id).select()); await s.reload(['campaigns', 'activity']); s.toast('success', 'Notes saved.'); setNotes(null) } catch (e: any) { s.toast('error', e.message) }
  }
  const kpi = (label: string, value: string, sub?: string, tip?: string) => <div className="bg-white border border-line rounded-lg px-4 py-3"><div className="text-xs text-ink-500 inline-flex items-center gap-1">{label}{tip && <Tip text={tip} />}</div><div className="text-lg font-semibold tnum mt-0.5">{value}</div>{sub && <div className="text-[11px] text-ink-500 tnum">{sub}</div>}</div>
  return (
    <>
      <Breadcrumbs items={[{ label: 'Campaigns', href: '#/campaigns' }, { label: c.name }]} />
      <PageHeader title={c.name} description={<span className="inline-flex flex-wrap items-center gap-2">{channelLabel(c.channel)} · owner {s.ownerName(c.owner_id)} · {dateLong(c.start_date)} – {dateLong(c.end_date)} <Badge tone={statusTone(c.status) as any}>{c.status}</Badge>{c.bet_id && <Badge tone="brand">Bet {c.bet_id}</Badge>}{!editable && s.isLive && <span className="inline-flex items-center gap-1 text-[11px] text-ink-500"><Lock className="size-3" />view only</span>}</span>}
        actions={<><Button onClick={() => go('analyst?q=' + encodeURIComponent(`What is going on with ${c.name}, and what should we do this week?`))}><Sparkles className="size-3.5" />Ask about this</Button>
          {can.logResults(c) && <Button onClick={() => setLog(true)}><ClipboardPlus className="size-3.5" />Log results</Button>}{editable && <Button onClick={() => setEdit(true)}><Pencil className="size-3.5" />Edit</Button>}</>} />
      {m && <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6 mb-4">
        {kpi('Spent', inr(m.totals.spend_inr), c.budget_inr ? `${pct(m.budgetUsed)} of ${inr(c.budget_inr)}` : 'no budget in source', DEF.budgetUsed)}
        {kpi('People reached', num(m.totals.new_people), c.target_people ? `target ${num(c.target_people)}` : undefined)}
        {kpi('Sign-ups', num(m.totals.new_regs), m.paceVsPlan !== null ? `${pct(m.paceVsPlan)} of plan to date` : `${pct(m.regRate)} of people reached`, DEF.pace)}
        {c.channel === 'lifecycle' ? kpi('Confirmed, last 7 days (all campaigns)', pct(snap?.confirmation7d), `7 days before ${pct(snap?.confirmationPrev7d)} · normal 95.8%`, DEF.confirmation7d) : kpi('Confirmed, last 7 days', pct(m.confirmation7d), `to date ${pct(m.confirmationRate)}`, DEF.confirmation7d)}
        {kpi(snap?.phase === 'post-event' ? 'Attended' : 'Expected attendees', num(m.projectedAttendees), c.target_attendees ? `target ${num(c.target_attendees)}` : undefined, DEF.projected)}
        {kpi('Cost / attendee', inr(m.costPerProjectedAttendee), `cost / sign-up ${inr(m.costPerReg)}`, DEF.cpa)}
      </div>}
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'summary', label: 'Summary' }, { value: 'results', label: 'Daily results', count: days.length }, { value: 'tasks', label: 'Tasks', count: tasks.length }, { value: 'experiments', label: 'Experiments', count: exps.length }, ...(amb ? [{ value: 'ambassadors', label: 'Ambassadors', count: s.ambassadors.filter(a => a.campaign_id === id).length }] : []), { value: 'notes', label: 'Notes and history' }]} />
      {tab === 'summary' && <div className="grid gap-4 grid-cols-1 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Sign-ups and spend by week">
          {weekly.length === 0 ? <Empty title="No results logged yet" body={can.logResults(c) ? 'Use “Log results” to add a day.' : ''} /> :
            <div className="h-64"><ResponsiveContainer><ComposedChart data={weekly} margin={{ top: 8, right: 0, left: -8 }}>
              <CartesianGrid stroke="#efeff1" vertical={false} /><XAxis dataKey="key" tickFormatter={d => date(d)} tickLine={false} />
              <YAxis yAxisId="l" tickLine={false} axisLine={false} width={40} /><YAxis yAxisId="r" orientation="right" tickLine={false} axisLine={false} tickFormatter={v => inr(v, { compact: true })} width={52} />
              <Tooltip content={<ChartTip fmt={(v: number, k: string) => k === 'spend_inr' ? inr(v) : num(v)} />} cursor={{ fill: '#f7f7f8' }} /><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="l" dataKey="new_regs" name="Sign-ups" fill="#3a37b5" barSize={14} radius={[2, 2, 0, 0]} />
              <Line yAxisId="r" dataKey="spend_inr" name="Spend" stroke="#d97706" strokeWidth={1.75} dot={false} />
              {notesOnDates.map(n => <ReferenceLine yAxisId="l" key={n.id} x={weekly.find(w => w.key <= n.day && addDays(w.key, 6) >= n.day)?.key} stroke="#d97706" strokeDasharray="2 2" />)}
            </ComposedChart></ResponsiveContainer></div>}
        </Card>
        <Card title="About this campaign">
          <dl className="text-[13px] space-y-2.5">
            <div><dt className="text-xs text-ink-500">Objective</dt><dd>{c.objective || '—'}</dd></div>
            <div><dt className="text-xs text-ink-500">Who it reaches</dt><dd>{c.segment || '—'}</dd></div>
            <div><dt className="text-xs text-ink-500">Planned show rate</dt><dd className="tnum">{c.expected_show_rate !== null ? pct(c.expected_show_rate, 1) : 'Default 70% (assumption)'}</dd></div>
            {m && <div><dt className="text-xs text-ink-500">Health</dt><dd className="flex items-center gap-2"><HealthBadge m={m} /><span className="text-xs text-ink-500">{m.healthReason}</span></dd></div>}
          </dl>
        </Card>
        {amb && m && <div className="xl:col-span-3"><AmbassadorPayoutCard projectedAttendees={m.projectedAttendees} /></div>}
      </div>}
      {tab === 'results' && <Card pad={false} title="Daily results" action={can.logResults(c) && <Button size="sm" onClick={() => setLog(true)}><ClipboardPlus className="size-3" />Log a day</Button>}>
        {days.length === 0 ? <Empty title="No results yet" /> : <div className="overflow-auto max-h-[60vh]"><table className="w-full"><thead className="sticky top-0"><tr><Th>Day</Th><Th className="text-right">Spend</Th><Th className="text-right">Impressions</Th><Th className="text-right">Clicks</Th><Th className="text-right">People</Th><Th className="text-right">Sign-ups</Th><Th className="text-right">Confirmed</Th><Th className="text-right">Opt-outs</Th><Th>Source</Th></tr></thead>
          <tbody>{days.slice(0, 120).map(d => <tr key={d.day + d.origin}><Td className="tnum">{date(d.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Td><Td className="text-right tnum">{inr(d.spend_inr)}</Td><Td className="text-right tnum">{num(d.impressions)}</Td><Td className="text-right tnum">{num(d.clicks)}</Td><Td className="text-right tnum">{num(d.new_people)}</Td><Td className="text-right tnum">{num(d.new_regs)}</Td><Td className="text-right tnum">{num(d.confirmed_d + d.cancelled_d)}</Td><Td className="text-right tnum">{num(d.opt_outs)}</Td><Td><OriginBadge origin={d.origin} /></Td></tr>)}</tbody></table></div>}
      </Card>}
      {tab === 'tasks' && <Card title={`Tasks (${tasks.length})`} action={can.createTask && <Button size="sm" onClick={() => setNewTask(true)}><Plus className="size-3" />Task</Button>}>
        {tasks.length === 0 ? <p className="text-[13px] text-ink-500">No linked tasks.</p> : <ul className="divide-y divide-line/70">{tasks.map(t => <li key={t.id} className="py-1.5 flex items-center gap-2 text-[13px]">
          <span className={cls('size-1.5 rounded-full', t.status === 'done' ? 'bg-good-600' : t.status === 'blocked' ? 'bg-bad-600' : 'bg-ink-300')} />
          <a href={`#/tasks?task=${t.id}`} className={cls('flex-1 truncate hover:text-brand-700', t.status === 'done' && 'line-through text-ink-400')}>{t.title}</a><span className="text-xs text-ink-500">{s.ownerName(t.owner_id)}</span><span className="text-xs text-ink-500 tnum">{date(t.due_date)}</span>{t.origin === 'ai' && <Badge tone="brand">AI</Badge>}</li>)}</ul>}
      </Card>}
      {tab === 'experiments' && <Card title="Experiments">{exps.length === 0 ? <p className="text-[13px] text-ink-500">No experiments on this campaign.</p> : exps.map(e => <a key={e.id} href="#/experiments" className="block text-[13px] py-1 text-brand-700 hover:underline">{e.id} · {e.name} <span className="text-ink-500">({e.status})</span></a>)}</Card>}
      {tab === 'ambassadors' && amb && <AmbassadorTable campaignId={id} conv={m && m.totals.new_regs > 0 ? m.attendeesBoughtToDate / m.totals.new_regs : 0.7} />}
      {tab === 'notes' && <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Notes" action={notes !== null ? <div className="flex gap-1"><Button size="sm" onClick={() => setNotes(null)}>Cancel</Button><Button size="sm" variant="primary" onClick={saveNotes}>Save</Button></div> : editable && <Button size="sm" variant="ghost" onClick={() => setNotes(c.notes || '')}>Edit notes</Button>}>
          {notes === null ? <p className="text-[13px] text-ink-700 whitespace-pre-wrap min-h-10">{c.notes || <span className="text-ink-400">No notes.</span>}</p> : <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={6} aria-label="Notes" />}
          {notesOnDates.length > 0 && <div className="mt-4 pt-3 border-t border-line"><div className="text-xs text-ink-500 mb-1.5">Dated notes on the charts</div><ul className="space-y-1">{notesOnDates.map(n => <li key={n.id} className="text-[12px]"><span className="tnum text-ink-500">{date(n.day)}</span> · {n.text} <span className="text-ink-400">({n.author.split(' ')[0]})</span></li>)}</ul></div>}
        </Card>
        <Card title="Change history">{hist.length === 0 ? <p className="text-[13px] text-ink-500">No edits yet.</p> : <ul className="space-y-2">{hist.map(h => <li key={h.id} className="text-xs"><span className="text-ink-500 tnum">{new Date(h.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span> · {h.action} {describeChange(h.detail)}</li>)}</ul>}</Card>
      </div>}
      {edit && <CampaignForm initial={c} onClose={() => setEdit(false)} />}
      {log && <LogResults campaign={c} onClose={() => setLog(false)} />}
      {newTask && <TaskForm initial={null} defaultCampaign={id} onClose={() => setNewTask(false)} />}
    </>
  )
}

function AmbassadorTable({ campaignId, conv }: { campaignId: string; conv: number }) {
  const s = useStore()
  const rows = s.ambassadors.filter(a => a.campaign_id === campaignId).sort((a, b) => b.regs_to_date - a.regs_to_date)
  const all = rows.map(a => { const exp = Math.round(a.regs_to_date * conv); const p = ambassadorPayout(exp); return { a, exp, p } })
  const [view, setView] = useState<'top' | 'nudge' | 'all'>('top')
  const nudge = all.filter(x => x.p.toNextSlab && x.p.toNextSlab <= 3)
  const data = view === 'all' ? all : view === 'nudge' ? nudge : all.slice(0, 10)
  return <Card pad={false} title={<span className="inline-flex items-center gap-1.5"><Trophy className="size-3.5" />Leaderboard · {rows.length} ambassadors</span>} subtitle={`Expected attendees = sign-ups × ${pct(conv)} (this campaign’s confirmation quality × planned show rate). Data simulated as of ${date(rows[0]?.as_of)}.`}
    action={<Button size="sm" onClick={() => downloadCsv('ambassador-slab-statement', all.map(({ a, exp, p }) => ({ ambassador: a.name, college: a.college, corridor: a.corridor, sign_ups: a.regs_to_date, expected_attendees: exp, current_rate_inr: p.currentRate, expected_pay_inr: p.payout, to_next_slab: p.toNextSlab ?? '' })))}><Download className="size-3" />Slab statement</Button>}>
    <div className="overflow-x-auto"><table className="w-full"><thead><tr><Th>#</Th><Th>Ambassador</Th><Th>College</Th><Th>Corridor</Th><Th className="text-right">Sign-ups</Th><Th className="text-right">Expected attendees</Th><Th className="text-right">Rate now</Th><Th className="text-right">Expected pay</Th><Th>Next slab</Th><Th>Link</Th></tr></thead>
      <tbody>{data.map(({ a, exp, p }, i) => <tr key={a.id}><Td className="text-ink-400 tnum">{i + 1}</Td><Td className="font-medium">{a.name}</Td><Td className="text-ink-600">{a.college}</Td><Td className="text-ink-600">{a.corridor}</Td><Td className="text-right tnum">{a.regs_to_date}</Td><Td className="text-right tnum">{exp}</Td><Td className="text-right tnum">₹{p.currentRate}</Td><Td className="text-right tnum">{inr(p.payout)}</Td>
        <Td className="text-[12px]">{p.toNextSlab ? <span className={p.toNextSlab <= 3 ? 'text-good-700 font-medium' : 'text-ink-500'}>{p.toNextSlab} more → ₹{p.nextRate}</span> : <span className="text-ink-500">top slab</span>}</Td>
        <Td><a href={`#/amb/${a.code}`} className="text-[12px] text-brand-700 hover:underline">Their page</a></Td></tr>)}</tbody></table></div>
    <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-t border-line"><Segmented value={view} onChange={v => setView(v as any)} options={[{ value: 'top', label: 'Top 10' }, { value: 'nudge', label: `Close to next slab · ${nudge.length}` }, { value: 'all', label: `All ${all.length}` }]} /><span className="text-[11px] text-ink-500">Green: within 3 attendees of the next slab, worth a nudge this week.</span></div>
  </Card>
}
export function CampaignForm({ initial, onClose }: { initial: Campaign | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState(() => ({
    name: initial?.name || '', channel: initial?.channel || 'referrals', segment: initial?.segment || '', objective: initial?.objective || '', owner_id: initial?.owner_id || 'T00',
    status: initial?.status || 'planned', budget_inr: initial?.budget_inr?.toString() || '', target_people: initial?.target_people?.toString() || '', target_regs: initial?.target_regs?.toString() || '',
    target_attendees: initial?.target_attendees?.toString() || '', expected_show_rate: initial?.expected_show_rate ? String(Math.round(initial.expected_show_rate * 1000) / 10) : '',
    start_date: initial?.start_date || s.edition?.campaign_start || '', end_date: initial?.end_date || s.edition?.event_end || '', notes: initial?.notes || '', bet_id: initial?.bet_id || ''
  }))
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  function validate() {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Name is required.'
    else if (s.campaigns.some(c => c.edition_id === s.editionId && c.name.trim().toLowerCase() === f.name.trim().toLowerCase() && c.id !== initial?.id)) e.name = 'Another campaign already uses this name.'
    for (const k of ['budget_inr', 'target_people', 'target_regs', 'target_attendees'] as const) if (f[k] !== '' && (!/^\d+$/.test(f[k]))) e[k] = 'Whole number, zero or more.'
    if (f.expected_show_rate !== '' && (isNaN(+f.expected_show_rate) || +f.expected_show_rate < 0 || +f.expected_show_rate > 100)) e.expected_show_rate = 'Percentage between 0 and 100.'
    if (f.start_date && f.end_date && f.end_date < f.start_date) e.end_date = 'End date must be on or after the start date.'
    if (f.target_regs && f.target_attendees && +f.target_attendees > +f.target_regs * 1.05) e.target_attendees = 'Target attendees cannot exceed registrations (beyond walk-ins).'
    setErr(e); return Object.keys(e).length === 0
  }
  async function save() {
    if (!validate()) return; setBusy(true)
    const n = (v: string) => v === '' ? null : Number(v)
    const row = { name: f.name.trim(), channel: f.channel, segment: f.segment || null, objective: f.objective || null, owner_id: f.owner_id || null, status: f.status, budget_inr: n(f.budget_inr) ?? 0,
      target_people: n(f.target_people), target_regs: n(f.target_regs), target_attendees: n(f.target_attendees), expected_show_rate: f.expected_show_rate === '' ? null : +f.expected_show_rate / 100,
      start_date: f.start_date || null, end_date: f.end_date || null, notes: f.notes, bet_id: f.bet_id || null }
    try {
      if (initial) await mutate(supabase.from('campaigns').update(row).eq('id', initial.id).select())
      else await mutate(supabase.from('campaigns').insert({ ...row, id: 'U' + Date.now().toString(36).toUpperCase(), edition_id: s.editionId, origin: 'user' }).select())
      await s.reload(['campaigns', 'activity']); s.toast('success', initial ? 'Campaign updated. Metrics recalculated.' : 'Campaign created.'); onClose()
    } catch (e: any) { s.toast('error', e.message) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={initial ? `Edit ${initial.name}` : 'New campaign'} wide footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>{initial ? 'Save changes' : 'Create campaign'}</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name" error={err.name} className="col-span-2"><Input value={f.name} onChange={set('name')} placeholder="e.g. Hostel night activations" /></Field>
        <Field label="Channel"><Select value={f.channel} onChange={set('channel')}>{Object.entries(CHANNEL_LABEL).filter(([k]) => k !== 'walk_in').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Owner"><Select value={f.owner_id} onChange={set('owner_id')}>{s.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
        <Field label="Target segment" className="col-span-2"><Input value={f.segment} onChange={set('segment')} placeholder="Who this reaches" /></Field>
        <Field label="Objective" className="col-span-2"><Input value={f.objective} onChange={set('objective')} placeholder="What success looks like" /></Field>
        <Field label="Status"><Select value={f.status} onChange={set('status')}>{STATUSES.map(x => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Budget (₹)" error={err.budget_inr}><Input inputMode="numeric" value={f.budget_inr} onChange={set('budget_inr')} placeholder="0" /></Field>
        <Field label="Target identified people" error={err.target_people}><Input inputMode="numeric" value={f.target_people} onChange={set('target_people')} /></Field>
        <Field label="Target registrations" error={err.target_regs} hint="Used for pace vs plan"><Input inputMode="numeric" value={f.target_regs} onChange={set('target_regs')} /></Field>
        <Field label="Target attendees" error={err.target_attendees}><Input inputMode="numeric" value={f.target_attendees} onChange={set('target_attendees')} /></Field>
        <Field label="Planned show rate (%)" error={err.expected_show_rate} hint="Attended ÷ registered. Default 70% if empty."><Input inputMode="decimal" value={f.expected_show_rate} onChange={set('expected_show_rate')} /></Field>
        <Field label="Start date"><Input type="date" value={f.start_date} onChange={set('start_date')} /></Field>
        <Field label="End date" error={err.end_date}><Input type="date" value={f.end_date} onChange={set('end_date')} /></Field>
        <Field label="Notes" className="col-span-2"><Textarea value={f.notes} onChange={set('notes')} /></Field>
      </div>
    </Modal>
  )
}

function describeChange(d: any) {
  if (!d?.before || !d?.after) return ''
  const keys = Object.keys(d.after).filter(k => !['updated_at'].includes(k) && JSON.stringify(d.before[k]) !== JSON.stringify(d.after[k]))
  return keys.map(k => `${k.replace(/_/g, ' ')}: ${d.before[k] ?? '—'} → ${d.after[k] ?? '—'}`).join('; ')
}

function LogResults({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ day: s.asOf, spend_inr: '', impressions: '', clicks: '', new_people: '', new_regs: '', confirmed: '', opt_outs: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }))
  async function save() {
    const vals = Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'day').map(([k, v]) => [k, v === '' ? 0 : Number(v)]))
    if (Object.values(vals).some(v => !Number.isInteger(v) || v < 0)) { setErr('Use whole numbers, zero or more.'); return }
    if (vals.new_regs > vals.new_people && vals.new_people > 0) { setErr('Registrations cannot exceed identified people for the same day.'); return }
    if (vals.confirmed > vals.new_regs + 50) { setErr('Confirmations look too high for the registrations logged.'); return }
    if (!f.day || f.day < (s.edition?.campaign_start || '') ) { setErr('Pick a date inside the campaign.'); return }
    setBusy(true)
    const row = { edition_id: s.editionId, campaign_id: campaign.id, day: f.day, origin: 'user', spend_inr: vals.spend_inr, impressions: vals.impressions, clicks: vals.clicks, new_people: vals.new_people, new_regs: vals.new_regs, confirmed_d: vals.confirmed, interested_d: vals.new_regs - vals.confirmed, opt_outs: vals.opt_outs, note: 'Logged in app' }
    try { await mutate(supabase.from('funnel_daily').upsert(row, { onConflict: 'campaign_id,day,origin' }).select()); await s.reload(['facts']); s.toast('success', 'Results logged. Dashboards recalculated.'); onClose() }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <Modal open onClose={onClose} title={`Log results · ${campaign.name}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} loading={busy}>Save results</Button></>}>
    <p className="text-xs text-ink-500 mb-3">Adds a user-entered row for one day (kept separate from simulated data; logging the same day again replaces your earlier entry).</p>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Date" className="col-span-2"><Input type="date" value={f.day} max={s.edition?.event_end} onChange={set('day')} /></Field>
      <Field label="Spend (₹)"><Input inputMode="numeric" value={f.spend_inr} onChange={set('spend_inr')} /></Field>
      <Field label="Impressions"><Input inputMode="numeric" value={f.impressions} onChange={set('impressions')} /></Field>
      <Field label="Clicks"><Input inputMode="numeric" value={f.clicks} onChange={set('clicks')} /></Field>
      <Field label="Identified people"><Input inputMode="numeric" value={f.new_people} onChange={set('new_people')} /></Field>
      <Field label="Registrations"><Input inputMode="numeric" value={f.new_regs} onChange={set('new_regs')} /></Field>
      <Field label="Of which confirmed"><Input inputMode="numeric" value={f.confirmed} onChange={set('confirmed')} /></Field>
      <Field label="Opt-outs"><Input inputMode="numeric" value={f.opt_outs} onChange={set('opt_outs')} /></Field>
    </div>
    {err && <p className="text-xs text-bad-700 mt-3">{err}</p>}
  </Modal>
}

/** Budget shown as ₹50,000; becomes a plain number box while you type. */
function BudgetCell({ name, value, onChange }: { name: string; value: number; onChange: (v: number) => void }) {
  const [focus, setFocus] = useState(false)
  return <input inputMode="numeric" aria-label={`Budget of ${name}`} value={focus ? String(value) : inr(value)} onFocus={e => { setFocus(true); setTimeout(() => e.target.select(), 0) }} onBlur={() => setFocus(false)}
    onChange={e => { const t = e.target.value.replace(/[,\s₹]/g, ''); if (/^\d*$/.test(t)) onChange(t === '' ? 0 : Number(t)) }}
    title="Click to change. Changes wait in “Review and publish”." className="w-24 h-7 rounded border border-transparent hover:border-line focus:border-brand-600 px-1.5 text-right text-[13px] tnum bg-transparent" />
}
