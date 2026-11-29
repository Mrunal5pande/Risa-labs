"""Builds the dashboard user guide PDF (A4) from screenshots in docs/user_guide/img/."""
import pathlib, subprocess, base64
D = pathlib.Path(__file__).resolve().parent
IMG = D / 'img'

def img(name, caption, cls=''):
    data = base64.b64encode((IMG / f'{name}.jpg').read_bytes()).decode()
    return f'<figure class="{cls}"><img src="data:image/jpeg;base64,{data}"><figcaption>{caption}</figcaption></figure>'

def steps(*items):
    return '<ol class="steps">' + ''.join(f'<li>{i}</li>' for i in items) + '</ol>'

def tip(t): return f'<div class="tip"><b>Tip.</b> {t}</div>'
def note(t): return f'<div class="note"><b>Good to know.</b> {t}</div>'

S = []
S.append(f"""<section class="cover">
<div class="k">RISA Growth APM assignment · Challenge A: Attendee growth</div>
<div class="title">How to use the<br>Growth Command Centre</div>
<p>A step-by-step guide to every page of the dashboard, with screenshots: reading the numbers, managing campaigns and tasks, running experiments, and working with the AI Growth Analyst.</p>
<div class="meta"><b>Mrunal Pachpande</b><br>Open the app: <b>mrunal5pande.github.io/Risa-labs</b><br>No login or setup needed. Works on desktop and phone.</div>
</section>""")

S.append(f"""<h1>1. Getting started</h1>
<p>Open <b>https://mrunal5pande.github.io/Risa-labs/</b> in any browser. The app loads straight onto the <b>Overview</b> page. On the left is the menu with the seven pages. Along the top is a bar with two important controls.</p>
{img('02_header', 'The top bar: edition switch (left), data label (middle), and the “As of” date (right).')}
<h2>The two controls you will use most</h2>
<table><tr><th style="width:28%">Control</th><th>What it does</th></tr>
<tr><td><b>Edition switch</b><br>“Mumbai 2027 · live” / “2025 · historical”</td><td><b>Mumbai 2027</b> is our plan for the next festival. Its numbers up to 24 Jan 2027 are <b>simulated</b> so you can see a campaign in progress, and you can edit everything. <b>2025</b> is the real dataset RISA supplied. It is <b>read-only</b>: nobody, including the AI, can change it.</td></tr>
<tr><td><b>As of end of</b> (date box)</td><td>A time machine. Pick any date and every page recalculates as if it were the end of that day. Later events are never shown, so you see what the team could actually have known.</td></tr>
<tr><td><b>Data label</b></td><td>Reminds you what kind of data you are looking at: “Simulated in-flight data” or “Observed source data · read-only”.</td></tr></table>
{tip('Hover over any small ⓘ icon next to a number to see exactly how it is calculated.')}
<h2>The seven pages at a glance</h2>
<table><tr><th style="width:26%">Page</th><th>Use it to…</th></tr>
<tr><td>Overview</td><td>See in 10 seconds whether the festival is on track, and what needs attention</td></tr>
<tr><td>Growth analytics</td><td>Dig into the funnel, compare campaigns, filter, and read the forecast</td></tr>
<tr><td>Campaigns</td><td>Create, edit, pause or delete campaigns and log their daily results</td></tr>
<tr><td>Tasks</td><td>Track who is doing what, by when</td></tr>
<tr><td>Experiments</td><td>See whether each bet has hit its “scale” or “stop” rule, and record decisions</td></tr>
<tr><td>AI Growth Analyst</td><td>Ask questions in plain English and turn answers into tasks</td></tr>
<tr><td>Data &amp; settings</td><td>Check data sources, definitions and assumptions, and reset the demo</td></tr>
<tr><td>Sign-up form (prototype)</td><td>See the registration page students use, and test the old form against the new short one</td></tr></table>""")

