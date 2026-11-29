import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Campaign, Task } from './metrics'
import { useStore } from './store'

/**
 * Demo sign-in. Each persona gets its own start page, menu and permissions. This is a UI-level role model for the demo:
 * the database still only distinguishes the editable Mumbai 2027 edition from the read-only 2025 edition.
 */
export type Role = 'head' | 'coordinator' | 'finance' | 'ops' | 'viewer'
export type Persona = { id: string; name: string; short: string; role: Role; title: string; ownerId: string | null; home: string; blurb: string; jobs: string[]; initials: string; color: string }

export const PERSONAS: Persona[] = [
  { id: 'head', name: 'Mrunal Pachpande', short: 'Mrunal', role: 'head', title: 'Marketing head', ownerId: 'T00', home: 'home', initials: 'MP', color: '#3a37b5',
    blurb: 'Owns the 2,650 goal and the ₹3.0L budget.', jobs: ['See if we are on track', 'Make the decisions waiting', 'Brief leadership'] },
  { id: 'meera', name: 'Meera Iyer', short: 'Meera', role: 'coordinator', title: 'Partnerships coordinator', ownerId: 'T03', home: 'mywork', initials: 'MI', color: '#0e7490',
    blurb: 'Runs the College Partner Network.', jobs: ['Log yesterday’s results', 'Sign college councils', 'Update my tasks'] },
  { id: 'arjun', name: 'Arjun Verma', short: 'Arjun', role: 'coordinator', title: 'Performance marketing', ownerId: 'T04', home: 'mywork', initials: 'AV', color: '#b45309',
    blurb: 'Runs paid retargeting, organic search and the sign-up form test.', jobs: ['Keep paid under ₹220 per attendee', 'Log spend daily', 'Ship the short form'] },
  { id: 'nisha', name: 'Nisha Rao', short: 'Nisha', role: 'coordinator', title: 'Community and ambassadors', ownerId: 'T05', home: 'mywork', initials: 'NR', color: '#7c3aed',
    blurb: 'Runs campus ambassadors and community groups.', jobs: ['Onboard ambassadors', 'Track slabs and payouts', 'Log community results'] },
  { id: 'dev', name: 'Dev Malhotra', short: 'Dev', role: 'coordinator', title: 'Referrals and lifecycle', ownerId: 'T06', home: 'mywork', initials: 'DM', color: '#047857',
    blurb: 'Runs squad referrals and the confirmation messages.', jobs: ['Fix the confirmation flow', 'Grow referrals', 'Answer my alerts'] },
  { id: 'finance', name: 'Kavya Shah', short: 'Kavya', role: 'finance', title: 'Finance approver', ownerId: null, home: 'budget', initials: 'KS', color: '#be123c',
    blurb: 'Approves budget and checks spend against plan.', jobs: ['Spend vs budget', 'Cost per attendee', 'Export for accounts'] },
  { id: 'ops', name: 'Rohan Desai', short: 'Rohan', role: 'ops', title: 'Venue and operations', ownerId: null, home: 'ops', initials: 'RD', color: '#4d7c0f',
    blurb: 'Plans the gates, entry slots and crowd at NESCO.', jobs: ['Expected footfall per day', 'Capacity risk', 'Event-day tasks'] },
  { id: 'viewer', name: 'Festival director', short: 'Director', role: 'viewer', title: 'Leadership (read-only)', ownerId: null, home: 'share', initials: 'FD', color: '#52525b',
    blurb: 'Wants a one-page status, nothing to edit.', jobs: ['Goal and forecast', 'Top risks', 'What the team decided'] },
]

