"""Ambassador payout slabs (B4) and registration-form upside (B2). Adds 'slabs' and 'form' blocks to plan.json."""
import json, math
from statistics import NormalDist
plan = json.load(open('plan.json'))
B4 = next(r for r in plan['base']['rows'] if r['channel'] == 'Campus Ambassadors')
N_AMB, TOTAL = 40, B4['attendees']            # [C] plan: 480 verified attendees from 40 ambassadors (avg 12)
SIGMA = 0.8                                   # [A] lognormal spread: top 20% of ambassadors bring ~45% of attendees
z = [NormalDist().inv_cdf((i + 0.5) / N_AMB) for i in range(N_AMB)]
raw = [math.exp(SIGMA * x) for x in z]
dist = [round(r / sum(raw) * TOTAL) for r in raw]
dist[-1] += TOTAL - sum(dist)
dist.sort(reverse=True)
top20 = sum(dist[:N_AMB // 5]) / TOTAL
SLABS = [(1, 10, 30), (11, 25, 40), (26, None, 55)]   # marginal: rate applies only to attendees inside the slab
CAP = 2500                                            # per-ambassador cap (Rs)
FLAT = 40
def payout(n):
    p = 0
    for lo, hi, rate in SLABS:
        top = n if hi is None else min(n, hi)
        if top >= lo: p += (top - lo + 1) * rate
    return min(p, CAP)
slab_total = sum(payout(n) for n in dist); flat_total = FLAT * TOTAL
examples = {n: payout(n) for n in [5, 10, 15, 25, 30, 50]}
# Upside (not in base): ambassadors within 5 of the next slab push +20% harder [A]
lift = [n * 1.2 if any(hi and hi - 5 < n <= hi for _, hi, _ in SLABS) else n for n in dist]
upside_att = round(sum(lift) - TOTAL)
# Registration form (B2). 2025 observed: 5,548 starts -> 2,800 registrations (50.5%) [C]
H = dict(sessions=24645, starts=5548, regs=2800)
base_regs = plan['base']['total']['regs']; base_att = plan['base']['total']['att'] - 150
INCREMENTAL = 0.5     # [A] half of extra completions are new people (others would have finished in a later session)
form = []
for target in [0.55, 0.60, 0.65]:
    extra_regs = base_regs * (target / 0.505 - 1) * INCREMENTAL
    form.append(dict(completion=target, extra_regs=round(extra_regs), extra_att=round(extra_regs * base_att / base_regs)))
plan['slabs'] = dict(slabs=[dict(from_=lo, to=hi, rate=r) for lo, hi, r in SLABS], cap=CAP, flat_rate=FLAT, ambassadors=N_AMB,
    distribution=dist, top20_share=round(top20, 3), slab_total=slab_total, flat_total=flat_total, examples=examples,
    upside_attendees=upside_att, upside_cost=sum(payout(round(n)) for n in lift) - slab_total, fixed_costs=50000 - slab_total)
plan['form'] = dict(hist=H, completion_2025=round(H['regs'] / H['starts'], 3), start_rate_2025=round(H['starts'] / H['sessions'], 3),
    abandoned_2025=H['starts'] - H['regs'], incrementality=INCREMENTAL, scenarios=form)
json.dump(plan, open('plan.json', 'w'), indent=1)
print('dist', dist, 'top20', round(top20, 3)); print('slab', slab_total, 'flat', flat_total, 'examples', examples)
print('upside', upside_att, plan['slabs']['upside_cost']); print('form', form, base_regs, base_att)
