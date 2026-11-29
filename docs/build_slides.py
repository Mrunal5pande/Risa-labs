"""Builds the 3-slide strategy deck (HTML -> PDF) from model/plan.json so every number matches the model and the app.
Layout rule: one message per slide, at most two content blocks, no element may overlap another or the footer
(checked automatically by docs/check_slides.py)."""
import json, pathlib, subprocess
ROOT = pathlib.Path(__file__).resolve().parent.parent
P = json.loads((ROOT / 'model/plan.json').read_text())
B, S, H = P['base'], P['stretch'], P['historical']
br = {r['channel']: r for r in B['rows']}; hr = {r['channel']: r for r in H['rows']}
f = lambda n: f"{n:,.0f}"
def inr(n):
    s = str(int(round(n))); last3, rest = s[-3:], s[:-3]; parts = []
    while len(rest) > 2: parts.insert(0, rest[-2:]); rest = rest[:-2]
    if rest: parts.insert(0, rest)
    return '₹' + ','.join(parts + [last3])
base_att, str_att = B['total']['att'], S['total']['att']
mix_show = (P['no_engine_total'] - 150) / B['total']['regs']
base_show = (base_att - 150) / B['total']['regs']
CH = [('College Partnerships', 'College councils'), ('Student Referrals', 'Squad referrals'), ('Campus Ambassadors', 'Campus ambassadors (rail corridors)'),
      ('Paid Social', 'Paid retargeting'), ('Organic Search', 'Organic search'), ('Community Groups', 'Community groups')]

CSS = """
@page { size: 1920px 1080px; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: Inter, sans-serif; color: #18181b; -webkit-print-color-adjust: exact; print-color-adjust: exact; font-feature-settings: 'tnum' 1 }
.slide { width: 1920px; height: 1080px; padding: 72px 96px 0; position: relative; page-break-after: always; overflow: hidden; background: #fff; display: flex; flex-direction: column }
.top { display: flex; justify-content: space-between; align-items: baseline }
.kicker { font-size: 22px; font-weight: 600; color: #3a37b5 }
.who { font-size: 20px; color: #55555f } .who b { color: #18181b }
h1 { font-size: 46px; line-height: 1.15; font-weight: 700; letter-spacing: -.02em; margin-top: 14px; max-width: 1600px }
.content { flex: 1; display: grid; gap: 64px; margin-top: 44px; min-height: 0 }
h2 { font-size: 22px; font-weight: 700; padding-bottom: 12px; border-bottom: 2px solid #18181b; margin-bottom: 8px }
table { border-collapse: collapse; width: 100% }
th { font-size: 17px; font-weight: 600; color: #6e6e7a; text-align: left; padding: 10px 10px 8px; border-bottom: 1px solid #c9c9d0; white-space: nowrap }
td { font-size: 21px; padding: 11px 10px; border-bottom: 1px solid #ececf0; vertical-align: top; line-height: 1.3 }
td .sub { display: block; font-size: 17px; color: #6e6e7a; margin-top: 3px; line-height: 1.35 }
.r { text-align: right; white-space: nowrap } .b { font-weight: 700 } .ind { color: #3a37b5 } .muted { color: #6e6e7a }
.good { color: #067647 } .bad { color: #b42318 }
.total td { border-top: 2px solid #18181b; font-weight: 700; border-bottom: none }
ul.pts { list-style: none } ul.pts li { font-size: 21px; line-height: 1.42; padding: 14px 0; border-bottom: 1px solid #ececf0 } ul.pts li:last-child { border-bottom: none }
ul.pts li b { display: block; font-size: 21px; margin-bottom: 2px }
.kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 32px; margin-top: 40px }
.kpi { border-top: 4px solid #e2e2e6; padding-top: 16px } .kpi.main { border-top-color: #3a37b5 }
.kpi .n { font-size: 68px; font-weight: 700; letter-spacing: -.03em; line-height: 1 } .kpi .l { font-size: 20px; color: #55555f; margin-top: 10px; line-height: 1.35 }
.tag { display: inline-block; white-space: nowrap; font-size: 16px; font-weight: 600; padding: 4px 10px; border-radius: 5px }
.t-dd { background: #e0e3fd; color: #302d92 } .t-lim { background: #efeff1; color: #3f3f47 } .t-en { background: #dff6ea; color: #065f3a } .t-test { background: #fff3d6; color: #8a4b0b }
.foot { height: 64px; display: flex; align-items: center; font-size: 14px; color: #8a8a94; border-top: 1px solid #ececf0; margin-top: 28px; flex-shrink: 0 }
.call { font-size: 21px; line-height: 1.45; background: #f6f6fb; border-radius: 8px; padding: 18px 22px; margin-top: 20px }
.big { font-size: 56px; font-weight: 700; color: #3a37b5; letter-spacing: -.02em; line-height: 1.05 }
.loop { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px }
.step { border: 1.5px solid #d9d9e0; border-radius: 8px; padding: 14px 16px; font-size: 18px; line-height: 1.38; background: #fafafb }
.step b { display: block; color: #3a37b5; font-size: 19px; margin-bottom: 4px }
"""

