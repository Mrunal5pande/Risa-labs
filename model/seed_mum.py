import json, datetime as dt
plan=json.load(open('plan.json')); B={r['channel']:r for r in plan['base']['rows']}
S=json.load(open('sim_facts.json')); START=dt.date(2026,12,7)
q=lambda s: "'"+str(s).replace("'","''")+"'" if s is not None else 'null'
C=[ # id,name,channel,segment,objective,bet,owner,status,budget,plan channel,notes
('M01','College Partner Network','college_partners','Student councils & fest committees at ~150 University of Mumbai colleges within 60 min of NESCO by Western line / Metro 7','Sign councils to group (contingent) registrations with a named college captain','B1','T03','active',80000,'College Partnerships','Target 40 signed colleges. Contingent pass = 10+ registrations, priority entry lane.'),
('M02','Show-up Engine','lifecycle','Every registrant across all channels','Raise registration to attendance: confirm within 72h, re-confirm 7 days out, release waitlist, timed entry slots','B2','T00','active',35000,None,'17 Jan 2027: switched confirmation flow to WhatsApp template v2 (new approval); email fallback disabled to cut cost.'),
('M03','Squad Referrals','referrals','Friends of registered students; reward unlocks only when the friend is admitted','Turn each registrant into 3 invited friends; pay on verified attendance, not sign-up','B3','T06','active',45000,'Student Referrals','Reward: fast-track lane + merch for 3 attended friends.'),
('M04','Corridor Ambassadors','ambassadors','Ambassadors at colleges along Andheri-Borivali and Dadar-Thane corridors','Peer promotion, paid per verified attendee (Rs 40) instead of a flat fee','B4','T05','active',50000,'Campus Ambassadors','28 ambassadors onboarded of 40 planned.'),
('M05','Paid Social Retargeting','paid_social','Warm audiences only: site visitors, brochure downloaders, lookalikes of 2025 attendees','Capture people who already showed intent; spend gated by cost per projected attendee','B5','T04','active',40000,'Paid Social','Guardrail: pause if cost per projected attendee > Rs 220 for 7 days after Rs 15k spend.'),
('M06','Organic Search','organic','Students searching for Mumbai college fests in Feb','Always-on: event pages, FAQs, travel guide','','T04','active',15000,'Organic Search',''),
('M07','Community Groups','community','Dance, music, gaming and coding communities in Mumbai','Always-on: community partners with opt-out respected','','T05','active',15000,'Community Groups',''),
('M00','Unattributed walk-ins','walk_in','Visitors admitted without registration','Not a campaign. Planned at 150 (2025: 125).','','T00','planned',0,None,'')]
sql=["select set_config('app.seeding','on',true);","delete from seed_campaigns; delete from seed_funnel; delete from seed_tasks; delete from seed_experiments;"]
for c in C:
    p=B.get(c[9]) if c[9] else None
    tp,tr,ta,sh=(p['people'],p['regs'],p['attendees'],p['show']) if p else ((0,0,plan['engine_contrib'],None) if c[0]=='M02' else (0,0,150,None))
    sql.append(f"insert into seed_campaigns(id,edition_id,name,channel,segment,objective,bet_id,owner_id,status,budget_inr,target_people,target_regs,target_attendees,expected_show_rate,start_date,end_date,notes,is_system,origin) values ({q(c[0])},'MUM27',{q(c[1])},{q(c[2])},{q(c[3])},{q(c[4])},{q(c[5] or None)},{q(c[6])},{q(c[7])},{c[8]},{tp},{tr},{ta},{sh if sh is not None else 'null'},'2026-12-07','2027-02-21',{q(c[10])},{'true' if c[0]=='M00' else 'false'},'simulated');")