S.append(f"""<h1>2. Overview: “are we on track?”</h1>
<p>The Overview answers the six questions a manager asks first: where we stand, whether we are on track, what is working, what is not, what needs attention, and what to do next.</p>
{img('01_overview', 'The Overview page for Mumbai 2027, as of 24 January 2027.')}
<h2>Reading the top cards</h2>
{img('03_northstar', 'The North Star card.')}
<table><tr><th style="width:28%">Card</th><th>How to read it</th></tr>
<tr><td><b>North Star</b></td><td>The single most important number: how many <b>unique, verified people</b> we expect to attend (2,189), against the 2,650 base goal. The bar turns red below 90% of goal. Below it: the gap (−461), the stretch target, and how many have attended so far.</td></tr>
<tr><td><b>Registrations</b></td><td>Sign-ups so far (1,718) against the plan for today (1,725). The thin black line on the bar marks where we should be today.</td></tr>
<tr><td><b>Budget used</b></td><td>Money spent (₹1,66,600 of ₹3,00,000). The black line shows how much of the campaign time has passed, so you can spot overspending early.</td></tr></table>
{note('Registrations are on plan (100%), yet the North Star is only 83% of goal. That gap is the main story in the demo: people are signing up but not confirming.')}
<h2>Needs attention</h2>
<div class="two">{img('04_alerts', 'Alerts, most serious first.', 'half')}
<div><p>Red icons are critical, amber icons are warnings and blue icons are good news to act on. Each alert comes from fixed rules: projection below goal, a sudden drop in confirmations, a campaign much more expensive than the others, high opt-outs, overspending, too many people abandoning the sign-up form, or a test that has hit its scale rule.</p>
{steps('Read the red alerts first.', 'Click <b>Open campaign →</b> to jump to the campaign involved.', 'Click <b>Diagnose with the analyst</b> to have the AI explain the cause.')}</div></div>
<h2>Funnel, scoreboard and confirmation health</h2>
<div class="two">{img('05_funnel', 'The funnel. The red bar marks the biggest bottleneck.', 'half')}
<div><p>The funnel shows how many people make it through each step, from seeing an ad to attending. Under each bar is the conversion from the step before. The step in <b>red</b> is the biggest bottleneck. Here, only 62% of last week's registrations confirmed, against a 95.8% baseline.</p></div></div>
{img('06_scoreboard', 'Campaign scoreboard, cheapest attendees first. Click any row to open that campaign.')}
<p><b>Health</b> badges: <span class="pill g">On track</span> means within plan and normal cost; <span class="pill a">Watch</span> means slightly behind or pricey; <span class="pill r">Act</span> means far behind plan or much more expensive than the median. Hover over a badge to see the reason.</p>
{img('07_confirmation', 'Daily confirmation rate. Red bars are days below 85%; the dashed line is the 2025 baseline.')}""")

