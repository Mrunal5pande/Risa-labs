-- UX rebuild: alert ownership, chart notes, task comments, automated rules, per-ambassador results,
-- and extra task/experiment fields. Every table: read for everyone, writes only for the live MUM27 edition.

create table if not exists alert_states (
  id bigserial primary key, edition_id text not null references editions(id), alert_key text not null,
  status text not null default 'open' check (status in ('open','handled','snoozed')), owner_id text references owners(id),
  snooze_until date, note text default '', updated_at timestamptz not null default now(), updated_by text,
  unique (edition_id, alert_key));
create table if not exists annotations (
  id bigserial primary key, edition_id text not null references editions(id), day date not null, text text not null check (length(text) between 1 and 140),
  campaign_id text, author text not null default 'user', origin text not null default 'user', created_at timestamptz not null default now());
create table if not exists task_comments (
  id bigserial primary key, task_id uuid not null references tasks(id) on delete cascade, edition_id text not null references editions(id),
  author text not null, body text not null check (length(body) between 1 and 1000), created_at timestamptz not null default now());
create table if not exists rules (
  id text primary key, edition_id text not null references editions(id), name text not null, campaign_id text,
  metric text not null check (metric in ('cost_per_projected_attendee','pace_vs_plan','confirmation_rate_7d','opt_out_rate')),
  op text not null check (op in ('>','<')), threshold numeric not null, min_spend numeric not null default 0,
  action text not null check (action in ('pause','alert')), enabled boolean not null default true, origin text not null default 'user',
  created_at timestamptz not null default now());
create table if not exists rule_log (
  id bigserial primary key, rule_id text not null, edition_id text not null references editions(id), campaign_id text,
  as_of date not null, value numeric, action text not null, actor text not null, at timestamptz not null default now());
create table if not exists ambassadors (
  id text primary key, edition_id text not null references editions(id), campaign_id text not null, name text not null,
  college text not null, corridor text not null, code text not null unique, regs_to_date int not null default 0 check (regs_to_date >= 0),
  as_of date not null, origin text not null default 'simulated');

alter table tasks add column if not exists recurrence text not null default 'none';
alter table tasks add column if not exists blocked_reason text not null default '';
alter table tasks add column if not exists source text not null default '';
alter table seed_tasks add column if not exists recurrence text not null default 'none';
alter table seed_tasks add column if not exists blocked_reason text not null default '';
alter table seed_tasks add column if not exists source text not null default '';
do $$ begin
  alter table tasks add constraint tasks_recurrence_check check (recurrence in ('none','weekly'));
exception when duplicate_object then null; end $$;
alter table experiments add column if not exists decided_by text;
alter table experiments add column if not exists decided_at timestamptz;
alter table experiments add column if not exists decision_snapshot jsonb;
alter table seed_experiments add column if not exists decided_by text;
alter table seed_experiments add column if not exists decided_at timestamptz;
alter table seed_experiments add column if not exists decision_snapshot jsonb;

create table if not exists seed_annotations (like annotations including defaults including constraints);
create table if not exists seed_task_comments (task_title text not null, author text not null, body text not null);
create table if not exists seed_rules (like rules including defaults including constraints);
create table if not exists seed_ambassadors (like ambassadors including defaults including constraints);

