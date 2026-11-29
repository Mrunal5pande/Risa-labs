"""Builds the 3-slide strategy deck (HTML -> PDF) from model/plan.json so every number matches the model and the app."""
import json, pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
P = json.loads((ROOT / 'model/plan.json').read_text())
B, S, H = P['base'], P['stretch'], P['historical']
br = {r['channel']: r for r in B['rows']}; sr = {r['channel']: r for r in S['rows']}; hr = {r['channel']: r for r in H['rows']}
f = lambda n: f"{n:,.0f}".replace(',', ',')
def inr(n):
    s = str(int(round(n))); last3, rest = s[-3:], s[:-3]
    parts = []
    while len(rest) > 2: parts.insert(0, rest[-2:]); rest = rest[:-2]
    if rest: parts.insert(0, rest)
    return '₹' + ','.join(parts + [last3]) if parts else '₹' + last3
base_att, str_att = B['total']['att'], S['total']['att']
mix_show = (P['no_engine_total'] - 150) / B['total']['regs']
base_show = (base_att - 150) / B['total']['regs']
hist_show = 1925 / 2800
CH = [('College Partnerships', 'College councils'), ('Student Referrals', 'Squad referrals'), ('Campus Ambassadors', 'Ambassadors'), ('Paid Social', 'Paid retargeting'), ('Organic Search', 'Organic search'), ('Community Groups', 'Community')]
COL = {'College Partnerships': '#3a37b5', 'Student Referrals': '#6366f1', 'Campus Ambassadors': '#8b8ff0', 'Paid Social': '#c7c9f5', 'Organic Search': '#9ca3af', 'Community Groups': '#d1d5db', 'walk': '#e5e7eb'}

def stack(rows, walk, total, scale):
    segs = ''.join(f'<div style="width:{rows[c]["attendees"]/scale*100:.2f}%;background:{COL[c]}" title="{c}"></div>' for c, _ in CH)
    segs += f'<div style="width:{walk/scale*100:.2f}%;background:{COL["walk"]}"></div>'
    return f'<div class="stack">{segs}</div>'

CSS = """
@page { size: 1920px 1080px; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: Inter, sans-serif; color: #18181b; -webkit-print-color-adjust: exact; print-color-adjust: exact; font-feature-settings: 'tnum' 1, 'cv11' 1 }
.slide { width: 1920px; height: 1080px; padding: 64px 80px 48px; position: relative; page-break-after: always; overflow: hidden; background: #fff }
.kicker { font-size: 20px; font-weight: 600; color: #3a37b5; letter-spacing: .01em }
h1 { font-size: 42px; line-height: 1.12; font-weight: 700; letter-spacing: -.02em; margin-top: 10px; max-width: 1480px }
.sub { font-size: 22px; color: #55555f; margin-top: 12px; max-width: 1600px; line-height: 1.4 }
.grid { display: grid; gap: 34px; margin-top: 28px }
.panel { border-top: 2px solid #18181b; padding-top: 14px }
.panel h2 { font-size: 20px; font-weight: 700; margin-bottom: 12px }
.muted { color: #6e6e7a } .small { font-size: 16px; line-height: 1.45 } .body { font-size: 19px; line-height: 1.45 }
table { border-collapse: collapse; width: 100% }
th { font-size: 15px; font-weight: 600; color: #6e6e7a; text-align: left; padding: 6px 8px; border-bottom: 1px solid #c9c9d0; vertical-align: bottom }
td { font-size: 17px; padding: 6px 8px; border-bottom: 1px solid #e6e6ea; vertical-align: top; line-height: 1.32 }
.r { text-align: right; white-space: nowrap } .b { font-weight: 700 } .ind { color: #3a37b5 } .good { color: #067647 } .bad { color: #b42318 }
.big { font-size: 64px; font-weight: 700; letter-spacing: -.03em; line-height: 1 }
.stack { display: flex; height: 26px; border-radius: 3px; overflow: hidden; background: #f4f4f5 }
.foot { position: absolute; left: 80px; right: 80px; bottom: 26px; font-size: 13px; color: #8a8a94; line-height: 1.4; border-top: 1px solid #e6e6ea; padding-top: 8px }
.tag { display: inline-block; white-space: nowrap; font-size: 14px; font-weight: 600; padding: 2px 8px; border-radius: 4px }
.t-dd { background: #e0e3fd; color: #302d92 } .t-test { background: #fff3d6; color: #8a4b0b } .t-lim { background: #efeff1; color: #3f3f47 } .t-en { background: #dff6ea; color: #065f3a } .t-no { background: #fde4e2; color: #9a1b12 }
.name { position: absolute; right: 80px; top: 60px; text-align: right; font-size: 17px; color: #55555f; line-height: 1.35 }
.name b { color: #18181b; font-size: 19px }
.loop { display: flex; align-items: stretch; gap: 0 }
.loop div.s { flex: 1; border: 1.5px solid #c9c9d0; border-radius: 6px; padding: 10px 12px; font-size: 16px; line-height: 1.35; background: #fafafb }
.loop div.s b { display: block; font-size: 16px; color: #3a37b5; margin-bottom: 2px }
.loop div.a { width: 26px; display: flex; align-items: center; justify-content: center; color: #9b9ba6; font-size: 22px }
"""

