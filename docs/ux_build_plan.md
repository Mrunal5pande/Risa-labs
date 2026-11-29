# UX rebuild plan (working notes)

Source: "Growth Command Centre — UI/UX improvement plan" doc (106 items, IDs Q/N/O/A/C/T/E/AI/D/F/X).
User request (29 Nov 2026): demo sign-in screen to pick a user (dashboard differs per user), implement all
changes, then walk every persona's journey, critique, and build the fixes. Specific complaint: on the
analyst page the suggested questions / ask box only appear after scrolling, so they should be at the top.

## Personas (demo sign-in, stored in localStorage `persona`)
| id | name | role | start page | can edit |
|---|---|---|---|---|
| head | Mrunal Pachpande (T00) | Marketing head | #/home (decisions) | everything on MUM27 |
| meera | Meera Iyer (T03) | Coordinator: partnerships | #/mywork | own campaigns (owner_id), own tasks, logs |
| arjun | Arjun Verma (T04) | Coordinator: performance | #/mywork | same |
| nisha | Nisha Rao (T05) | Coordinator: community and ambassadors | #/mywork | same |
| dev | Dev Malhotra (T06) | Coordinator: referrals and lifecycle | #/mywork | same |
| finance | Kavya Shah | Finance approver | #/budget | read-only plus budget approvals (view) |
| ops | Rohan Desai | Venue and operations | #/ops | read-only, tasks with no campaign |
| viewer | Festival director | Leadership (read-only) | #/share | nothing |

## Substitutions (cannot be real without paid services or accounts)
- Email/WhatsApp notifications → in-app inbox (bell) + reminder banners.
- Emailed weekly PDF / digest → printable weekly report page (#/report) + digest generated on demand.
- Real auth → demo sign-in with role permissions enforced in the UI (database still allows MUM27 writes).
- Offline logging, streaming AI answers → not built; noted in README.

## New database objects
alert_states, annotations, task_comments, rules, rule_log, ambassadors (+ seed_* copies), tasks.recurrence,
tasks.blocked_reason, tasks.source, experiments.decided_by, experiments.decided_at, experiments.decision_snapshot.

## Status
- [x] session/personas + sign-in + shell
- [x] home, my work, budget, ops, share, report, review
- [x] analytics tabs/breakdowns/cohort/export
- [x] campaigns workspace/rules/wizard/quick log/leaderboard
- [x] tasks board/timeline/comments/recurring
- [x] experiments lifecycle/significance/learnings
- [x] analyst top layout/context/history/edit proposals
- [x] data & settings split/freshness/revert
- [x] sign-up form polish
- [x] persona walkthrough critique + fixes
- [x] docs, deploy

## Journey critique (after the build, every persona walked through)

Found by opening the dashboard as each persona at 1280 px and on a phone, then fixed:

| Who | What was wrong | Fix |
|---|---|---|
| Everyone | Date control showed US order (01/24/2027) | "24 Jan 2027" button that opens the date picker (top bar and Analytics) |
| Everyone | "(simulated today)" pushed search onto a second row on mid-size screens | Shown only on wide screens |
| Head | Home badge (11) didn't match "7 decisions waiting" | One shared decisions list drives both |
| Head | Paid Social appeared twice (X5 stop and R1 pause) | Rule hit folded into the experiment row ("Rule R1 also says pause") |
| Head | Critical alerts repeated in the decisions strip and "Needs attention" | Shown once, with a note in the alert card |
| Head, coordinators | Each alert had 3–4 rows of buttons | One compact row (owner, Task, snooze and handled icons, Open, Why?); 4 shown, "Show all" |
| Head | Alert titles used jargon ("vs median", "Projected … vs goal") | Plain words: "₹281 per attendee vs ₹97 for the typical campaign", "461 short of the goal" |
| Head | Confirmation chart's y-axis labels clipped | Margin fixed |
| Head, coordinators | Campaigns table cut off Cost/attendee, Health and actions; owner names truncated; budgets shown as 50000 | Health merged into delivery, switch moved next to the name, spend shown under budget, first names, ₹50,000 that turns into a number box while typing |
| Head | Legend note said clicking hides a series, but it didn't | Legend toggling implemented |
| Head | "Who drives this stage?" select truncated | Wider select, shorter labels |
| Arjun | R3 listed six campaigns, hiding that the cause is shared | "Fires on 6 campaigns at once, so the cause is probably shared"; 3 shown with "Show all" |
| Nisha | 28-row ambassador table is a long scroll | Top 10 / Close to next slab / All |
| Head | Target inputs showed raw 300000 | Formatted hint under each input (₹3,00,000) |
| Mobile | Seven starter questions pushed the analyst answer area off screen | Four on phones |
| Everyone | Form A called "old 9-field form" (the 2025 design isn't in the data) | "Typical long form (assumed)" in app, database, README and guides |

Already right after the build: the analyst ask box is at the top (not after scrolling), each persona lands on its own page with a 3-step tour, and no persona hit a page or console error.
