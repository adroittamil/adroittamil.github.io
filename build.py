"""Generate the complete static portfolio. Python standard library only."""
from pathlib import Path
from datetime import datetime
import html
from hashlib import sha256
import json
import re
import xml.etree.ElementTree as ET
from typing import NamedTuple

ROOT = Path(__file__).resolve().parent
BASE = "https://adroittamil.github.io"
PROFILE = json.loads((ROOT / "data/profile.json").read_text(encoding="utf-8"))
NAME = PROFILE["name"]
PAGES = []


class Chapter(NamedTuple):
    slug: str
    label: str
    summary: str
    aliases: str = ""

    @property
    def url(self):
        return "/" + self.slug + ".html"


CHAPTERS = (
    Chapter("overview", "Overview", "My background in mobile engineering and delivery.", "about home"),
    Chapter("projects", "Projects", "Android apps, test frameworks, and AI tools."),
    Chapter("writing", "Medium", "My articles on digital wallets and engineering careers.", "medium notes wallet-resources"),
    Chapter("learn-financial-security", "Learn Financial Security", "Eight video lessons on passkeys and payments."),
    Chapter("credentials", "Credentials", "Certifications in AI, cloud, Java, and more.", "certifications"),
    Chapter("expertise", "Expertise", "The tools and principles behind my work."),
    Chapter("resume", "Résumé", "A printable profile of my experience and skills."),
    Chapter("contact", "Contact", "Where to connect and discuss engineering ideas."),
)


def render_template(name, **values):
    template = (ROOT / "templates" / (name + ".html")).read_text(encoding="utf-8")
    return re.sub(r"@@([A-Z_]+)@@", lambda match: values[match.group(1)], template)


def esc(value):
    return html.escape(str(value), quote=True)


ICONS = {
    "home": '<path d="m3 10 9-8 9 8v11h-6v-7H9v7H3Z"/>',
    "arrow": '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    "external": '<path d="M5 19 19 5M6 5h13v13"/>',
    "menu": '<path d="M3 6h18M3 12h18M3 18h18"/>',
    "close": '<path d="m5 5 14 14M19 5 5 19"/>',
    "linkedin": '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M3.6 1h16.8A2.6 2.6 0 0 1 23 3.6v16.8a2.6 2.6 0 0 1-2.6 2.6H3.6A2.6 2.6 0 0 1 1 20.4V3.6A2.6 2.6 0 0 1 3.6 1ZM5 9h3v10H5ZM4.7 5.9a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 0 0-3.6 0ZM10 9h3v1.4a3.6 3.6 0 0 1 3.2-1.7c3.3 0 3.8 2 3.8 4.9V19h-3v-5c0-1.3-.1-2.7-1.8-2.7S13 12.7 13 14v5h-3Z"/>',
    "phone": '<rect x="5.5" y="1.6" width="13" height="20.8" rx="2.2"/><path d="M10 3h4m-3 16.5h2"/>',
    "layers": '<path d="m1.6 7 10.4-5 10.4 5-10.4 5zM4.6 10.6 1.6 12l10.4 5 10.4-5-3-1.4M4.6 15.6l-3 1.4L12 22l10.4-5-3-1.4"/>',
    "chip": '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M7 .5v3M12 .5v3M17 .5v3M7 20.5v3M12 20.5v3M17 20.5v3M.5 7h3M.5 12h3M.5 17h3M20.5 7h3M20.5 12h3M20.5 17h3M7.5 15l2.6-6.3h.5l2.5 6.3m-4.5-2h3.5m3.7-4.3V15"/>',
    "cloud": '<path d="M6 19a5 5 0 1 1 .3-10 6.5 6.5 0 0 1 12.6 1.9A4.1 4.1 0 0 1 19 19Z"/>',
    "cube": '<path d="m12 1.5 9.2 5.1v10.8L12 22.5l-9.2-5.1V6.6Zm0 21V12m-9.2-5.4L12 12l9.2-5.4"/>',
    "people": '<circle cx="8" cy="7" r="3.7"/><circle cx="18" cy="7" r="3.2"/><path d="M1 20c0-4.7 2.4-6.6 7-6.6s7 1.9 7 6.6Zm14.3-6a8 8 0 0 1 2.7-.4c3.5 0 5 2 5 6.4h-5"/>',
    "next": '<path d="m9 5 7 7-7 7"/>',
    "prev": '<path d="m15 5-7 7 7 7"/>',
    "moon": '<path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/>',
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    "share": '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4m-6 8 6 4"/>',
    "wallet": '<rect x="2" y="5" width="20" height="15" rx="3"/><path d="M18 5V2H6a4 4 0 0 0-4 4m20 5h-6v5h6"/><circle cx="17.5" cy="13.5" r=".5"/>',
    "pavilionops": '<path d="M4 21h16M7 21V10m5 11V10m5 11V10M5 7h14"/><circle cx="17" cy="3" r="2"/>',
    "siprhythm": '<path d="M12 2S5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13Z"/><path d="M9 16a3 3 0 0 0 3 3"/>',
    "mobile-framework": '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="m9 12 2 2 4-4m-5 9h4"/>',
    "agentic-ai": '<rect x="8" y="8" width="8" height="8" rx="2"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>',
}