export type Can = {
  editAny: boolean; editCampaign: (c: Campaign | null | undefined) => boolean; editTask: (t: Task | null | undefined) => boolean; createTask: boolean
  createCampaign: boolean; decide: boolean; logResults: (c: Campaign | null | undefined) => boolean; settings: boolean; askAI: boolean; confirmAI: boolean
}
export function permissions(p: Persona | null, live: boolean): Can {
  const head = p?.role === 'head', coord = p?.role === 'coordinator', mine = (o: string | null | undefined) => !!p?.ownerId && o === p.ownerId
  return {
    editAny: live && head,
    editCampaign: c => live && !!c && !c.is_system && (head || (coord && mine(c.owner_id))),
    editTask: t => live && !!t && (head || (coord && (mine(t.owner_id) || !t.owner_id)) || (p?.role === 'ops' && !t.campaign_id)),
    createTask: live && (head || coord || p?.role === 'ops'),
    createCampaign: live && head,
    decide: live && head,
    logResults: c => live && !!c && !c.is_system && (head || (coord && mine(c.owner_id))),
    settings: live && head,
    askAI: p?.role !== 'viewer',
    confirmAI: live && (head || coord),
  }
}

/** Menu per role: the same pages, ordered and trimmed for each person's jobs. */
export type NavGroup = { label: string; items: string[] }
export function navFor(role: Role | undefined): NavGroup[] {
  switch (role) {
    case 'coordinator': return [{ label: 'My work', items: ['mywork'] }, { label: 'Act', items: ['campaigns', 'tasks', 'experiments'] }, { label: 'Monitor', items: ['home', 'analytics'] }, { label: 'Ask', items: ['analyst'] }, { label: 'Setup', items: ['data'] }]
    case 'finance': return [{ label: 'Money', items: ['budget'] }, { label: 'Monitor', items: ['home', 'analytics', 'campaigns'] }, { label: 'Ask', items: ['analyst'] }, { label: 'Setup', items: ['data'] }]
    case 'ops': return [{ label: 'Event', items: ['ops', 'tasks'] }, { label: 'Monitor', items: ['home', 'analytics'] }, { label: 'Ask', items: ['analyst'] }]
    case 'viewer': return [{ label: 'Status', items: ['share', 'report'] }]
    default: return [{ label: 'Monitor', items: ['home', 'analytics'] }, { label: 'Act', items: ['campaigns', 'tasks', 'experiments'] }, { label: 'Ask', items: ['analyst'] }, { label: 'Setup', items: ['data'] }]
  }
}

type Ctx = { persona: Persona | null; signIn: (id: string) => void; signOut: () => void; can: Can; lastVisit: number | null }
const S = createContext<Ctx | null>(null)
export const useSession = () => { const c = useContext(S); if (!c) throw new Error('session missing'); return c }
const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* storage unavailable */ } }

export function SessionProvider({ children }: { children: ReactNode }) {
  const [pid, setPid] = useState<string | null>(() => read('persona'))
  const live = useStore().isLive
  const [lastVisit] = useState<number | null>(() => { const v = read('lastVisit'); return v ? Number(v) : null })
  useEffect(() => { const t = setTimeout(() => write('lastVisit', String(Date.now())), 3000); return () => clearTimeout(t) }, [])
  const persona = PERSONAS.find(p => p.id === pid) || null
  const value = useMemo<Ctx>(() => ({
    persona, can: permissions(persona, live), lastVisit,
    signIn: id => { write('persona', id); setPid(id); const p = PERSONAS.find(x => x.id === id); if (p) location.hash = '/' + p.home },
    signOut: () => { write('persona', null); setPid(null); location.hash = '/' },
  }), [persona, live, lastVisit])
  return <S.Provider value={value}>{children}</S.Provider>
}

/** Small per-person preferences (saved views, pinned answers, onboarding done). */
export function usePref<T>(key: string, init: T): [T, (v: T) => void] {
  const { persona } = useSession()
  const k = `pref:${persona?.id || 'anon'}:${key}`
  const [v, setV] = useState<T>(() => { const r = read(k); if (r === null) return init; try { return JSON.parse(r) } catch { return init } })
  useEffect(() => { const r = read(k); setV(r === null ? init : (() => { try { return JSON.parse(r) } catch { return init } })()) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  return [v, (n: T) => { setV(n); write(k, JSON.stringify(n)) }]
}
