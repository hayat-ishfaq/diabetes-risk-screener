"""Build docs/Project_Report.pdf from docs/project_report.md plus key evidence images.
Requires: pip install markdown ; and, in e2e/, npm install && npx playwright install chromium."""
import re
from pathlib import Path
import subprocess
import markdown

ROOT = Path(__file__).resolve().parent.parent
REPO = "https://github.com/hayat-ishfaq/diabetes-risk-screener/blob/main/"
md = (ROOT / "docs" / "project_report.md").read_text(encoding="utf-8")

def link(m):
    url = m.group(2)
    if url.startswith(("http", "#")):
        return m.group(0)
    path = (ROOT / "docs" / url).resolve().relative_to(ROOT).as_posix()
    return f"[{m.group(1)}]({REPO}{path})"
md = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, md)

figs = [
    ("Module 1: backend-ci.yml green on main", "evidence/ci-backend-main-green.png"),
    ("Module 1: frontend-ci.yml green on main", "evidence/ci-frontend-main-green.png"),
    ("Module 3: integration-e2e.yml green on main", "evidence/ci-integration-e2e-green.png"),
    ("Module 3: saved screening in the real browser (local, Angular to PHP to Flask)", "evidence/e_ui_saved_screening_detail.png"),
    ("Module 4: EC2 instance details", "evidence/aws_7_instance_running.png"),
    ("Module 4: inbound security group rules (administrator IP redacted)", "evidence/aws_4_inbound_rules_storage.png"),
    ("Module 4: live site in a desktop browser, address bar visible", "evidence/aws_live_browser_address_bar.png"),
    ("Module 4: live application on EC2, saved screening", "evidence/aws_live_ui_saved_screening.png"),
]
body = markdown.markdown(md, extensions=["tables"])
body += "<h2>Evidence screenshots</h2>"
for cap, rel in figs:
    uri = (ROOT / "docs" / rel).as_uri()
    body += f'<figure><img src="{uri}"><figcaption>{cap}</figcaption></figure>'
for name in ("aws_compose_ps.txt", "aws_ansible_run2.txt"):
    txt = (ROOT / "docs" / "evidence" / name).read_text(encoding="utf-8").replace("<", "&lt;")
    body += f"<h3>{name}</h3><pre>{txt}</pre>"

html = f"""<html><head><meta charset='utf-8'><style>
body{{font-family:Segoe UI,Arial,sans-serif;font-size:11pt;line-height:1.4;margin:0}}
h1{{font-size:20pt}} h2{{font-size:15pt;border-bottom:1px solid #999;margin-top:18pt}}
table{{border-collapse:collapse}} td,th{{border:1px solid #bbb;padding:3pt 6pt}}
figure{{margin:10pt 0;page-break-inside:avoid}} img{{width:100%;border:1px solid #ccc}}
figcaption{{font-size:9pt;color:#444}} pre{{font-size:7.5pt;white-space:pre-wrap}} a{{color:#0b5cad}}
</style></head><body>{body}</body></html>"""
tmp = ROOT / "docs" / "_report.html"
tmp.write_text(html, encoding="utf-8")
js = """const { chromium } = require('@playwright/test');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
await p.goto(process.argv[1]);
await p.pdf({ path: process.argv[2], format: 'A4', printBackground: true,
  margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' } });
await b.close(); })();"""
subprocess.run(["node", "-e", js, tmp.as_uri(), str(ROOT / "docs" / "Project_Report.pdf")], cwd=ROOT / "e2e", check=True, shell=False)
tmp.unlink()
print("wrote docs/Project_Report.pdf")