def icon(name, extra=""):
    return f'<svg class="icon {esc(extra)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{ICONS[name]}</svg>'


def tags(items):
    return "".join(f'<span class="chip">{esc(item)}</span>' for item in items)


def person():
    return {
        "@type": "Person", "@id": BASE + "/#person", "name": NAME,
        "alternateName": ["adroittamil", "Tamil Ram"], "url": BASE + "/",
        "image": BASE + "/assets/portrait.webp",
        "jobTitle": "Engineering Delivery Lead", "description": PROFILE["summary"],
        "sameAs": [PROFILE["linkedin"], PROFILE["medium"], PROFILE["github"]],
        "knowsAbout": [group["name"] for group in PROFILE["skills"]],
    }


def asset(filename):
    digest = sha256((ROOT / "assets" / filename).read_bytes()).hexdigest()[:12]
    return f"/assets/{filename}?v={digest}"


def metadata(title, description, path, page_type="WebPage", entity=None, noindex=False):
    url = BASE + path
    page = {
        "@type": page_type, "@id": url + "#page", "url": url,
        "name": title, "description": description, "inLanguage": "en",
        "isPartOf": {"@id": BASE + "/#website"},
        "about": {"@id": BASE + "/#person"},
    }
    if entity:
        page["mainEntity"] = entity
    graph = [person(), {
        "@type": "WebSite", "@id": BASE + "/#website", "url": BASE + "/",
        "name": NAME + " | Engineering & Ideas", "inLanguage": "en",
        "publisher": {"@id": BASE + "/#person"},
    }, page]
    if path != "/":
        graph.append({
            "@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Portfolio", "item": BASE + "/"},
                {"@type": "ListItem", "position": 2, "name": title.split(" | ")[0], "item": url},
            ],
        })
    schema = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, separators=(",", ":")).replace("</", r"<\/")
    robot = "noindex,follow" if noindex else "index,follow,max-image-preview:large"
    return f'''
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
<meta name="author" content="{esc(NAME)}">
<meta name="robots" content="{robot}">
<meta name="theme-color" content="#e9edff">
<link rel="canonical" href="{esc(url)}">
<link rel="icon" href="{asset('icon.svg')}" type="image/svg+xml">
<link rel="alternate" href="/feed.xml" type="application/atom+xml" title="{esc(NAME)} — published writing">
<meta property="og:site_name" content="{esc(NAME)} | Engineering &amp; Ideas">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:url" content="{esc(url)}">
<meta property="og:image" content="{BASE}/assets/social-cover.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Tamilselvan Ramalingam — mobile architecture, quality strategy and engineering leadership">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(description)}">
<meta name="twitter:image" content="{BASE}/assets/social-cover.png">
<meta name="twitter:image:alt" content="Tamilselvan Ramalingam — Engineering &amp; Ideas">
<script type="application/ld+json">{schema}</script>
<script src="/assets/theme-init.js"></script>
<link rel="stylesheet" href="{asset('dashboard.css')}">
<link rel="stylesheet" href="{asset('portfolio.css')}">
<link rel="stylesheet" href="{asset('home.css' if path == '/' else 'sections.css')}">
<script src="{asset('dashboard.js')}" defer></script>
'''.strip()


