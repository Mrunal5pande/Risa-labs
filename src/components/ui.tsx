import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { X, Info, Loader2, CheckCircle2, AlertTriangle, AlertOctagon, ChevronRight, ArrowUpRight, ArrowDownRight, HelpCircle } from 'lucide-react'
import { cls } from '../lib/format'

export function Button({ variant = 'secondary', size = 'md', className, loading, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md'; loading?: boolean }) {
  return (
    <button {...p} disabled={p.disabled || loading}
      className={cls('inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 whitespace-nowrap',
        size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8.5 px-3 text-[13px]',
        variant === 'primary' && 'bg-brand-700 text-white hover:bg-brand-800 shadow-xs',
        variant === 'secondary' && 'bg-white text-ink-800 border border-line hover:bg-ink-50 shadow-xs',
        variant === 'ghost' && 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
        variant === 'danger' && 'bg-white text-bad-700 border border-bad-200 hover:bg-bad-50', className)}>
      {loading && <Loader2 className="size-3.5 animate-spin" />}{children}
    </button>
  )
}

export function Card({ title, subtitle, action, children, className, pad = true }: { title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cls('bg-white border border-line rounded-lg', className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-2">
          <div className="min-w-0"><h3 className="text-[13px] font-semibold text-ink-900">{title}</h3>{subtitle && <p className="text-xs text-ink-500 mt-0.5">{subtitle}</p>}</div>
          {action}
        </header>
      )}
      <div className={pad ? 'px-4 pb-4' : ''}>{children}</div>
    </section>
  )
}

export function PageHeader({ title, description, actions }: { title: string; description: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="min-w-0"><h1 className="text-xl font-semibold tracking-tight text-ink-900">{title}</h1><p className="text-[13px] text-ink-500 mt-1 max-w-3xl">{description}</p></div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  )
}

type Tone = 'neutral' | 'good' | 'watch' | 'bad' | 'brand' | 'info'
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cls('inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ring-1 ring-inset',
    tone === 'neutral' && 'bg-ink-50 text-ink-600 ring-ink-200', tone === 'good' && 'bg-good-50 text-good-700 ring-good-200',
    tone === 'watch' && 'bg-watch-50 text-watch-700 ring-watch-200', tone === 'bad' && 'bg-bad-50 text-bad-700 ring-bad-200',
    tone === 'brand' && 'bg-brand-50 text-brand-700 ring-brand-200', tone === 'info' && 'bg-sky-50 text-sky-700 ring-sky-200', className)}>{children}</span>
}
export const OriginBadge = ({ origin }: { origin: string }) => {
  const map: Record<string, [Tone, string]> = { historical: ['neutral', 'Historical'], simulated: ['info', 'Simulated'], user: ['brand', 'User'], ai: ['brand', 'AI'] }
  const [t, l] = map[origin] || ['neutral', origin]
  return <Badge tone={t}>{l}</Badge>
}

export function Tip({ text, children }: { text: ReactNode; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
      {children || <button type="button" aria-label="Metric definition" className="text-ink-400 hover:text-ink-600"><Info className="size-3.5" /></button>}
      {open && <span role="tooltip" className="absolute z-50 left-1/2 -translate-x-1/2 top-full mt-1.5 w-64 rounded-md bg-ink-900 text-white text-xs leading-relaxed px-3 py-2 shadow-lg font-normal normal-case tracking-normal text-left">{text}</span>}
    </span>
  )
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus()
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-900/30 p-4 pt-[8vh]" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cls('w-full bg-white rounded-lg shadow-xl border border-line', wide ? 'max-w-2xl' : 'max-w-md')}>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line"><h2 className="text-sm font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-ink-400 hover:text-ink-700"><X className="size-4" /></button></div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-5 py-3 border-t border-line bg-ink-50/60 rounded-b-lg">{footer}</div>}
      </div>
    </div>
  )
}

