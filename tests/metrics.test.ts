import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { snapshot, evaluateExperiment, planShare } from '../src/lib/metrics.ts'
const meta = JSON.parse(readFileSync('tests/fixtures/meta.json', 'utf8'))
const facts = [...JSON.parse(readFileSync('tests/fixtures/facts_cf25.json', 'utf8')), ...JSON.parse(readFileSync('tests/fixtures/facts_mum27.json', 'utf8'))]
const ed = (id: string) => meta.editions.find((e: any) => e.id === id)
const snap = (id: string, asOf: string, filters = {}) => snapshot({ edition: ed(id), campaigns: meta.campaigns, facts, targets: meta.targets, asOf, filters })

test('2025 final reconciles with verified source counts', () => {
  const s = snap('CF25', '2025-04-20')
  assert.equal(s.actualAttendees, 2050)
  assert.equal(s.totals.spend_inr, 274000)
  assert.equal(s.totals.new_regs, 2800)
  assert.equal(s.totals.new_people, 3500)
  assert.equal(s.totals.visits, 2775)
  assert.equal(s.targets.primary?.attendee_goal, 2200)
  assert.equal(s.phase, 'post-event')
  const paid = s.campaigns.find(m => m.campaign.id === 'C02')!
  assert.equal(paid.totals.attendees, 340)
  assert.equal(Math.round(paid.costPerAttendee!), 274)
})
test('2025 snapshot before 15 March uses the launch target and leaks no attendance', () => {
  const s = snap('CF25', '2025-03-01')
  assert.equal(s.targets.primary?.attendee_goal, 1800)
  assert.equal(s.actualAttendees, 0)
  assert.equal(s.phase, 'in-flight')
})
test('final registration states sum to registrations', () => {
  const t = snap('CF25', '2025-04-20').totals
  assert.equal(t.interested_d + t.confirmed_d + t.cancelled_d + t.waitlisted_d, t.new_regs)
})
test('filters change results', () => {
  const s = snap('CF25', '2025-04-20', { campaignIds: ['C05'] })
  assert.equal(s.actualAttendees, 275)
  assert.equal(s.totals.spend_inr, 19000)
})
test('plan share endpoints', () => {
  assert.equal(planShare(ed('MUM27'), '2027-02-19'), 1)
  assert.ok(Math.abs(planShare(ed('MUM27'), '2027-01-24') - 0.575) < 0.01)
})
test('Mumbai 2027 demo snapshot', () => {
  const s = snap('MUM27', '2027-01-24')
  console.log('projected', s.projectedAttendees, 'gap', s.gap, 'conf7', s.confirmation7d?.toFixed(3), 'prev', s.confirmationPrev7d?.toFixed(3), 'spend', s.totals.spend_inr)
  for (const m of s.campaigns) console.log(m.campaign.id, m.totals.new_regs, m.paceVsPlan?.toFixed(2), Math.round(m.projectedAttendees), m.costPerProjectedAttendee?.toFixed(0), m.health)
  for (const a of s.alerts) console.log(a.severity, a.title)
  for (const e of meta.experiments) { const r = evaluateExperiment(e, s); console.log(e.id, r.value?.toFixed(3), r.sample, r.verdict) }
  assert.equal(s.phase, 'in-flight')
  assert.ok(s.alerts.some(a => a.id === 'confirm'))
})
test('Mumbai demo projection is locked to the documented figures', () => {
  const s = snap('MUM27', '2027-01-24')
  assert.equal(s.projectedAttendees, 2189)
  assert.equal(s.gap, 461)
  assert.equal(Math.round(s.campaigns.reduce((a, m) => a + m.projectedIfConfirmationRestored, 0)), 2563)
  assert.equal(s.totals.spend_inr, 166600)
})
test('confirmation rates never exceed 100% and are not reported for windows without registrations', () => {
  const s = snap('CF25', '2025-04-20')
  assert.equal(s.confirmation7d, null)
  assert.ok(s.confirmationPrev7d === null || s.confirmationPrev7d <= 1)
})