def header(path="/"):
    current = path
    if path == "/":
        current = "/overview.html"
    elif path in {f'/{project["slug"]}.html' for project in PROFILE["projects"]}:
        current = "/projects.html"
    elif path == "/wallet-security.html":
        current = "/writing.html"
    links = []
    for chapter in CHAPTERS:
        attrs = ""
        if chapter.url == current:
            attrs = ' aria-current="page"' if current == path else ' aria-current="location"'
        if path == "/":
            attrs += f' data-legacy="{esc(" ".join([chapter.slug, chapter.aliases]).strip())}"'
        links.append(f'<a href="{chapter.url}"{attrs}>{esc(chapter.label)}</a>')
    return f'''<header class="header" id="contents">
<a class="brand" href="/" aria-label="AdroitTamil home"><img src="{asset('icon.svg')}" alt="" width="50" height="40">AdroitTamil</a>
<button id="menu-toggle" class="icon-btn js-only" type="button" aria-expanded="false" aria-controls="sections" aria-label="Menu">{icon("menu", "hamburger")}{icon("close", "close")}</button>
<nav id="sections" class="site-nav" aria-label="Primary">{"".join(links)}</nav>
<div class="header-actions">
<button id="theme" class="icon-btn js-only" type="button" aria-label="Switch to dark theme" aria-pressed="false">{icon("moon", "moon")}{icon("sun", "sun")}</button>
<a class="social" href="{esc(PROFILE["linkedin"])}" rel="me" aria-label="Tamilselvan on LinkedIn">{icon("linkedin")}</a>
</div>
</header>'''


def footer():
    return f'''<footer class="foot"><span>© {esc(NAME)}<br>Independent engineering portfolio</span><nav aria-label="Footer"><a href="/writing.html">Writing</a><a href="/resume.html">Profile</a><a href="/feed.xml">Article feed</a><a href="/privacy.html">Privacy</a></nav></footer>'''


def share(label="Share this page"):
    return f'<div class="share-row js-only"><button class="btn" data-share type="button">{icon("share")}{esc(label)}</button><span class="share-feedback" role="status"></span></div>'


def write_page(filename, content, indexable=True):
    (ROOT / filename).write_text(content.rstrip() + "\n", encoding="utf-8")
    if indexable:
        PAGES.append("/" if filename == "index.html" else "/" + filename)


def turn_link(url, label, direction):
    label = esc(label)
    arrow = icon(direction)
    contents = arrow + label if direction == "prev" else label + arrow
    return f'<a class="pager-link" href="{esc(url)}" data-turn="{direction}">{contents}</a>'


def neighbors(chapter):
    index = CHAPTERS.index(chapter)
    return CHAPTERS[index - 1] if index else None, CHAPTERS[index + 1] if index + 1 < len(CHAPTERS) else None


def pager(chapter):
    previous, following = neighbors(chapter)
    previous_link = turn_link(previous.url if previous else "/", "Previous · " + (previous.label if previous else "Home"), "prev")
    next_link = turn_link(following.url if following else "/", "Next · " + following.label if following else "Return home", "next")
    return f'<nav class="book-pager" aria-label="Adjacent sections">{previous_link}{next_link}</nav>'


def document(filename, title, description, body, page_type="WebPage", entity=None, noindex=False, breadcrumb=None, stylesheet=None):
    path = "/" + filename
    chapter = next((ch for ch in CHAPTERS if ch.url == path), None)
    assets = metadata(title, description, path, page_type, entity, noindex)
    if stylesheet:
        assets += f'<link rel="stylesheet" href="{esc(stylesheet)}">'
    route_attributes = ""
    chapter_nav = ""
    if chapter:
        previous, following = neighbors(chapter)
        route_attributes = f' data-previous-page="{previous.url if previous else "/"}" data-next-page="{following.url if following else "/"}"'
        chapter_nav = pager(chapter)
        position = f'Section {CHAPTERS.index(chapter) + 1:02d} / {len(CHAPTERS):02d}'
        crumb = chapter.label
    else:
        position = "Companion page"
        crumb = breadcrumb or title.split(" | ")[0]
    content = f'''<!doctype html>
<html lang="en" data-theme="light">
<head>{assets}</head>
<body class="chapter-view"{route_attributes}><a class="skip" href="#main">Skip to content</a><div class="wrap">
{header(path)}
<main id="main" class="document chapter-leaf" tabindex="-1">
<div class="running-head"><nav aria-label="Breadcrumb"><a href="/" class="running-home">{icon("home")} Home</a><span aria-hidden="true"> / </span><span aria-current="page">{esc(crumb)}</span></nav><span class="chapter-position">{position}</span></div>
{body}</main>
{chapter_nav}
{footer()}
</div></body></html>'''
    write_page(filename, content, not noindex)


