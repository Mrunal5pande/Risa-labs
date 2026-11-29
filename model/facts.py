import pandas as pd, json, sys, collections
x=pd.ExcelFile(sys.argv[1])
P=x.parse('People'); R=x.parse('Registrations'); H=x.parse('Registration History').drop_duplicates('history_id')
C=x.parse('Check-ins').drop_duplicates('event_id'); D=x.parse('Daily Marketing').drop_duplicates('activity_id'); I=x.parse('Interest and Engagement').drop_duplicates('interaction_id')
ext=set(P[P.person_type=='external'].person_id)
F=collections.defaultdict(lambda: collections.defaultdict(int))
day=lambda t: pd.Timestamp(t).strftime('%Y-%m-%d')
for r in D.itertuples():
    k=(r.campaign_id,day(r.activity_date)); f=F[k]
    f['impressions']+=r.impressions; f['clicks']+=r.clicks; f['reach']+=r.reported_reach; f['sessions']+=r.landing_page_sessions; f['reg_starts']+=r.registration_starts; f['spend']+=r.marketing_spend_inr
for r in P[(P.person_type=='external')&P.first_campaign_id.notna()].itertuples(): F[(r.first_campaign_id,day(r.first_seen_at))]['new_people']+=1
Rx=R[R.person_id.isin(ext)]; rc=dict(zip(Rx.registration_id,Rx.campaign_id))
for r in Rx.itertuples(): F[(r.campaign_id,day(r.registered_at))]['new_regs']+=1
Hx=H[H.registration_id.isin(rc)].sort_values(['registration_id','effective_at','history_id'])
prev={}
for r in Hx.itertuples():
    k=(rc[r.registration_id],day(r.effective_at)); p=prev.get(r.registration_id)
    if p: F[k][p+'_d']-=1
    F[k][r.status+'_d']+=1; prev[r.registration_id]=r.status
att=C[(C.result=='admitted')&(C.verification=='verified')&C.person_id.isin(ext)].sort_values('occurred_at').drop_duplicates('person_id')
for r in att.itertuples(): F[(r.campaign_id if isinstance(r.campaign_id,str) else 'C00',day(r.occurred_at))]['attendees']+=1
# repeat visits (second-day admissions) for capacity analysis
allatt=C[(C.result=='admitted')&(C.verification=='verified')&C.person_id.isin(ext)].assign(d=lambda d: d.occurred_at.dt.strftime('%Y-%m-%d')).drop_duplicates(['person_id','d'])
for r in allatt.itertuples(): F[(r.campaign_id if isinstance(r.campaign_id,str) else 'C00',r.d)]['visits']+=1
Ie=I[I.person_id.isin(ext)]
oo=Ie[Ie.event_type=='opted_out'].sort_values('occurred_at').drop_duplicates('person_id')
for r in oo.itertuples(): F[(r.campaign_id,day(r.occurred_at))]['opt_outs']+=1
sig=Ie[Ie.event_type.isin(['brochure_download','event_question_submitted'])]
for r in sig.itertuples(): F[(r.campaign_id,day(r.occurred_at))]['intent_signals']+=1
COLS=['impressions','clicks','reach','sessions','reg_starts','spend','new_people','new_regs','interested_d','confirmed_d','cancelled_d','waitlisted_d','attendees','visits','opt_outs','intent_signals']
rows=[[k[0],k[1]]+[F[k][c] for c in COLS] for k in sorted(F)]
json.dump(dict(cols=COLS,rows=rows),open('hist_facts.json','w'),separators=(',',':'))
df=pd.DataFrame([r[2:] for r in rows],columns=COLS); print(len(rows),'rows'); print(df.sum().to_dict())
