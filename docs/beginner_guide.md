# Part 1: What RISA asked for

RISA is hiring a **Growth APM** (Associate Product Manager focused on growth). To test candidates, they set a pretend scenario:

> You run the marketing for a big college festival in a major Indian city. You have limited time and money. Make it as successful as possible.

You choose one of two goals:

- **Challenge A, Attendee Growth:** get as many people as possible to actually show up.
- **Challenge B, Sponsorship Growth:** collect as much sponsor money as possible before the festival.

You must submit three things:

1. **A 3-slide presentation**, one slide answering each question:
    - Slide 1: How high can you aim, and why should we believe your number?
    - Slide 2: Which 5 ideas would you try, which matter most, and which would you drop?
    - Slide 3: How will you know early whether each idea is working, and what will you do about it?
2. **A working product** the team could actually use to run the campaign: a dashboard showing performance, tools to manage campaigns and tasks, and a built-in **AI assistant** that answers questions using the real data.
3. **A README**: a document explaining your research, calculations, tools and limitations.

They score you on: ambitious but realistic numbers (20%), ideas and prioritisation (20%), experimentation (15%), the dashboard (20%), the AI assistant (20%), and communication (5%).

They also warned they'd **test your product by changing data and asking tricky questions**. So correctness and honesty matter more than looks.

# Part 2: The data they gave us

Two Excel files, one per challenge. Both describe a **fake festival called "CampusFest 2025"** (12–13 April 2025). Every person and record in them is invented.

**We chose Challenge A (attendees).** The attendee file has:

| Sheet | What it means in plain words | Rows |
|---|---|---:|
| Campaigns | The 7 marketing efforts: campus ambassadors, paid social ads, creator partners, college partnerships, student referrals, organic search, community groups | 7 |
| Daily Marketing | For each campaign each day: how many saw the ad, how many clicked, how much money was spent | 483 |
| People | Every person the festival knew about, and which campaign first reached them | 3,685 |
| Interest & Engagement | Actions people took: visited the page, downloaded the brochure, opened an email, opted out | 11,650 |
| Registrations | People who signed up | 2,840 |
| Registration History | How each sign-up's status changed over time (interested → confirmed → cancelled, etc.) | 5,911 |
| Check-ins | Scans at the festival gate | 3,390 |
| Targets | The goals: first 1,800 attendees, raised to 2,200 on 15 March. Budget ₹3,00,000 | 2 |

**Why not Challenge B?** The sponsor file had no cost data, didn't record actual money received, and contained only 24 signed deals, too few to analyse properly. Challenge A had far richer data.

# Part 3: The traps hidden in the data

This is where many candidates go wrong. The data was deliberately designed to catch careless counting:

1. **Duplicates.** Some rows were copied twice by a system glitch (20 check-ins, 4 status changes, 2 marketing rows). We removed them.
2. **Fake attendees.** 60 "people" were internal staff, organisers or test accounts. Real goals count only **external** visitors.
3. **Two-day festival.** 725 people came on **both** days. Counting gate scans gives 3,310, but the real number of **people** is **2,050**.
4. **Failed scans.** 80 scans were "denied" or "pending". Only "admitted + verified" counts.
5. **Status changes.** A person might register, confirm, cancel, then re-confirm. You must use their **latest** status, and never let a later status leak into an earlier date.
6. **Refunds.** Two negative spend entries (₹2,000 and ₹500 credited back) must be subtracted.
7. **Walk-ins.** 125 people came without any campaign. They are "unknown source", not "free".

> **The true 2025 result:** 2,050 attendees against a goal of 2,200 (93%), spending ₹2,74,000.

# Part 4: What we discovered (the big insight)

We calculated what each campaign cost per person who actually showed up:

| Campaign | Spent | Attendees | Cost per attendee | Show-up rate |
|---|---:|---:|---:|---:|
| Student Referrals | ₹19,000 | 275 | **₹69** | 79% |
| Organic Search | ₹14,000 | 195 | ₹72 | 78% |
| College Partnerships | ₹31,000 | 385 | ₹81 | **86%** |
| Community Groups | ₹16,000 | 165 | ₹97 | 83% |
| Campus Ambassadors | ₹42,000 | 390 | ₹108 | 75% |
| Paid Social | ₹93,000 | 340 | ₹274 | **50%** |
| Creator Partners | ₹59,000 | 175 | **₹337** | 50% |