export function Confirm({ open, onClose, onConfirm, title, body, confirmLabel = 'Delete', busy }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: ReactNode; confirmLabel?: string; busy?: boolean }) {
  return <Modal open={open} onClose={onClose} title={title} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="danger" onClick={onConfirm} loading={busy}>{confirmLabel}</Button></>}>
    <div className="text-[13px] text-ink-700 leading-relaxed">{body}</div></Modal>
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string | null; hint?: string; children: ReactNode; className?: string }) {
  return <label className={cls('block', className)}><span className="block text-xs font-medium text-ink-700 mb-1">{label}</span>{children}
    {error ? <span className="block text-xs text-bad-700 mt-1">{error}</span> : hint ? <span className="block text-xs text-ink-500 mt-1">{hint}</span> : null}</label>
}
const inputCls = 'h-8.5 rounded-md border border-line bg-white px-2.5 text-[13px] text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600 disabled:bg-ink-50'
const w = (c?: string) => /\bw-/.test(c || '') ? '' : 'w-full'
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cls(inputCls, w(p.className), p.className)} />
export const Select = ({ children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cls(inputCls, w(p.className), 'pr-7', p.className)}>{children}</select>
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cls(inputCls, w(p.className), 'h-auto py-2 min-h-20', p.className)} />

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return <div className="flex flex-col items-center justify-center text-center py-10 px-4">{icon && <div className="text-ink-300 mb-2">{icon}</div>}
    <p className="text-[13px] font-medium text-ink-800">{title}</p>{body && <p className="text-xs text-ink-500 mt-1 max-w-sm">{body}</p>}{action && <div className="mt-3">{action}</div>}</div>
}

export function Skeleton({ className }: { className?: string }) { return <div className={cls('animate-pulse rounded bg-ink-100', className)} /> }

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return <div role="tablist" className="inline-flex rounded-md border border-line bg-ink-50 p-0.5">
    {options.map(o => <button key={o.value} role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}
      className={cls('h-7 px-2.5 text-xs font-medium rounded transition-colors', o.value === value ? 'bg-white text-ink-900 shadow-xs ring-1 ring-line' : 'text-ink-500 hover:text-ink-800')}>
      {o.label}{o.count !== undefined && <span className="ml-1.5 text-ink-400">{o.count}</span>}</button>)}
  </div>
}

export function Progress({ value, tone = 'brand', marker }: { value: number; tone?: 'brand' | 'good' | 'watch' | 'bad'; marker?: number }) {
  const v = Math.max(0, Math.min(1, value))
  return <div className="relative h-1.5 rounded-full bg-ink-100 overflow-visible">
    <div className={cls('h-full rounded-full', tone === 'brand' && 'bg-brand-600', tone === 'good' && 'bg-good-600', tone === 'watch' && 'bg-watch-500', tone === 'bad' && 'bg-bad-600')} style={{ width: `${v * 100}%` }} />
    {marker !== undefined && <div className="absolute -top-1 h-3.5 w-px bg-ink-700" style={{ left: `${Math.min(1, marker) * 100}%` }} title="Expected by today" />}
  </div>
}

export function Toasts({ toasts, dismiss }: { toasts: { id: number; kind: 'success' | 'error' | 'info'; text: string; action?: { label: string; run: () => void } }[]; dismiss?: (id: number) => void }) {
  return <div aria-live="polite" className="fixed bottom-20 lg:bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]">
    {toasts.map(t => <div key={t.id} className="flex items-start gap-2 rounded-md bg-ink-900 text-white text-[13px] px-3.5 py-2.5 shadow-lg">
      {t.kind === 'success' ? <CheckCircle2 className="size-4 text-good-400 shrink-0 mt-0.5" /> : t.kind === 'error' ? <AlertOctagon className="size-4 text-bad-400 shrink-0 mt-0.5" /> : <AlertTriangle className="size-4 text-watch-400 shrink-0 mt-0.5" />}
      <span className="flex-1">{t.text}</span>
      {t.action && <button className="font-semibold text-brand-200 hover:text-white shrink-0" onClick={() => { t.action!.run(); dismiss?.(t.id) }}>{t.action.label}</button>}
      {dismiss && <button aria-label="Dismiss" className="text-white/50 hover:text-white shrink-0" onClick={() => dismiss(t.id)}><X className="size-3.5" /></button>}</div>)}
  </div>
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-ink-500 mb-2">{items.map((it, i) => <span key={i} className="inline-flex items-center gap-1">
    {i > 0 && <ChevronRight className="size-3 text-ink-300" />}{it.href ? <a href={it.href} className="hover:text-ink-800 hover:underline">{it.label}</a> : <span className="text-ink-700">{it.label}</span>}</span>)}</nav>
}

