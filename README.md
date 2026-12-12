# Tamilselvan Ramalingam — Engineering & Ideas

Public portfolio: **https://adroittamil.github.io/**

A responsive Light Frost and Royal Blue portfolio with eight directly linked sections,
independent project pages, published Medium writing, credentials and learning resources.
The site is static HTML, CSS and small JavaScript enhancements. Visitors do not need a
framework download, account, third-party font service or analytics script.

## Content and design

- Eight individually addressable chapters: Overview, Projects, Medium, Learn Financial Security, Credentials, Expertise, Résumé and Contact.
- The homepage pairs Tamilselvan’s introduction with glass artwork, project and LinkedIn links, six areas of expertise and three featured destinations. The Overview and Résumé retain the original photographs. The compact navigation expands by default without JavaScript. Each section also has previous and next links.
- Four substantive project pages explain purpose, audience, scope and engineering questions.
- Two currently visible public Medium stories, with verified titles, dates and reading times.
- A standalone writing archive and Atom publication feed.
- All 15 earned credentials, with the two known historical expirations retained.
- A wallet security guide with original video, optional English captions, readable transcript
  and an optimized PDF of the 13-slide presentation.
- Light Frost by default; saved dark preference applies consistently across every page.
- Local WebP photos, system fonts, responsive layouts, reduced motion and keyboard support.
- Page-specific titles, descriptions, canonical URLs, Open Graph/Twitter cards and JSON-LD.
- A generated sitemap and a helpful 404 page.

No repository dashboard is published. Project scope is not a claim of a production release,
store availability, client adoption or measured results.

## Edit and generate

Update profile, credentials, project details and stories in `data/profile.json`.
Edit the eight video lessons in `templates/financial-security.html`. Their local videos, posters and captions live under `videos/`. The chapter-specific styles are in `assets/lessons.css`.

Homepage structure lives in `templates/dashboard.html`. The `CHAPTERS` list in `build.py` defines the menu, descriptions, reading order and old bookmark aliases. The generator renders individual pages using the chapter templates and profile data. Shared navigation and theme styles are in `assets/portfolio.css`. The homepage and interior layouts use `assets/home.css` and `assets/sections.css`. The four decorative `glass-*.webp` assets come from the approved design. Text, controls, icons and links render independently. The older page-turn assets are no longer loaded.

```sh
python3 build.py
python3 tests/check_site.py
npm ci --ignore-scripts
```

Commit the generated HTML, `sitemap.xml`, `robots.txt` and `feed.xml` with their source edits.
GitHub Pages serves the committed root files directly. The quality workflow checks that
regenerating produces those exact files; it does not silently deploy a different build.

For a conventional local environment, serve the checkout with a static HTTP server and
run `npm run test:browser` against it. `SITE_URL` can override the default
`http://127.0.0.1:8000/`. Managed workspaces should use their supplied preview service.

## Publishing and validation

The existing Pages deployment uses `main` and the repository root. Test substantial changes
on a pull request before merging. After merging, confirm that both **Portfolio quality**
and **pages build and deployment** succeed for the resulting commit, then verify the live URL.

Quality checks cover:

- Metadata, structured data, local references, semantic structure and generated-file parity.
- Four viewport widths: 320, 390, 768 and 1440 pixels.
- The primary menu, keyboard and touch navigation, featured cards, old bookmarks, filters and saved themes.
- All supporting-page layouts, visible images and the no-JavaScript fallback.
- Automated axe accessibility checks in both color themes.

Screenshots and accessibility reports are retained as GitHub Actions artifacts.
Automated checks support, but do not replace, manual usability and assistive-technology review.

## Updating published writing

The verified public profile currently exposes the two stories in `data/profile.json`.
The Medium feed could not be retrieved during this update, so no claim is made of a
complete historical RSS import. The public Medium profile remains linked prominently.

Add future verified stories to the JSON with their canonical URL, title, description,
`published` date (YYYY-MM-DD) and optional `reading_minutes`. Rebuild to update the overview counts, writing archive and Atom feed together. Preserve older entries when a feed omits them.

## Media provenance

The original video and presentation were supplied by the portfolio owner. The video is
served unchanged. The slides are published as a 6.6 MB optimized PDF, preserving all 13 pages
and their full source resolution; the original PowerPoint remains unchanged in the supplied
files. The PDF is a reading copy, with image-based text, so the HTML guide is the more
accessible alternative. The video already contains visible English subtitles; the optional VTT track and
text transcript were extracted from those displayed captions, with approximately 0.25-second
cue precision, rather than independently transcribed from audio. The VTT track is off by
default to avoid displaying duplicate captions. The guide retains more precise issuer/token
service terminology where the short video simplifies the payment flow.

`social-cover.svg` is the editable, exact-text social graphic; `social-cover.png` is its
1200×630 export. The video uses `preload="none"` and never starts automatically. Large
downloads are confined to the resource guide and do not load with the homepage.

## Growing relevant reach

The technical foundation is in place; audience growth depends on useful work and distribution.
The following account-level steps have **not** been performed by this repository update:

1. Verify the property in Google Search Console and submit `https://adroittamil.github.io/sitemap.xml`.
2. Add the portfolio and relevant guide links to LinkedIn/Medium profile fields or article links.
3. Review Search Console impressions, queries and clicks over time; prioritize topics readers use.

Do not fabricate endorsements, adoption metrics, active certification status, employment dates,
search rankings or Core Web Vitals scores. Add real screenshots and measured project outcomes
when the owner supplies them. A custom domain is optional and is not required for this site.

Useful primary guidance:

- [Google SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [Google ProfilePage structured data](https://developers.google.com/search/docs/appearance/structured-data/profile-page)
