import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Mail, MessageCircle, Phone, ShieldCheck, Copy, CalendarPlus, Info } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useStore } from '../lib/store'
import { cls } from '../lib/format'

/**
 * Prototype of the CampusFest Mumbai 2027 sign-up page, used for experiment X6 (bet B2).
 * A = a typical long single-page form (assumed; the 2025 form design is not in the data). B = two steps, one-tap Google / WhatsApp sign-in, a progress indicator and 4 fields.
 * Nothing typed here is stored. Only anonymous steps (view, start, step2, complete) and the sign-in method are recorded.
 */
type Variant = 'A' | 'B'
type Step = 'view' | 'start' | 'step2' | 'complete'
const COLLEGES = ['IIT Bombay', "St. Xavier's College", 'Mithibai College', 'NMIMS', 'K J Somaiya College', 'Ruia College', 'VJTI', 'SIES College', 'Jai Hind College', 'D G Ruparel College', 'Thakur College', 'Wilson College']
const phoneOk = (p: string) => /^[6-9]\d{9}$/.test(p.replace(/\D/g, '').slice(-10)) && p.replace(/\D/g, '').length >= 10

function pickVariant(): Variant {
  const q = new URLSearchParams(location.hash.split('?')[1] || '').get('v')?.toUpperCase()
  if (q === 'A' || q === 'B') return q
  try { const v = sessionStorage.getItem('formVariant'); if (v === 'A' || v === 'B') return v } catch { /* storage unavailable */ }
  const v: Variant = Math.random() < 0.5 ? 'A' : 'B'
  try { sessionStorage.setItem('formVariant', v) } catch { /* storage unavailable */ }
  return v
}
const newSession = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

export default function Register() {
  const s = useStore()
  const [variant, setVariant] = useState<Variant>(pickVariant)
  const [session, setSession] = useState(newSession)
  const logged = useRef(new Set<Step>())
  const log = (step: Step, method?: string) => {
    if (logged.current.has(step)) return
    logged.current.add(step)
    const campaign = new URLSearchParams(location.hash.split('?')[1] || '').get('utm_campaign')
    supabase.from('form_events').insert({ session_id: session, variant, step, method: method ?? (step === 'view' ? null : 'manual'), campaign_id: campaign }).then(({ error }) => { if (error) console.warn('form event not recorded', error.message) })
  }
  useEffect(() => { logged.current = new Set(); log('view') }, [session, variant]) // eslint-disable-line react-hooks/exhaustive-deps
  const switchTo = (v: Variant) => { try { sessionStorage.setItem('formVariant', v) } catch { /* ignore */ } setVariant(v); setSession(newSession()) }
  const done = () => { s.reload(['formEvents']) }
  const [lang, setLang] = useState<Lang>(() => (new URLSearchParams(location.hash.split('?')[1] || '').get('lang') as Lang) || 'en')
  const refCode = new URLSearchParams(location.hash.split('?')[1] || '').get('ref')
  const inviter = refCode ? s.ambassadors.find(a => a.code.toUpperCase() === refCode.toUpperCase()) : undefined

  return <div className="min-h-screen bg-ink-50">
    <div className="bg-ink-900 text-white text-[12px]">
      <div className="max-w-5xl mx-auto px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <a href="#/analytics" className="inline-flex items-center gap-1 font-medium hover:underline"><ArrowLeft size={13} />Back to the dashboard</a>
        <span className="text-white/75 inline-flex items-center gap-1"><Info size={13} />Prototype for experiment X6. Nothing you type is saved: only anonymous steps (viewed, started, finished) are counted.</span>
        <span className="ml-auto inline-flex items-center gap-1.5">Showing
          {(['A', 'B'] as const).map(v => <button key={v} onClick={() => switchTo(v)} className={cls('px-2 py-0.5 rounded font-medium', variant === v ? 'bg-white text-ink-900' : 'bg-white/10 hover:bg-white/20')} title={v === 'A' ? 'The 2025 form design is not in the data; this long form is an assumed stand-in.' : undefined}>{v === 'A' ? 'A · typical long form (assumed)' : 'B · short form'}</button>)}
          {variant === 'B' && <select value={lang} onChange={e => setLang(e.target.value as Lang)} className="ml-2 bg-white/10 rounded px-1.5 py-0.5 text-white" aria-label="Language"><option value="en" className="text-ink-900">English</option><option value="hi" className="text-ink-900">हिंदी</option><option value="mr" className="text-ink-900">मराठी</option></select>}
        </span>
      </div>
    </div>
    <div className="max-w-5xl mx-auto px-4 py-8 md:py-12 grid gap-8 md:grid-cols-[1fr_1.1fr] items-start">
      <div className="md:pt-6">
        <div className="text-[12px] font-semibold tracking-wide text-brand-700 uppercase">CampusFest Mumbai 2027</div>
        <h1 className="text-3xl md:text-4xl font-bold text-ink-900 mt-2 leading-tight">Two days of music, tech and culture. Free for college students.</h1>
        <p className="text-ink-600 mt-3 text-[15px] leading-relaxed">20–21 February 2027 · NESCO, Goregaon East. A short walk from Ram Mandir station and Metro Line 7.</p>
        <ul className="mt-5 space-y-2 text-[14px] text-ink-700">
          {['Free entry with a confirmed registration', 'Priority lane for groups of 10+ from your college', 'Bring 3 friends and unlock the fast-track lane'].map(t => <li key={t} className="flex gap-2"><Check size={16} className="text-good-600 mt-0.5 shrink-0" />{t}</li>)}
        </ul>
      </div>
      <div className="bg-white rounded-xl border border-line shadow-sm p-5 md:p-7">
        {inviter && <div className="mb-4 rounded-md bg-brand-50 text-brand-900 text-[13px] px-3 py-2">Invited by <b>{inviter.name.split(' ')[0]}</b> from {inviter.college.replace(/ \(.*\)/, '')}</div>}
        {variant === 'B' ? <ShortForm key={session + lang} log={log} onDone={done} lang={lang} college={inviter?.college.replace(/ \(.*\)/, '')} /> : <OldForm key={session} log={log} onDone={done} />}
      </div>
    </div>
  </div>
}