**In plain words:** the festival spent most of its money (55%) on paid ads and influencers. Those brought only about a quarter of attendees, cost 3–4× more each, and half their sign-ups never showed up. The cheap channels, friends inviting friends and college groups, worked far better.

Other findings:

- Registrations dipped in early March, just before the goal was raised.
- People who downloaded the brochure showed up more (75% vs 62%), so that's an early warning signal.
- Nurture emails made no difference to attendance (69.1% vs 68.7%).
- 88 people were left on a waitlist and never let in, and 575 confirmed people didn't come. That's lost attendance we can win back.
- **Half the sign-up forms were abandoned.** 5,548 people started registering, but only 2,800 finished (50.5%).

## Root-cause analysis: why did 2025 fall 150 short of its goal?

A root-cause analysis (RCA) asks *why* a result happened, not just *what* happened. For each possible cause, we asked: "if this group had done as well as a comparable group, how many more people would have come?"

| Cause | What the data shows | Attendees lost | Enough on its own to close the gap of 150? |
|---|---|---:|---|
| Paid ads and influencer sign-ups didn't show up | 1,030 sign-ups came at 50%, everyone else at 80% | **306** | **Yes, twice over** |
| Early sign-ups forgot | People who signed up 4–9 weeks early came at 64%, late sign-ups at 73% | **119** | No |
| People gave up on the form | 2,748 of 5,548 abandoned it | **~96** (if 5 points more finished) | No |
| Turned away at the gate | 60 registered people were denied or unverified and never got in | **60** | No |