def slide1():
    scale = max(str_att, 1)
    rows = ''.join(f"""<tr><td>{label}</td><td class="r">{inr(br[c]['budget'])}</td><td class="r">{f(br[c]['people'])}</td><td class="r">{br[c]['reg_rate']*100:.0f}%</td><td class="r">{br[c]['show']*100:.0f}%</td><td class="r b">{f(br[c]['attendees'])}</td><td class="r">{inr(br[c]['cost_per_attendee'])}</td><td class="r muted">{inr(hr[c]['cost_per_attendee'])}</td></tr>""" for c, label in CH)
    legend = ''.join(f'<span style="display:inline-flex;align-items:center;gap:6px;margin-right:14px"><i style="width:12px;height:12px;background:{COL[c]};display:inline-block;border-radius:2px"></i>{l}</span>' for c, l in CH) + '<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:12px;height:12px;background:#e5e7eb;display:inline-block;border-radius:2px"></i>Walk-ins</span>'
    return f"""<section class="slide">
<div class="name"><b>Mrunal Pachpande</b><br>RISA Growth APM · Challenge A: Attendee growth</div>
<div class="kicker">1 · How high can we aim?</div>
<h1>CampusFest Mumbai can reach {f(2650)} verified attendees on 2025's ₹3.0L budget, and {f(3600)} if the bets clear their week-6 gates</h1>
<p class="sub">Audience is not the constraint: the University of Mumbai system alone has 6.5 lakh students. Conversion economics is. In 2025, paid social and creators took 55% of spend but produced 27% of campaign-attributed attendees.</p>
<div class="grid" style="grid-template-columns: 0.95fr 1.6fr 1fr">
  <div class="panel"><h2>2025 baseline (observed)</h2>
    <div class="big">2,050</div><div class="body muted" style="margin-top:6px">verified unique attendees vs goal 2,200 (93%)</div>
    <table style="margin-top:16px"><tr><td>Spend</td><td class="r">₹2,74,000 of ₹3.0L</td></tr><tr><td>Registrations</td><td class="r">2,800 (goal 3,200)</td></tr><tr><td>Registrant show rate</td><td class="r">68.8%</td></tr><tr><td>Raw admissions (not people)</td><td class="r muted">3,310</td></tr></table>
    <p class="small muted" style="margin-top:10px">Counted once per person: 725 attended both days; internal, staff and test records and denied scans excluded.</p>
    <h2 style="margin-top:22px">Why Mumbai</h2>
    <ul class="small" style="margin-left:18px;line-height:1.5">
      <li>~792 University of Mumbai colleges: a dense, partnerable college base</li>
      <li>Close to 1 crore daily suburban rail riders. NESCO Goregaon is reachable by the Western line (Ram Mandir) and Metro 7</li>
      <li>Proven demand: Mood Indigo draws 1.5 lakh+. Its 2025 gate overcrowding shows registration and capacity control win trust</li>
    </ul>
  </div>
  <div class="panel"><h2>Bottom-up model: budget → identified people → registrations → verified attendees</h2>
    <table><tr><th>Base case by channel</th><th class="r">Budget</th><th class="r">People</th><th class="r">Reg. rate</th><th class="r">Show rate</th><th class="r">Attendees</th><th class="r">₹ / attendee</th><th class="r">2025 ₹ / att.</th></tr>
    {rows}
    <tr><td>Walk-ins</td><td></td><td></td><td></td><td></td><td class="r b">150</td><td></td><td></td></tr>
    <tr><td class="b">Base case</td><td class="r b">{inr(B['total']['spend'])}</td><td class="r b">{f(B['total']['people'])}</td><td class="r">{B['total']['regs']/B['total']['people']*100:.0f}%</td><td class="r">{base_show*100:.1f}%</td><td class="r b ind">{f(base_att)}</td><td class="r b">{inr(300000/base_att)}*</td><td class="r muted">₹134</td></tr></table>
    <p class="small" style="margin-top:10px"><b>People</b> = budget ÷ 2025 cost per person × (budget ÷ 2025 spend)<sup>0.25</sup>, so unit cost rises with scale. <b>Rates</b> are observed 2025 channel rates. Registrant show rate: 68.8% → {mix_show*100:.1f}% from channel mix (observed) → {base_show*100:.1f}% with the Show-up Engine's +6 points (assumption, capped at 90%). *All-in ₹3.0L includes the ₹35k Show-up Engine and ₹20k reserve (₹{B['total']['spend']/base_att:.0f} channel spend only).</p>
    <div style="margin-top:12px">
      <div class="small b" style="margin-bottom:6px">Attendees by channel</div>
      <div style="display:grid;grid-template-columns:120px 1fr 90px;align-items:center;gap:8px 12px" class="small">
        <span>2025 actual</span><div class="stack">{''.join(f'<div style="width:{hr[c]["attendees"]/scale*100:.2f}%;background:{COL.get(c, "#cbd5e1")}"></div>' for c in ['College Partnerships','Student Referrals','Campus Ambassadors','Paid Social','Organic Search','Community Groups'])}<div style="width:{(hr['Creator Partners']['attendees'])/scale*100:.2f}%;background:#fca5a5"></div><div style="width:{125/scale*100:.2f}%;background:#e5e7eb"></div></div><span class="r b">2,050</span>
        <span>Base</span>{stack(br, 150, base_att, scale)}<span class="r b ind">{f(base_att)}</span>
        <span>Stretch</span>{stack(sr, 175, str_att, scale)}<span class="r b">{f(str_att)}</span>
      </div>
      <div class="small muted" style="margin-top:8px">{legend}<span style="display:inline-flex;align-items:center;gap:6px;margin-left:14px"><i style="width:12px;height:12px;background:#fca5a5;display:inline-block;border-radius:2px"></i>Creators (2025 only)</span></div>
    </div>
  </div>
  <div class="panel"><h2>Targets</h2>
    <table><tr><th></th><th class="r">Base</th><th class="r">Stretch</th></tr>
    <tr><td>Verified attendees</td><td class="r b ind">{f(2650)}</td><td class="r b">{f(3600)}</td></tr>
    <tr><td>Registrations</td><td class="r">{f(3000)}</td><td class="r">{f(4050)}</td></tr>
    <tr><td>Identified people</td><td class="r">{f(3550)}</td><td class="r">{f(4750)}</td></tr>
    <tr><td>Budget</td><td class="r">₹3.0L</td><td class="r">₹4.1L</td></tr>
    <tr><td>All-in ₹ / attendee</td><td class="r">₹{300000/2650:.0f}</td><td class="r">₹{410000/3600:.0f}</td></tr>
    <tr><td>vs 2025</td><td class="r good">+29%</td><td class="r good">+76%</td></tr></table>
    <p class="small" style="margin-top:10px">Model output is {f(base_att)} (base) and {f(str_att)} (stretch). Targets are rounded down. Stretch adds ₹1.1L, released at week 6 only if projected attendees are ≥95% of base and referral cost per registration is ≤₹55.</p>
    <h2 style="margin-top:20px">Resources and constraints</h2>
    <ul class="small" style="margin-left:18px;line-height:1.5">
      <li>5 owners, 11-week campaign (7 Dec – 19 Feb), event 20–21 Feb 2027</li>
      <li>Capacity: stretch implies about 2,500 people on day 1 (2025: 70% came on day 1). Venue plan sign-off is a dependency</li>
      <li>Biggest risk: show rate. Only 0.5% of the University of Mumbai base needs to be reached, so reach is not the risk</li>
    </ul>
  </div>
</div>
<div class="foot">Observed: RISA attendee dataset (CampusFest 2025, synthetic), deduplicated by source ID, external people, admitted + verified check-ins. Market: University of Mumbai HRDC (792 affiliated colleges); MU Ratnagiri site (6.5 lakh students); Geosquare / FPJ (suburban rail ~1 crore daily, 2026); Wikipedia, Mood Indigo (150,000+ attendance, 2022); Careers360 (Dec 2025 pre-registration cancellation). Assumptions: unit-cost elasticity 0.25; Show-up Engine +6 pts; 150 walk-ins. Full model: model/plan_model.py in the repo.</div>
</section>"""