function Progress({ step }: { step: 1 | 2 | 3 }) {
  const labels = ['Sign in', 'About you', 'Done']
  return <div className="mb-6" aria-label={`Step ${step} of 3`}>
    <div className="flex justify-between text-[11px] font-medium text-ink-500 mb-1.5">{labels.map((l, i) => <span key={l} className={cls(i + 1 <= step && 'text-brand-700')} aria-current={i + 1 === step ? 'step' : undefined}>{i + 1}. {l}</span>)}</div>
    <div className="h-1.5 rounded-full bg-ink-100"><div className="h-1.5 rounded-full bg-brand-600 transition-all" style={{ width: `${(step / 3) * 100}%` }} /></div>
    <div className="text-[11px] text-ink-500 mt-1.5">{step === 1 ? 'About 30 seconds in total' : step === 2 ? 'Last step: 2 quick questions' : 'All done'}</div>
  </div>
}

const label = 'block text-[13px] font-medium text-ink-700 mb-1'
const field = 'w-full h-10 rounded-md border border-line px-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500'
const primary = 'w-full h-11 rounded-md bg-brand-700 text-white font-semibold text-[14px] hover:bg-brand-800 disabled:opacity-50'

type Lang = 'en' | 'hi' | 'mr'
const T: Record<Lang, Record<string, string>> = {
  en: { title: 'Get your free pass', google: 'Continue with Google', whatsapp: 'Continue with WhatsApp', or: 'or use your phone number', name: 'Full name', phone: 'Mobile number', cont: 'Continue', last: 'One last step', college: 'College', collegePh: 'Start typing your college', year: 'Year', register: 'Register free', back: 'Back', errName: 'Please enter your name.', errPhone: 'Mobile number needs 10 digits, starting with 6–9.', errCollege: 'Please choose your college.', errYear: 'Please choose your year.', hi: 'Hi' },
  hi: { title: 'अपना मुफ़्त पास पाएँ', google: 'Google से जारी रखें', whatsapp: 'WhatsApp से जारी रखें', or: 'या अपना फ़ोन नंबर डालें', name: 'पूरा नाम', phone: 'मोबाइल नंबर', cont: 'आगे बढ़ें', last: 'बस एक आख़िरी कदम', college: 'कॉलेज', collegePh: 'अपने कॉलेज का नाम लिखें', year: 'वर्ष', register: 'मुफ़्त रजिस्टर करें', back: 'वापस', errName: 'कृपया अपना नाम लिखें।', errPhone: 'मोबाइल नंबर 10 अंकों का होना चाहिए।', errCollege: 'कृपया अपना कॉलेज चुनें।', errYear: 'कृपया अपना वर्ष चुनें।', hi: 'नमस्ते' },
  mr: { title: 'तुमचा मोफत पास मिळवा', google: 'Google ने पुढे जा', whatsapp: 'WhatsApp ने पुढे जा', or: 'किंवा तुमचा फोन नंबर वापरा', name: 'पूर्ण नाव', phone: 'मोबाईल नंबर', cont: 'पुढे जा', last: 'शेवटची एक पायरी', college: 'कॉलेज', collegePh: 'तुमच्या कॉलेजचे नाव लिहा', year: 'वर्ष', register: 'मोफत नोंदणी करा', back: 'मागे', errName: 'कृपया तुमचे नाव लिहा.', errPhone: 'मोबाईल नंबर 10 अंकी असावा.', errCollege: 'कृपया तुमचे कॉलेज निवडा.', errYear: 'कृपया तुमचे वर्ष निवडा.', hi: 'नमस्कार' },
}
function ShortForm({ log, onDone, lang = 'en', college: preCollege }: { log: (s: Step, m?: string) => void; onDone: () => void; lang?: Lang; college?: string }) {
  const t = T[lang]
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [method, setMethod] = useState<'google' | 'whatsapp' | 'manual'>('manual')
  const [name, setName] = useState(''); const [phone, setPhone] = useState('')
  const [college, setCollege] = useState(preCollege || ''); const [year, setYear] = useState('')
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  const oneTap = (m: 'google' | 'whatsapp') => {
    log('start', m); setMethod(m); setName('Demo Student')
    setNote(m === 'google' ? 'Prototype: in production, Google sign-in fills your name and email.' : 'Prototype: in production, WhatsApp verifies your number with one tap (no OTP typing).')
    log('step2', m); setStep(2)
  }
  const next = () => {
    if (name.trim().length < 2) return setErr(t.errName)
    if (!phoneOk(phone)) return setErr(t.errPhone)
    setErr(''); log('step2', 'manual'); setStep(2)
  }
  const submit = () => {
    if (!college.trim()) return setErr(t.errCollege)
    if (!year) return setErr(t.errYear)
    setErr(''); log('complete', method); setStep(3); onDone()
  }
  if (step === 3) return <><Progress step={3} /><Confirmation name={name} via={method} /></>
  return <>
    <Progress step={step} />
    {step === 1 ? <>
      <h2 className="text-xl font-semibold text-ink-900">{t.title}</h2>
      <div className="mt-4 space-y-2.5">
        <button onClick={() => oneTap('google')} className="w-full h-11 rounded-md border border-line bg-white hover:bg-ink-50 font-medium text-[14px] inline-flex items-center justify-center gap-2"><Mail size={17} className="text-brand-700" />{t.google}</button>
        <button onClick={() => oneTap('whatsapp')} className="w-full h-11 rounded-md bg-[#1f8f4e] hover:bg-[#1a7a43] text-white font-medium text-[14px] inline-flex items-center justify-center gap-2"><MessageCircle size={17} />{t.whatsapp}</button>
      </div>
      <div className="flex items-center gap-3 my-5 text-[12px] text-ink-500"><div className="h-px bg-line flex-1" />{t.or}<div className="h-px bg-line flex-1" /></div>
      <div className="space-y-3">
        <div><label className={label} htmlFor="b-name">{t.name}</label><input id="b-name" className={cls(field, touched.name && name.trim().length < 2 && 'border-bad-600')} value={name} autoComplete="name" onFocus={() => log('start')} onBlur={() => setTouched(x => ({ ...x, name: true }))} onChange={e => setName(e.target.value)} />{touched.name && name.trim().length < 2 && <p className="text-[12px] text-bad-700 mt-1">{t.errName}</p>}</div>
        <div><label className={label} htmlFor="b-phone">{t.phone}</label><div className="flex"><span className="h-10 px-3 inline-flex items-center rounded-l-md border border-r-0 border-line bg-ink-50 text-[14px] text-ink-600"><Phone size={14} className="mr-1" />+91</span><input id="b-phone" inputMode="numeric" autoComplete="tel-national" className={cls(field, 'rounded-l-none')} value={phone} onFocus={() => log('start')} onBlur={() => setTouched(x => ({ ...x, phone: true }))} onChange={e => setPhone(e.target.value.replace(/[^\d\s]/g, ''))} placeholder="98xxxxxxxx" maxLength={12} /></div>{(touched.phone || phone.replace(/\D/g, '').length >= 10) && phone && !phoneOk(phone) && <p className="text-[12px] text-bad-700 mt-1">{t.errPhone}</p>}{phoneOk(phone) && <p className="text-[12px] text-good-700 mt-1">✓</p>}</div>
      </div>
      {err && <p className="text-[13px] text-bad-700 mt-3" role="alert">{err}</p>}
      <div className="sticky bottom-0 bg-white pt-2 pb-1 sm:static sm:pt-0"><button className={cls(primary, 'mt-3')} onClick={next}>{t.cont}</button></div>
    </> : <>
      <h2 className="text-xl font-semibold text-ink-900">{name ? `${t.hi} ${name.split(' ')[0]}, ${t.last.toLowerCase()}` : t.last}</h2>
      {note && <p className="text-[12px] text-ink-500 mt-1.5 bg-ink-50 rounded px-2 py-1.5">{note}</p>}
      <div className="space-y-3 mt-4">
        <div><label className={label} htmlFor="b-college">{t.college}</label><input id="b-college" list="colleges" className={field} value={college} onChange={e => setCollege(e.target.value)} placeholder={t.collegePh} /><datalist id="colleges">{COLLEGES.map(c => <option key={c} value={c} />)}</datalist></div>
        <div><span className={label}>{t.year}</span><div className="grid grid-cols-4 gap-2">{['1st', '2nd', '3rd', 'Final / PG'].map(y => <button key={y} type="button" onClick={() => setYear(y)} className={cls('h-10 rounded-md border text-[13px] font-medium', year === y ? 'bg-brand-700 border-brand-700 text-white' : 'border-line hover:bg-ink-50')}>{y}</button>)}</div></div>
      </div>
      {err && <p className="text-[13px] text-bad-700 mt-3" role="alert">{err}</p>}
      <div className="sticky bottom-0 bg-white pt-2 pb-1 sm:static sm:pt-0"><button className={cls(primary, 'mt-3')} onClick={submit}>{t.register}</button></div>
      <button className="w-full text-[13px] text-ink-500 mt-3 hover:text-ink-800" onClick={() => { setStep(1); setErr('') }}>{t.back}</button>
    </>}
    <p className="text-[11px] text-ink-500 mt-5 inline-flex items-start gap-1.5"><ShieldCheck size={13} className="mt-px shrink-0" />We only use your details to send your pass and event updates. You can opt out at any time.</p>
  </>
}

