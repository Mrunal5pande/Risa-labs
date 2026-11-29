# CampusFest Growth Command Centre

**RISA Growth APM assignment · Challenge A: Attendee Growth · Mrunal Pachpande**

| Deliverable | Where |
|---|---|
| Three-slide strategy (PDF) | [`docs/RISA_Growth_Strategy_Mrunal_Pachpande.pdf`](docs/RISA_Growth_Strategy_Mrunal_Pachpande.pdf) |
| Working product | https://mrunal5pande.github.io/Risa-labs/ (GitHub Pages; see [Deployment](#18-deployment)) |
| AI Growth Analyst | “AI Growth Analyst” page in the app (Supabase Edge Function + Gemini) |
| Growth model | [`model/plan_model.py`](model/plan_model.py) → [`model/plan.json`](model/plan.json) |

---

## 1. Executive summary

CampusFest 2025 delivered **2,050 verified unique attendees** against a goal of 2,200, spending ₹2,74,000 of a ₹3.0L budget. The miss was not a reach problem. It was an allocation problem:
- **Expensive channels:** paid social and creator partners took **55% of spend** for **27% of campaign-attributed attendees**, at ₹274–₹337 per attendee.
- **Cheap channels:** referrals, college partnerships and organic search cost ₹69–₹81.
- **Weaker turnout:** the expensive channels' registrants showed up at half the rate (50% vs 75–86%).
- **Root cause, quantified (§3.1):** paid and creator sign-ups showing up at 50% instead of 80% cost **306 attendees**, which is twice the 150 gap on its own. Early registrants fading without re-confirmation cost 119, sign-up form abandonment about 96, and gate rejections 60.

The plan for **CampusFest Mumbai 2027** keeps the ₹3.0L budget and moves money into peer-trust channels, plus a "Sign-up & Show-up Engine" that protects sign-ups and attendance across all channels:
- **Base case:** **2,650** verified attendees (+29% on 2025).
- **Stretch:** **3,600** (+76%), with an extra ₹1.1L released at week 6 only if pre-registered thresholds are met.

