import markdown, pathlib, subprocess
D = pathlib.Path(__file__).resolve().parent
body = markdown.markdown((D/'beginner_guide.md').read_text(), extensions=['tables','sane_lists'])
css = """
@page { size: A4; margin: 18mm 17mm 18mm 17mm; @bottom-right { content: counter(page); } }
body { font-family: Inter, sans-serif; color: #1f1f24; font-size: 10.5pt; line-height: 1.55; }
.cover { height: 255mm; break-after: page; display: flex; flex-direction: column; justify-content: center; page-break-after: always; }
.cover .k { color: #3a37b5; font-weight: 600; font-size: 12pt; }
.cover .title { font-size: 30pt; font-weight: 700; line-height: 1.12; margin: 8pt 0 14pt; letter-spacing: -.02em; }
.cover p { font-size: 12pt; color: #55555f; max-width: 140mm; }
.cover .meta { margin-top: 28pt; font-size: 11pt; color: #1f1f24; }
h1 { font-size: 17pt; color: #18181b; margin: 22pt 0 8pt; padding-bottom: 5pt; border-bottom: 2px solid #3a37b5; page-break-after: avoid; }
h1:first-of-type { margin-top: 0 }
h2 { font-size: 13pt; margin: 16pt 0 6pt; color: #3a37b5; page-break-after: avoid; }
p { margin: 0 0 7pt; } ul, ol { margin: 0 0 8pt 16pt; padding: 0; } li { margin: 2pt 0; }
strong { color: #111; }
blockquote { margin: 8pt 0 10pt; padding: 8pt 12pt; background: #f3f3fb; border-left: 3px solid #3a37b5; border-radius: 3px; color: #2a2a33; }
blockquote p { margin: 0; }
table { width: 100%; border-collapse: collapse; margin: 6pt 0 12pt; font-size: 9.5pt; }
thead { display: table-header-group; }
th { background: #f1f1f5; text-align: left; font-weight: 600; color: #3f3f47; padding: 5pt 7pt; border-bottom: 1px solid #c9c9d0; }
td { padding: 5pt 7pt; border-bottom: 1px solid #e6e6ea; vertical-align: top; }
tr { page-break-inside: avoid; }
a { color: #3a37b5; text-decoration: none; }
"""
cover = """<div class="cover"><div class="k">RISA Growth APM assignment · Challenge A: Attendee growth</div>
<div class="title">CampusFest Growth Command Centre<br>A beginner's guide to the whole project</div>
<p>What was asked, what data was given, what we found, the strategy, the product we built, how the AI analyst works, what was tested, and how to demo it. Explained in plain language.</p>
<div class="meta"><b>Mrunal Pachpande</b><br>Live app: mrunal5pande.github.io/Risa-labs<br>Repository: github.com/Mrunal5pande/Risa-labs</div></div>"""
html = f"<!doctype html><html><head><meta charset='utf-8'><title>Beginner's guide · Mrunal Pachpande</title><style>{css}</style></head><body>{cover}{body}</body></html>"
(D/'beginner_guide.html').write_text(html)
pdf = D/'RISA_Project_Beginner_Guide_Mrunal_Pachpande.pdf'
subprocess.run(['google-chrome','--headless=new','--no-sandbox','--disable-gpu','--no-pdf-header-footer',f'--print-to-pdf={pdf}',str(D/'beginner_guide.html')],check=True,capture_output=True)
print(pdf)
