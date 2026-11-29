import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import type { Campaign, Edition, Experiment, Fact, FormEvent, Target, Task } from './metrics'

export type Owner = { id: string; name: string; role: string }
export type ActivityRow = { id: number; at: string; edition_id: string; entity: string; entity_id: string; action: string; detail: any; actor: string }
type Data = {
  editions: Edition[]; owners: Owner[]; campaigns: Campaign[]; facts: Fact[]; targets: Target[]; tasks: Task[]; experiments: Experiment[]; activity: ActivityRow[]; formEvents: FormEvent[]
}
type Toast = { id: number; kind: 'success' | 'error' | 'info'; text: string }
type Ctx = Data & {
  loading: boolean; error: string | null; editionId: string; setEditionId: (id: string) => void; asOf: string; setAsOf: (d: string) => void;
  edition: Edition | undefined; reload: (what?: (keyof Data)[]) => Promise<void>; toast: (kind: Toast['kind'], text: string) => void; toasts: Toast[];
  ownerName: (id: string | null) => string; isLive: boolean;
}
const C = createContext<Ctx | null>(null)
export const useStore = () => { const c = useContext(C); if (!c) throw new Error('store missing'); return c }

async function all<T>(table: string, select = '*', order?: string): Promise<T[]> {
  // PostgREST caps responses at 1,000 rows: page through.
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select(select).range(from, from + 999)
    if (order) q = q.order(order)
    const { data, error } = await q
    if (error) throw new Error(`${table}: ${error.message}`)
    out.push(...(data as T[]))
    if (!data || data.length < 1000) break
  }
  return out
}

const LOADERS: Record<keyof Data, () => Promise<any[]>> = {
  editions: () => all('editions'), owners: () => all('owners', '*', 'id'),
  campaigns: () => all('campaigns', '*', 'id'), facts: () => all('funnel_daily', '*', 'id'), targets: () => all('targets', '*', 'id'),
  tasks: () => all('tasks', '*', 'created_at'), experiments: () => all('experiments', '*', 'id'),
  formEvents: () => all('form_events', 'session_id,variant,step,method,at,origin,edition_id', 'id'),
  activity: async () => { const { data, error } = await supabase.from('activity_log').select('*').order('at', { ascending: false }).limit(200); if (error) throw error; return data || [] },
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>({ editions: [], owners: [], campaigns: [], facts: [], targets: [], tasks: [], experiments: [], activity: [], formEvents: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editionId, setEditionIdRaw] = useState(() => { try { return localStorage.getItem('edition') || 'MUM27' } catch { return 'MUM27' } })
  const [asOfByEdition, setAsOfByEdition] = useState<Record<string, string>>({})
  const [toasts, setToasts] = useState<Toast[]>([])

  const reload = useCallback(async (what?: (keyof Data)[]) => {
    const keys = what || (Object.keys(LOADERS) as (keyof Data)[])
    try {
      const res = await Promise.all(keys.map(k => LOADERS[k]()))
      setData(d => { const n = { ...d }; keys.forEach((k, i) => { (n as any)[k] = k === 'facts' ? res[i].map(normFact) : res[i] }); return n })
      setError(null)
    } catch (e: any) { setError(e.message || String(e)) } finally { setLoading(false) }
  }, [])
  useEffect(() => { reload() }, [reload])

  const toast = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random()
    setToasts(t => [...t, { id, kind, text }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200)
  }, [])

  const edition = data.editions.find(e => e.id === editionId)
  const defaultAsOf = (e?: Edition) => !e ? '' : e.kind === 'live' ? (e.demo_today || e.campaign_start) : '2025-04-20'
  const asOf = asOfByEdition[editionId] || defaultAsOf(edition)
  const setAsOf = (d: string) => setAsOfByEdition(m => ({ ...m, [editionId]: d }))
  const setEditionId = (id: string) => { setEditionIdRaw(id); try { localStorage.setItem('edition', id) } catch { /* storage unavailable */ } }
  const ownerName = (id: string | null) => data.owners.find(o => o.id === id)?.name || 'Unassigned'

  const value = useMemo<Ctx>(() => ({ ...data, loading, error, editionId, setEditionId, asOf, setAsOf, edition, reload, toast, toasts, ownerName, isLive: edition?.kind === 'live' }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, loading, error, editionId, asOf, edition, toasts])
  return <C.Provider value={value}>{children}</C.Provider>
}

function normFact(r: any): Fact { return { ...r, day: String(r.day).slice(0, 10) } }

/** Mutations: validation happens in the form and again in Postgres (check constraints, RLS, triggers). */
export async function mutate<T>(p: PromiseLike<{ data: T | null; error: any }>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(friendlyError(error.message || String(error)))
  return data as T
}
export function friendlyError(m: string) {
  if (/read-only/i.test(m)) return 'Historical CampusFest 2025 records are read-only.'
  if (/row-level security/i.test(m)) return 'This record is read-only (only the Mumbai 2027 edition can be edited).'
  if (/duplicate key.*name/i.test(m)) return 'A campaign with this name already exists in this edition.'
  if (/dates_ok/.test(m)) return 'End date must be on or after the start date.'
  if (/check constraint/i.test(m)) return 'A value is out of range (numbers must be zero or more; show rate between 0 and 1).'
  return m
}
