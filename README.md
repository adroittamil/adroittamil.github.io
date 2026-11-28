# Personal engineering portfolio

Static, responsive Liquid Glass-inspired portfolio. No build dependency, paid service, tracking, CDN, or database is required. The public root URL is intended to be https://adroittamil.github.io/.

## Deploy (GitHub Pages)
1. Create a public repository `adroittamil.github.io` under your GitHub account, initializing with a README if desired.
2. Upload the **contents** of this directory (not the enclosing directory) to `main`. Replace the starter README if needed. Commit.
3. Settings → Pages → Build and deployment → Deploy from a branch → `main` → `/ (root)` → Save.
4. Open the Pages URL after GitHub reports deployment success. GitHub builds and redeploys automatically on commits.

## Edit / local preview
- Update `data/profile.json` and run `python3 build.py` to regenerate `index.html` and `resume.html`.
- Preview with `python3 -m http.server 8000`, then visit http://localhost:8000/.
- `assets/style.css` and `assets/app.js` define the design and theme toggle.
- `resume.html` is a printable profile, not a full résumé. Replace it or update the generator with verified employment details if desired.
- Project descriptions are intentionally not claims of release status. Add verified store and repository links when ready. App-specific privacy/support pages should be written against each app's actual practices, not copied from the website notice.
- The starter architecture notes are drafts for owner review before publication.
- The JSON source can later be replaced by a server-backed data adapter with validation; no database connection is configured now.

This version uses native HTML, CSS, JavaScript and a standard-library Python generator rather than Astro/React/Tailwind, to simplify deployment and avoid external dependencies. No custom Actions workflow is required for branch-based Pages publishing.

## Portfolio v2
Includes optimized metadata-free WebP portrait and travel photos, mobile layout improvements, project detail pages, sitemap and robots.txt. Run `python3 build.py` to regenerate portfolio and project pages; run `python3 tests/check_site.py` to validate local references. Store links, app-specific privacy policies, verified résumé dates and app screenshots remain to be supplied. No private repository links are published.

## Portfolio v3
Licenses and certifications are maintained in `data/profile.json` and rendered on the homepage and professional profile. Known expired credentials are labeled; missing issue dates and verification URLs are not invented. Public repository listing and API refresh have been removed.

## Published stories
Medium links are configured in `data/profile.json`. The static `wallet-security.html` guide summarizes the supplied digital wallet presentation. Original presentation and video files are not currently hosted.

## Frost & Royal Glass dashboard
Seven tab panels, light-first Royal Blue palette and optional dark theme. Run `python3 build.py` to generate the static homepage from `templates/dashboard.html` and `data/profile.json`. The original two supplied Medium publications are preserved; the full archive and binary media are not yet hosted. No repository dashboard.