do $$ declare t text; begin
  foreach t in array array['alert_states','annotations','task_comments','rules','rule_log','ambassadors'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_read', t);
    execute format('create policy %I on %I for select to anon, authenticated using (true)', t || '_read', t);
    execute format('drop policy if exists %I on %I', t || '_write', t);
    execute format('create policy %I on %I for all to anon, authenticated using (edition_id = ''MUM27'') with check (edition_id = ''MUM27'')', t || '_write', t);
    execute format('grant select, insert, update, delete on %I to anon, authenticated', t);
  end loop;
  foreach t in array array['seed_annotations','seed_task_comments','seed_rules','seed_ambassadors'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;
grant usage on all sequences in schema public to anon, authenticated;

delete from seed_annotations; delete from seed_task_comments; delete from seed_rules; delete from seed_ambassadors;
insert into seed_annotations(id, edition_id, day, text, campaign_id, author, origin) values
 (1, 'MUM27', '2026-12-07', 'Campaign launch: all 7 campaigns live', null, 'Mrunal Pachpande', 'simulated'),
 (2, 'MUM27', '2027-01-17', 'WhatsApp template v2 live; email fallback switched off', 'M02', 'Dev Malhotra', 'simulated'),
 (3, 'MUM27', '2027-01-18', 'Short sign-up form pilot starts (X6)', 'M02', 'Arjun Verma', 'simulated');
insert into seed_task_comments values
 ('Onboard remaining 12 ambassadors', 'Nisha Rao', 'Thane colleges are slow to reply. 5 more confirmed for next week.'),
 ('Onboard remaining 12 ambassadors', 'Mrunal Pachpande', 'Prioritise Dadar–Thane: that corridor is behind plan.'),
 ('Review paid retargeting against Rs 220 guardrail', 'Arjun Verma', 'Spend passed Rs 15k on 19 Jan, so the guardrail now applies.');
insert into seed_rules(id, edition_id, name, campaign_id, metric, op, threshold, min_spend, action, enabled, origin) values
 ('R1', 'MUM27', 'Pause paid retargeting if a projected attendee costs more than Rs 220', 'M05', 'cost_per_projected_attendee', '>', 220, 15000, 'pause', true, 'simulated'),
 ('R2', 'MUM27', 'Flag any campaign below 75% of plan', null, 'pace_vs_plan', '<', 0.75, 5000, 'alert', true, 'simulated'),
 ('R3', 'MUM27', 'Flag any campaign whose 7-day confirmation falls below 85%', null, 'confirmation_rate_7d', '<', 0.85, 0, 'alert', true, 'simulated'),
 ('R4', 'MUM27', 'Flag any campaign with opt-outs above 8%', null, 'opt_out_rate', '>', 0.08, 0, 'alert', true, 'simulated');
insert into seed_ambassadors(id, edition_id, campaign_id, name, college, corridor, code, regs_to_date, as_of, origin) values
('A01','MUM27','M04','Riya Shah','Mithibai College (Vile Parle)','Andheri–Borivali','RIYA10',40,'2027-01-24','simulated'),
('A02','MUM27','M04','Aarav Patil','Ruia College (Matunga)','Dadar–Thane','AARAV11',26,'2027-01-24','simulated'),
('A03','MUM27','M04','Sneha Kulkarni','Vaze-Kelkar College (Mulund)','Dadar–Thane','SNEHA12',21,'2027-01-24','simulated'),
('A04','MUM27','M04','Kabir Mehta','NMIMS (Vile Parle)','Andheri–Borivali','KABIR13',18,'2027-01-24','simulated'),
('A05','MUM27','M04','Ananya Joshi','Ruparel College (Matunga)','Dadar–Thane','ANANY14',16,'2027-01-24','simulated'),
('A06','MUM27','M04','Ishaan Nair','Bhavan''s College (Andheri)','Andheri–Borivali','ISHAA15',14,'2027-01-24','simulated'),
('A07','MUM27','M04','Pooja Deshmukh','Thakur College (Kandivali)','Andheri–Borivali','POOJA16',13,'2027-01-24','simulated'),
('A08','MUM27','M04','Rohan Iyer','K J Somaiya College (Vidyavihar)','Dadar–Thane','ROHAN17',12,'2027-01-24','simulated'),
('A09','MUM27','M04','Tanvi Gupta','Mulund College of Commerce (Mulund)','Dadar–Thane','TANVI18',11,'2027-01-24','simulated'),
('A10','MUM27','M04','Yash Pawar','Patkar College (Goregaon)','Andheri–Borivali','YASH19',10,'2027-01-24','simulated'),
('A11','MUM27','M04','Diya Menon','VJTI (Matunga)','Dadar–Thane','DIYA20',9,'2027-01-24','simulated'),
('A12','MUM27','M04','Arnav Sawant','SIES College (Sion)','Dadar–Thane','ARNAV21',9,'2027-01-24','simulated'),
('A13','MUM27','M04','Kriti Rao','Dalmia College (Malad)','Andheri–Borivali','KRITI22',8,'2027-01-24','simulated'),
('A14','MUM27','M04','Omkar Jadhav','Joshi-Bedekar College (Thane)','Dadar–Thane','OMKAR23',7,'2027-01-24','simulated'),
('A15','MUM27','M04','Meher Kapoor','Mithibai College (Vile Parle)','Andheri–Borivali','MEHER24',7,'2027-01-24','simulated'),
('A16','MUM27','M04','Siddhant More','Ruia College (Matunga)','Dadar–Thane','SIDDH25',6,'2027-01-24','simulated'),
('A17','MUM27','M04','Aditi Chavan','Vaze-Kelkar College (Mulund)','Dadar–Thane','ADITI26',6,'2027-01-24','simulated'),
('A18','MUM27','M04','Vihaan Shetty','NMIMS (Vile Parle)','Andheri–Borivali','VIHAA27',6,'2027-01-24','simulated'),
('A19','MUM27','M04','Neha Bhosale','Ruparel College (Matunga)','Dadar–Thane','NEHA28',5,'2027-01-24','simulated'),
('A20','MUM27','M04','Aryan Thakur','Bhavan''s College (Andheri)','Andheri–Borivali','ARYAN29',5,'2027-01-24','simulated'),
('A21','MUM27','M04','Saanvi Pillai','Thakur College (Kandivali)','Andheri–Borivali','SAANV30',4,'2027-01-24','simulated'),
('A22','MUM27','M04','Harsh Naik','K J Somaiya College (Vidyavihar)','Dadar–Thane','HARSH31',4,'2027-01-24','simulated'),
('A23','MUM27','M04','Zoya Shaikh','Mulund College of Commerce (Mulund)','Dadar–Thane','ZOYA32',4,'2027-01-24','simulated'),
('A24','MUM27','M04','Pranav Gokhale','Patkar College (Goregaon)','Andheri–Borivali','PRANA33',3,'2027-01-24','simulated'),
('A25','MUM27','M04','Ira Salvi','VJTI (Matunga)','Dadar–Thane','IRA34',3,'2027-01-24','simulated'),
('A26','MUM27','M04','Dhruv Kamat','SIES College (Sion)','Dadar–Thane','DHRUV35',2,'2027-01-24','simulated'),
('A27','MUM27','M04','Mira Fernandes','Dalmia College (Malad)','Andheri–Borivali','MIRA36',2,'2027-01-24','simulated'),
('A28','MUM27','M04','Tejas Wagh','Joshi-Bedekar College (Thane)','Dadar–Thane','TEJAS37',1,'2027-01-24','simulated');
update seed_tasks set recurrence = 'weekly' where title in ('Weekly college leaderboard post', 'Send weekly slab statement to every ambassador');
update seed_tasks set source = 'experiment:X6' where title = 'Roll out short sign-up form to 100% if X6 scales';

create or replace function public.reset_demo() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare n_c int; n_f int; n_t int; n_e int; n_fe int;
begin
  perform set_config('app.seeding', 'on', true);
  delete from ai_actions where edition_id='MUM27';
  delete from experiments where edition_id='MUM27';
  delete from task_comments where edition_id='MUM27';
  delete from tasks where edition_id='MUM27';
  delete from funnel_daily where edition_id='MUM27';
  delete from campaigns where edition_id='MUM27';
  delete from targets where edition_id='MUM27';
  delete from form_events where edition_id='MUM27';
  delete from alert_states where edition_id='MUM27';
  delete from annotations where edition_id='MUM27';
  delete from rule_log where edition_id='MUM27';
  delete from rules where edition_id='MUM27';
  delete from ambassadors where edition_id='MUM27';
  insert into targets(edition_id,version,scenario,effective_at,attendee_goal,registration_goal,identified_goal,budget_inr,origin)
    select edition_id,version,scenario,effective_at,attendee_goal,registration_goal,identified_goal,budget_inr,origin from seed_targets;
  insert into campaigns select * from seed_campaigns; get diagnostics n_c = row_count;
  insert into funnel_daily(edition_id,campaign_id,day,impressions,clicks,reach,sessions,reg_starts,spend_inr,new_people,new_regs,interested_d,confirmed_d,cancelled_d,waitlisted_d,attendees,visits,opt_outs,intent_signals,origin,note)
    select edition_id,campaign_id,day,impressions,clicks,reach,sessions,reg_starts,spend_inr,new_people,new_regs,interested_d,confirmed_d,cancelled_d,waitlisted_d,attendees,visits,opt_outs,intent_signals,origin,note from seed_funnel; get diagnostics n_f = row_count;
  insert into tasks select * from seed_tasks; get diagnostics n_t = row_count;
  insert into experiments select * from seed_experiments; get diagnostics n_e = row_count;
  insert into form_events(edition_id,session_id,variant,step,method,campaign_id,at,origin)
    select edition_id,session_id,variant,step,method,campaign_id,at,origin from seed_form_events; get diagnostics n_fe = row_count;
  insert into annotations(edition_id, day, text, campaign_id, author, origin) select edition_id, day, text, campaign_id, author, origin from seed_annotations;
  insert into task_comments(task_id, edition_id, author, body, created_at)
    select t.id, 'MUM27', c.author, c.body, timestamptz '2027-01-22 10:00+05:30' + (row_number() over ()) * interval '3 hours' from seed_task_comments c join tasks t on t.title = c.task_title and t.edition_id = 'MUM27';
  insert into rules select * from seed_rules;
  insert into ambassadors select * from seed_ambassadors;
  delete from activity_log where edition_id='MUM27';
  insert into activity_log(edition_id,entity,entity_id,action,detail,actor) values ('MUM27','demo','MUM27','reset',jsonb_build_object('campaigns',n_c,'funnel_rows',n_f,'tasks',n_t,'experiments',n_e,'form_events',n_fe),'system');
  return jsonb_build_object('campaigns',n_c,'funnel_rows',n_f,'tasks',n_t,'experiments',n_e,'form_events',n_fe);
end $function$;