The **Growth Command Centre** is the product the team would run the campaign from:
- Analytics computed live from a daily fact table, including the sign-up form funnel (half of 2025's form starts were abandoned).
- A working **sign-up form prototype** (a typical long form (assumed; the 2025 form design is not in the data) vs a short form with one-tap Google/WhatsApp sign-in and a progress bar) that feeds a live A/B test (experiment X6) without storing any personal data.
- **Slab-based ambassador pay** (₹30 / ₹40 / ₹55 per verified attendee), with a payout calculator on the campaign page.
- Campaign, task and experiment management with persistent edits.
- An AI analyst that answers only from tool calls on the same metric engine, finds causes, and proposes actions that a human confirms. Each confirmed action is then written to the database and verified.

## 2. Chosen challenge and rationale

I chose **Challenge A (Attendee Growth)** after comparing both datasets.

| | Attendee dataset | Sponsor dataset |
|---|---|---|
| Size | ~28k rows across 7 tables | ~2k rows |
| Cost data | Daily spend per campaign | None |
| The challenge's own outcome | Verified attendance is observed | "Cash collected" is not in the data (values are "not proof of bank receipt") |
| Statistical power | Hundreds of conversions per campaign | 24 confirmed deals |

Challenge B has one clean insight: all 24 confirmed partnerships came from warm, inbound or creator-referral channels, and cold outreach (82% of interactions) produced none. But with no cost data, no cash data and n = 24, most of a B submission would have had to be simulated. A gives real arithmetic for every rubric line, and its counting traps (multi-day admissions, internal records, status versions) make a genuine test for the AI.

**City: Mumbai.**
- **Dense college base:** ~792 University of Mumbai affiliated colleges ([MU HRDC](https://hrdc.mu.ac.in/university.html)), with about 6.5 lakh students in its system ([MU Ratnagiri](https://old.mu.ac.in/ratnagiri-campus-region/university-of-mumbai)).
- **Transit:** suburban rail carries close to 1 crore riders a day ([Geosquare, Feb 2026](https://www.geosquare.in/mumbais-suburban-railway-surges-as-daily-ridership-nears-1-crore-37155-news.html)), and NESCO Goregaon is reachable by the Western line (Ram Mandir) and Metro 7.
- **Proven demand:** Mood Indigo, the city's flagship college fest, reports 150,000+ attendance ([Wikipedia](https://en.wikipedia.org/wiki/Mood_Indigo_(festival))).
- **A counter-signal we design for:** IIT Bombay cancelled Mood Indigo pre-registrations in Dec 2025 after gate overcrowding ([Careers360](https://news.careers360.com/iit-bombay-cancels-mood-indigo-pre-registrations-stops-entry-outsiders-crowd-chaos-seedhe-maut-concert-sonu-nigam-vicky-kaushal)). Registration plus capacity control is part of the value proposition.

## 3. Growth strategy

**Slide 1: how high can we aim.** The base case is 2,650 attendees on ₹3.0L, and the stretch is 3,600 on ₹4.1L. Audience is not the constraint: the base needs about 0.5% of the University of Mumbai student base. Conversion economics is.

**Slide 2: five bets, ranked** (see §10 for the scoring).

| # | Bet | Budget | Attendees | ₹ / attendee | Score | Decision |
|---|---|---:|---:|---:|---:|---|
| 1 | B3 Squad Referrals: the reward unlocks only when friends are admitted | ₹45,000 | 565 | ₹80 | 68 | Test for 2 weeks, then double down |
| 2 | B1 College Partner Network: council contingents with a named captain | ₹80,000 | 825 | ₹97 | 63 | Double down |
| 3 | B4 Campus Ambassadors (rail corridors): slab pay per verified attendee (₹30 / ₹40 / ₹55, see §3.2) | ₹50,000 | 480 | ₹104 | 44 | Limited |
| 4 | B2 Sign-up & Show-up Engine: short one-tap sign-up form (§3.3), confirm, re-confirm, waitlist release, timed slots | ₹35,000 | 167 | ₹210 | 28 | Fund fully (enabler) |
| 5 | B5 Paid social, retargeting only | ₹40,000 | 252 | ₹159 | 26 | Limited, gated by cost per attendee |

Always-on: organic search (₹15k, 221 attendees) and community groups (₹15k, 169). Walk-ins: 150. Reserve: ₹20k.

**Rejected:**
- **Macro creators:** ₹337 per attendee in 2025.
- **Broad paid prospecting:** ₹274 per attendee and 117 of the 229 opt-outs.
- **Open unregistered entry:** it kills measurement and creates crowd risk.

**Opportunity cost:** every ₹10k moved from 2025-style paid prospecting to referrals buys about +89 attendees (36 → 125).

**Slide 3: how we'll know.** Each bet has one primary KPI, a leading indicator, scale and stop thresholds, a minimum sample, and a review cadence. All of these are stored in the `experiments` table and evaluated live (see §11).

### 3.1 Root-cause analysis: why 2025 missed its goal

2025 finished at 2,050 verified attendees against a 2,200 goal, a gap of 150. Each cause below is measured against the best comparable group in the person-level records. The same query runs in the app: the 2025 Overview card and the analyst's `root_cause_2025` tool.

| Cause | Evidence | Attendees lost | Closes the gap alone? | Fixed by |
|---|---|---:|---|---|
| Paid social and creator sign-ups did not show up | 1,030 registrations at a 50.0% show rate vs 79.7% for all other channels | **306** | Yes | B5 retargeting only, cut macro creators, money moved to B1/B3 |
| Early registrants faded | 1,410 people who registered 4–9 weeks out showed up at 64.3% vs 72.8% for the last 4 weeks | **119** | No | B2 confirm within 72h, re-confirm 7 days out |
| Sign-up form abandonment | 5,548 starts, 2,800 finished (50.5%); 2,748 gave up | **~96** (estimate: +5 pts, half incremental) | No | B2 short sign-up form (X6) |
| Rejected at the gate | 60 registered people had only denied or pending scans and were never admitted | **60** | No | B2 timed slots and pre-verified passes |

The registered no-shows by final status were 575 confirmed but absent, 183 cancelled, 88 waitlisted and never released, and 29 never confirmed. The causes overlap (many early registrants came from paid channels), so the losses don't add up. The conclusion holds either way: the miss came from **who we paid to sign up and what happened after they signed up**, not from reach. That is why the plan moves money to high-show channels and funds the Sign-up & Show-up Engine in full.

**In-flight root cause (Mumbai, simulated):** on 24 Jan 2027 the 7-day confirmation rate fell from 94.6% to 62.2% across every channel at once. That points to a shared step, not a channel. The daily trend dates the break to 18 Jan, and the Show-up Engine notes show that the WhatsApp template changed and the email fallback was disabled on 17 Jan. Fixing it is worth +374 projected attendees (2,189 → 2,563). The analyst finds this chain on its own (§19).

### 3.2 B4: slab-based ambassador pay

Ambassadors are paid only for **verified attendees** (a check-in, not a sign-up), each person counted once, on **marginal slabs**. Each slab's rate applies only to the attendees inside it, like income-tax slabs, so there is no cliff where one extra attendee re-prices everything before it. That removes the incentive to pad numbers near a threshold.

| Verified attendees per ambassador | Pay each |
|---|---:|
| 1–10 | ₹30 |
| 11–25 | ₹40 |
| 26 and above | ₹55 |
| Cap per ambassador | ₹2,500 |

**Examples:** 10 attendees earn ₹300, 15 earn ₹500, 25 earn ₹900, 30 earn ₹1,175 (10×30 + 15×40 + 5×55) and 50 earn ₹2,275.

**Why these numbers:**
- The plan has 40 ambassadors bringing 480 attendees, an average of 12. A first threshold of 50 would never be reached, so the slabs sit at 10 and 25.
- 2025 has no per-ambassador data, so output is assumed to be lognormal, with the top 20% bringing about 47% [Assumption]. On that spread, slabs cost **₹16,870 against ₹19,200** for a flat ₹40: cheaper in total, while the best ambassadors earn more (17 pass the ₹40 slab and 4 reach ₹55).
- Even the top rate (₹55) is far below the plan's blended ₹113 per attendee, so paying more for more attendees is always worth it. The rest of the ₹50k covers kits, training and travel.
- **Not counted in the base case:** if ambassadors within 5 of the next slab push 20% harder, that adds about +27 attendees for ₹1,005 more [Assumption].

**Test:** experiment X4 tracks pace vs plan, with "ambassadors past the 10-attendee slab" as the leading indicator. If few cross the first slab, lower it to 6. The campaign page has a payout calculator, and the analyst's `ambassador_payout` tool answers payout questions exactly.

### 3.3 B2: fixing the sign-up form

**The leak:** in 2025, 2,748 of 5,548 people who started registering gave up (50.5% finished). That is the largest single leak before the event. The Mumbai simulation shows the same pattern: 52.0%, with 1,589 abandoned.

**The fix:** a two-step form with a progress indicator ("1. Sign in → 2. About you → 3. Done"):
- one-tap **Continue with Google** or **Continue with WhatsApp**, or name and mobile number;
- then college (type-ahead) and year (tap a button): **4 fields instead of 9**;
- the confirmation screen asks for the WhatsApp "YES" and shows the referral link, connecting the form to B2 confirmation and B3 referrals.

**Prototype:** "Sign-up form (prototype)" in the app, or `#/register`. It randomly shows A (a typical long form, assumed: the 2025 form design is not in the data) or B (the short form). You can force one with `?v=A` / `?v=B`, or use the switch in the banner. **Nothing typed is stored.** Only anonymous steps (view, start, step 2, complete) and the sign-in method are written to `form_events`.

**Experiment X6:**
- **Hypothesis and rules:** the short form lifts completion by at least 5 points. Scale if the lift is ≥ +5 pts, stop if it is below 0, with at least 200 starts per variant.
- **Pilot result (simulated, 18–24 Jan 2027):** A 152 / 300 = 50.7% vs B 205 / 310 = 66.1%, **+15.5 pts**. 156 of the 205 B completions used one-tap sign-in.
- **Verdict:** scale. Rolling B out to the remaining sign-ups adds about **+194 registrations and +107 projected attendees**, assuming half of the extra completions are new people [Assumption].

**Upside on the full plan, not counted in the base case:** completion of 55% / 60% / 65% would add about +112 / +236 / +361 attendees. It stays out of the base until X6 is confirmed with real traffic.

## 4. Research and market assumptions

| Item | Value | Type | Source / reasoning |
|---|---|---|---|
| University of Mumbai affiliated colleges | ~792 | External research | MU HRDC page |
| Students in the MU system | ~6.5 lakh | External research | MU Ratnagiri page (figure covers 5 districts) |
| Mumbai suburban rail daily riders | ~1 crore | External research | Geosquare / FPJ, 2026 |
| Instagram feed CPM in India | ₹150–350 | External research | upGrowth / elev8or, 2026. **2025 paid social was ₹286 CPM [calculated], which sits inside this range, so the synthetic costs are plausible.** |
| Cost elasticity of scale | 0.25 | Assumption A3 | Doubling spend on a channel raises cost per identified person by 19%. Conservative diminishing returns. |
| Show-up Engine effect | +6 pts show rate (stretch +8) | Assumption A5 | Decomposed from 2025 leaks: waitlisted never admitted (88 = 3.1% of registrations), stuck in "interested" (29), and confirmed no-shows (575). Recovering 80% of the waitlist and 20% of no-shows ≈ +6.4 pts. |
| Paid retargeting show rate | 60% before uplift | Assumption | 2025 paid social was 50%. Warm audiences should do better; this is the least certain bet, so it has the lowest confidence. |
| Walk-ins | 150 (stretch 175) | Assumption A6 | 2025: 125 |
| Capacity | about 2,500 unique on day 1 at stretch | Calculated | 2025: 70% of attendees came on day 1. Venue sign-off is a tracked task. |

## 5. Historical data sources

All historical data comes from the RISA **Attendee Dataset.xlsx** (CampusFest 2025, a synthetic and fictional event, 15 Jan – 20 Apr 2025). The original file is kept unmodified in [`data/source/`](data/source/). The cleaned person-level tables are in [`data/seed/`](data/seed/) and are loaded into Supabase as read-only `h_*` tables:
- `h_people`: 3,685 rows
- `h_registrations`: 2,840
- `h_registration_history`: 5,907
- `h_checkins`: 3,370
- `h_interactions`: 11,650
- `h_daily_marketing`: 481
- `h_sponsor_activations`: 3, from the sponsor dataset, used only as context

## 6. Data cleaning methodology

1. **Duplicates:** removed exact import-retry duplicates by stable source ID (20 check-ins, 4 status versions, 2 daily activity rows), as the source guidance instructs.
2. **People:** counted only **external** people. Internal (40), staff (10) and test (10) identities are excluded from every goal metric.
3. **Attendee:** a unique person with ≥1 **admitted + verified** check-in. That gives 2,050 rather than 3,310 raw admissions: 725 people came both days, and 50 denied plus 30 pending/unverified scans are excluded.
4. **Registration state:** the latest status version on or before the selected date, so later outcomes never leak into earlier snapshots.
5. **Spend:** net posted spend, including the −₹2,000 and −₹500 post-event credits.
6. **Walk-ins:** 125 people with no campaign are treated as *unattributed*, not zero-cost.
7. **Platform counts:** reach and email opens are anonymous platform counts and are never summed as people.

The daily fact table `funnel_daily` (one row per campaign per day) is built by [`model/facts.py`](model/facts.py). All 16 column totals were reconciled against the source after loading: ₹2,74,000; 3,500 campaign-attributed people; 2,800 registrations whose final states sum to 2,800; 2,050 attendees; 2,775 visits.

## 7. Detailed calculations

For each channel (from [`model/plan_model.py`](model/plan_model.py)):

```
cost per identified person = 2025 cost per person × (budget ÷ 2025 spend)^0.25
identified people          = budget ÷ cost per identified person
registrations              = people × 2025 registration rate (observed)
attendees                  = registrations × min(90%, 2025 show rate + Show-up Engine uplift)
total                      = Σ channels + walk-ins
```

**Validation:** feeding the 2025 budgets back into the model reproduces exactly 3,500 people, 2,800 registrations and 2,050 attendees.

| | 2025 actual | Base | Stretch |
|---|---:|---:|---:|
| Budget (all-in) | ₹3.0L (₹2.74L spent) | ₹3.0L | ₹4.1L |
| Identified people | 3,500 + 125 walk-ins | 3,538 | 4,739 |
| Registrations | 2,800 | 3,013 | 4,054 |
| Registrant show rate | 68.8% | 83.4% | 85.1% |
| Verified attendees | **2,050** | **2,662** → target 2,650 | **3,625** → target 3,600 |

The jump in show rate is the number most worth challenging, so it is decomposed:
- **68.8% → 77.8%** comes from channel mix alone, using observed 2025 channel rates.
- **77.8% → 83.4%** is the Show-up Engine assumption.

## 8. Funnel definitions

`Impressions → Clicks → Identified people → Registrations → Confirmed → Verified attendees`

- **Impressions and clicks** are anonymous platform counts.
- **Identified people** are external people whose first touch was the campaign.
- **Registrations** and **confirmed** are attributed to the registration's recorded source campaign.
- **Attendees** are attributed through their registration. Walk-ins are unattributed.

## 9. Metric definitions

All metrics live in one file, [`src/lib/metrics.ts`](src/lib/metrics.ts), which is shared verbatim by the dashboard and the AI Edge Function.

| Metric | Definition |
|---|---|
| North Star | Unique external people with ≥1 admitted + verified check-in |
| Projected attendees | Σ campaigns [regs to date × confirmation quality to date + forecast remaining regs × confirmation quality (last 7 days)] × planned show rate + planned walk-ins |
| Confirmation quality | Confirmation rate ÷ 95.8% (2025 baseline), capped at 1 |
| Planned curve share | s(t) = t^1.3, fitted to the 2025 weekly registration curve |
| Pace vs plan | Registrations ÷ (target registrations × s(t)) |
| Confirmation rate (7 days) | (Confirmed + later-cancelled transitions) ÷ registrations in the window |
| Cost per projected attendee | Spend to date ÷ (regs to date × confirmation quality × planned show rate) |
| Health | "Act" if cost per attendee > 1.75× the edition median or pace < 80%; "Watch" at > 1.25× or pace < 95% |

## 10. Prioritisation framework

**Score = (attendees per ₹10k) × confidence ÷ (1 + 0.1 × weeks to first signal).**

- **Confidence** reflects evidence strength. It is 0.8 for college partnerships, which in 2025 had 450 registrations at an 86% show rate, down to 0.45 for paid retargeting, an untried mechanism.
- **Time to signal** matters because a bet that reads in 1–2 weeks can be stopped before it burns budget.
- **The Show-up Engine** ranks 4th on efficiency but is funded in full. It is cheap and it moves every channel's show rate, which is the model's biggest swing factor. The simulated run shows why: one template change cost about 374 projected attendees.

## 11. Experimentation framework

| Bet | Primary KPI | Scale | Stop | Min sample · review | Leading indicator |
|---|---|---|---|---|---|
| B3 Referrals | Cost per registration | ≤ ₹55 | > ₹90 | 150 regs · weekly | Invites per registrant; k-factor by day 7 |
| B1 Colleges | Pace vs plan | ≥ 110% | < 80% | 200 regs · weekly | Councils signed per week |
| B4 Ambassadors (slab pay) | Pace vs plan | ≥ 100% | < 75% | 150 regs · weekly | Ambassadors past the 10-attendee slab; registrations per ambassador per week |
| B2 Show-up Engine | Confirmation rate, 7 days | ≥ 95% | < 85% | 150 regs · twice weekly | Confirmed within 72h; gap vs 10% holdout |
| B5 Paid retargeting | Cost per projected attendee | ≤ ₹160 | > ₹220 | ₹15k spent · every 3 days | Confirmation rate of paid registrants |
| B2 Short sign-up form (X6) | Completion lift vs long form | ≥ +5 pts | < 0 pts | 200 starts per variant · daily | One-tap share; step-2 drop-off |

**Stage gates:**
- **Week 3:** stop any bet past its stop rule with its minimum sample.
- **Week 6:** release the ₹1.1L stretch budget only if the projection is ≥ 95% of base and referral cost per registration is ≤ ₹55.
- **Week 9:** freeze acquisition and shift spend to confirmation.

**Causality:** a randomised A/B split for the sign-up form (X6), a 10% holdout for the Show-up Engine, and a matched-college pre/post read for referrals. First-touch attribution is never treated as incremental proof.

## 12. Product architecture

```
React SPA (Vite, GitHub Pages)  ──reads/writes (RLS)──▶  Supabase Postgres
   │  metric engine (metrics.ts)                            ├─ editions, campaigns, targets, funnel_daily, tasks, experiments
   │                                                         ├─ h_* person-level 2025 tables (read-only)
   └──POST /functions/v1/analyst ──▶ Edge Function (Deno)    ├─ ai_actions (proposals + verification), activity_log (audit)
                                       ├─ same metrics.ts     └─ seed_* tables + reset_demo()
                                       ├─ ai_readonly_query() (SELECT-only role)
                                       └─ Gemini (function calling)
```

**Sign-in (demo personas):** opening the dashboard first asks *who you are*. Each person gets a different start page, menu and set of permissions (enforced in the UI; the demo has no real accounts):

| Persona | Start page | Can do |
|---|---|---|
| Mrunal Pachpande, Marketing head | Home (decisions strip) | Everything: decide experiments, change targets, rules and owners |
| Meera, Arjun, Nisha, Dev (coordinators) | My work | Log results and edit their own campaigns and tasks; ask the analyst |
| Kavya Shah, Finance approver | Budget | Read everything; export for accounts |
| Rohan Desai, Venue and operations | Event operations | Footfall per day and entry slot; event tasks |
| Festival director (read-only) | Status summary | One-page status and the weekly report |

Outside the team: an ambassador's own page (`#/amb/RIYA10`), the student sign-up form, and a public status link.

**Pages:**
- **Home (head):** decisions waiting (experiments past a line, pause rules, critical alerts with no owner, overdue urgent tasks; the menu badge uses the same count), "this week in brief", KPIs with change vs a week ago, sign-ups vs plan with chart notes and a 2025 overlay, alerts you can assign, snooze, turn into a task or close, funnel, scoreboard, confirmation health, pinned AI answers, and the 2025 root cause.
- **My work (coordinators):** today's checklist, quick log grid for daily results, my campaigns, alerts, tasks and experiments.
- **Analytics:** tabs for overview, acquisition, sign-up form, show-up (confirmation heatmap) and forecast; breakdown by campaign, channel, owner or bet; saved views; legend toggling; CSV and PNG download.
- **Campaigns:** one table with on/off switches, bulk actions, inline owner and budget edits collected for "Review and publish", column presets, a 3-step new-campaign wizard, **automated rules** (R1–R4, a pause rule always asks a person) and a compare view. Campaign detail has tabs including the ambassador leaderboard (top 10 / close to next slab / all).
- **Tasks:** list, board (drag and drop) and timeline; quick add ("Arjun: review guardrail by Mon, high"); a side panel with comments, blocked reason and where the task came from; weekly recurrence; undo.
- **Experiments:** grouped by decision due / running / planned / decided, with a learnings tab; a decision records who, when and a snapshot of the numbers.
- **AI analyst:** the ask box and role-aware starter questions are at the top; during a conversation the box sticks to the bottom. Recent conversations, pin to Home, "Edit first" for proposed actions.
- **Budget (finance), Event operations, Status summary, Weekly report** (present mode and print to PDF).
- **Data & settings:** targets with an effect preview, team, slabs, rules, data freshness, sources and definitions, change log with revert, and demo tools.
- **Sign-up form (prototype):** variants A and B for X6, in English, Hindi and Marathi, with `?ref=CODE` showing who invited you.

**Substitutions in the demo:** email and WhatsApp notifications are an **in-app inbox** (the bell); real accounts are **demo persona sign-in**; emailed reports are **print / save as PDF** and CSV downloads.

**Editions and the as-of date:** the header switches between **Mumbai 2027 (live)** and **2025 (historical)**. The as-of date replays any point in a campaign without leaking later outcomes.

## 13. Technology stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind 4, Recharts 3, lucide icons | Fast static build, typed metric engine |
| Database | Supabase Postgres (free tier, Mumbai region) | Persistence, Row Level Security, database functions |
| AI | Gemini via Supabase Edge Function, function calling | Free tier; the key stays server-side |
| Hosting | GitHub Pages via Actions (Vercel config also included) | Free, rebuilds on every push |
| Model and deck | Python (pandas), headless Chrome for the PDF | Deck numbers are generated from `plan.json` |

**Tools used:**
- Claude (Anthropic) as a pair-programmer and analyst.
- Supabase MCP for migrations and deploys.
- Google AI Studio for the Gemini key.

Lovable was available but not used: I wanted exact control over the calculations. No templates were reused.

## 14. Database structure

- `editions`: CF25 (historical) and MUM27 (live).
- `owners`
- `targets`: goal / base / stretch, each with an effective date.
- `campaigns`: budget can be null when it isn't in the source. Each row has an `origin` of historical, simulated, user or ai.
- `funnel_daily`: one row per campaign, day and origin. Flow counts plus net status deltas `*_d`, so summing to a date gives state as of that date.
- `tasks`: dependencies via `depends_on`, plus `ai_action_id`.
- `experiments`: metric, direction, thresholds, minimum sample.
- `ai_actions`: proposed, executed, rejected or failed, with the verification result.
- `activity_log`: written by triggers on every campaign and task change.
- `alert_states` (owner, snooze, handled per alert), `annotations` (chart notes), `task_comments`, `rules` and `rule_log` (automated rules and what they did), `ambassadors` (28 simulated Campus Ambassadors for M04). Each has a `seed_*` copy restored by `reset_demo()`.
- `form_events`: anonymous sign-up form steps (session id, variant A/B, step, sign-in method, time, origin `simulated` or `prototype`). There are **no personal fields**. Public inserts are forced by a trigger to origin `prototype`, the server clock and MUM27. `seed_form_events` holds the simulated pilot.

**Safeguards:**
- A `protect_historical` trigger rejects any write to the CF25 edition.
- RLS allows public reads, and writes only to MUM27.
- `reset_demo()` restores the simulated Mumbai state from the `seed_*` tables.

## 15. AI implementation

**What the model can and cannot do.** The model **never computes numbers**. It calls 14 tools:
- `get_overview`, `get_campaigns`, `get_trend`, `get_campaign_record`, `list_tasks`, `evaluate_experiments`, `run_scenario`, `solve_budget_for_target`, `compare_to_2025`
- `get_form_funnel` (sign-up funnel and A/B arms), `ambassador_payout` (slab calculator), `root_cause_2025` (a deterministic, person-level root-cause query)
- `query_data`: one SELECT against an allow-listed set of tables, run by a database role that has only SELECT rights.
- `propose_action`

**Guardrails in the system prompt:**
- Label claims [Observed], [Simulated], [Calculated], [Assumption] or [Estimate].
- Show the arithmetic.
- Diagnose to a cause: trend by day, then campaign notes.
- Say when the data cannot answer.
- Push back on false premises.
- Propose changes only through `propose_action`.

**Insight to action:**
1. `propose_action` validates the payload and writes an `ai_actions` row. Validation covers known owners and campaigns, MUM27 only, and budget moves within the ₹3.0L base.
2. The UI shows a confirm card.
3. On confirmation, `mode: execute` performs the write with the service role, re-reads the row, and recomputes the projection.
4. It stores `verified: true/false` and shows the result.

A server-side guard re-prompts the model if it claims to have proposed something without calling the tool. Testing caught this exact failure, see §19.

**Model choice:** `gemini-3.5-flash-lite` first, then 3.6, 3.8 and 3.5 Flash as fallbacks, with a 30 s per-call timeout, retries on 429/5xx, low thinking, and a 85 s answer budget. A latency probe on 29 Nov 2026 found flash-lite answering in about 3 s, while the larger Flash models took 23–30 s or returned "high demand" 503s. Because the tools do the arithmetic, the small model is enough. Set `GEMINI_MODEL` to override.

**Deployment:** the deployed function is a one-line import of `supabase/functions/analyst/index.ts` at a pinned commit of this repo, so what runs is exactly what's reviewed here.

## 16. Setup instructions

```bash
git clone https://github.com/Mrunal5pande/Risa-labs && cd Risa-labs
npm install
npm test          # metric-engine tests against the source data fixtures
npm run dev       # http://localhost:5173 (uses the hosted Supabase project by default)
```

**To use your own Supabase project:**
1. Run the SQL in the Supabase migrations history: schema, seeds, `reset_demo`, `ai_readonly_query`.
2. Load `data/seed/*.csv` and `data/seed/mumbai_2027_simulated.sql`.
3. Deploy `supabase/functions/analyst`: `supabase functions deploy analyst`.
4. Set the env vars below.

## 17. Environment variables

| Variable | Where | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | Frontend (optional) | Defaults to the demo project |
| `VITE_SUPABASE_ANON_KEY` | Frontend (optional) | Public anon key. RLS limits it to reads plus writes to MUM27 |
| `GEMINI_API_KEY` | Supabase → Edge Functions → Secrets | Required for the AI analyst. Never sent to the browser |
| `GEMINI_MODEL` | Edge Function secret (optional) | Overrides the model order |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Provided automatically to Edge Functions | Used only server-side |

## 18. Deployment

- **Frontend:** `.github/workflows/pages.yml` runs the tests, builds, and publishes `dist/` to GitHub Pages on every push to `main`. One-time setting: repo **Settings → Pages → Source: GitHub Actions**. A `vercel.json` is included as an alternative.
- **Database:** Supabase project `risa-growth-command-centre` (ap-south-1).
- **AI:** Edge Function `analyst`.

## 19. Testing performed

**Automated** (`npm test`, which also runs in CI):
- 2025 final reconciles: 2,050 attendees, ₹2,74,000, 2,800 registrations, 3,500 people, 2,775 visits; paid social at 340 attendees and ₹274 each.
- Before 15 March, the launch target (1,800) applies and attendance is zero (no leakage).
- Registration states sum to registrations.
- Filters change results (referrals only: 275 attendees, ₹19,000).
- Curve endpoints.
- The Mumbai alert for the confirmation drop fires.
- Ambassador slabs are marginal (11 attendees pay ₹340, not ₹440), capped, and cost ₹16,870 vs ₹19,200 flat at plan volume.
- The 2025 form funnel reconciles (24,645 sessions, 5,548 starts, 2,800 registrations, 2,748 abandoned).
- The form A/B test counts each session once per step, respects the as-of date, projects a rollout, and never changes the base projection (still 2,189).

**Database:**
- All 16 fact columns reconciled against Python after loading.
- Person-level counts match.
- `ai_readonly_query` reproduces 725 both-day attendees out of 2,050.
- The historical write trigger and RLS are in place.

**AI analyst, end to end (live):**
- Asked "Where is the biggest funnel bottleneck, what is causing it, and what should we do first?", it:
  - called `get_overview`, `get_trend` (daily) and `get_campaign_record`;
  - found the 7-day confirmation rate down from 94.6% to 62.2% starting 18 Jan;
  - traced it to the 17 Jan WhatsApp template switch and the disabled email fallback in the Show-up Engine notes;
  - quantified +374 projected attendees from a fix (2,189 → 2,563);
  - proposed an urgent task.
- Executing the proposal created the task (origin `ai`, linked to the proposal), re-read it, and returned `verified: true`.

**Adversarial questions (live):**

| Question | What the analyst did |
|---|---|
| "Which college sent the most registrations? Also, creators clearly drove the most attendees last year, right?" | Refuted the premise with data: creators ranked 6th of 7 (175 attendees, ₹337 each). Said college names are not recorded, and that a mandatory institution field on registration would fix it |
| "How many attended both days in 2025, and did nurture emails improve attendance?" | 725 (SQL on `h_checkins`). Nurture recipients attended at 69.0% vs 68.7%: called it a correlation and suggested a holdout to test causality |
| "How much extra budget to reach 3,600, and where?" | Ran the deterministic solver twice: ₹2,05,000 as things stand, or ₹1,40,000 if the confirmation flow is fixed first (+374), mostly into referrals, organic and colleges. Treated the plan's ₹4.1L as a reference, not the answer |

**New features, live (29 Nov 2026):**
- "Is the short sign-up form working, and what is it worth if we roll it out? And how much would an ambassador with 30 verified attendees earn?" The analyst called `get_form_funnel` and `ambassador_payout` and answered: 50.7% vs 66.1% (+15.5 pts), +194 registrations and +107 attendees on rollout, and ₹1,175 (10×₹30 + 15×₹40 + 5×₹55).
- "Why did CampusFest 2025 miss its attendee goal?" The first version improvised SQL and got loose numbers (129 instead of 306; it counted 80 gate rejections, including people later admitted). I replaced that path with the deterministic `root_cause_2025` tool. Now it answers 306 / 119 / 96 / 60, flags the paid-channel cause as closing the gap alone, and notes that causes overlap.

**Failures found and fixed during testing:**
1. The larger model timed out the function, so I switched to the faster model with a time budget.
2. The model claimed "I have prepared a task proposal" without calling the tool, so I added the server-side guard.
3. The simulation had more identified people than clicks, so I rebuilt it with 2025 per-channel impression and CTR ratios.
4. The analyst answered the budget question by quoting the plan instead of computing it, so I added the `solve_budget_for_target` tool and a rule to always use it.
5. After registration closed, the 7-day confirmation window showed 166% on near-zero registrations, so I added minimum-sample guards and a regression test.
6. The funnel's "bottleneck" flagged a platform-count stage, so it now compares person-level stages and uses the 7-day confirmation signal.

## 20. Known limitations

- **Simulated live data:** Mumbai 2027 in-flight data is simulated (clearly labelled). The 2025 data is synthetic, as supplied by RISA.
- **Assumptions drive the forecast:** projections rest on assumptions A1–A6. The Show-up Engine uplift and paid retargeting show rate are the least certain.
- **Attribution:** it is first-touch and observational. The app reports channel credit, not incremental impact.
- **Open demo:** there is no authentication. The persona sign-in only changes the UI (start page, menu, which buttons show); the database still lets anyone with the link edit Mumbai data. Reset demo restores it. Historical data cannot be changed.
- **No outbound notifications:** nothing is emailed or sent on WhatsApp; the in-app inbox shows what would be sent.
- **Form A is assumed:** the 2025 form design is not in the data, so variant A is a typical long form, labelled as assumed.
- **No person-level 2027 data:** the 2027 simulation is campaign-day aggregates, so person-level questions are answerable for 2025 only.
- **AI dependency:** answers depend on Gemini availability. When the model is unavailable, the analyst says so and the dashboard keeps working.
- **No ticketing integration:** there is no live ticketing or WhatsApp integration. Results are logged in the app.
- **One-tap sign-in is simulated in the prototype:** production would use Google Identity Services and a WhatsApp one-tap verification provider. The prototype creates no registration.
- **Form pilot data:** the 18–24 Jan pilot sessions are simulated. Live prototype sessions are real but anonymous, and anyone can add them (no rate limit), so a production version would add bot protection. Reset demo clears them.
- **Ambassador spread is assumed:** 2025 has no per-ambassador results, so the slab cost estimate uses an assumed lognormal spread.

## 21. Real vs simulated data

| Data | Status |
|---|---|
| CampusFest 2025 tables, facts, campaigns, targets | **Observed** (RISA synthetic source), read-only |
| Market facts on slide 1 | **External research**, cited |
| Channel economics for Mumbai | **Calculated** from 2025 plus labelled **assumptions** |
| Mumbai 2027 daily results to 24 Jan 2027, tasks, experiments | **Simulated** (`origin = simulated`) |
| Sign-up form pilot, 18–24 Jan 2027 (`form_events`, origin `simulated`) | **Simulated** |
| Sessions on the form prototype (`form_events`, origin `prototype`) | **Observed**, anonymous, real visitors |
| Ambassador output spread (slab cost estimate) | **Assumption** |
| Anything you create in the app | `origin = user` or `ai` |
