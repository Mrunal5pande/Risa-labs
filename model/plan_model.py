"""Canonical growth model for CampusFest Mumbai 2027. Every slide/README/app plan number comes from here."""
import json
# [C] historical per-channel economics, CampusFest 2025 (external people only, deduped)
H={ # spend, identified external people (first campaign), external registrations, verified external attendees
 'College Partnerships':(31000,500,450,385),'Student Referrals':(19000,410,350,275),'Campus Ambassadors':(42000,600,520,390),
 'Paid Social':(93000,960,680,340),'Creator Partners':(59000,490,350,175),'Organic Search':(14000,290,250,195),'Community Groups':(16000,250,200,165)}
HIST_WALKINS=125
ELASTICITY=0.25  # [A] unit cost rises as (spend ratio)^0.25 : doubling spend raises cost per identified person ~19%
def run(alloc, showup_pp, walkins, overrides={}):
    rows=[];tot=dict(spend=0,people=0,regs=0,att=0)
    for ch,(sp,pp,rg,at) in H.items():
        b=alloc.get(ch,0)
        if b<=0: continue
        cpi=sp/pp*(b/sp)**ELASTICITY
        reg_rate=overrides.get(ch,{}).get('reg_rate',rg/pp)
        show=min(0.90,overrides.get(ch,{}).get('show',at/rg)+showup_pp)
        people=b/cpi; regs=people*reg_rate; att=regs*show
        rows.append(dict(channel=ch,budget=b,cpi=round(cpi,1),people=round(people),reg_rate=round(reg_rate,3),regs=round(regs),show=round(show,3),attendees=round(att),cost_per_attendee=round(b/att)))
        for k,v in zip(['spend','people','regs','att'],[b,people,regs,att]): tot[k]+=v
    tot['att']+=walkins
    return rows,{k:round(v) for k,v in tot.items()}
PAID_RT={'Paid Social':{'reg_rate':0.75,'show':0.60}}  # [A] retargeting-only, warm audiences
base_alloc={'College Partnerships':80000,'Student Referrals':45000,'Campus Ambassadors':50000,'Paid Social':40000,'Organic Search':15000,'Community Groups':15000}
base_fixed={'Show-up Engine':35000,'Experiment reserve':20000}
stretch_alloc={'College Partnerships':135000,'Student Referrals':80000,'Campus Ambassadors':70000,'Paid Social':50000,'Organic Search':15000,'Community Groups':15000}
stretch_fixed={'Show-up Engine':45000,'Experiment reserve':0}
hist_rows,hist_tot=run({k:v[0] for k,v in H.items()},0,HIST_WALKINS)
b_rows,b_tot=run(base_alloc,0.06,150,PAID_RT); s_rows,s_tot=run(stretch_alloc,0.08,175,PAID_RT)
out=dict(historical=dict(rows=hist_rows,total=hist_tot),
 base=dict(rows=b_rows,total=b_tot,fixed=base_fixed,budget=sum(base_alloc.values())+sum(base_fixed.values())),
 stretch=dict(rows=s_rows,total=s_tot,fixed=stretch_fixed,budget=sum(stretch_alloc.values())+sum(stretch_fixed.values())))
for k in ['historical','base','stretch']:
    o=out[k]; print('==',k,o.get('budget',''),o['total'])
    for r in o['rows']: print('  ',r)
json.dump(out,open('plan.json','w'),indent=1)

# ---- Bets: contribution to base case, confidence, prioritisation score
no_engine=run(base_alloc,0.0,150,PAID_RT)[1]['att']
engine_contrib=b_tot['att']-no_engine
by={r['channel']:r for r in b_rows}
BETS=[
 dict(id='B1',name='College Partner Network',channel='College Partnerships',budget=80000,contrib=by['College Partnerships']['attendees'],confidence=0.8,weeks_to_signal=3,risk='Council sign-up pace; exam calendars',decision='Double down'),
 dict(id='B2',name='Sign-up & Show-up Engine',channel='(all registrants)',budget=35000,contrib=engine_contrib,confidence=0.7,weeks_to_signal=2,risk='Message fatigue; WhatsApp template approval; form change hurts trust',decision='Double down'),
 dict(id='B3',name='Squad Referrals (reward on attendance)',channel='Student Referrals',budget=45000,contrib=by['Student Referrals']['attendees'],confidence=0.65,weeks_to_signal=2,risk='Reward abuse; loop k-factor below 0.3',decision='Test first, then scale'),
 dict(id='B4',name='Corridor Ambassadors (slab pay per attendee)',channel='Campus Ambassadors',budget=50000,contrib=by['Campus Ambassadors']['attendees'],confidence=0.6,weeks_to_signal=3,risk='Ambassador churn; quality of leads',decision='Fund at limited level'),
 dict(id='B5',name='Paid Social, retargeting only',channel='Paid Social',budget=40000,contrib=by['Paid Social']['attendees'],confidence=0.45,weeks_to_signal=1,risk='Show rate stays at 50%; audience too small',decision='Limited, CPA-gated'),
]
for b in BETS:
    b['att_per_10k']=round(b['contrib']/(b['budget']/10000),1)
    b['score']=round(b['att_per_10k']*b['confidence']/(1+0.1*b['weeks_to_signal']),1)
out['bets']=BETS; out['engine_contrib']=engine_contrib; out['no_engine_total']=no_engine
out['rejected']=[dict(name='Macro creator partnerships',why='2025: Rs 337 per attendee, 50% show rate, 43 opt-outs; Rs 59k moved to colleges and referrals'),
 dict(name='Broad paid prospecting',why='2025: Rs 93k for 340 attendees (Rs 274 each); 117 of 229 opt-outs; only retargeting survives, under a cost guardrail'),
 dict(name='Open, unregistered entry',why='Removes the measurable funnel and creates crowd-safety risk (Mood Indigo 2025 cancelled pre-registrations after gate overcrowding)')]
json.dump(out,open('plan.json','w'),indent=1)
print('engine contrib',engine_contrib)
for b in BETS: print(b['id'],b['name'],b['budget'],b['contrib'],b['att_per_10k'],b['confidence'],b['score'])