S.append(f"""<h1>3. Growth analytics: digging deeper</h1>
{img('08_analytics', 'The Growth analytics page.')}
<h2>Filtering</h2>
{steps('Click one or more <b>campaign chips</b> at the top to include only those campaigns.',
       'Use the <b>Channel</b> and <b>Status</b> drop-downs to narrow further.',
       'Use <b>From</b> to look at a date window only (for example, the last two weeks).',
       'Every chart and table on the page updates instantly. Click <b>Clear filters</b> to reset.')}
{img('09_analytics_filtered', 'Filtered to Squad Referrals and College Partner Network only.')}
<h2>Trend chart</h2>
<p>The chart top-right shows a metric over time, stacked by campaign. Use the drop-down to switch between registrations, identified people, confirmations, spend and cost per registration, and the <b>Day / Week</b> toggle to change the time grouping.</p>
<h2>Campaign comparison table</h2>
{img('10_comparison', 'Click any column header to sort. Small grey numbers show 2025 benchmarks.')}
<table><tr><th style="width:26%">Column</th><th>Meaning</th></tr>
<tr><td>Reg. rate</td><td>Share of people reached who registered</td></tr>
<tr><td>Confirm 7d</td><td>Share of last week's registrations that confirmed. Red if below 85%</td></tr>
<tr><td>Pace</td><td>Registrations versus where the plan says we should be today. Red if below 80%</td></tr>
<tr><td>Projected</td><td>Attendees we expect from this campaign by the festival</td></tr>
<tr><td>Cost / attendee</td><td>What each expected attendee has cost so far, with the 2025 figure underneath</td></tr>
<tr><td>Form done</td><td>Share of people who started the sign-up form and finished it. Red if below 50%</td></tr>
<tr><td>Opt-out</td><td>Share of people who asked not to be contacted again</td></tr></table>
<h2>Sign-up form card</h2>
{img('29_signup_card', 'Where people drop out of the sign-up form (left), and the A/B test of the old form against the short form (right).')}
<p>The left side follows people from landing on the registration page, to starting the form, to finishing it. The red bar shows the leak: only 52% of people who start registering finish. The right side compares the two versions of the form in experiment X6. The short form finishes <b>66.1%</b> against <b>50.7%</b>, which is <b>15.5 points better</b>. The line underneath shows what rolling it out to everyone is worth: about <b>107 more attendees</b>.</p>
{tip('Click <b>Open the form prototype</b> to see both versions of the form yourself. See section 8.')}
<h2>Forecast</h2>
<div class="two">{img('11_forecast', 'Projected attendees now, and if confirmations recover.', 'half')}
<div><p>The first bar is today's projection. The second shows what happens if the confirmation problem is fixed for the remaining registrations (about <b>+374</b>). The third adds rolling out the short sign-up form (about <b>+107</b> more). The dashed lines mark the base (2,650) and stretch (3,600) targets. Both fixes are worth more than any budget change.</p></div></div>""")

S.append(f"""<h1>4. Campaigns: managing the work</h1>
{img('12_campaigns', 'The campaign list. B1–B5 tags link campaigns to the five strategic bets.')}
{steps('Use the <b>search box</b> and the <b>status</b> and <b>owner</b> filters to find campaigns.',
       'Change a campaign’s status straight from the <b>Status</b> drop-down in its row (active, paused, stopped and so on).',
       'Click the <b>pencil</b> to edit, or the <b>bin</b> to delete. You will always be asked to confirm a delete.',
       'Click a campaign name to open its detail page.')}
<h2>Creating a campaign</h2>
{img('13_new_campaign', 'The New campaign form.')}
{steps('Click <b>New campaign</b> (top right).', 'Fill in the name, channel, owner, segment and objective.',
       'Set the budget and targets. <b>Target registrations</b> drives the “pace vs plan” figure.',
       'Optionally set a planned show rate (the default is 70%).', 'Click <b>Create campaign</b>. It appears in every chart immediately.')}
{note('The form checks your input: names must be unique, numbers cannot be negative, and the end date must be after the start date. Mistakes are shown in red under the field.')}
<h2>Campaign detail and logging results</h2>
{img('14_campaign_detail', 'Campaign detail: key numbers, weekly chart, notes, tasks and change history.')}
<p>The detail page shows the campaign's numbers, a weekly chart, its objective and health, linked tasks and experiments, <b>notes</b> (click <b>Edit notes</b>), and a <b>change history</b> of every edit.</p>
{img('15_log_results', 'Log results: add one day of real outcomes.')}
{steps('Click <b>Log results</b> on a campaign.', 'Pick the date and type in that day’s spend, impressions, clicks, people, registrations, confirmations and opt-outs.',
       'Click <b>Save results</b>. The Overview and Analytics pages recalculate with your numbers.')}
{tip('Logging the same day again replaces your earlier entry for that day, so you can correct mistakes. Your entries are kept separate from the simulated data.')}
<h2>Ambassador pay slabs (Campus Ambassadors (rail corridors) only)</h2>
{img('30_slabs', 'On the Campus Ambassadors (rail corridors) page: the pay slabs, a calculator for one ambassador, and the total for the campaign.')}
<p>Ambassadors are paid only for people who actually attend, and earn more per person as they bring more: <b>₹30</b> each for the first 10, <b>₹40</b> for the 11th to 25th, <b>₹55</b> from the 26th, up to <b>₹2,500</b>. Each rate applies only inside its slab, like income-tax slabs, so 11 people earn 10 × ₹30 + 1 × ₹40 = ₹340.</p>
{steps('Open <b>Campaigns → Campus Ambassadors (rail corridors)</b> and scroll to <b>Ambassador pay slabs</b>.', 'Type a number in <b>One ambassador brings</b> to see their pay, the breakdown, what a flat ₹40 would pay, and how many more people they need for the next slab.', 'Read the right side: what the whole campaign pays at its current projection with slabs, against a flat ₹40.')}
{note('The campaign total assumes how results spread across 40 ambassadors (a few bring many people, most bring a few), because 2025 did not record results per ambassador.')}""")