function OldForm({ log, onDone }: { log: (s: Step, m?: string) => void; onDone: () => void }) {
  const fields = useMemo(() => [
    { k: 'name', l: 'Full name' }, { k: 'email', l: 'Email address', t: 'email' }, { k: 'phone', l: 'Mobile number', t: 'tel' }, { k: 'college', l: 'College name' },
    { k: 'course', l: 'Course' }, { k: 'year', l: 'Year of study' }, { k: 'city', l: 'City' }, { k: 'dob', l: 'Date of birth', t: 'date' }, { k: 'heard', l: 'How did you hear about us?' },
  ], [])
  const [v, setV] = useState<Record<string, string>>({})
  const [agree, setAgree] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState(false)
  const submit = () => {
    const missing = fields.filter(f => !(v[f.k] || '').trim())
    if (missing.length) return setErr(`Please fill in: ${missing.map(f => f.l.toLowerCase()).join(', ')}.`)
    if (!/^\S+@\S+\.\S+$/.test(v.email)) return setErr('Please enter a valid email address.')
    if (!phoneOk(v.phone)) return setErr('Please enter a 10-digit Indian mobile number.')
    if (!agree) return setErr('Please accept the terms and conditions.')
    setErr(''); log('complete', 'manual'); setOk(true); onDone()
  }
  if (ok) return <Confirmation name={v.name} via="manual" />
  return <>
    <h2 className="text-xl font-semibold text-ink-900">Registration form</h2>
    <p className="text-[13px] text-ink-500 mt-1">All fields are mandatory.</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
      {fields.map(f => <div key={f.k} className={f.k === 'heard' ? 'sm:col-span-2' : ''}><label className={label} htmlFor={'a-' + f.k}>{f.l} *</label>
        <input id={'a-' + f.k} type={f.t || 'text'} className={field} value={v[f.k] || ''} onFocus={() => log('start')} onChange={e => setV(x => ({ ...x, [f.k]: e.target.value }))} /></div>)}
    </div>
    <label className="flex items-start gap-2 mt-4 text-[13px] text-ink-700"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)} />I agree to the terms and conditions and the privacy policy.</label>
    {err && <p className="text-[13px] text-bad-700 mt-3" role="alert">{err}</p>}
    <button className={cls(primary, 'mt-5')} onClick={submit}>Submit</button>
  </>
}