def project_card(project):
    return f'''<article class="mini project-card">
<span class="project-mark">{icon(project["slug"])}</span>
<p class="eyebrow">{esc(project["tag"])}</p><h3>{esc(project["name"])}</h3>
<p>{esc(project["description"])}</p><div class="chips">{tags(project["technologies"])}</div>
<a class="text-link" href="/{esc(project["slug"])}.html">Explore {esc(project["name"])}</a></article>'''


def published_date(story):
    if not story.get("published"):
        return ""
    day = datetime.strptime(story["published"], "%Y-%m-%d")
    label = f"{day.strftime('%b')} {day.day}, {day.year}"
    duration = f' · {esc(story["reading_minutes"])} min read' if story.get("reading_minutes") else ""
    return f'<p class="story-meta"><time datetime="{esc(story["published"])}">{label}</time>{duration}</p>'


def story_card(story):
    resource = f'<a class="text-link" href="/{esc(story["resource"])}">Explore the companion guide</a>' if story.get("resource") else ""
    return f'''<article class="mini story-card">
<span class="story-category">{esc(story["category"])}</span><h3>{esc(story["title"])}</h3>
{published_date(story)}<p>{esc(story["description"])}</p>
<div class="story-actions"><a class="btn primary" href="{esc(story["url"])}">Read on Medium<span class="sr">: {esc(story["title"])}</span></a>{resource}</div></article>'''


ISSUER_MARKS = {"Anthropic": "AI", "Anthropic Education": "AI", "Amazon Web Services (AWS)": "AWS", "Oracle": "O", "Splunk": "S", "Linux Academy": "LA", "ROI Training": "ROI", "IBM": "IBM", "Sun Microsystems": "Sun"}


def cert_card(cert):
    issued = "Issued " + esc(cert["issued"]) if cert.get("issued") else "Issue date not listed"
    expiry = f'<p class="cert-expired">Expired {esc(cert["expired"])}</p>' if cert.get("expired") else ""
    return f'''<article class="mini cert-card" data-category="{esc(cert["category"])}">
<span class="cert-icon" aria-hidden="true">{esc(ISSUER_MARKS.get(cert["issuer"], "C"))}</span><div><h3>{esc(cert["name"])}</h3>
<p>{esc(cert["issuer"])}</p><p>{issued}</p>{expiry}</div></article>'''


def skills():
    def skill_id(group):
        return re.sub(r"[^a-z0-9]+", "-", group["name"].lower()).strip("-")

    return "".join(f'<article class="mini" id="{skill_id(group)}"><h3>{esc(group["name"])}</h3><div class="chips">{tags(group["items"])}</div></article>' for group in PROFILE["skills"])


def cta(title="Have a related engineering question?", message="Let's connect on mobile architecture, quality strategy and practical delivery."):
    return f'<section class="mini royal-card cta"><div><h2>{esc(title)}</h2><p>{esc(message)}</p></div><a class="btn" href="{esc(PROFILE["linkedin"])}">Connect on LinkedIn</a></section>'


def build_home():
    head = metadata(NAME + " | Mobile Engineering, Quality & Delivery", "Open Tamilselvan Ramalingam’s engineering portfolio, from Android projects and mobile quality architecture to writing, credentials and lessons on payment security.", "/", "ProfilePage", {"@id": BASE + "/#person"})
    symbols = {name.upper(): icon(name) for name in ("arrow", "external", "phone", "layers", "chip", "cloud", "cube", "people")}
    write_page("index.html", render_template(
        "dashboard", HEAD=head, HEADER=header(), FOOTER=footer(), NAME=esc(NAME),
        LINKEDIN=esc(PROFILE["linkedin"]), LINKEDIN_ICON=icon("linkedin"), **symbols,
    ))