S.append(f"""<h1>5. Tasks: who does what, by when</h1>
{img('16_tasks', 'The task list. Urgent and overdue items stand out.')}
<table><tr><th style="width:26%">View</th><th>Shows</th></tr>
<tr><td>All open</td><td>Every task not yet done</td></tr><tr><td>My tasks</td><td>Tasks for the person you choose in “I am…”</td></tr>
<tr><td>Overdue</td><td>Open tasks past their due date, in red</td></tr><tr><td>Next 7 days</td><td>Tasks due within a week</td></tr>
<tr><td>Completed</td><td>Finished tasks</td></tr></table>
{steps('Tick the <b>checkbox</b> to complete a task (click again to reopen).', 'Change progress with the <b>status</b> drop-down: To do, In progress, Blocked or Done.',
       'Click <b>New task</b> to add one, or the pencil to edit.')}
{img('17_new_task', 'The New task form, with owner, due date, priority, linked campaign and dependency.')}
{note('<b>Depends on</b> lets you say “do this after that”. A task cannot be completed while the task it depends on is still open, and circular dependencies are blocked. Tasks created by the AI carry a purple <b>AI</b> label.')}""")

S.append(f"""<h1>6. Experiments: scale, change or stop</h1>
{img('18_experiments', 'Each bet has one experiment card with a live verdict.')}
<p>Every bet has a pre-agreed rule. The coloured bar is the rule: <span class="pill r">red</span> is the stop zone, <span class="pill a">yellow</span> is “hold / change”, <span class="pill g">green</span> is the scale zone. The black marker is today's value. The badge at the top gives the verdict.</p>
<table><tr><th style="width:26%">Verdict</th><th>What to do</th></tr>
<tr><td><span class="pill g">Scale</span></td><td>The bet is beating its target: put more behind it (the “If better” action)</td></tr>
<tr><td><span class="pill a">Hold / change</span></td><td>In between: keep watching or adjust the approach</td></tr>
<tr><td><span class="pill r">Stop or fix</span></td><td>Below the stop line: pause it or fix the cause (the “If worse” action)</td></tr>
<tr><td><span class="pill">Not enough data</span></td><td>The minimum sample has not been reached yet, so no verdict is given</td></tr></table>
{img('19_decision', 'Record decision: choose the outcome and write a short reason.')}
{steps('Click <b>Record decision</b> on a card.', 'Choose Keep running, Scale, Change approach or Stop.', 'Write a one-line reason (required, so decisions are auditable), then <b>Save decision</b>.')}
{tip('Click the pencil on a card to adjust thresholds, or use <b>New experiment</b> to add your own. The verdict recalculates as soon as you save.')}
<h2>The sign-up form test (X6)</h2>
<div class="two">{img('31_x6', 'X6 compares the short form with the old one. It needs 200 starts on each version before it gives a verdict.', 'half')}
<div><p>X6 is a true A/B test: visitors are randomly shown the old or the new form. The value is the difference in completion between the two. <b>+5 points or more</b> means scale (roll the short form out to everyone). <b>Below 0</b> means stop. With 300 starts on each version, it shows <span class="pill g">Scale</span> at +15.5 points.</p>
<p>Every visit to the prototype page (section 8) adds to this test, so the numbers can move while you watch.</p></div></div>""")

