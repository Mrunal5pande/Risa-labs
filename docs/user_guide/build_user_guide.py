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
<p>A step-by-step guide with screenshots. The dashboard now opens by asking who you are, because the marketing head, each coordinator, finance, venue operations and leadership each need a different view. This guide walks through every one of them.</p>
<div class="meta"><b>Mrunal Pachpande</b><br>Open the app: <b>mrunal5pande.github.io/Risa-labs</b><br>No password or setup. Works on desktop and phone.</div>
</section>""")

S.append(f"""<h1>1. Getting started: pick who you are</h1>
<p>Open <b>https://mrunal5pande.github.io/Risa-labs/</b>. The first screen asks <b>“Who are you today?”</b>. Click a person to open the dashboard the way they would see it. Each person gets their own start page, menu and set of buttons.</p>
{img('01_signin', 'The sign-in screen: the marketing team, stakeholders, and people outside the team.')}
<table><tr><th style="width:30%">Person</th><th style="width:22%">Starts on</th><th>What they can do</th></tr>
<tr><td><b>Mrunal Pachpande</b>, marketing head</td><td>Home</td><td>Everything: decide experiments, pause campaigns, change targets, rules and owners</td></tr>
<tr><td><b>Meera, Arjun, Nisha, Dev</b>, coordinators</td><td>My work</td><td>Log results and edit their own campaigns and tasks; ask the analyst; read everything else</td></tr>
<tr><td><b>Kavya Shah</b>, finance</td><td>Budget</td><td>Read spend and cost per attendee; export for accounts</td></tr>
<tr><td><b>Rohan Desai</b>, venue and operations</td><td>Event operations</td><td>Expected footfall per day and entry slot; event tasks</td></tr>
<tr><td><b>Festival director</b>, leadership</td><td>Status summary</td><td>A one-page read-only status and the weekly report</td></tr></table>
{note('This is a demo, so there is no password. Picking a person changes what the screen shows; in a real rollout each person would sign in with their own account.')}
<p>To switch person later, click your initials in the top-right corner and choose <b>Switch user</b>. The first time each person opens the dashboard, a 3-step tour points out their page; you can replay it from the same menu.</p>
{img('30_tour', 'The short tour a coordinator sees on their first visit.')}""")

S.append(f"""<h1>2. The top bar and inbox</h1>
{img('03_topbar', 'The top bar.')}
<table><tr><th style="width:30%">Control</th><th>What it does</th></tr>
<tr><td><b>Mumbai 2027 · live plan / 2025 · final, read-only</b></td><td>Mumbai 2027 is the next festival. Its numbers up to 24 Jan 2027 are <b>simulated</b> so you can see a campaign in progress and edit it. 2025 is RISA's real (synthetic) final data and cannot be changed.</td></tr>
<tr><td><b>Data up to end of 24 Jan 2027</b></td><td>A time machine. Click the date to pick any day, and every page recalculates as if it were the end of that day. <b>Back to today</b> returns to 24 Jan.</td></tr>
<tr><td><b>Search</b> (Ctrl K)</td><td>Jump to any page, campaign or task, or start an action such as “New task”.</td></tr>
<tr><td><b>+ New</b></td><td>Create a task, campaign, experiment or chart note from anywhere.</td></tr>
<tr><td><b>Bell</b></td><td>Your inbox: alerts, overdue tasks and decisions waiting for you.</td></tr></table>
<div class="two">{img('07_inbox', 'The inbox.', 'half')}
<div><p>In a live setup these items would also go out by email or WhatsApp. The demo keeps them inside the app so nothing is ever sent.</p>
{tip('Hover over any small ⓘ next to a number to see how it is calculated. Labels such as OBSERVED, CALCULATED, SIMULATED and ASSUMPTION say where each number comes from.')}
{note('The number next to <b>Home</b> in the menu is the number of decisions waiting; the bell counts everything in your inbox, including alerts and overdue tasks.')}</div></div>""")

S.append(f"""<h1>3. Marketing head: Home</h1>
<p>Home answers “are we on track, and what do I have to decide today?”.</p>
{img('02_home', 'Home for the marketing head, as of 24 January 2027.')}
<h2>Decisions waiting</h2>
{img('04_decisions', 'The decisions strip at the top of Home.')}
<p>Everything that needs the head's call, each with a one-click action: experiments that crossed their scale or stop line (<b>Scale</b> / <b>Stop</b>), rules asking to pause a campaign, critical alerts with nobody owning them (<b>Assign</b>), and overdue urgent tasks. If a rule and an experiment point at the same campaign, they are shown as one row.</p>
<h2>The cards</h2>
<table><tr><th style="width:28%">Card</th><th>How to read it</th></tr>
<tr><td><b>This week in brief</b></td><td>Five plain sentences: expected attendees vs last week, sign-ups vs plan, the best campaign, the biggest risk, and what needs action.</td></tr>
<tr><td><b>Expected attendees</b></td><td>The North Star: unique, verified people we expect at the gate (2,189 of the 2,650 goal), with the change from a week ago.</td></tr>
<tr><td><b>Sign-ups</b> and <b>Budget used</b></td><td>Progress against plan. The thin black line marks where we should be today.</td></tr>
<tr><td><b>Sign-ups against the plan</b></td><td>The cumulative chart, the planned curve and the forecast. Tick <b>2025 overlay</b> to compare with last year. Numbered orange lines are chart notes; <b>Add chart note</b> records something like “WhatsApp template changed”.</td></tr></table>
<div class="two">{img('05_alerts', 'Needs attention.', 'half')}
<div><h2>Needs attention</h2><p>Signals from fixed rules, most serious first. Each alert has one row of actions:</p>
{steps('<b>Owner</b>: pick who handles it.', '<b>Task</b>: turn it into a task, already filled in.', 'The clock icon snoozes it for 2 days; the tick marks it handled (with Undo).', '<b>Open</b> goes to the campaign; <b>Why?</b> asks the analyst to explain it.')}
<p>Four alerts show at a time; <b>Show all</b> lists the rest. Critical alerts with no owner appear only in the decisions strip.</p></div></div>
<p>Further down: the funnel, the campaign scoreboard, confirmation health, tasks due soon, answers you pinned from the analyst, and the buttons <b>Weekly review</b>, <b>Copy status link</b> and <b>Customise</b> (hide cards you don't need).</p>""")

S.append(f"""<h1>4. Coordinators: My work</h1>
<p>Meera, Arjun, Nisha and Dev start on <b>My work</b>: only their campaigns, tasks, alerts and experiments.</p>
{img('28_mywork', 'My work for Meera, who owns College Partner Network.')}
<h2>Logging today's results</h2>
{img('29_quicklog', 'The quick log grid.')}
{steps('Click <b>Log results</b> (top right) or the first checklist item.', 'Pick the day. Grey numbers in each box are your 7-day averages, so you can see at a glance if something looks wrong.', 'Type the numbers, or paste a row copied from a spreadsheet. Leave a campaign empty to skip it.', 'Click <b>Save rows</b>. Logging the same day again replaces that day.')}
{tip('A number five times bigger than usual shows a warning before you save, to catch typos like an extra zero.')}""")

S.append(f"""<h1>5. Analytics</h1>
{img('08_analytics', 'Analytics, Overview tab.')}
<table><tr><th style="width:24%">Tab</th><th>Use it to…</th></tr>
<tr><td>Overview</td><td>Funnel with 2025 comparison, “who drives this stage?”, and a trend by campaign, channel, owner or bet</td></tr>
<tr><td>Acquisition</td><td>Compare campaigns on reach, cost and conversion</td></tr>
<tr><td>Sign-up form</td><td>Where people drop out of the form, and the A/B test of the short form (experiment X6)</td></tr>
<tr><td>Show-up</td><td>Confirmation rate by campaign and week, as a heatmap</td></tr>
<tr><td>Forecast</td><td>Where today's pace lands, and the what-ifs</td></tr></table>
{steps('Filter by clicking campaign names, a channel, a status or a start date. <b>Clear filters</b> resets them.', 'In the trend chart, click a name in the legend to hide or show it.', 'The download icon saves the data as CSV or the chart as a picture for WhatsApp or slides.', '<b>Views</b> saves the current filters under a name; <b>Explain this</b> asks the analyst about what you are looking at.')}
{img('09_analytics_form', 'Sign-up form tab: form A (a typical long form, assumed, because the 2025 form design is not in the data) against form B (short, one-tap).')}
{img('10_showup', 'Show-up tab: the red cells start on 18 January, across every campaign.')}""")

S.append(f"""<h1>6. Campaigns</h1>
{img('11_campaigns', 'The campaigns table.')}
<table><tr><th style="width:28%">Part of the table</th><th>What it does</th></tr>
<tr><td>Switch next to the name</td><td>Turns a campaign on or off (with Undo)</td></tr>
<tr><td>Health and delivery</td><td><span class="pill g">On track</span> <span class="pill a">Watch</span> <span class="pill r">Act</span>, and why (for example “Behind plan · 66%”, “Rule R1 says pause”)</td></tr>
<tr><td>Owner and budget</td><td>Click to change. Changes turn the row yellow and wait in a <b>Review and publish</b> bar, so nothing changes until you confirm</td></tr>
<tr><td>Performance / Cost / Funnel / Show-up</td><td>Column sets; <b>Columns</b> lets you pick your own</td></tr>
<tr><td>Checkboxes</td><td>Pause, switch on, change owner or compare several campaigns at once</td></tr></table>
{img('13_wizard', 'New campaign: three short steps, with targets suggested from 2025 results for that channel.')}
<h2>Automated rules</h2>
{img('12_rules', 'Automated rules R1–R4.')}
<p>Rules check every campaign whenever the data changes. A <b>pause</b> rule never acts by itself: it asks, and the head clicks <b>Pause now</b>. When a rule fires on many campaigns at once, it says so, because the cause is probably shared. The rule log records every action a rule led to.</p>
<h2>Campaign detail</h2>
{img('14_campaign_detail', 'Campaign detail for Campus Ambassadors (rail corridors).')}
<p>Tabs: Summary, Daily results, Tasks, Experiments, Ambassadors (for M04), and Notes and history. <b>Log results</b>, <b>Ask about this</b> and <b>Edit</b> sit at the top.</p>
{img('15_ambassadors', 'The ambassador leaderboard: Top 10, Close to next slab, or All 28. Slab statement downloads a CSV; Their page opens the ambassador’s own page.')}""")

S.append(f"""<h1>7. Tasks</h1>
{img('16_tasks', 'Tasks, list view.')}
{steps('Type into <b>Quick add</b>, for example “Arjun: review paid guardrail by Mon, high”, and press Enter. The owner, date and priority are read from the sentence.', 'Use the views: All open, Mine, Overdue, Next 7 days, Done; filter by campaign or search.', 'Switch layout: <b>List</b>, <b>Board</b> (drag cards between columns) or <b>Timeline</b>.', 'Tick the box to complete a task (with Undo). A weekly task creates next week’s copy automatically.')}
<div class="two">{img('17_board', 'Board view.', 'half')}{img('18_task_panel', 'Click a task to open its panel: comments, a blocked reason, and where it came from (an alert, an experiment or the AI).', 'half')}</div>""")

S.append(f"""<h1>8. Experiments</h1>
{img('19_experiments', 'Experiments, grouped by decision due, running, planned and decided.')}
<p>Every bet has one main number, with a <b>scale</b> line and a <b>stop</b> line agreed in advance. The coloured bar shows where the number is now. A verdict only appears once there is enough data (the “Enough data?” bar). For the form test, a line says whether the difference is likely to be chance.</p>
{img('20_decision', 'Recording a decision saves who decided, when, and a snapshot of the numbers, then offers a follow-up task.')}
<p>Only the marketing head can record decisions. The <b>Learnings</b> tab keeps what each decided experiment taught, plus the 2025 lessons.</p>""")

S.append(f"""<h1>9. AI analyst</h1>
{img('21_analyst', 'The ask box and starter questions are at the top of the page.')}
{steps('Type a question, or click a starter question. The starters change with who you are and with today’s alerts.', 'Wait 20–40 seconds; the page shows what the analyst is doing.', 'Read the answer. Every number comes from a tool: open <b>Evidence</b> to check it.', 'If the analyst proposes a change (such as a task), click <b>Confirm</b>, <b>Edit first</b> or <b>Dismiss</b>. Nothing changes until you confirm, and the result is checked against the database.')}
{img('22_answer', 'An answer with a proposed task. During a conversation the ask box stays at the bottom with follow-up questions.')}
{note('Answers can be pinned to Home or copied. Recent conversations are kept on the analyst page. The 2025 data is read-only for the AI too.')}""")

S.append(f"""<h1>10. Finance, operations and leadership</h1>
<h2>Budget (Kavya, finance)</h2>
{img('31_budget', 'Budget: spend against an even burn, cost per attendee vs 2025, the stretch reserve and ambassador pay owed.')}
<p><b>Export for accounts</b> downloads the per-campaign table as CSV; <b>Print</b> makes a PDF. The stretch reserve unlocks only when the scale rules for X1 and X3 are met.</p>
<h2>Event operations (Rohan, venue)</h2>
{img('32_ops', 'Expected footfall per day and entry slot against the 2,600 venue limit.')}
<p>Three scenarios (expected now, base goal, stretch) use 2025's day and time-slot pattern. The after-4 pm slot on day 1 is flagged because it took 42% of 2025 entries.</p>
<h2>Status summary and weekly report (festival director)</h2>
{img('33_share', 'The read-only status summary.')}
{img('25_report', 'The weekly report. Present opens it full-screen (arrow keys move between sections); Print or save as PDF replaces an emailed report.')}""")

S.append(f"""<h1>11. Data &amp; settings, and 2025</h1>
{img('23_settings', 'Settings: targets with a preview of their effect, the team, ambassador pay slabs and alert rules.')}
<table><tr><th style="width:26%">Tab</th><th>What it shows</th></tr>
<tr><td>Settings</td><td>Targets, team, slabs, rules (only the head can change them)</td></tr>
<tr><td>Data freshness</td><td>When each campaign's results were last logged</td></tr>
<tr><td>Sources and definitions</td><td>Where every number comes from, cleaning steps, glossary and assumptions</td></tr>
<tr><td>Change log</td><td>Every change anyone made, with <b>Revert</b> for simple fields</td></tr>
<tr><td>Demo tools</td><td>Type RESET to restore the demo to its starting state</td></tr></table>
{img('24_changelog', 'The change log.')}
<h2>Looking back at 2025</h2>
{img('26_2025', 'Switching to “2025 · final, read-only”. Pick an earlier date to replay what the 2025 team could see.')}
{img('27_rca', 'Why 2025 missed its goal by 150: the causes, ranked, each with the 2027 bet that addresses it.')}""")

S.append(f"""<h1>12. Outside the team</h1>
<p>These pages open without picking a person, from links on the sign-in screen.</p>
<div class="two">{img('34_amb', 'An ambassador’s own page (Riya, #1 of 28): sign-ups, expected pay, slab and invite link.', 'half')}
<div><h2>The student sign-up form (prototype)</h2>
<p>Used for experiment X6. It shows version A or B; nothing typed is saved, only anonymous steps (viewed, started, finished). It works in English, Hindi and Marathi, and an invite link (<b>?ref=RIYA10</b>) shows who invited the student.</p>
{note('Version A is a typical long form. The 2025 form design is not in the data, so this layout is an assumption, and it is labelled that way in the app.')}</div></div>
<div class="two">{img('35_form_a', 'Version A: a typical long form (assumed).', 'half')}{img('36_form_b1', 'Version B, step 1: one-tap Google or WhatsApp, or name and phone.', 'half')}</div>
{img('37_form_b2', 'Version B, step 2: college, year and day.')}""")

S.append(f"""<h1>13. On a phone, and quick answers</h1>
<div class="two">{img('38_phone', 'My work on a phone. The bar at the bottom holds the main pages; ☰ opens the full menu.', 'phone')}
<div><h2>Quick recipes</h2>
<table><tr><th style="width:46%">I want to…</th><th>Go to</th></tr>
<tr><td>See what I must decide</td><td>Home → decisions strip (head)</td></tr>
<tr><td>Log today's numbers</td><td>My work → Log results</td></tr>
<tr><td>Give an alert an owner</td><td>Home or My work → Needs attention</td></tr>
<tr><td>Pause a campaign</td><td>Campaigns → switch next to the name</td></tr>
<tr><td>Change several budgets</td><td>Campaigns → edit cells → Review and publish</td></tr>
<tr><td>Assign work</td><td>Tasks → Quick add</td></tr>
<tr><td>Decide on a bet</td><td>Experiments → Record decision</td></tr>
<tr><td>Get an explanation</td><td>AI analyst, or “Why?” on any alert</td></tr>
<tr><td>Share status</td><td>Home → Copy status link, or Weekly report</td></tr>
<tr><td>See why 2025 missed</td><td>2025 · Home → root-cause card</td></tr>
<tr><td>Be someone else</td><td>Initials (top right) → Switch user</td></tr>
<tr><td>Start over</td><td>Data &amp; settings → Demo tools</td></tr></table></div></div>
<h2>Troubleshooting</h2>
<table><tr><th style="width:36%">If you see…</th><th>Do this</th></tr>
<tr><td>A button is missing</td><td>Your person can't do that. Switch user to the marketing head</td></tr>
<tr><td>“Real 2025 data. Nothing here can be edited.”</td><td>That's intended. Switch to Mumbai 2027 to edit</td></tr>
<tr><td>The analyst says the model is busy</td><td>Google's Gemini is under load. Wait and ask again; the dashboard keeps working</td></tr>
<tr><td>Numbers changed unexpectedly</td><td>Someone edited the demo. Check the change log, or reset the demo</td></tr></table>""")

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
