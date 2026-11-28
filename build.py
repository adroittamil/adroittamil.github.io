"""Generate the static website from editable JSON. Python standard library only."""
from pathlib import Path
import json, html
root=Path(__file__).parent
p=json.loads((root/'data/profile.json').read_text())
e=lambda x:html.escape(str(x),quote=True)
def tags(items): return ''.join(f'<span class="chip">{e(i)}</span>' for i in items)
projects=''.join(f'''<article class="tile project"><span class="project-icon" aria-hidden="true">{e(x['icon'])}</span><p class="eyebrow">{e(x['tag'])}</p><h3>{e(x['name'])}</h3><p>{e(x['description'])}</p><div class="chips">{tags(x['technologies'])}</div><a class="project-link" href="{e(x['slug'])}.html">Explore project <span aria-hidden="true">↗</span></a></article>''' for x in p['projects'])
skills=''.join(f'<article class="tile skill"><h3>{e(x["name"])}</h3><div class="chips">{tags(x["items"])}</div></article>' for x in p['skills'])
notes=''.join(f'<details class="tile note"><summary><span class="eyebrow">{e(x["category"])}</span><strong>{e(x["title"])}</strong></summary><p>{e(x["body"])}</p></details>' for x in p['notes'])
cert_cards=''.join(
    f'<article class="tile cert-card" data-category="{e(c["category"])}"><div class="cert-top"><span class="cert-mark" aria-hidden="true">✦</span><span class="chip">{e(c["category"])}</span></div><h3>{e(c["name"])}</h3><p class="cert-issuer">{e(c["issuer"])}</p><p class="muted cert-date">'
    + ('Issued '+e(c['issued']) if c['issued'] else 'Issue date not listed')
    + (' · Expired '+e(c['expired']) if c['expired'] else '')
    + '</p>' + ('<span class="cert-expired">Expired credential</span>' if c['expired'] else '') + '</article>'
    for c in p['certifications'])
cert_options=''.join(f'<option value="{e(c)}">{e(c)}</option>' for c in ['AI','Cloud','Java','DevOps','Observability','Middleware'])
def story_card(x):
    resource = f'<a class="button" href="{e(x["resource"])}">Explore visual guide</a>' if x.get('resource') else ''
    return f'<article class="tile story-card"><p class="eyebrow">MEDIUM · {e(x["category"])}</p><h3>{e(x["title"])}</h3><p class="muted">{e(x["description"])}</p><div class="actions"><a class="button primary" href="{e(x["url"])}">Read on Medium ↗</a>{resource}</div></article>'
story_cards=''.join(story_card(x) for x in p['stories'])
# Frost & Royal static dashboard; keep detail pages generated below.
import re
def dashboard_project(x):
    return f'<article class="mini project"><span class="project-icon" aria-hidden="true">{e(x["icon"])}</span><h3>{e(x["name"])}</h3><p>{e(x["description"])}</p><div class="tag-row">{tags(x["technologies"])}</div><a class="mini-link project-link" href="{e(x["slug"])}.html">Explore project ↗</a></article>'
def dashboard_story(x):
    resource = f'<a class="btn" href="{e(x["resource"])}">Explore visual guide</a>' if x.get("resource") else ''
    return f'<article class="mini story story-card"><div class="story-head"><span class="medium-icon" aria-hidden="true">M</span><span class="label">{e(x["category"])}</span></div><h3>{e(x["title"])}</h3><p>{e(x["description"])}</p><div class="story-actions"><a class="btn primary" href="{e(x["url"])}" target="_blank" rel="noopener noreferrer">Read story ↗</a>{resource}</div></article>'
issuer_marks={"Anthropic":"AI","Anthropic Education":"AI","Amazon Web Services (AWS)":"AWS","Oracle":"O","Splunk":"S","Linux Academy":"LA","ROI Training":"ROI","IBM":"IBM","Sun Microsystems":"Sun"}
def dashboard_cert(c):
    issued='Issued '+e(c['issued']) if c.get('issued') else 'Issue date not listed'
    expired=f'<p class="expired cert-expired">Expired {e(c["expired"])}</p>' if c.get('expired') else ''
    return f'<article class="mini cert cert-card" data-category="{e(c["category"])}"><span class="cert-icon" aria-hidden="true">{e(issuer_marks.get(c["issuer"],"✦"))}</span><div><h3>{e(c["name"])}</h3><p>{e(c["issuer"])}</p><p>{issued}</p>{expired}</div></article>'
