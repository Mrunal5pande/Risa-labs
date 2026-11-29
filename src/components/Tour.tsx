import { useState } from 'react'
import { X } from 'lucide-react'
import { useSession, usePref } from '../lib/session'
import { Button } from './ui'

/** Three-step first-run tour per role. Replay it from the avatar menu. */
const STEPS: Record<string, { title: string; body: string }[]> = {
  head: [
    { title: 'Start with the decisions', body: 'The blue strip at the top of Home lists everything waiting for you: experiments past a line, rules that fired and critical alerts with no owner. Each has a one-click action.' },
    { title: 'Give every alert an owner', body: 'In “Needs attention”, assign an owner, turn it into a task, snooze it or mark it handled. Handled alerts stop nagging the team.' },
    { title: 'Run the Monday meeting from here', body: 'Weekly review walks through the goal, what changed, decisions and risks. Copy status link sends leadership a read-only page.' },
  ],
  coordinator: [
    { title: 'This is your page', body: 'My work shows only your campaigns, your tasks and alerts on your campaigns.' },
    { title: 'Log results in one go', body: 'Press Log results to fill one grid for all your campaigns. Grey numbers are your 7-day averages, and odd values get flagged before you save.' },
    { title: 'Stuck? Ask', body: 'Every campaign card has an Ask button that sends the AI analyst a question about that campaign.' },
  ],
  finance: [
    { title: 'Spend against plan', body: 'Budget shows spend against an even burn, and what each expected attendee costs compared with 2025.' },
    { title: 'Export for accounts', body: 'Export downloads the campaign table as a CSV. Spend is net of refunds and credits.' },
    { title: 'You can look, not change', body: 'Finance has read-only access. Budget changes go through the marketing head.' },
  ],
  ops: [
    { title: 'Footfall per day and slot', body: 'Event operations turns the forecast into people per day and per entry slot, against the venue limit.' },
    { title: 'Watch the 4 pm rush', body: 'In 2025, 42% of day-1 entries came after 4 pm. Plan gates and staff for that window.' },
    { title: 'Your tasks', body: 'Event tasks are the ones with no campaign attached, for example the capacity sign-off.' },
  ],
  viewer: [
    { title: 'A one-page status', body: 'The status summary shows the goal, the forecast, top risks and the decisions taken. Nothing here can be edited.' },
    { title: 'The weekly report', body: 'The weekly report is the same pack the team uses on Monday. Print it or save it as a PDF.' },
    { title: 'Simulated numbers', body: 'Mumbai 2027 figures are simulated for this demo up to 24 January 2027.' },
  ],
}
export function Tour() {
  const { persona } = useSession()
  const [done, setDone] = usePref<boolean>('tourDone', false)
  const [i, setI] = useState(0)
  if (!persona || done) return null
  const steps = STEPS[persona.role] || STEPS.head
  const st = steps[i]
  return <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-6 z-[65] w-[min(24rem,calc(100vw-2rem))] rounded-lg border border-brand-200 bg-white shadow-2xl" role="dialog" aria-label="Welcome tour">
    <div className="px-4 pt-3.5 pb-3">
      <div className="flex items-start gap-2"><div className="flex-1"><div className="text-[11px] text-brand-700 font-semibold">Welcome, {persona.short} · {i + 1} of {steps.length}</div><div className="text-[14px] font-semibold text-ink-900 mt-0.5">{st.title}</div></div>
        <button onClick={() => setDone(true)} aria-label="Close tour" className="text-ink-400 hover:text-ink-700"><X className="size-4" /></button></div>
      <p className="text-[13px] text-ink-600 mt-1.5">{st.body}</p>
    </div>
    <div className="flex items-center justify-between px-4 py-2.5 border-t border-line bg-ink-50/60 rounded-b-lg">
      <button className="text-[12px] text-ink-500 hover:text-ink-800" onClick={() => setDone(true)}>Skip</button>
      <div className="flex gap-1.5">{i > 0 && <Button size="sm" onClick={() => setI(i - 1)}>Back</Button>}<Button size="sm" variant="primary" onClick={() => i === steps.length - 1 ? setDone(true) : setI(i + 1)}>{i === steps.length - 1 ? 'Got it' : 'Next'}</Button></div>
    </div>
  </div>
}