def build_chapters():
    filters = ["All", "AI", "Cloud", "Java", "DevOps", "Observability", "Middleware"]
    values = {
        "EXPERIENCE": esc(PROFILE["experience"]), "PROJECT_COUNT": str(len(PROFILE["projects"])),
        "CERT_COUNT": str(len(PROFILE["certifications"])), "STORY_COUNT": str(len(PROFILE["stories"])),
        "PROJECTS": "\n".join(project_card(project) for project in PROFILE["projects"]),
        "CERTS": "\n".join(cert_card(cert) for cert in PROFILE["certifications"]),
        "FILTERS": "".join(f'<button class="filter" type="button" data-filter="{category}" aria-pressed="{str(index == 0).lower()}">{category}</button>' for index, category in enumerate(filters)),
        "SKILLS": skills(),
        "NOTES": "".join(f'<details class="mini"><summary>{esc(note["title"])}</summary><p>{esc(note["body"])}</p></details>' for note in PROFILE["notes"]),
        "SHARE_ICON": icon("share"),
    }
    for slug, template in (("overview", "overview"), ("projects", "projects"), ("credentials", "certifications"),
                           ("expertise", "expertise"), ("contact", "contact")):
        chapter = next(ch for ch in CHAPTERS if ch.slug == slug)
        document(slug + ".html", chapter.label + " | " + NAME, chapter.summary, render_template(template, **values))
    description = "Explore passkeys, hardware security keys and reliable payments with Pikachu and Lucario in eight short videos by Tamilselvan Ramalingam."
    lesson = {"@type": "LearningResource", "name": "Learn Financial Security", "url": BASE + "/learn-financial-security.html",
              "inLanguage": "en", "learningResourceType": "Video lessons", "isAccessibleForFree": True, "author": {"@id": BASE + "/#person"}}
    document("learn-financial-security.html", "Learn Financial Security | " + NAME, description,
             render_template("financial-security"), entity=lesson, stylesheet="/assets/lessons.css")


def build_projects():
    for project in PROFILE["projects"]:
        detail = project["detail"]
        focus = "".join(f'<article class="mini"><h3>{esc(item["title"])}</h3><p>{esc(item["body"])}</p></article>' for item in detail["focus"])
        stack = "".join(f'<li><strong>{esc(item["name"])}</strong><span>{esc(item["role"])}</span></li>' for item in detail["stack"])
        related = "".join(f'<li><a href="/{esc(other["slug"])}.html">{esc(other["name"])}</a></li>' for other in PROFILE["projects"] if other["slug"] != project["slug"])
        body = f'''<div class="document-intro">
<p class="eyebrow">{esc(project["tag"])}</p><h1>{esc(project["name"])}</h1><p class="lede">{esc(project["description"])}</p>
<div class="chips">{tags(project["technologies"])}</div>
<p class="project-status">Independent project · Scope and engineering focus. <a href="{esc(PROFILE["linkedin"])}">Ask about current availability</a>.</p></div>
<section class="context-layout"><div><h2>The idea</h2><p>{esc(detail["context"])}</p></div><div class="mini"><h2>Who it is for</h2><p>{esc(detail["audience"])}</p></div></section>
<section class="document-section"><h2>What the project explores</h2><div class="grid focus-grid">{focus}</div></section>
<section class="document-section"><h2>Technology focus</h2><p class="muted">{esc(detail["stack_intro"])}</p><ul class="flow-list">{stack}</ul></section>
<section class="document-section"><h2>Engineering questions</h2><p class="prose muted">{esc(detail["questions"])}</p></section>
<section class="document-section"><h2>Explore related work</h2><ul class="clean-list">{related}</ul><p><a class="text-link" href="/projects.html">View all project explorations</a></p></section>
{cta()}{share("Share this project")}'''
        entity = {"@type": "CreativeWork", "name": project["name"], "description": project["description"], "url": BASE + "/" + project["slug"] + ".html", "author": {"@id": BASE + "/#person"}, "keywords": project["technologies"]}
        document(project["slug"] + ".html", detail["seo_title"] + " | " + NAME, project["description"], body, entity=entity, breadcrumb=project["name"])