rows=[[int(r[0][1:]),(dt.date.fromisoformat(r[1])-START).days]+r[2:] for r in S['rows']]
sql.append("insert into seed_funnel(edition_id,campaign_id,day,impressions,clicks,reach,sessions,reg_starts,spend_inr,new_people,new_regs,interested_d,confirmed_d,cancelled_d,waitlisted_d,attendees,visits,opt_outs,intent_signals,origin) select 'MUM27','M0'||(r->>0), date '2026-12-07'+(r->>1)::int,"+",".join(f"(r->>{i})::int" for i in range(2,18))+",'simulated' from jsonb_array_elements('"+json.dumps(rows,separators=(',',':'))+"'::jsonb) r;")
T=[ # title, campaign, owner, priority, status, due, desc, depends(index)
('Sign 40 college councils (contingent MoUs)','M01','T03','high','in_progress','2027-01-31','Track signed vs pitched; 26 signed so far.',None),
('Publish contingent pass rules & captain kit','M01','T03','medium','done','2026-12-20','Group of 10+ gets priority lane; captain dashboard link.',None),
('Exam-calendar check for top 20 colleges','M01','T00','medium','done','2026-12-15','Avoid colleges with internals in week of 15 Feb.',None),
('Weekly college leaderboard post','M01','T03','low','todo','2027-01-27','',None),
('Get WhatsApp templates approved (confirm, re-confirm, reminder)','M02','T06','urgent','done','2027-01-16','Template v2 approved 16 Jan.',None),
('Set up 10% holdout for reminder A/B','M02','T00','high','done','2026-12-10','Holdout group receives email only.',None),
('Timed entry slots in confirmation flow','M02','T06','high','todo','2027-02-05','Reduces gate crush; 4 slots per day.',None),
('Waitlist auto-release 48h before event','M02','T00','medium','todo','2027-02-12','2025: 88 waitlisted were never admitted.',None),
('Referral reward fraud rules (1 device, verified admission)','M03','T06','high','done','2026-12-12','',None),
('Add referral nudge on confirmation screen','M03','T06','medium','in_progress','2027-01-29','',None),
('Onboard remaining 12 ambassadors','M04','T05','high','in_progress','2027-01-20','Overdue: 28 of 40 onboarded.',None),
('Ambassador pay-per-attendee tracking codes','M04','T05','medium','done','2026-12-14','',None),
('Build retargeting audiences from brochure downloads','M05','T04','medium','done','2026-12-09','',None),
('Review paid retargeting against Rs 220 guardrail','M05','T04','high','todo','2027-01-26','First review after Rs 15k spend.',None),
('Mumbai travel guide page (Ram Mandir / Metro 7 to NESCO)','M06','T04','medium','done','2026-12-18','',None),
('Venue capacity & crowd plan sign-off (peak 2,600 per day)',None,'T00','urgent','todo','2027-02-01','Stretch case needs ~2,500 unique on day 1 (70% day-1 share in 2025).',None)]
for t in T:
    sql.append(f"insert into seed_tasks(edition_id,campaign_id,title,description,owner_id,priority,status,due_date,origin,completed_at) values ('MUM27',{q(t[1])},{q(t[0])},{q(t[6])},{q(t[2])},{q(t[3])},{q(t[4])},{q(t[5])},'simulated',{q(t[5]+' 18:00+05:30') if t[4]=='done' else 'null'});")
E=[ # id, campaign, bet, name, hypothesis, metric, label, dir, baseline, scale, stop, min_sample, sample_metric, leading, cadence, better, worse
('X1','M01','B1','Council-led group registration','If college councils own a contingent target, registrations per partner college beat 2025 college partnerships at similar cost','pace_vs_plan','Registrations vs plan-to-date','higher',1.0,1.10,0.80,200,'new_regs','Signed councils per week; registrations in first 14 days after signing','Weekly','Release Rs 35k of stretch budget; add 15 colleges','Swap captain incentive; drop councils with <10 registrations after 14 days'),
('X2','M02','B2','Confirm-and-remind flow','Confirming within 72h and re-confirming 7 days out cuts no-shows by 20% versus the 10% holdout','confirmation_rate_7d','Confirmation rate, last 7 days','higher',0.958,0.95,0.85,150,'new_regs','Share confirmed within 72h; reminder reply rate; holdout gap','Twice weekly','Extend to timed-slot booking for all','Roll back template; restore email fallback; investigate delivery'),
('X3','M03','B3','Reward on attendance, not sign-up','Paying referral rewards only on verified admission keeps cost per registration low while lifting show rate','cost_per_reg','Cost per registration (Rs)','lower',54.3,55,90,150,'new_regs','Invites sent per registrant; invited-to-registered rate (k-factor)','Weekly','Move Rs 35k from reserve and stretch into referrals','Raise reward or add squad tiers; stop if cost per registration > Rs 90'),
('X4','M04','B4','Pay-per-attendee ambassadors','Paying ambassadors per verified attendee keeps volume while removing flat-fee waste','pace_vs_plan','Registrations vs plan-to-date','higher',1.0,1.0,0.75,150,'new_regs','Active ambassadors; registrations per ambassador per week','Weekly','Recruit 10 more ambassadors in top-performing colleges','Cut ambassadors below 4 registrations/week; reallocate budget to colleges'),
('X5','M05','B5','Retargeting-only paid social','Restricting paid social to warm audiences lifts show rate from 50% to 60% and cost per attendee below Rs 160','cost_per_projected_attendee','Cost per projected attendee (Rs)','lower',158,160,220,15000,'spend_inr','Confirmation rate of paid registrants; opt-out rate','Every 3 days','Hold budget flat (no scale beyond Rs 50k)','Pause and move remaining budget to referrals')]
for e in E:
    sql.append(f"insert into seed_experiments(id,edition_id,campaign_id,bet_id,name,hypothesis,metric,metric_label,direction,baseline,scale_threshold,stop_threshold,min_sample,sample_metric,leading_indicator,review_cadence,if_better,if_worse,status,start_date,review_date,origin) values ({q(e[0])},'MUM27',{q(e[1])},{q(e[2])},{q(e[3])},{q(e[4])},{q(e[5])},{q(e[6])},{q(e[7])},{e[8]},{e[9]},{e[10]},{e[11]},{q(e[12])},{q(e[13])},{q(e[14])},{q(e[15])},{q(e[16])},'running','2026-12-07','2027-01-26','simulated');")
open('seed_mum.sql','w').write("\n".join(sql)); print(len("\n".join(sql)))
