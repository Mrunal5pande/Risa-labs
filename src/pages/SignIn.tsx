import { ArrowRight, ExternalLink, Info } from 'lucide-react'
import { PERSONAS, useSession, type Persona } from '../lib/session'
import { PAGES } from '../components/Shell'

/** Demo sign-in: pick who you are. Each person gets a different start page, menu and permissions. */
export default function SignIn() {
  const { signIn } = useSession()
  const team = PERSONAS.filter(p => p.role === 'head' || p.role === 'coordinator')
  const others = PERSONAS.filter(p => p.role !== 'head' && p.role !== 'coordinator')
  return <div className="min-h-screen bg-ink-50">
    <div className="max-w-6xl mx-auto px-4 py-10 md:py-14">
      <div className="flex items-center gap-2.5 mb-6">
        <div className="size-9 rounded-lg bg-brand-700 grid place-items-center"><svg viewBox="0 0 32 32" className="size-5"><path d="M7 22l6-7 4 4 8-9" stroke="white" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
        <div><div className="text-[15px] font-semibold text-ink-900">Growth Command Centre</div><div className="text-[12px] text-ink-500">CampusFest Mumbai 2027 · attendee growth</div></div>
      </div>
      <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-ink-900">Who are you today?</h1>
      <p className="text-[14px] text-ink-600 mt-2 max-w-2xl">This is a demo, so there is no password. Pick a person to see the dashboard the way they would: each one has a different start page, menu and set of things they can change. You can switch at any time from the avatar in the top right.</p>
      <h2 className="text-[12px] font-semibold uppercase tracking-wider text-ink-500 mt-8 mb-3">Marketing team</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{team.map(p => <PersonaCard key={p.id} p={p} onPick={() => signIn(p.id)} featured={p.role === 'head'} />)}</div>
      <h2 className="text-[12px] font-semibold uppercase tracking-wider text-ink-500 mt-8 mb-3">Stakeholders</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{others.map(p => <PersonaCard key={p.id} p={p} onPick={() => signIn(p.id)} />)}</div>
      <h2 className="text-[12px] font-semibold uppercase tracking-wider text-ink-500 mt-8 mb-3">Outside the team (no sign-in needed)</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <a href="#/amb/RIYA10" className="group rounded-lg border border-line bg-white p-4 hover:border-brand-300 hover:shadow-sm">
          <div className="text-[13px] font-semibold text-ink-900">Campus ambassador</div><p className="text-[12px] text-ink-600 mt-1">Riya’s personal link: her verified count, current pay slab and the leaderboard.</p>
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 mt-3">Open Riya’s page <ExternalLink className="size-3" /></span></a>
        <a href="#/register" className="group rounded-lg border border-line bg-white p-4 hover:border-brand-300 hover:shadow-sm">
          <div className="text-[13px] font-semibold text-ink-900">Student signing up</div><p className="text-[12px] text-ink-600 mt-1">The registration page students see. Half get the old form and half the new short one (experiment X6).</p>
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 mt-3">Open the sign-up form <ExternalLink className="size-3" /></span></a>
        <a href="#/share" className="group rounded-lg border border-line bg-white p-4 hover:border-brand-300 hover:shadow-sm">
          <div className="text-[13px] font-semibold text-ink-900">Sponsor or partner</div><p className="text-[12px] text-ink-600 mt-1">The read-only status link the head can send to anyone. No sign-in, nothing to edit.</p>
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 mt-3">Open the status link <ExternalLink className="size-3" /></span></a>
      </div>
      <p className="mt-8 text-[12px] text-ink-500 inline-flex items-start gap-1.5"><Info className="size-3.5 mt-px shrink-0" />Mumbai 2027 numbers are simulated up to 24 Jan 2027 so the product can be shown mid-campaign. The 2025 numbers are RISA’s real (synthetic) dataset and can’t be edited. Roles are enforced by this app for the demo; a production version would use real sign-in.</p>
    </div>
  </div>
}

function PersonaCard({ p, onPick, featured }: { p: Persona; onPick: () => void; featured?: boolean }) {
  return <button onClick={onPick} className={`text-left rounded-lg border bg-white p-4 hover:shadow-md hover:border-brand-300 transition-all focus-visible:outline-2 focus-visible:outline-brand-600 ${featured ? 'border-brand-300 ring-1 ring-brand-200' : 'border-line'}`}>
    <div className="flex items-center gap-3">
      <span className="size-10 rounded-full grid place-items-center text-[13px] font-semibold text-white shrink-0" style={{ background: p.color }}>{p.initials}</span>
      <div className="min-w-0"><div className="text-[14px] font-semibold text-ink-900">{p.name}</div><div className="text-[12px] text-ink-500">{p.title}</div></div>
      {featured && <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-brand-700 bg-brand-50 rounded px-1.5 py-0.5">Start here</span>}
    </div>
    <p className="text-[12px] text-ink-600 mt-3">{p.blurb}</p>
    <ul className="mt-2 space-y-0.5">{p.jobs.map(j => <li key={j} className="text-[12px] text-ink-700 flex gap-1.5"><span className="text-ink-300">•</span>{j}</li>)}</ul>
    <div className="mt-3 pt-3 border-t border-line flex items-center justify-between text-[12px]"><span className="text-ink-500">Starts on <span className="text-ink-800 font-medium">{PAGES[p.home]?.label}</span></span>
      <span className="inline-flex items-center gap-1 font-medium text-brand-700">Open as {p.short}<ArrowRight className="size-3.5" /></span></div>
  </button>
}