def slide2():
    bets = {b['id']: b for b in P['bets']}
    order = sorted(P['bets'], key=lambda b: -b['score'])
    detail = {
        'B3': ('Registrants invite a squad; reward unlocks only when friends are admitted', 'Friends of registrants', 'k-factor; ₹ / registration', 'Test 2 wks, then double down', 't-dd'),
        'B1': ('Councils at ~150 nearby colleges sign contingent passes with a captain', 'College clubs & councils', 'Regs per signed college; pace', 'Double down', 't-dd'),
        'B4': ('Two rail corridors; paid ₹40 per verified attendee, not a flat fee', 'Peers on 2 rail corridors', 'Regs per ambassador / week', 'Limited', 't-lim'),
        'B2': ('Confirm in 72h, re-confirm at 7 days, waitlist release; 10% holdout', 'Every registrant', '7-day confirmation; holdout gap', 'Fund fully (enabler)', 't-en'),
        'B5': ('Warm audiences only; paused above ₹220 per attendee', 'High-intent visitors', '₹ / projected attendee', 'Limited, CPA-gated', 't-test'),
    }
    rows = ''
    for i, b in enumerate(order, 1):
        d = detail[b['id']]
        rows += f"""<tr><td class="b" style="width:30px">{i}</td><td><b>{b['id']} · {b['name'].replace(' (reward on attendance)','').replace(' (pay per attendee)','')}</b><div class="small muted" style="margin-top:2px">{d[0]}</div></td><td class="small">{d[1]}</td>
<td class="r">{inr(b['budget'])}</td><td class="r b">+{f(b['contrib'])}</td><td class="r">{inr(b['budget']/b['contrib'])}</td><td class="r">{b['confidence']:.2f}</td><td class="r">{b['weeks_to_signal']} wk</td><td class="r b ind">{b['score']:.0f}</td>
<td class="small">{d[2]}</td><td><span class="tag {d[4]}">{d[3]}</span></td></tr>"""
    return f"""<section class="slide">
<div class="kicker">2 · Where will we place our bets?</div>
<h1>Double down on referrals and college councils; cut the two channels that bought 2025's most expensive attendees</h1>
<p class="sub">Five bets, ranked by expected attendees per ₹10k × confidence, discounted for time to first signal. The two winners take 42% of the budget and deliver 52% of base attendees.</p>
<div class="grid" style="grid-template-columns: 2.7fr 1fr">
  <div class="panel"><h2>Ranked bets (base case)</h2>
  <table><tr><th>#</th><th style="width:470px">Bet and mechanism</th><th style="width:150px">Segment</th><th class="r">Budget</th><th class="r">Attendees</th><th class="r">₹ / att.</th><th class="r">Confidence</th><th class="r">Signal in</th><th class="r">Score</th><th style="width:190px">How we test it (KPI)</th><th>Decision</th></tr>{rows}</table>
  <p class="small" style="margin-top:12px"><b>Score</b> = (attendees per ₹10k) × confidence ÷ (1 + 0.1 × weeks to first signal). Confidence = strength of 2025 evidence (0.8: 450+ registrations at an 86% show rate; 0.45: untried mechanism). The Show-up Engine ranks 4th on efficiency but is funded in full: it is cheap and moves every channel's show rate, the model's biggest swing factor.</p>
  </div>
  <div>
    <div class="panel"><h2>What we stop or reject</h2>
      <table>
        <tr><td><span class="tag t-no">Cut</span> <b>Macro creators</b><div class="small muted">2025: ₹337 per attendee, 50% show rate, 43 opt-outs. ₹59k redeployed.</div></td></tr>
        <tr><td><span class="tag t-no">Cut</span> <b>Broad paid prospecting</b><div class="small muted">2025: ₹93k bought 340 attendees (₹274 each) and drove 117 of 229 opt-outs. Only guardrailed retargeting survives.</div></td></tr>
        <tr><td><span class="tag t-no">Reject</span> <b>Open, unregistered entry</b><div class="small muted">It would lift footfall but destroys the measurable funnel and the crowd plan. Mood Indigo had to cancel pre-registrations in 2025.</div></td></tr>
      </table></div>
    <div class="panel" style="margin-top:16px"><h2>Opportunity cost</h2>
      <p class="body">Every ₹10k moved from 2025-style paid prospecting (₹274 per attendee: 36 attendees) to Squad Referrals (₹80: 125 attendees) buys about <b>+89 attendees</b>.</p></div>
    <div class="panel" style="margin-top:16px"><h2>Dependencies and overlap</h2>
      <ul class="small" style="margin-left:18px;line-height:1.45"><li>Referrals feed on registrants, so college contingents seed them</li><li>People reached by several channels count once (person ID); first-touch credit is not incremental proof</li><li>Ambassadors are kept to non-partner colleges to avoid overlap</li></ul></div>
  </div>
</div>
<div class="foot">Contribution, budget and ₹ / attendee: model/plan_model.py (base case, ₹3.0L incl. ₹20k reserve). 2025 figures observed in the RISA dataset. Confidence values are judgements based on the strength of 2025 evidence.</div>
</section>"""