def build_writing():
    entity = {"@type": "ItemList", "itemListElement": [
        {"@type": "ListItem", "position": index + 1, "item": {"@type": "BlogPosting", "headline": story["title"], "url": story["url"], "description": story["description"], "datePublished": story["published"], "author": {"@id": BASE + "/#person"}}}
        for index, story in enumerate(PROFILE["stories"])
    ]}
    body = f'''<header class="document-intro"><p class="eyebrow">Published writing</p><h1>Engineering ideas, shared.</h1>
<p class="lede">Articles on payment security, technology and building a lasting engineering career. Published on Medium as Tamil Ram.</p>
<div class="story-actions"><a class="btn primary" href="{esc(PROFILE["medium"])}">Follow on Medium</a><a class="btn" href="/feed.xml">Subscribe via Atom feed</a></div></header>
<h2 class="sr">Published stories</h2><div class="grid story-grid">{"".join(story_card(story) for story in PROFILE["stories"])}</div>
<section class="mini resource-banner" id="wallet-resources"><div class="resource-symbol">{icon("wallet")}</div><div><p class="eyebrow">Companion resources</p><h2>Go deeper into wallet security.</h2><p>Explore the readable guide, short video and 13-slide presentation.</p></div><a class="btn" href="/wallet-security.html">Open the learning guide</a></section>
{cta("What are you exploring?", "Connect to exchange perspectives on engineering, architecture and technology.")}{share("Share this writing archive")}'''
    document("writing.html", "Writing on Technology & Engineering Careers | " + NAME, "Read Tamilselvan Ramalingam’s published Medium articles on digital wallet security, tokenization and engineering careers, with companion learning resources.", body, "CollectionPage", entity, breadcrumb="Writing")


def build_resume():
    body = f'''<header class="document-intro resume-intro"><img src="/assets/portrait.webp" alt="{esc(NAME)}" width="100" height="100"><div><p class="eyebrow">Professional overview</p><h1>{esc(NAME)}</h1><p class="role">{esc(PROFILE["headline"])}</p></div></header>
<p class="lede">{esc(PROFILE["summary"])}</p><p><strong>{esc(PROFILE["experience"])} years of experience.</strong></p>
<div class="story-actions"><button class="btn primary js-only" type="button" data-print>Print / Save as PDF</button><a class="btn" href="{esc(PROFILE["linkedin"])}">View profile on LinkedIn</a></div>
<section class="document-section"><h2>Areas of expertise</h2><div class="grid">{skills()}</div></section>
<section class="document-section"><h2>Selected projects</h2><div class="grid">{"".join(project_card(project) for project in PROFILE["projects"])}</div></section>
<section class="document-section"><h2>Licenses &amp; certifications</h2><p class="muted">{len(PROFILE["certifications"])} earned certifications and course credentials. Known expiration dates are shown.</p><div class="grid cert-grid">{"".join(cert_card(cert) for cert in PROFILE["certifications"])}</div></section>
<p class="section-note">This professional overview focuses on technical expertise, independent projects and learning. See LinkedIn for further professional background.</p>
{share("Share this professional profile")}'''
    document("resume.html", "Professional Profile & Credentials | " + NAME, "Tamilselvan Ramalingam’s printable professional overview: engineering delivery leadership, mobile architecture, quality strategy, selected projects and credentials.", body, "ProfilePage", {"@id": BASE + "/#person"}, breadcrumb="Professional profile")