S.append(f"""<h1>7. AI Growth Analyst: ask in plain English</h1>
{img('20_analyst_empty', 'The analyst page. Suggested questions are on the right.')}
<p>The analyst answers using the app's live data. It never invents numbers: it asks the same calculation engine the dashboard uses. It labels figures as <b>Observed</b>, <b>Simulated</b>, <b>Calculated</b>, <b>Assumption</b> or <b>Estimate</b>. It can <b>propose</b> changes, but nothing happens until you press Confirm.</p>
<h2>Asking a question</h2>
{steps('Click a suggested question, or type your own in the box at the bottom and press Enter.', 'Wait 20–40 seconds while it reads the data and runs calculations.', 'Read the answer: headline first, then evidence and a recommendation.')}
{img('21_analyst_answer', 'A real answer: it finds the cause in the campaign notes, quantifies the impact, and proposes a task.')}
<h2>Turning the answer into action</h2>
{steps('Review the <b>Proposed change</b> card: task, owner, priority, due date, campaign, reason and expected impact.', 'Press <b>Confirm</b> to apply it, or <b>Dismiss</b> to ignore it.',
       'The app writes the change, re-reads it from the database, and shows <b>Applied · verified in database</b>.', 'Open <b>Tasks</b>: the new task is there with an <b>AI</b> label.')}
{img('22_analyst_verified', 'After Confirm: verified in the database, with a confirmation message.')}
<h2>Checking its working</h2>
{img('23_analyst_evidence', 'Click “Evidence” under an answer to see every tool call and its raw output.')}
<h2>Good questions to try</h2>
<table><tr><th style="width:52%">Question</th><th>What you will see</th></tr>
<tr><td>Where do we stand against the base goal, and what is driving the gap?</td><td>Projection, gap and the main causes with numbers</td></tr>
<tr><td>Which campaign has the worst acquisition economics? Should we stop it?</td><td>Cost comparison and a stop/keep recommendation</td></tr>
<tr><td>How much additional budget would we need to reach the stretch target?</td><td>A calculated amount, with and without fixing confirmations, split by campaign</td></tr>
<tr><td>Which experiments have hit a scale or stop threshold?</td><td>Each experiment's verdict and value</td></tr>
<tr><td>Is the short sign-up form working, and what is it worth if we roll it out?</td><td>Both versions' completion rates, the +15.5-point lift and about +107 attendees</td></tr>
<tr><td>How much would an ambassador with 30 verified attendees earn?</td><td>₹1,175, with the slab breakdown 10×₹30 + 15×₹40 + 5×₹55</td></tr>
<tr><td>Which college sent the most registrations?</td><td>An honest “we don't record that”, plus how to start collecting it</td></tr>
<tr><td>(on 2025) Why did CampusFest 2025 miss its attendee goal?</td><td>The four root causes, ranked by attendees lost</td></tr>
<tr><td>(on 2025) How many people attended both days?</td><td>725, from a query on the person-level data</td></tr></table>
{note('The analyst works on whichever edition and date are selected in the top bar. Switch to 2025 to ask about the historical data. Use <b>New conversation</b> to start fresh.')}""")

S.append(f"""<h1>8. The sign-up form prototype</h1>
<p>This is the page a student would use to register. Half of 2025's form starts were abandoned, so we built a shorter version and test it against the old one. Open it from <b>Sign-up form (prototype)</b> in the menu, or <b>Open the form prototype</b> on the Analytics page.</p>
{note('Nothing you type here is saved. The page only records anonymous steps (opened, started, finished) and how you signed in, to feed experiment X6. Use the switch in the dark banner to change between the two versions.')}
<h2>Version A: the old form</h2>
{img('32_form_a', 'The old form: nine mandatory fields on one page, plus a terms checkbox.')}
<h2>Version B: the short form</h2>
{img('33_form_b1', 'Step 1: a progress bar, one-tap Google or WhatsApp sign-in, or just name and mobile number.')}
{steps('Tap <b>Continue with Google</b> or <b>Continue with WhatsApp</b> to skip typing, or enter your name and a 10-digit mobile number and press <b>Continue</b>.', 'Step 2: start typing your college (suggestions appear) and tap your year.', 'Press <b>Register free</b>. The confirmation screen asks you to reply YES on WhatsApp and gives you a referral link.')}
{img('34_form_b2', 'Step 2: two quick questions. The progress bar shows you are almost done.')}
{img('35_form_b3', 'Done: the confirmation step and the “bring 3 friends” referral link connect the form to the other bets.')}
{tip('Add <b>?v=A</b> or <b>?v=B</b> to the page address to force a version, for example <b>#/register?v=B</b>. In the prototype the one-tap buttons show what would happen; a real launch would plug in Google sign-in and a WhatsApp verification service.')}""")