/** Change vs a previous period. `good` says which direction is good. */
export function Delta({ now, prev, good = 'up', fmt, label = 'vs prior 7 days' }: { now: number | null | undefined; prev: number | null | undefined; good?: 'up' | 'down'; fmt?: (d: number) => string; label?: string }) {
  if (now === null || now === undefined || prev === null || prev === undefined || !isFinite(now) || !isFinite(prev) || prev === 0) return <span className="text-[11px] text-ink-400">no comparison yet</span>
  const d = now - prev, rel = d / Math.abs(prev), up = d >= 0, ok = (up && good === 'up') || (!up && good === 'down')
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return <span className={cls('inline-flex items-center gap-0.5 text-[11px] font-medium tnum', Math.abs(rel) < 0.005 ? 'text-ink-500' : ok ? 'text-good-700' : 'text-bad-700')}>
    <Icon className="size-3" aria-hidden />{fmt ? fmt(d) : `${up ? '+' : ''}${(rel * 100).toFixed(1)}%`}<span className="text-ink-400 font-normal ml-1">{label}</span></span>
}

export function Sparkline({ values, width = 72, height = 20, color = '#3a37b5' }: { values: number[]; width?: number; height?: number; color?: string }) {
  if (values.length < 2) return <span className="text-ink-300 text-[11px]">—</span>
  const max = Math.max(1, ...values), step = width / (values.length - 1)
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - (v / max) * (height - 4)).toFixed(1)}`).join(' ')
  return <svg width={width} height={height} role="img" aria-label={`Trend, last ${values.length} days: ${values.join(', ')}`} className="inline-block align-middle"><polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" /></svg>
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; count?: number }[] }) {
  return <div role="tablist" className="flex gap-1 border-b border-line mb-4 overflow-x-auto scrollbar-thin">{tabs.map(t => <button key={t.value} role="tab" aria-selected={t.value === value} onClick={() => onChange(t.value)}
    className={cls('h-9 px-3 text-[13px] font-medium border-b-2 -mb-px whitespace-nowrap', t.value === value ? 'border-brand-700 text-brand-800' : 'border-transparent text-ink-500 hover:text-ink-800')}>
    {t.label}{t.count !== undefined && <span className={cls('ml-1.5 rounded px-1 text-[11px]', t.value === value ? 'bg-brand-50' : 'bg-ink-100')}>{t.count}</span>}</button>)}</div>
}

/** Where a number comes from: Observed, Simulated, Calculated, Assumption. */
export function Source({ kind, text }: { kind: 'observed' | 'simulated' | 'calculated' | 'assumption'; text?: string }) {
  const map = { observed: ['Observed', 'Recorded in the RISA 2025 source data.'], simulated: ['Simulated', 'Simulated Mumbai 2027 in-flight data, so the product can be exercised mid-campaign.'], calculated: ['Calculated', 'Computed by the metric engine from the facts.'], assumption: ['Assumption', 'A planning assumption, not a fact. See Data & settings.'] } as const
  const [l, d] = map[kind]
  return <Tip text={text || d}><span className={cls('inline-flex items-center rounded px-1 text-[10px] font-medium uppercase tracking-wide cursor-help', kind === 'assumption' ? 'bg-watch-50 text-watch-700' : kind === 'simulated' ? 'bg-sky-50 text-sky-700' : 'bg-ink-100 text-ink-600')}>{l}</span></Tip>
}

export function Help({ to }: { to: string }) {
  return <a href={`https://github.com/Mrunal5pande/Risa-labs/blob/main/docs/RISA_Dashboard_User_Guide_Mrunal_Pachpande.pdf`} target="_blank" rel="noreferrer" title={`Help: ${to}`} aria-label={`Help about ${to}`} className="text-ink-300 hover:text-ink-600"><HelpCircle className="size-3.5" /></a>
}