filters=['All','AI','Cloud','Java','DevOps','Observability','Middleware']
dashboard_values={
    'PROJECTS': ''.join(dashboard_project(x) for x in p['projects']),
    'STORIES': ''.join(dashboard_story(x) for x in p['stories']),
    'CERTS': ''.join(dashboard_cert(x) for x in p['certifications']),
    'FILTERS': ''.join(f'<button type="button" class="filter" aria-pressed="{str(i==0).lower()}" data-filter="{e(c)}">{e(c)}</button>' for i,c in enumerate(filters)),
    'SKILLS': ''.join(f'<article class="mini"><h3>{e(x["name"])}</h3><div class="tag-row">{tags(x["items"])}</div></article>' for x in p['skills']),
    'NOTES': ''.join(f'<details class="mini note notes-details"><summary>{e(x["title"])}</summary><p>{e(x["body"])}</p></details>' for x in p['notes']),
    'EXPERIENCE': e(p['experience']),
    'CERT_COUNT': str(len(p['certifications'])),
    'PROJECT_COUNT': str(len(p['projects'])),
    'STORY_COUNT': str(len(p['stories'])),
}
template=(root/'templates/dashboard.html').read_text()
(root/'index.html').write_text(re.sub(r'@@([A-Z_]+)@@',lambda m:dashboard_values[m.group(1)],template))
resume=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="assets/style.css"><title>Professional profile | {e(p['name'])}</title><script src="assets/app.js" defer></script></head><body><main class="wrap document"><a href="index.html">← Portfolio</a><img class="resume-portrait" src="assets/portrait.webp" width="120" height="120" alt="Profile portrait"><h1>{e(p['name'])}</h1><p class="headline">{e(p['headline'])}</p><p>{e(p['summary'])}</p><p>{e(p['experience'])} years of experience.</p><h2>Areas of expertise</h2><div class="grid skills">{skills}</div><h2>Licenses &amp; certifications</h2><p class="muted">{len(p['certifications'])} earned certifications and course credentials; known expirations are shown.</p><div class="grid cert-grid">{cert_cards}</div><h2>Selected projects</h2><div class="grid projects">{projects}</div><p><a href="{e(p['linkedin'])}">LinkedIn</a> · <a href="{e(p['github'])}">GitHub</a></p><button class="button" id="print" type="button">Print / Save as PDF</button><p class="muted">Professional overview, not a complete employment-history résumé.</p></main></body></html>'''
(root/'resume.html').write_text(resume)

for x in p['projects']:
    focus=''.join(f'<article class="tile skill"><h3>{e(y)}</h3></article>' for y in x['features'])
    detail=f'''<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="{e(x['description'])}"><link rel="stylesheet" href="assets/style.css"><link rel="icon" href="assets/icon.svg"><title>{e(x['name'])} | Engineering portfolio</title><script src="assets/app.js" defer></script></head><body><main class="wrap document"><a href="index.html#projects">← All projects</a><section class="tile project detail"><span class="project-icon" aria-hidden="true">{e(x['icon'])}</span><p class="eyebrow">{e(x['tag'])}</p><h1>{e(x['name'])}</h1><p>{e(x['description'])}</p><div class="chips">{tags(x['technologies'])}</div></section><h2>Areas of focus</h2><div class="grid">{focus}</div><p class="muted">Project overview; listed areas describe intended scope rather than a verified production release.</p><section class="tile skill"><h2>Support and availability</h2><p>For project questions, feedback or release information, contact me through <a href="https://www.linkedin.com/in/adroittamil/">LinkedIn</a> or visit my <a href="https://github.com/adroittamil">GitHub profile</a>. Store availability and app-specific privacy documentation will be added after verification.</p></section></main></body></html>'''
    (root/(x['slug']+'.html')).write_text(detail)