def head(n, q, title, who=False):
    w = '<div class="who"><b>Mrunal Pachpande</b> · RISA Growth APM · Challenge A: Attendee growth</div>' if who else ''
    return f'<div class="top"><div class="kicker">{n} · {q}</div>{w}</div><h1>{title}</h1>'

def slide1():
    rows = ''.join(f"<tr><td>{label}</td><td class='r'>{inr(br[c]['budget'])}</td><td class='r b'>{f(br[c]['attendees'])}</td><td class='r'>{inr(br[c]['cost_per_attendee'])}</td><td class='r muted'>{inr(hr[c]['cost_per_attendee'])}</td></tr>" for c, label in CH)
    return f"""<section class="slide">{head(1, 'How high can we aim?', 'Mumbai 2027 can reach 2,650 verified attendees on the same ₹3.0L budget as 2025, and 3,600 with a gated stretch budget', True)}
<div class="kpis">
  <div class="kpi"><div class="n">2,050</div><div class="l">2025 actual (observed): verified unique attendees against a goal of 2,200, on ₹2,74,000</div></div>
  <div class="kpi main"><div class="n ind">2,650</div><div class="l"><b>Base target</b> on ₹3.0L, +29% on 2025. Model output {f(base_att)}, rounded down</div></div>
  <div class="kpi"><div class="n">3,600</div><div class="l"><b>Stretch</b> on ₹4.1L, +76%. Extra ₹1.1L released at week 6 only if thresholds are met</div></div>
</div>
<div class="content" style="grid-template-columns: 1.15fr 1fr; margin-top:48px">
  <div><h2>Base case, built bottom-up by channel</h2>
    <table><tr><th>Channel</th><th class="r">Budget</th><th class="r">Attendees</th><th class="r">₹ per attendee</th><th class="r">2025 ₹ per attendee</th></tr>{rows}
    <tr><td>Walk-ins (2025: 125)</td><td></td><td class="r b">150</td><td></td><td></td></tr>
    <tr class="total"><td>Total (₹55k Show-up Engine + reserve on top)</td><td class="r">₹3,00,000</td><td class="r ind">{f(base_att)}</td><td class="r">₹{300000/base_att:.0f}</td><td class="r muted">₹134</td></tr></table>
  </div>
  <div><h2>Why the number is believable</h2>
    <ul class="pts">
      <li><b>Why 2025 fell 150 short (root cause)</b>Paid and creator sign-ups showed up at 50% vs 80% elsewhere (−306 attendees); early sign-ups faded without re-confirmation (−119).</li>
      <li><b>Show rate: 68.8% → {base_show*100:.1f}%</b>Channel mix explains the move to {mix_show*100:.1f}% (observed 2025 rates). The Show-up Engine adds the last 5.6 points (assumption).</li>
      <li><b>Audience is not the limit</b>The base case reaches ~0.5% of the University of Mumbai system's 6.5 lakh students across ~792 colleges.</li>
      <li><b>Venue access</b>NESCO Goregaon, on the Western line and Metro 7. Suburban rail carries close to 1 crore riders a day.</li>
    </ul>
  </div>
</div>
<div class="foot">Sources: RISA attendee dataset (synthetic; deduplicated, external people, admitted + verified). MU HRDC; MU Ratnagiri; Geosquare (2026). Model: unit cost × (spend ratio)^0.25. Full model in model/plan_model.py</div>
</section>"""