**In plain words:** the festival didn't fail because too few people heard about it. It failed because money went to channels whose sign-ups didn't come, and nobody reminded early sign-ups to come. (These causes overlap, so you can't simply add the numbers up.)

The app shows this as a card on the 2025 Home page, and the AI can explain it.

# Part 5: The city, Mumbai

We chose Mumbai and backed it with researched facts:

- **About 792 colleges** under the University of Mumbai, and about **6.5 lakh students** in its system. That's a huge pool of potential attendees.
- **Close to 1 crore people** ride Mumbai's local trains every day. We picked a venue, **NESCO Goregaon**, that is reachable by the Western line and Metro 7.
- **Mood Indigo** (IIT Bombay's festival) draws **1.5 lakh+** people, which proves the demand. In 2025 its gates got so crowded they cancelled pre-registrations, which shows why controlled registration matters.

We imagined the next edition as **CampusFest Mumbai 2027**: a campaign from 7 Dec 2026, with the festival on 20–21 Feb 2027.

# Part 6: The strategy (the 3 slides)

## Slide 1: How high can we aim?

We built a **bottom-up model**. Instead of guessing a big number, we calculated each channel step by step:

> Money spent ÷ cost to reach one person = people reached
> × share who register (from 2025) = registrations
> × share who show up (from 2025) = attendees

One honest adjustment: **the more you spend on a channel, the more each new person costs.** You first reach the easy people, then it gets harder. We built that in.

**Sanity check:** when we fed 2025's spending into the model, it reproduced 2025's results exactly (2,050). So the model's structure works.

**Results:**

- **Base target: 2,650 attendees** on the same ₹3 lakh budget (+29%). We just move money from expensive channels to cheap ones.
- **Stretch target: 3,600 attendees** on ₹4.1 lakh (+76%). The extra ₹1.1 lakh is released **only if** things are going well by week 6.

The one number an interviewer will challenge is the show-up rate rising from 68.8% to 83.4%. Our answer:

- Most of the rise (to 77.8%) comes simply from spending on channels whose people showed up more in 2025. That part is backed by real data.
- The last 5.6 points come from the "Show-up Engine" (explained below). That part is an **assumption**, and we say so openly.

## Slide 2: The five bets, ranked

| Rank | Bet | Plain explanation | Decision |
|---:|---|---|---|
| 1 | **Squad Referrals** | Registered students invite friends. They get a reward only when the friends actually attend | Test 2 weeks, then double down |
| 2 | **College Partner Network** | Partner with student councils at ~150 nearby colleges, who bring groups with a named "captain" | Double down |
| 3 | **Campus Ambassadors (rail corridors)** | Student ambassadors along two train routes, paid per person who actually attends, using **pay slabs** (see below) | Limited budget |
| 4 | **Sign-up & Show-up Engine** | A **short one-tap sign-up form** (see below), then confirm sign-ups quickly, remind them a week before, release the waitlist, give time slots | Fund fully (it helps every channel) |
| 5 | **Paid ads, retargeting only** | Ads only to people who already showed interest, paused if too expensive | Limited, with a cost limit |

**How we ranked them:** each bet gets a score from three things. Attendees per ₹10,000 spent, multiplied by our confidence that it works, discounted if it takes longer to see results.

**What we cut:** influencer campaigns (₹337 per attendee), broad paid ads (₹274 per attendee, and most of the opt-outs), and free entry without registration (we couldn't measure it, and it's a crowd-safety risk).

> **The headline number:** every ₹10,000 moved from broad ads to referrals buys about **89 extra attendees**.

### Pay slabs for ambassadors

Instead of a flat fee, each ambassador earns more per person as they bring more people. They are paid only for people who **actually attend** (checked in at the gate), never for sign-ups.

| People an ambassador brings who attend | Pay for each of those people |
|---|---:|
| First 10 | ₹30 |
| 11th to 25th | ₹40 |
| 26th onwards | ₹55 |
| Most any one ambassador can earn | ₹2,500 |

**Why the higher rate applies only above each line:** this works like income-tax slabs. Someone with 11 people earns 10 × ₹30 + 1 × ₹40 = ₹340, not 11 × ₹40. If crossing a line raised the pay on *all* earlier people, the 50th person would suddenly be worth hundreds of rupees, and ambassadors would be tempted to push fake sign-ups at the last minute.

**Why 10 and 25, not 50:** we plan for 40 ambassadors bringing 480 people, about 12 each, so a first line at 50 would almost never be reached.

**What it costs:** about ₹16,900 for 480 attendees, versus ₹19,200 at a flat ₹40. The total is cheaper, and the best ambassadors earn more. (How evenly people are spread across ambassadors is an **assumption**, because 2025 didn't record it.) The campaign page in the app has a calculator: type a number and see the pay.

### Fixing the sign-up form

In 2025, half the people who started the form gave up. The new form:

- has a **progress bar** ("1. Sign in → 2. About you → 3. Done") so people know it's short;
- offers **one-tap "Continue with Google" or "Continue with WhatsApp"**, so no typing of name, email or phone;
- asks only **4 things instead of 9**: name, phone, college and year.

We built it as a working **prototype** inside the app (the "Sign-up form (prototype)" page). It randomly shows either a typical long (assumed) form (A) or the new short form (B), and counts how many people start and finish each. That is called an **A/B test**. It never saves what you type, only anonymous counts.

**Result of the pilot week (simulated):** the long form (assumed) 50.7% finished, the new form 66.1%, **15.5 points better**. Using it for everyone from now on would add about **107 attendees**. We don't count this in the 2,650 target until it's proven with real traffic.

## Slide 3: How will we know it's working?

Each bet has a **pre-decided rule**: a number that says "scale this up" and a number that says "stop this". For example, for referrals:

- If one registration costs **₹55 or less** → scale it.
- If it costs **more than ₹90** → stop it.

Each bet also has an **early signal** that warns us within days, not at the end. For example, "how many friends did each person invite by day 7?"

| Bet | Early signal | Scale if | Stop if |
|---|---|---:|---:|
| Squad referrals | Invites per registrant by day 7 | ≤ ₹55 per registration | > ₹90 |
| College councils | Councils signed per week | ≥ 110% of plan | < 80% |
| Campus ambassadors (rail corridors) | Ambassadors past the 10-person slab | ≥ 100% of plan | < 75% |
| Show-up Engine | Share confirmed within 72 hours | ≥ 95% confirmation | < 85% |
| Short sign-up form | Share using one-tap sign-in | ≥ 5 points better than the long form | Worse than the long form |
| Paid retargeting | Confirmation rate of paid registrants | ≤ ₹160 per attendee | > ₹220 |

**Check-in points:**

- **Week 3:** stop anything failing its rule.
- **Week 6:** release the extra budget only if we're on track.
- **Week 9:** move money from finding new people to making sure registered people show up.

**The loop:** measure → detect a problem → diagnose why → decide what to do → verify it changed. This loop is built into the product.

# Part 7: The product we built (Growth Command Centre)

It's a real website: **https://mrunal5pande.github.io/Risa-labs/**

**First, pick who you are.** Opening the app shows "Who are you today?". Different people need different screens, so each person gets their own start page and buttons (there is no password; it's a demo):

- **Mrunal, marketing head:** starts on **Home**, with a strip of "decisions waiting" at the top. Can do everything.
- **Meera, Arjun, Nisha, Dev, coordinators:** start on **My work**: only their own campaigns, tasks and alerts, plus a grid to log today's numbers.
- **Kavya, finance:** starts on **Budget** (spend vs plan, cost per attendee, export for accounts).
- **Rohan, venue and operations:** starts on **Event operations** (how many people per day and per entry slot vs the 2,600 limit).
- **Festival director:** a one-page read-only **Status summary** and the weekly report.

You can switch person any time from your initials in the top-right corner.

At the top you can switch between two "editions":

- **2025 · final, read-only:** the real data RISA gave us. It **cannot be edited**; the database blocks any change.
- **Mumbai 2027 · live plan:** our plan, with **simulated** data up to a pretend "today" of 24 Jan 2027, so you can see what running a live campaign looks like.

There's also a **"Data up to end of" date** at the top. Change it to go back in time and see what the team would have seen on that day, without "knowing the future". The bell is an **inbox**: in a real setup these alerts would also go out by email or WhatsApp; here they stay in the app.

**The pages:**

| Page | What it does |
|---|---|
| Home | The headline view: decisions waiting, this week in brief, expected attendees vs goal, sign-ups vs plan, budget, "Needs attention" alerts you can assign, snooze or close, the funnel, a campaign ranking and confirmation health |
| My work | A coordinator's own page: today's checklist, a quick grid to log results, their campaigns, alerts and tasks |
| Analytics | The deeper analysis in tabs (overview, acquisition, sign-up form, show-up, forecast). Filter by campaign, channel, status or date, and every chart updates |
| Campaigns | One table to switch campaigns on or off, edit owners and budgets (then "Review and publish"), automated rules that watch the guardrails, and a detail page per campaign with daily results, notes and the ambassador leaderboard |
| Tasks | A to-do list, a board and a timeline, with owner, priority, due date, dependencies and comments. Tasks show where they came from (an alert, an experiment, the AI) |
| Experiments | Each bet's rule shown as a gauge (red / yellow / green) with the current value and a verdict: Scale, Hold, Stop, or Not enough data. "Record decision" logs who decided, when and why |
| AI analyst | The chatbot (explained in Part 8). The question box is at the top of the page |
| Budget, Event operations, Status summary, Weekly report | The pages for finance, the venue team and leadership. The weekly report can be presented full-screen or saved as a PDF |
| Data & settings | Targets, team and rules; where each number comes from; definitions; a log of all changes (with undo); and a "Reset demo" button |
| Sign-up form (prototype) | The registration page a student would see: version A (a typical long form, assumed, since the 2025 form design isn't in the data) and the short version B, feeding the A/B test |

**What the Mumbai demo shows (on purpose).** We planted realistic problems in the simulated data for the product to catch:

- On 17 Jan someone switched to a new WhatsApp template and turned off the email backup. From 18 Jan, confirmations dropped from 95% to 62%.
- Ambassadors are behind plan (80%).
- Paid ads are expensive (₹281 per attendee).
- Referrals are doing great (127% of plan).
- Only 52% of people who start the form finish it, and the short form test is winning (+15.5 points).

The result: registrations are exactly on plan, but projected attendees are only 2,189 vs the 2,650 goal, because people aren't confirming.

# Part 8: The AI Growth Analyst (how it works)

**The key design choice: the AI never does maths itself.** Language models can make up numbers. So the AI only **asks our calculation engine** for numbers through 14 "tools", for example:

- "give me the overview"
- "give me each campaign's results"
- "show the daily trend"
- "read this campaign's notes"
- "calculate how much budget reaches 3,600"
- "run a safe database query"
- "how is the sign-up form test doing?"
- "what would an ambassador with 30 attendees earn?"
- "why did 2025 miss its goal?" (a fixed root-cause calculation)
- "propose an action"

The engine is the same code the dashboard uses, so the chatbot and the dashboard always agree.

**Rules we gave it:**

- Label every number: **Observed** (real 2025 data), **Simulated**, **Calculated**, **Assumption** or **Estimate**.
- Show the working.
- If the data can't answer, say so (for example, "we don't record college names").
- Disagree with the user if the data says they're wrong.
- Never change anything itself. It can only **propose**.

**The full workflow:**

1. You ask: "Where's the biggest bottleneck?"
2. It checks the data, sees confirmations crashed on 18 Jan, and reads the campaign notes. It finds the WhatsApp change.
3. It works out that fixing this recovers about **374 attendees**.
4. It shows a **proposal card**: "Create urgent task: revert the template, owner, due date."
5. You click **Confirm**.
6. The task is created, re-read from the database to verify it, and marked "Applied · verified".
7. The Tasks page now shows it, labelled "AI".

**Safety:**

- The database query tool can only **read**, never write.
- Historical data can't be changed by anyone, including the AI.
- If the AI claims it proposed something without actually doing it, the server catches that and corrects it. This really happened in testing, which is why the check exists.

**Which AI:** Google's Gemini (free tier). It runs on the server, so your API key is never exposed. The fast "flash-lite" model answers in about 20–40 seconds; slower models are backups.

# Part 9: The technology, in simple terms

| Part | What it is | Why |
|---|---|---|
| Website (frontend) | React + TypeScript + Tailwind + Recharts | The screens and charts |
| Database | Supabase (Mumbai server) | Stores everything so changes are saved permanently |
| AI | Gemini, run inside a Supabase "Edge Function" | Keeps the key secret |
| Hosting | GitHub Pages | Free; anyone with the link can open it |
| Code storage | Your GitHub repo | Everything, including the original Excel file |
| Model and slides | Python scripts | The slides are generated from the model, so numbers always match |

# Part 10: What was tested

- **The 2025 numbers match the original Excel exactly**: 2,050 attendees, ₹2,74,000 spend, 2,800 registrations.
- **11 automatic tests** run on every code change. They check the key numbers, that filters change results, that no "future" data leaks into past dates, that the pay slabs calculate correctly, and that the form test counts each visitor once.
- **The full AI workflow** was tested on the live site and verified in the database.

| Tricky question asked | What the AI did |
|---|---|
| "Which college sent the most registrations?" | Said honestly that we don't record college names, and what field would fix it |
| "Creators drove the most attendees, right?" | Disagreed with data: they ranked 6th of 7 (175 attendees, ₹337 each) |
| "How much extra budget to reach 3,600?" | About ₹2.05 lakh as things stand, or ₹1.4 lakh if the confirmation problem is fixed first |
| "How many attended both days, and did emails help?" | 725 people; emails showed 69.0% vs 68.7%, called a correlation, not proof |
| "Is the short form working? What would an ambassador with 30 attendees earn?" | 66.1% vs 50.7% (+15.5 points), worth about 107 attendees; ₹1,175 (10×₹30 + 15×₹40 + 5×₹55) |
| "Why did 2025 miss its goal?" | Ranked the four root causes (306, 119, 96, 60 attendees) and said the paid-ad cause alone explains the gap |

# Part 11: Honest limitations (say these in an interview)

- All data is fake (RISA's), and the Mumbai in-progress numbers are simulated by us.
- The biggest assumption is the show-up boost from the Show-up Engine.
- "Which campaign gets credit" is based on first contact. That shows association, not proof that the campaign *caused* the visit.
- Anyone with the link can edit the Mumbai data, which is why there's a Reset button. Picking a person only changes the screen, not what the database allows.
- Nothing is emailed or sent on WhatsApp; the in-app inbox shows what would be sent.
- The AI depends on Gemini being available.
- The one-tap Google and WhatsApp buttons are simulated in the prototype; a real launch would plug in Google sign-in and a WhatsApp verification service.
- The form pilot week is simulated. The ambassador pay estimate assumes how results spread across ambassadors.

# Part 12: How to demo it in an interview

1. Pick **Mrunal (marketing head)** on the sign-in screen. On **Home**, point at the decisions strip, then say: "Registrations are on plan, but projected attendees are 83% of goal. Something is wrong with quality, not volume."
2. Open **Analytics** and say: "The bottleneck is confirmation: 62% in the last 7 days versus a 95.8% baseline."
3. Open the **AI Analyst** and ask the bottleneck question. It finds the WhatsApp change and proposes a task. Click **Confirm**.
4. Open **Tasks** and show the new AI task.
5. Open **Experiments** and say: "Referrals hit their scale rule; paid ads hit their stop rule; the short sign-up form hit its scale rule."
6. Open **Sign-up form (prototype)** and show the long form (assumed) versus the 2-step one-tap form. Then open **Campus Ambassadors (rail corridors)** and type 30 into the pay calculator.
7. Switch to **2025** and say: "Here's the real data. Paid social cost ₹274 per attendee, versus ₹69 for referrals. And here's the root cause of the miss."
8. Switch user to **Meera** to show a coordinator's page, and to **Kavya** for the finance view.
9. Afterwards, click **Reset demo** under Data & settings.

**Links**

- Live app: https://mrunal5pande.github.io/Risa-labs/
- Repository (code, README with every calculation, data, slides): https://github.com/Mrunal5pande/Risa-labs
