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

The plan for **CampusFest Mumbai 2027** keeps the ₹3.0L budget and moves money into peer-trust channels, plus a "Show-up Engine" that protects attendance across all channels:
- **Base case:** **2,650** verified attendees (+29% on 2025).
- **Stretch:** **3,600** (+76%), with an extra ₹1.1L released at week 6 only if pre-registered thresholds are met.

The **Growth Command Centre** is the product the team would run the campaign from:
- Analytics computed live from a daily fact table.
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
| 3 | B4 Corridor Ambassadors: paid per verified attendee | ₹50,000 | 480 | ₹104 | 44 | Limited |
| 4 | B2 Show-up Engine: confirm, re-confirm, waitlist release, timed slots | ₹35,000 | 167 | ₹210 | 28 | Fund fully (enabler) |
| 5 | B5 Paid social, retargeting only | ₹40,000 | 252 | ₹159 | 26 | Limited, gated by cost per attendee |

Always-on: organic search (₹15k, 221 attendees) and community groups (₹15k, 169). Walk-ins: 150. Reserve: ₹20k.

**Rejected:**
- **Macro creators:** ₹337 per attendee in 2025.
- **Broad paid prospecting:** ₹274 per attendee and 117 of the 229 opt-outs.
- **Open unregistered entry:** it kills measurement and creates crowd risk.

**Opportunity cost:** every ₹10k moved from 2025-style paid prospecting to referrals buys about +89 attendees (36 → 125).

**Slide 3: how we'll know.** Each bet has one primary KPI, a leading indicator, scale and stop thresholds, a minimum sample, and a review cadence. All of these are stored in the `experiments` table and evaluated live (see §11).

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
| B4 Ambassadors | Pace vs plan | ≥ 100% | < 75% | 150 regs · weekly | Registrations per ambassador per week |
| B2 Show-up Engine | Confirmation rate, 7 days | ≥ 95% | < 85% | 150 regs · twice weekly | Confirmed within 72h; gap vs 10% holdout |
| B5 Paid retargeting | Cost per projected attendee | ≤ ₹160 | > ₹220 | ₹15k spent · every 3 days | Confirmation rate of paid registrants |

**Stage gates:**
- **Week 3:** stop any bet past its stop rule with its minimum sample.
- **Week 6:** release the ₹1.1L stretch budget only if the projection is ≥ 95% of base and referral cost per registration is ≤ ₹55.
- **Week 9:** freeze acquisition and shift spend to confirmation.

**Causality:** a 10% holdout for the Show-up Engine and a matched-college pre/post read for referrals. First-touch attribution is never treated as incremental proof.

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

**Pages:**
- **Overview:** North Star, gap, pace, budget, alerts, funnel, scoreboard, confirmation health, tasks.
- **Growth analytics:** filters for campaign, channel, status and start date; a stacked trend for 5 metrics; a sortable comparison table; budget vs outcome; and a forecast with the what-if.
- **Campaigns:** list, create, edit and delete with validation; inline status changes; a detail view with "log results", notes and change history.
- **Tasks:** All / Mine / Overdue / Next 7 days / Completed views, dependencies, and AI-created tasks labelled as such.
- **Experiments:** live verdict gauges and decision recording.
- **AI Growth Analyst.**
- **Data & settings:** provenance, cleaning, glossary, assumptions, activity log and Reset demo.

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

**Safeguards:**
- A `protect_historical` trigger rejects any write to the CF25 edition.
- RLS allows public reads, and writes only to MUM27.
- `reset_demo()` restores the simulated Mumbai state from the `seed_*` tables.

## 15. AI implementation

**What the model can and cannot do.** The model **never computes numbers**. It calls 11 tools:
- `get_overview`, `get_campaigns`, `get_trend`, `get_campaign_record`, `list_tasks`, `evaluate_experiments`, `run_scenario`, `solve_budget_for_target`, `compare_to_2025`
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
- **Open demo:** there is no authentication, so anyone with the link can edit Mumbai data. Reset demo restores it. Historical data cannot be changed.
- **No person-level 2027 data:** the 2027 simulation is campaign-day aggregates, so person-level questions are answerable for 2025 only.
- **AI dependency:** answers depend on Gemini availability. When the model is unavailable, the analyst says so and the dashboard keeps working.
- **No ticketing integration:** there is no live ticketing or WhatsApp integration. Results are logged in the app.

## 21. Real vs simulated data

| Data | Status |
|---|---|
| CampusFest 2025 tables, facts, campaigns, targets | **Observed** (RISA synthetic source), read-only |
| Market facts on slide 1 | **External research**, cited |
| Channel economics for Mumbai | **Calculated** from 2025 plus labelled **assumptions** |
| Mumbai 2027 daily results to 24 Jan 2027, tasks, experiments | **Simulated** (`origin = simulated`) |
| Anything you create in the app | `origin = user` or `ai` |