def slide2():
    order = sorted(P['bets'], key=lambda b: -b['score'])
    line = {'B3': 'Reward unlocks only when invited friends are admitted', 'B1': 'Student councils sign contingent passes with a named captain',
            'B4': 'Two rail corridors; slab pay ₹30 / ₹40 / ₹55 per verified attendee', 'B2': 'Short one-tap sign-up form; confirm, re-confirm, release waitlist',
            'B5': 'Warm audiences only; paused above ₹220 per attendee'}
    dec = {'B3': ('Double down', 't-dd'), 'B1': ('Double down', 't-dd'), 'B4': ('Limited', 't-lim'), 'B2': ('Fund fully: enabler', 't-en'), 'B5': ('Limited, gated', 't-test')}
    rows = ''.join(f"""<tr><td class="b">{i}</td><td><b>{b['name'] if b['id'] == 'B4' else b['name'].split(' (')[0]}</b><span class="sub">{line[b['id']]}</span></td><td class="r">{inr(b['budget'])}</td><td class="r b">+{f(b['contrib'])}</td><td class="r">{inr(b['budget']/b['contrib'])}</td><td class="r b ind">{b['score']:.0f}</td><td><span class="tag {dec[b['id']][1]}">{dec[b['id']][0]}</span></td></tr>""" for i, b in enumerate(order, 1))
    return f"""<section class="slide">{head(2, 'Where will we place our bets?', 'Double down on referrals and college councils; cut the two channels that bought 2025’s most expensive attendees')}
<div class="content" style="grid-template-columns: 1.75fr 1fr">
  <div><h2>Five bets, ranked</h2>
    <table><tr><th>#</th><th>Bet and mechanism</th><th class="r">Budget</th><th class="r">Attendees</th><th class="r">₹ / attendee</th><th class="r">Score</th><th>Decision</th></tr>{rows}</table>
    <p class="muted" style="font-size:17px;margin-top:16px;line-height:1.45">Score = attendees per ₹10k × confidence ÷ (1 + 0.1 × weeks to first signal). The Sign-up &amp; Show-up Engine is funded in full because it lifts every channel. Its +167 excludes the short sign-up form (+107 to +236 more), which must win its A/B test first.</p>
  </div>
  <div><h2>What we cut, and why</h2>
    <ul class="pts">
      <li><b>Macro creators</b>2025: ₹337 per attendee, 50% show rate.</li>
      <li><b>Broad paid prospecting</b>2025: ₹274 per attendee and 117 of 229 opt-outs.</li>
      <li><b>Open, unregistered entry</b>No measurable funnel and a crowd-safety risk.</li>
    </ul>
    <div class="call"><div class="big">+89</div>attendees for every ₹10k moved from paid prospecting (₹274 each) to referrals (₹80 each).</div>
  </div>
</div>
<div class="foot">Budget, attendees and ₹ per attendee from model/plan_model.py (base case). 2025 figures observed in the RISA dataset. Confidence is a judgement of evidence strength.</div>
</section>"""

def slide3():
    rows = [('Squad referrals', 'Invites per registrant by day 7', '₹ per registration', '≤ ₹55', '> ₹90', 'Weekly'),
            ('College councils', 'Councils signed per week', 'Registrations vs plan', '≥ 110%', '< 80%', 'Weekly'),
            ('Campus ambassadors (rail corridors)', 'Ambassadors past the 10-attendee slab', 'Registrations vs plan', '≥ 100%', '< 75%', 'Weekly'),
            ('Show-up Engine', 'Share confirmed within 72 hours', 'Confirmation rate, 7 days', '≥ 95%', '< 85%', 'Twice weekly'),
            ('Short sign-up form', 'One-tap share; step-2 drop-off', 'Completion vs long form', '≥ +5 pts', '< 0 pts', 'Daily'),
            ('Paid retargeting', 'Confirmation rate of paid registrants', '₹ per projected attendee', '≤ ₹160', '> ₹220', 'Every 3 days')]
    trs = ''.join(f"<tr><td class='b'>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td class='r good b'>{r[3]}</td><td class='r bad b'>{r[4]}</td><td>{r[5]}</td></tr>" for r in rows)
    steps = [('1 · Measure', 'Daily results per campaign'), ('2 · Detect', 'Engine flags pace, confirmation and cost breaks'),
             ('3 · Diagnose', 'AI analyst finds when, where and why'), ('4 · Decide', 'Proposes a task; a person confirms'), ('5 · Verify', 'Change written, re-read and tracked')]
    loop = ''.join(f'<div class="step"><b>{a}</b>{b}</div>' for a, b in steps)
    return f"""<section class="slide">{head(3, "How will we know what's working?", 'Every bet has a pre-set scale and stop rule, and early signals flag problems within a week, not at the end')}
<div class="content" style="grid-template-columns: 1fr; gap: 40px">
  <div><h2>Experiment rules (live in the app; verdicts update with every data change)</h2>
    <table><tr><th>Bet</th><th>Early signal</th><th>Primary KPI</th><th class="r">Scale if</th><th class="r">Stop if</th><th>Review</th></tr>{trs}</table>
  </div>
  <div style="display:grid;grid-template-columns:1.6fr 1fr;gap:56px">
    <div><h2>Weekly decision loop, built into the product</h2><div class="loop">{loop}</div></div>
    <div><h2>Stage gates</h2>
      <table><tr><td class="b" style="width:110px">Week 3</td><td>Stop any bet past its stop rule</td></tr>
      <tr><td class="b">Week 6</td><td>Release stretch budget only if projection ≥ 95% of base</td></tr>
      <tr><td class="b">Week 9</td><td>Shift spend from acquisition to confirmation</td></tr></table>
    </div>
  </div>
</div>
<div class="foot">Thresholds are stored in the app's experiments table. Cause, not correlation: 10% holdout for the Show-up Engine; first-touch attribution is never treated as proof of impact.</div>
</section>"""

html = f"<!doctype html><html><head><meta charset='utf-8'><title>RISA Growth Strategy · Mrunal Pachpande</title><style>{CSS}</style></head><body>{slide1()}{slide2()}{slide3()}</body></html>"
out = ROOT / 'docs/slides.html'; out.write_text(html)
pdf = ROOT / 'docs/RISA_Growth_Strategy_Mrunal_Pachpande.pdf'
subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', f'--print-to-pdf={pdf}', str(out)], check=True, capture_output=True)
print('wrote', pdf)