def build_wallet():
    article = PROFILE["stories"][0]["url"]
    topics = [
        ("Card number and payment token", "A payment token stands in for the original card number within a defined payment context. In device-based wallet payments, the token and transaction-specific cryptographic data help limit the value of intercepted payment information."),
        ("Provisioning and issuer approval", "When a card is added to a wallet, eligibility and identity checks support the issuer’s decision to approve it. A token service manages the relationship between the payment token and the underlying card account."),
        ("Device-specific controls", "Separate devices can have separate payment credentials. This allows a lost device’s wallet credential to be suspended or removed without necessarily replacing the physical card or removing credentials from every other device."),
        ("Authorization at the tap", "In a typical contactless card-network payment, the wallet presents a tokenized credential with dynamic transaction data. The merchant and acquirer pass the request through the network so the issuer can make the authorization decision."),
        ("Clearing and settlement", "An authorization decision is not the final movement of money. Clearing exchanges transaction details; settlement moves funds between participants; reconciliation and merchant funding complete further parts of the payment lifecycle."),
        ("Security is layered", "Tokenization works alongside device security, authentication, transaction cryptography and issuer risk controls. It reduces exposure, but account takeover and social engineering still matter. Exact behavior varies by wallet, network and transaction."),
    ]
    cards = "".join(f'<article class="mini"><h3>{esc(title)}</h3><p>{esc(text)}</p></article>' for title, text in topics)
    body = f'''<header class="document-intro"><p class="eyebrow">Digital payments · Architecture guide</p><h1>Behind the tap.</h1><p class="lede">The invisible architecture of digital wallet security: payment tokens, authorization and the systems working behind a contactless payment.</p><a class="btn primary" href="{esc(article)}">Read the original story on Medium</a></header>
<section><h2>A payment's path</h2><p class="muted">A simplified card-network authorization path. Token services and authentication support the flow.</p><ol class="guide-flow"><li>Wallet</li><li>Merchant</li><li>Acquirer</li><li>Network</li><li>Issuer</li></ol></section>
<section class="document-section"><h2>The security model, step by step</h2><div class="guide-list">{cards}</div></section>
<section class="document-section" id="video"><h2>Watch the short explanation</h2><div class="media-layout">
<div class="video-wrap"><video controls playsinline preload="none" poster="/assets/wallet-poster.jpg" width="512" height="910" aria-label="How Tokenization Secures Mobile Payments"><source src="/assets/wallet-video.mp4" type="video/mp4"><track kind="captions" src="/assets/wallet-video.vtt" srclang="en" label="English"><p><a href="/assets/wallet-video.mp4">Download the video</a> or <a href="/assets/wallet-transcript.txt">read the transcript</a>.</p></video></div>
<div><p class="eyebrow">Keep learning</p><h3>Choose your format.</h3><p>Watch the one-minute overview, read the video transcript, or download the 13-slide presentation as an optimized PDF.</p>
<div class="resource-links"><a class="download-link" href="/assets/wallet-transcript.txt">Read the video transcript<span>Plain text</span></a><a class="download-link" href="/assets/wallet-presentation.pdf" download>Download the slides<span>PDF · 6.6 MB</span></a><a class="download-link" href="/assets/wallet-video.mp4" download>Download the video<span>MP4 · 4.2 MB</span></a></div>
<p class="section-note">The video is a simplified overview. The guide distinguishes issuer approval from the token service that manages payment credentials.</p></div></div></section>
<section class="document-section prose"><h2>Continue reading</h2><p>This guide accompanies my <a href="{esc(article)}">Digital Wallet Security and Tokenization</a> article and supplied presentation.</p><p>For platform and industry context, see <a href="https://support.apple.com/guide/security/apple-pay-security-overview-sec2561eb018/web">Apple's Apple Pay security overview</a> and <a href="https://www.emvco.com/emv-technologies/payment-tokenisation/">EMVCo's payment tokenisation overview</a>.</p></section>
{cta("Interested in the architecture?", "Let's connect on mobile platforms, payment experiences and dependable engineering.")}{share("Share this wallet security guide")}'''
    entity = {"@type": "TechArticle", "headline": "Behind the Tap: Digital Wallet Security and Tokenization", "description": "A readable companion guide to payment tokens, authorization and digital wallet security.", "url": BASE + "/wallet-security.html", "author": {"@id": BASE + "/#person"}, "inLanguage": "en", "isBasedOn": article}
    document("wallet-security.html", "Digital Wallet Security & Tokenization Guide | " + NAME, "Understand digital wallet security, token provisioning and payment authorization through a readable guide, captioned short video and downloadable presentation.", body, entity=entity, breadcrumb="Wallet security guide")


