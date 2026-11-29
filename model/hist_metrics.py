import pandas as pd, json, sys
x=pd.ExcelFile(sys.argv[1])
P=x.parse('People'); R=x.parse('Registrations'); H=x.parse('Registration History').drop_duplicates('history_id')
C=x.parse('Check-ins').drop_duplicates('event_id'); D=x.parse('Daily Marketing').drop_duplicates('activity_id'); I=x.parse('Interest and Engagement')
ext=set(P[P.person_type=='external'].person_id)
att=C[(C.result=='admitted')&(C.verification=='verified')&C.person_id.isin(ext)]
attp=set(att.person_id)
Rx=R[R.person_id.isin(ext)]
lat=H.sort_values(['effective_at','history_id']).groupby('registration_id').tail(1).set_index('registration_id').status
Rx=Rx.assign(final=Rx.registration_id.map(lat), attended=Rx.person_id.isin(attp))
print(pd.crosstab(Rx.final,Rx.attended,margins=True))
ever_conf=set(H[H.status=='confirmed'].registration_id)
print('ever confirmed & cancelled final', (Rx.final=='cancelled').sum(), 'of which were ever confirmed', Rx[(Rx.final=='cancelled')].registration_id.isin(ever_conf).sum())
two=att.assign(d=att.occurred_at.dt.date).groupby('person_id').d.nunique(); print('days attended dist',two.value_counts().to_dict())
print('day1/day2 unique',att.assign(d=att.occurred_at.dt.date).groupby('d').person_id.nunique().to_dict())
# lead time reg->event and show rate by lead time bucket
Rx['lead']=(pd.Timestamp('2025-04-12')-Rx.registered_at).dt.days
Rx['bucket']=pd.cut(Rx.lead,[-1,7,14,28,56,200],labels=['0-7d','8-14d','15-28d','29-56d','57d+'])
print(Rx.groupby('bucket',observed=True).attended.agg(['count','mean']).round(3))
# nurture email effect (observational)
em=I[I.event_type=='nurture_email_clicked'].person_id.unique()
print('show rate, clicked nurture email', Rx[Rx.person_id.isin(em)].attended.mean().round(3), 'not', Rx[~Rx.person_id.isin(em)].attended.mean().round(3))
q=I[I.event_type=='event_question_submitted'].person_id.unique(); print('asked question show', Rx[Rx.person_id.isin(q)].attended.mean().round(3))
b=I[I.event_type=='brochure_download'].person_id.unique(); print('brochure show', Rx[Rx.person_id.isin(b)].attended.mean().round(3), 'no',Rx[~Rx.person_id.isin(b)].attended.mean().round(3))
# unregistered interested (L ids) by campaign
L=P[P.person_id.str.startswith('L')]; print('L people (interested, never registered)',len(L), L.first_campaign_id.value_counts().to_dict())
