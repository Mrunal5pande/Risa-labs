export const inr = (n: number | null | undefined, opts: { compact?: boolean } = {}) => {
  if (n === null || n === undefined || !isFinite(n)) return '—'
  if (opts.compact && Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 2)}L`
  if (opts.compact && Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return `₹${Math.round(n).toLocaleString('en-IN')}`
}
export const num = (n: number | null | undefined, d = 0) =>
  n === null || n === undefined || !isFinite(n) ? '—' : n.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d })
export const pct = (n: number | null | undefined, d = 0) =>
  n === null || n === undefined || !isFinite(n) ? '—' : `${(n * 100).toFixed(d)}%`
export const date = (d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  d ? new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-IN', opts) : '—'
export const dateLong = (d: string | null | undefined) => date(d, { day: 'numeric', month: 'short', year: 'numeric' })
export const CHANNEL_LABEL: Record<string, string> = {
  college_partners: 'College partners', lifecycle: 'Lifecycle', referrals: 'Referrals', ambassadors: 'Ambassadors',
  paid_social: 'Paid social', organic: 'Organic search', community: 'Community', creators: 'Creators', walk_in: 'Walk-in', other: 'Other',
}
export const channelLabel = (c: string) => CHANNEL_LABEL[c] || c
export const cls = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ')