def build_misc():
    privacy = f'''<div class="document-intro"><p class="eyebrow">About this website</p><h1>Privacy, kept simple.</h1><p class="lede">A static portfolio built to make engineering work easy to explore.</p></div><div class="prose">
<h2>What this site stores</h2><p>Your light or dark theme preference is saved in your browser's local storage. It is not sent to a separate analytics service. You can remove it through your browser's site-data settings.</p>
<h2>Hosting and links</h2><p>GitHub Pages hosts this website and may process technical request information as described in the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a>. External sites such as LinkedIn and Medium apply their own privacy policies when you follow a link.</p>
<h2>Media and sharing</h2><p>Photos, the video and downloadable files are served from this website. Video playback starts only when you choose to play it. Sharing uses your browser's native sharing options or copies a page link to your clipboard when you select the share button.</p>
<h2>Scope</h2><p>This portfolio has no analytics scripts, advertising, visitor accounts or contact form. This notice applies to the portfolio, not to the separate app projects described here.</p>
<p>For questions, contact me through <a href="{esc(PROFILE["linkedin"])}">LinkedIn</a>.</p></div>'''
    document("privacy.html", "Website Privacy | " + NAME, "How this portfolio handles local theme preferences, hosting, external links and on-demand media, without analytics scripts or visitor accounts.", privacy, breadcrumb="Privacy")
    missing = '''<div class="document-intro"><p class="eyebrow">Page not found</p><h1>Let's get you back on track.</h1><p class="lede">This address may have changed. Explore the portfolio, browse a project, or find the latest published writing.</p><div class="story-actions"><a class="btn primary" href="/">Open the portfolio</a><a class="btn" href="/writing.html">Explore published writing</a></div></div>'''
    document("404.html", "Page Not Found | " + NAME, "Find Tamilselvan Ramalingam’s portfolio, engineering projects and published writing.", missing, noindex=True, breadcrumb="Page not found")


def build_discovery():
    ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
    ET.register_namespace("", ns)
    sitemap = ET.Element("{" + ns + "}urlset")
    for path in PAGES:
        url = ET.SubElement(sitemap, "{" + ns + "}url")
        ET.SubElement(url, "{" + ns + "}loc").text = BASE + path
    ET.indent(sitemap)
    (ROOT / "sitemap.xml").write_bytes(ET.tostring(sitemap, encoding="utf-8", xml_declaration=True) + b"\n")
    (ROOT / "robots.txt").write_text("User-agent: *\nAllow: /\n\nSitemap: " + BASE + "/sitemap.xml\n", encoding="utf-8")
    atom = "http://www.w3.org/2005/Atom"
    ET.register_namespace("", atom)
    feed = ET.Element("{" + atom + "}feed")
    def add(parent, tag, text=None, **attrs):
        element = ET.SubElement(parent, "{" + atom + "}" + tag, attrs)
        element.text = text
        return element
    add(feed, "title", NAME + " — Published writing")
    add(feed, "id", BASE + "/writing.html")
    add(feed, "link", href=BASE + "/feed.xml", rel="self")
    add(feed, "link", href=BASE + "/writing.html", rel="alternate")
    add(feed, "updated", max(story["published"] for story in PROFILE["stories"]) + "T00:00:00Z")
    author = add(feed, "author")
    add(author, "name", NAME)
    add(author, "uri", BASE + "/")
    for story in PROFILE["stories"]:
        entry = add(feed, "entry")
        add(entry, "title", story["title"])
        add(entry, "id", story["url"])
        add(entry, "link", href=story["url"])
        add(entry, "updated", story["published"] + "T00:00:00Z")
        add(entry, "published", story["published"] + "T00:00:00Z")
        add(entry, "summary", story["description"])
    ET.indent(feed)
    (ROOT / "feed.xml").write_bytes(ET.tostring(feed, encoding="utf-8", xml_declaration=True) + b"\n")


if __name__ == "__main__":
    build_home()
    build_chapters()
    build_projects()
    build_writing()
    build_resume()
    build_wallet()
    build_misc()
    build_discovery()
    print(f"Built {len(PAGES)} indexable pages, a 404 page, sitemap and article feed.")