/** Simple dropdown menu. */
export function MenuButton({ label, items, align = 'right', variant = 'secondary', size = 'md' }: { label: ReactNode; items: { label: string; onClick: () => void; hint?: string; disabled?: boolean }[]; align?: 'left' | 'right'; variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!open) return; const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }; document.addEventListener('mousedown', h); document.addEventListener('keydown', k); return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) } }, [open])
  return <div ref={ref} className="relative inline-block"><Button variant={variant} size={size} onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open}>{label}</Button>
    {open && <div role="menu" className={cls('absolute z-50 mt-1 min-w-52 rounded-md border border-line bg-white shadow-lg py-1', align === 'right' ? 'right-0' : 'left-0')}>
      {items.map(it => <button key={it.label} role="menuitem" disabled={it.disabled} onClick={() => { setOpen(false); it.onClick() }} className="w-full text-left px-3 py-1.5 text-[13px] text-ink-800 hover:bg-ink-50 disabled:opacity-40 disabled:cursor-not-allowed">
        {it.label}{it.hint && <span className="block text-[11px] text-ink-500">{it.hint}</span>}</button>)}</div>}</div>
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
    className={cls('relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed', checked ? 'bg-good-600' : 'bg-ink-300')}>
    <span className={cls('inline-block size-3.5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-4' : 'translate-x-0.5')} /></button>
}

export function downloadCsv(name: string, rows: Record<string, any>[]) {
  if (!rows.length) return
  const cols = Object.keys(rows[0])
  const esc = (v: any) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const csv = [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name.endsWith('.csv') ? name : name + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export const Th = ({ children, className, onClick, sorted }: { children?: ReactNode; className?: string; onClick?: () => void; sorted?: 'asc' | 'desc' | null }) =>
  <th onClick={onClick} aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
    className={cls('px-3 py-2 text-left text-[11px] font-medium text-ink-500 bg-ink-50/70 border-b border-line whitespace-nowrap', onClick && 'cursor-pointer select-none hover:text-ink-800', className)}>
    {children}{sorted && <span className="ml-0.5">{sorted === 'asc' ? '↑' : '↓'}</span>}</th>
export const Td = ({ children, className, ...p }: { children?: ReactNode; className?: string } & React.TdHTMLAttributes<HTMLTableCellElement>) =>
  <td {...p} className={cls('px-3 py-2 text-[13px] text-ink-800 border-b border-line/70 whitespace-nowrap', className)}>{children}</td>

/** A date shown as "24 Jan 2027" (Indian order) that opens the browser's date picker. Avoids the US mm/dd/yyyy display of a bare date input. */
export function DateButton({ value, onChange, min, max, label, className }: { value: string; onChange: (v: string) => void; min?: string; max?: string; label: string; className?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  const txt = value ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Pick a date'
  return <span className={cls('relative inline-flex', className)}>
    <button type="button" aria-label={`${label}: ${txt}. Change date`} onClick={() => { const el = ref.current; if (!el) return; try { (el as any).showPicker ? (el as any).showPicker() : el.focus() } catch { el.focus() } }}
      className="h-8 inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 text-[13px] text-ink-800 bg-white hover:bg-ink-50 focus:outline-none focus:ring-2 focus:ring-brand-600/25 tnum whitespace-nowrap">{txt}<svg viewBox="0 0 20 20" className="size-3 text-ink-400" fill="currentColor" aria-hidden="true"><path d="M5.5 7.5 10 12l4.5-4.5z" /></svg></button>
    <input ref={ref} type="date" tabIndex={-1} aria-hidden="true" value={value} min={min} max={max} onChange={e => { const v = e.target.value; if (v && (!min || v >= min) && (!max || v <= max)) onChange(v) }}
      className="absolute inset-0 opacity-0 pointer-events-none w-full" />
  </span>
}