def slide3():
    rows = [
        ('B3 Squad Referrals', 'Will registrants invite? Reward abuse', 'Invites per registrant; invited → registered (k-factor) by day 7', 'Cost / registration', '≤ ₹55', '> ₹90', '150 regs · weekly', 'Move ₹35k of reserve and stretch budget in', 'Add squad tiers; stop above ₹90'),
        ('B1 College Partner Network', 'Council sign-up pace; exam calendars', 'Councils signed per week; registrations in the 14 days after signing', 'Registrations vs plan-to-date', '≥ 110%', '< 80%', '200 regs · weekly', 'Release ₹35k stretch; add 15 colleges', 'Change captain incentive; drop councils with <10 registrations'),
        ('B4 Corridor Ambassadors', 'Ambassador churn and lead quality', 'Active ambassadors; registrations per ambassador per week', 'Registrations vs plan-to-date', '≥ 100%', '< 75%', '150 regs · weekly', 'Recruit 10 in the best colleges', 'Cut those under 4 per week; move budget to colleges'),
        ('B2 Show-up Engine', 'Delivery of WhatsApp templates; message fatigue', 'Share confirmed within 72h; reminder reply rate; gap vs 10% holdout', 'Confirmation rate, 7 days', '≥ 95%', '< 85%', '150 regs · twice weekly', 'Extend timed slots to all registrants', 'Roll back the template; restore email fallback'),
        ('B5 Paid retargeting', 'Show rate stays at 2025’s 50%', 'Confirmation rate of paid registrants; opt-out rate', '₹ / projected attendee', '≤ ₹160', '> ₹220', '₹15k spent · every 3 days', 'Hold flat: no scaling beyond ₹50k', 'Pause and move the rest to referrals'),
    ]
    trs = ''.join(f"<tr><td class='b'>{r[0]}</td><td class='small'>{r[1]}</td><td class='small'>{r[2]}</td><td class='small'>{r[3]}</td><td class='r good b'>{r[4]}</td><td class='r bad b'>{r[5]}</td><td class='small'>{r[6]}</td><td class='small good'>{r[7]}</td><td class='small bad'>{r[8]}</td></tr>" for r in rows)
    return f"""<section class="slide">
<div class="kicker">3 · How will we know what's working?</div>
<h1>Every bet has a pre-registered scale and stop rule, and leading indicators flag a problem within a week, not at the end</h1>
<p class="sub">We manage to projected verified attendees: registrations × confirmation quality × planned show rate. Confirmation is the earliest signal of attendance. In 2025, registrants who downloaded the brochure attended at 74.7%, against 61.9% for those who didn't.</p>
<div class="panel" style="margin-top:30px"><h2>Experiment rules (live in the Experiments page; verdicts recompute on every data change)</h2>
<table><tr><th style="width:230px">Bet</th><th>Critical variable / risk</th><th>Leading indicator (early)</th><th>Primary KPI</th><th class="r">Scale</th><th class="r">Stop</th><th>Min sample · review</th><th>If better</th><th>If worse</th></tr>{trs}</table></div>
<div class="grid" style="grid-template-columns: 1.55fr 1fr; margin-top:26px">
  <div class="panel"><h2>The weekly decision loop, built into the product</h2>
    <div class="loop">
      <div class="s"><b>1 · Measure</b>Daily facts per campaign: spend, people, registrations, status changes</div><div class="a">→</div>
      <div class="s"><b>2 · Detect</b>Metric engine: pace vs plan, 7-day confirmation, ₹ / attendee vs median; alerts fire</div><div class="a">→</div>
      <div class="s"><b>3 · Diagnose</b>AI analyst queries the same engine, finds when and where, reads campaign notes</div><div class="a">→</div>
      <div class="s"><b>4 · Decide</b>Proposes a task or budget move with impact; a human confirms</div><div class="a">→</div>
      <div class="s"><b>5 · Verify</b>Change is written, re-read and logged; the next week shows the effect</div>
    </div>
    <p class="small" style="margin-top:12px"><b>Cause, not correlation:</b> the Show-up Engine keeps a 10% holdout, and referrals are tested with a 2-week pre/post read in matched colleges. First-touch attribution is never treated as proof of incremental impact.</p>
  </div>
  <div class="panel"><h2>Stage gates</h2>
    <table><tr><td class="b" style="width:90px">Week 3</td><td class="small">Stop or change any bet past its stop rule with its minimum sample</td></tr>
    <tr><td class="b">Week 6</td><td class="small">Release the ₹1.1L stretch budget only if projection ≥ 95% of base and referral cost ≤ ₹55 per registration</td></tr>
    <tr><td class="b">Week 9</td><td class="small">Freeze acquisition and move spend to confirmation and waitlist release</td></tr></table>
    <p class="small" style="margin-top:12px"><b>Demo (simulated run):</b> on 18 Jan the 7-day confirmation rate fell from 95% to 62% across every channel. The analyst traced it to a WhatsApp template change and proposed an urgent fix worth about +374 projected attendees. The task was confirmed and verified in the database.</p>
  </div>
</div>
<div class="foot">Thresholds are stored in the app's experiments table, and the same rules drive the Experiments page and the AI analyst. 2025 brochure and show-rate figures are observational (RISA dataset). Mumbai in-flight figures in the demo are simulated and labelled as such.</div>
</section>"""

html = f"<!doctype html><html><head><meta charset='utf-8'><title>RISA Growth Strategy · Mrunal Pachpande</title><style>{CSS}</style></head><body>{slide1()}{slide2()}{slide3()}</body></html>"
out = ROOT / 'docs/slides.html'; out.write_text(html)
pdf = ROOT / 'docs/RISA_Growth_Strategy_Mrunal_Pachpande.pdf'
subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', f'--print-to-pdf={pdf}', str(out)], check=True, capture_output=True)
print('wrote', pdf)