S.append(f"""<h1>9. Data &amp; settings</h1>
{img('24_data', 'Data sources, cleaning steps, metric definitions, assumptions and recent activity.')}
<p>Use this page to answer “where does this number come from?”. It lists every table with its row count, the seven cleaning steps applied to the 2025 data, the exact definition of every metric, the six assumptions that are not facts, and a live log of changes.</p>
<h2>Resetting the demo</h2>
{img('25_reset', 'Reset demo always asks for confirmation first.')}
{steps('Click <b>Reset demo</b> (top right).', 'Read the warning: it removes everything you created for Mumbai 2027 and restores the original simulated data.', 'Click <b>Reset demo</b> again to confirm. The 2025 data is never affected.')}
{tip('Reset after every demo, so the next person starts from the same clean state.')}""")

S.append(f"""<h1>10. Looking back at 2025, and time travel</h1>
{img('26_historical', '2025 · historical: the final, observed result of 2,050 verified attendees against a goal of 2,200.')}
<h2>Why 2025 missed: the root-cause card</h2>
{img('36_rca', 'At the bottom of the 2025 Overview: each cause of the 150 shortfall, measured in attendees lost.')}
<p>Each bar compares a group with the best comparable group in the person-level records. For example, paid-ad and influencer sign-ups showed up at 50% while everyone else showed up at 80%. That alone cost <b>306 attendees</b>, twice the gap. Each line also names the bet that fixes it. The causes overlap, so the numbers don't add up to a total.</p>
{steps('Click <b>2025 · historical</b> in the top bar.', 'The date defaults to 20 April 2025 (after the festival), so you see final results.',
       'Change the <b>As of</b> date to an earlier day, for example 1 March 2025.')}
{img('27_replay', 'Replaying 1 March 2025: the launch goal of 1,800 applies and no attendance is shown yet.')}
{note('In the replay you can already see Creator Partners flagged as expensive on 1 March, weeks before the festival. That is exactly the early warning the dashboard is designed to give.')}""")

S.append(f"""<h1>11. On a phone, and quick answers</h1>
<div class="two">{img('28_mobile', 'The Overview on a phone. Tap ☰ to open the menu.', 'phone')}
<div><h2>Quick recipes</h2>
<table><tr><th style="width:44%">I want to…</th><th>Go to</th></tr>
<tr><td>Know if we are on track</td><td>Overview → North Star card</td></tr>
<tr><td>Find the biggest problem</td><td>Overview → Needs attention, or Analytics → red funnel bar</td></tr>
<tr><td>Compare campaigns</td><td>Analytics → comparison table (sort by cost)</td></tr>
<tr><td>Pause a campaign</td><td>Campaigns → status drop-down</td></tr>
<tr><td>Add today's results</td><td>Campaign detail → Log results</td></tr>
<tr><td>Assign work</td><td>Tasks → New task</td></tr>
<tr><td>Decide on a bet</td><td>Experiments → Record decision</td></tr>
<tr><td>Get an explanation</td><td>AI Growth Analyst</td></tr>
<tr><td>Check the sign-up form</td><td>Analytics → Sign-up form card</td></tr>
<tr><td>Work out ambassador pay</td><td>Campus Ambassadors (rail corridors) → pay calculator</td></tr>
<tr><td>See why 2025 missed</td><td>2025 · Overview → root-cause card</td></tr>
<tr><td>Start over</td><td>Data &amp; settings → Reset demo</td></tr></table></div></div>
<h2>Troubleshooting</h2>
<table><tr><th style="width:36%">If you see…</th><th>Do this</th></tr>
<tr><td>A blank or stale page</td><td>Refresh the browser (Ctrl/Cmd + Shift + R)</td></tr>
<tr><td>“Historical records are read-only”</td><td>That's intended. Switch to Mumbai 2027 to edit</td></tr>
<tr><td>The analyst says the model is busy</td><td>Google's Gemini is under heavy load. Wait a moment and ask again; the dashboard keeps working</td></tr>
<tr><td>Numbers changed unexpectedly</td><td>Someone edited the demo. Use Reset demo</td></tr></table>""")

