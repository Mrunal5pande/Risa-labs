-- B2 sign-up form A/B test (form_events) and B4 ambassador payout slabs.
-- form_events stores NO personal data: only an anonymous session id, the form variant, the step reached and the sign-in method.

create table if not exists form_events (
  id bigserial primary key,
  edition_id text not null default 'MUM27' references editions(id),
  session_id text not null check (length(session_id) between 6 and 64),
  variant text not null check (variant in ('A','B')),
  step text not null check (step in ('view','start','step2','complete')),
  method text check (method in ('manual','google','whatsapp')),
  campaign_id text,
  at timestamptz not null default now(),
  origin text not null default 'prototype' check (origin in ('simulated','prototype')),
  unique (session_id, step)
);
create index if not exists form_events_ed_at on form_events(edition_id, at);
create table if not exists seed_form_events (like form_events including defaults including constraints);
alter table seed_form_events drop constraint if exists seed_form_events_pkey;

-- Public inserts are forced to be live prototype events, stamped with the server clock.
create or replace function form_events_guard() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('app.seeding', true), '') <> 'on' then
    new.at := now(); new.origin := 'prototype'; new.edition_id := 'MUM27';
  end if;
  return new;
end $$;
drop trigger if exists form_events_guard on form_events;
create trigger form_events_guard before insert on form_events for each row execute function form_events_guard();

alter table form_events enable row level security;
alter table seed_form_events enable row level security;
drop policy if exists form_events_read on form_events;
create policy form_events_read on form_events for select to anon, authenticated using (true);
drop policy if exists form_events_insert on form_events;
create policy form_events_insert on form_events for insert to anon, authenticated with check (origin = 'prototype' and edition_id = 'MUM27');
grant select, insert on form_events to anon, authenticated;
grant usage on sequence form_events_id_seq to anon, authenticated;
revoke all on seed_form_events from anon, authenticated;

-- Simulated 7-day pilot, 18-24 Jan 2027: half of sign-up traffic sees the short form (B).
select set_config('app.seeding', 'on', true);
delete from seed_form_events;
insert into seed_form_events(edition_id, session_id, variant, step, method, at, origin)
select 'MUM27', 'simA-' || i, 'A', s.step, case when s.step = 'view' then null else 'manual' end,
       timestamptz '2027-01-18 08:00+05:30' + (i * interval '7 days' / 1330) + s.off, 'simulated'
from generate_series(1, 1330) i
cross join lateral (values ('view', interval '0'), ('start', interval '20 seconds'), ('complete', interval '3 minutes')) s(step, off)
where s.step = 'view' or (s.step = 'start' and i <= 300) or (s.step = 'complete' and i <= 152);
insert into seed_form_events(edition_id, session_id, variant, step, method, at, origin)
select 'MUM27', 'simB-' || i, 'B', s.step,
       case when s.step = 'view' then null when i <= 82 then 'google' when i <= 156 then 'whatsapp' else 'manual' end,
       timestamptz '2027-01-18 08:05+05:30' + (i * interval '7 days' / 1350) + s.off, 'simulated'
from generate_series(1, 1350) i
cross join lateral (values ('view', interval '0'), ('start', interval '10 seconds'), ('step2', interval '30 seconds'), ('complete', interval '70 seconds')) s(step, off)
where s.step = 'view' or (s.step = 'start' and i <= 310) or (s.step = 'step2' and i <= 258) or (s.step = 'complete' and i <= 205);

-- B4: slab-based ambassador pay
update seed_campaigns set
  objective = 'Peer promotion paid per verified attendee on slabs: Rs 30 each for the first 10, Rs 40 for 11-25, Rs 55 from 26 (cap Rs 2,500)',
  notes = '28 ambassadors onboarded of 40 planned. Slabs are marginal (like tax slabs): the higher rate applies only to attendees inside that slab, so there is no cliff at a threshold. Paid on verified check-in only, each person counted once.'
where id = 'M04';
update seed_experiments set
  name = 'Slab-based ambassador pay',
  hypothesis = 'Marginal pay slabs (Rs 30/40/55 per verified attendee) keep the average cost near Rs 35 while pushing top ambassadors past 25 attendees',
  leading_indicator = 'Active ambassadors; share of ambassadors past 10 and 25 projected attendees; registrations per ambassador per week',
  if_better = 'Recruit 10 more ambassadors in top-performing colleges; keep slabs unchanged',
  if_worse = 'Cut ambassadors below 4 registrations/week; if few cross slab 1, lower the first threshold to 6'