function Confirmation({ name, via }: { name: string; via: string }) {
  const link = 'campusfest.in/r/' + (name || 'friend').toLowerCase().replace(/[^a-z]/g, '').slice(0, 8) + '27'
  const [copied, setCopied] = useState(false)
  return <div className="text-center py-2">
    <div className="mx-auto size-12 rounded-full bg-good-50 text-good-700 grid place-items-center"><Check size={26} /></div>
    <h2 className="text-xl font-semibold text-ink-900 mt-3">You're registered{name ? `, ${name.split(' ')[0]}` : ''}!</h2>
    <p className="text-[14px] text-ink-600 mt-2">We'll send your pass on {via === 'google' ? 'email and ' : ''}WhatsApp. Reply <strong>YES</strong> within 72 hours to confirm your spot.</p>
    <div className="mt-5 rounded-lg border border-line p-4 text-left">
      <div className="text-[13px] font-semibold text-ink-900">Bring 3 friends, skip the queue</div>
      <p className="text-[12px] text-ink-600 mt-1">When 3 friends you invite attend, you get the fast-track lane and festival merch.</p>
      <div className="flex mt-3"><input readOnly value={link} className={cls(field, 'rounded-r-none text-ink-600')} aria-label="Your referral link" /><button onClick={() => { navigator.clipboard?.writeText(link).catch(() => undefined); setCopied(true) }} className="h-10 px-3 rounded-r-md border border-l-0 border-line bg-ink-50 text-[13px] inline-flex items-center gap-1"><Copy size={14} />{copied ? 'Copied' : 'Copy'}</button></div>
    </div>
    <button className="mt-4 text-[13px] text-brand-700 font-medium inline-flex items-center gap-1.5 hover:underline"><CalendarPlus size={15} />Add 20–21 Feb to my calendar</button>
    <p className="text-[11px] text-ink-500 mt-5">Prototype: no registration was created and nothing you typed was stored.</p>
  </div>
}