CSS = """
@page { size: A4; margin: 16mm 15mm 16mm 15mm; }
body { font-family: Inter, sans-serif; color: #1f1f24; font-size: 10.3pt; line-height: 1.52; }
.cover { height: 258mm; display: flex; flex-direction: column; justify-content: center; break-after: page; }
.cover .k { color: #3a37b5; font-weight: 600; font-size: 12pt; }
.cover .title { font-size: 34pt; font-weight: 700; line-height: 1.08; margin: 10pt 0 16pt; letter-spacing: -.02em; }
.cover p { font-size: 12.5pt; color: #55555f; max-width: 145mm; }
.cover .meta { margin-top: 30pt; font-size: 11pt; line-height: 1.6; }
h1 { font-size: 18pt; margin: 0 0 8pt; padding-bottom: 5pt; border-bottom: 2px solid #3a37b5; break-before: page; break-after: avoid; }
h2 { font-size: 12.5pt; color: #3a37b5; margin: 14pt 0 5pt; break-after: avoid; }
p { margin: 0 0 7pt; }
figure { margin: 6pt 0 10pt; break-inside: avoid; }
figure img { width: 100%; border: 1px solid #d9d9e0; border-radius: 4px; display: block; }
figcaption { font-size: 8.8pt; color: #6e6e7a; margin-top: 4pt; }
figure.half img { width: 100%; } figure.phone img { width: 62mm; margin: 0 auto; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 14pt; align-items: start; break-inside: avoid; }
ol.steps { margin: 4pt 0 9pt 0; padding: 0; list-style: none; counter-reset: s; }
ol.steps li { counter-increment: s; position: relative; padding-left: 22pt; margin: 4pt 0; }
ol.steps li::before { content: counter(s); position: absolute; left: 0; top: 1pt; width: 15pt; height: 15pt; border-radius: 50%; background: #3a37b5; color: #fff; font-size: 8.5pt; font-weight: 700; display: flex; align-items: center; justify-content: center; }
table { width: 100%; border-collapse: collapse; margin: 5pt 0 10pt; font-size: 9.4pt; break-inside: avoid; }
th { background: #f1f1f5; text-align: left; font-weight: 600; color: #3f3f47; padding: 5pt 7pt; border-bottom: 1px solid #c9c9d0; }
td { padding: 5pt 7pt; border-bottom: 1px solid #e6e6ea; vertical-align: top; }
.tip, .note { padding: 7pt 10pt; border-radius: 4px; margin: 6pt 0 10pt; font-size: 9.6pt; break-inside: avoid; }
.tip { background: #eef7f1; border-left: 3px solid #079455; } .note { background: #f3f3fb; border-left: 3px solid #3a37b5; }
.pill { display: inline-block; font-size: 8.5pt; font-weight: 600; padding: 0 6pt; border-radius: 3px; background: #efeff1; color: #3f3f47; }
.pill.g { background: #ecfdf3; color: #067647; } .pill.a { background: #fffaeb; color: #b54708; } .pill.r { background: #fef3f2; color: #b42318; }
"""
html = f"<!doctype html><html><head><meta charset='utf-8'><title>Growth Command Centre · User guide</title><style>{CSS}</style></head><body>{''.join(S)}</body></html>"
(D / 'user_guide.html').write_text(html)
pdf = D.parent / 'RISA_Dashboard_User_Guide_Mrunal_Pachpande.pdf'
subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', f'--print-to-pdf={pdf}', str(D / 'user_guide.html')], check=True, capture_output=True)
print(pdf)