where id = 'X4';
delete from seed_experiments where id = 'X6';
insert into seed_experiments(id, edition_id, campaign_id, bet_id, name, hypothesis, metric, metric_label, direction, baseline, scale_threshold, stop_threshold, min_sample, sample_metric, leading_indicator, review_cadence, if_better, if_worse, status, start_date, review_date, origin)
values ('X6', 'MUM27', 'M02', 'B2', 'Short sign-up form with one-tap sign-in',
  'A two-step form (one-tap Google or WhatsApp, 4 fields, progress bar) lifts start-to-registration completion from ~51% by at least 5 points versus the old 9-field form',
  'form_completion_lift', 'Completion lift, short vs old form (pts)', 'higher', 0, 0.05, 0, 200, 'reg_starts',
  'Start rate; step-2 drop-off; share of one-tap sign-ins', 'Daily during pilot',
  'Roll the short form out to 100% of traffic; keep the old form as a 5% holdout', 'Keep the old form; remove fields one at a time and retest',
  'running', '2027-01-18', '2027-01-25', 'simulated');
delete from seed_tasks where title in ('Roll out short sign-up form to 100% if X6 scales', 'Send weekly slab statement to every ambassador');
insert into seed_tasks(edition_id, campaign_id, title, description, owner_id, priority, status, due_date, origin)
values ('MUM27', 'M02', 'Roll out short sign-up form to 100% if X6 scales', 'Pilot ends 24 Jan. Keep a 5% holdout on the old form.', 'T04', 'high', 'todo', '2027-01-27', 'simulated'),
       ('MUM27', 'M04', 'Send weekly slab statement to every ambassador', 'Projected attendees, current slab and how many more to reach the next one.', 'T05', 'medium', 'todo', '2027-01-28', 'simulated');

create or replace function public.reset_demo() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare n_c int; n_f int; n_t int; n_e int; n_fe int;
begin
  perform set_config('app.seeding', 'on', true);
  delete from ai_actions where edition_id='MUM27';
  delete from experiments where edition_id='MUM27';
  delete from tasks where edition_id='MUM27';
  delete from funnel_daily where edition_id='MUM27';
  delete from campaigns where edition_id='MUM27';
  delete from targets where edition_id='MUM27';
  delete from form_events where edition_id='MUM27';
  insert into targets(edition_id,version,scenario,effective_at,attendee_goal,registration_goal,identified_goal,budget_inr,origin)
    select edition_id,version,scenario,effective_at,attendee_goal,registration_goal,identified_goal,budget_inr,origin from seed_targets;
  insert into campaigns select * from seed_campaigns; get diagnostics n_c = row_count;
  insert into funnel_daily(edition_id,campaign_id,day,impressions,clicks,reach,sessions,reg_starts,spend_inr,new_people,new_regs,interested_d,confirmed_d,cancelled_d,waitlisted_d,attendees,visits,opt_outs,intent_signals,origin,note)
    select edition_id,campaign_id,day,impressions,clicks,reach,sessions,reg_starts,spend_inr,new_people,new_regs,interested_d,confirmed_d,cancelled_d,waitlisted_d,attendees,visits,opt_outs,intent_signals,origin,note from seed_funnel; get diagnostics n_f = row_count;
  insert into tasks select * from seed_tasks; get diagnostics n_t = row_count;
  insert into experiments select * from seed_experiments; get diagnostics n_e = row_count;
  insert into form_events(edition_id,session_id,variant,step,method,campaign_id,at,origin)
    select edition_id,session_id,variant,step,method,campaign_id,at,origin from seed_form_events; get diagnostics n_fe = row_count;
  delete from activity_log where edition_id='MUM27';
  insert into activity_log(edition_id,entity,entity_id,action,detail,actor) values ('MUM27','demo','MUM27','reset',jsonb_build_object('campaigns',n_c,'funnel_rows',n_f,'tasks',n_t,'experiments',n_e,'form_events',n_fe),'system');
  return jsonb_build_object('campaigns',n_c,'funnel_rows',n_f,'tasks',n_t,'experiments',n_e,'form_events',n_fe);
end $function$;
