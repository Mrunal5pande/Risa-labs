"""Fails if any slide element overflows the page, runs into the footer, or overlaps a sibling block."""
import pathlib, sys
from playwright.sync_api import sync_playwright
html = pathlib.Path(__file__).resolve().parent / 'slides.html'
JS = """() => {
  const out = [];
  document.querySelectorAll('.slide').forEach((s, i) => {
    const sr = s.getBoundingClientRect(), foot = s.querySelector('.foot').getBoundingClientRect();
    s.querySelectorAll('*').forEach(el => {
      if (el.closest('.foot')) return;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      if (r.bottom > foot.top + 0.5) out.push(`slide ${i+1}: ${el.tagName}.${el.className} runs into footer by ${Math.round(r.bottom - foot.top)}px: "${el.textContent.trim().slice(0,40)}"`);
      if (r.right > sr.right - 40) out.push(`slide ${i+1}: ${el.tagName} too close to right edge`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') out.push(`slide ${i+1}: ${el.tagName} text clipped`);
    });
    // sibling blocks inside every grid/flex container must not intersect
    s.querySelectorAll('.content, .kpis, .loop, .content > div > div').forEach(c => {
      const kids = [...c.children].map(k => k.getBoundingClientRect());
      for (let a = 0; a < kids.length; a++) for (let b = a + 1; b < kids.length; b++) {
        const A = kids[a], B = kids[b];
        if (A.left < B.right - 1 && B.left < A.right - 1 && A.top < B.bottom - 1 && B.top < A.bottom - 1) out.push(`slide ${i+1}: overlapping blocks in ${c.className}`);
      }
    });
    const spare = foot.top - Math.max(...[...s.querySelectorAll('.content > *, .kpis')].map(e => e.getBoundingClientRect().bottom));
    out.push(`slide ${i+1}: OK-space ${Math.round(spare)}px free above footer`);
  });
  return out;
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1920, 'height': 1080}); pg.goto(html.as_uri()); pg.wait_for_timeout(300)
    res = pg.evaluate(JS); b.close()
problems = [r for r in res if 'OK-space' not in r]
for r in res: print(r)
sys.exit(1 if problems else 0)
