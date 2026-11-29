"""Simulated in-flight data for CampusFest Mumbai 2027 (clearly labelled origin='simulated').
Shape: cumulative registrations follow t^1.3 (fitted to 2025 weekly curve). Deviations are deliberate and documented."""
import json, random, datetime as dt
random.seed(2027)
plan=json.load(open('plan.json'))['base']['rows']; P={r['channel']:r for r in plan}
START=dt.date(2026,12,7); CLOSE=dt.date(2027,2,19); TODAY=dt.date(2027,1,24)
N=(CLOSE-START).days+1
def share(d0,d1): # share of plan between day index d0..d1 (inclusive), curve t^1.3
    f=lambda i: (i/N)**1.3
    return f(d1+1)-f(d0)
camp=[ # id, plan channel, people pace, spend pace, confirm base
 ('M01','College Partnerships',1.06,1.00),('M03','Student Referrals',1.28,1.05),('M04','Campus Ambassadors',0.80,0.95),
 ('M05','Paid Social',0.70,1.08),('M06','Organic Search',1.00,0.90),('M07','Community Groups',0.95,1.00)]
# impressions per identified person, CTR and sessions per click: 2025 observed per channel
DIGI={'College Partnerships':(300,0.045,0.78),'Student Referrals':(177,0.048,0.75),'Campus Ambassadors':(228,0.036,0.76),'Paid Social':(250,0.021,0.77),'Organic Search':(236,0.035,0.79),'Community Groups':(263,0.038,0.77)}
# impressions per identified person ~ 2025 ratios; CTR; sessions/click
BUG=dt.date(2027,1,18)  # confirmations collapse after WhatsApp template v2 switch (note logged on M02)
rows=[]
for cid,ch,pace,space in camp:
    p=P[ch]; pend={}
    for i in range((TODAY-START).days+1):
        d=START+dt.timedelta(days=i); sh=share(i,i); n=lambda: random.uniform(0.82,1.18)
        people=round(p['people']*sh*pace*n()); regs=round(people*p['reg_rate']*random.uniform(0.9,1.1))
        if cid=='M05': regs=round(people*0.68*random.uniform(0.9,1.1))
        spend=round(p['budget']*sh*space*random.uniform(0.85,1.15)/100)*100
        ipp,ctr,spc=DIGI[ch]; imp=round(people*ipp*n()*(1.4 if cid=='M05' else 1)); clk=round(imp*ctr*n()); ses=round(clk*spc)
        cr=0.93 if d<BUG else 0.62
        if cid=='M05': cr=cr-0.06
        conf=round(regs*cr*random.uniform(0.95,1.05)); canc=1 if random.random()<regs*0.01 else 0
        opt=round(people*(0.11 if cid=='M05' else 0.03)*n()); sig=round(people*(0.42 if cid=='M05' else 0.62)*n())
        rows.append([cid,d.isoformat(),imp,clk,round(imp*0.62),ses,round(regs*1.9),spend,people,regs,regs-conf,conf-canc,canc,0,0,0,opt,sig])
# Show-up engine: tooling + messaging spend, no acquisition
for i in range((TODAY-START).days+1):
    d=START+dt.timedelta(days=i)
    rows.append(['M02',d.isoformat(),0,0,0,0,0,(8000 if i==0 else 0)+round(27000*share(i,i)/100)*100]+[0]*10)
COLS=['impressions','clicks','reach','sessions','reg_starts','spend','new_people','new_regs','interested_d','confirmed_d','cancelled_d','waitlisted_d','attendees','visits','opt_outs','intent_signals']
json.dump(dict(cols=COLS,rows=rows),open('sim_facts.json','w'),separators=(',',':'))
import collections; T=collections.defaultdict(lambda:[0]*16)
for r in rows:
    for j in range(16): T[r[0]][j]+=r[2+j]
s_to=share(0,(TODAY-START).days)
print('plan share to date',round(s_to,3))
for c,v in sorted(T.items()):
    print(c,dict(zip(['spend','people','regs','conf'],[v[5],v[6],v[7],v[9]])))
