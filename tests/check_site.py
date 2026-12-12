"""Check the committed static site without fetching third-party services."""
from collections import Counter
from html.parser import HTMLParser
import json
import re
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://adroittamil.github.io'
CHAPTER_PAGES = ('overview.html', 'projects.html', 'writing.html', 'learn-financial-security.html',
                 'credentials.html', 'expertise.html', 'resume.html', 'contact.html')
VERIFICATION_FILES = {
    'google8442042a9c7b67bb.html': b'google-site-verification: google8442042a9c7b67bb.html',
}


class Page(HTMLParser):
    def __init__(self, name):
        super().__init__(convert_charrefs=True)
        self.name = name
        self.ids = set()
        self.links = []
        self.elements = []
        self.counts = Counter()
        self.meta = {}
        self.canonicals = []
        self.videos = []
        self._active_video = None
        self.title = ''
        self.structured_data = []
        self._in_title = False
        self._json_buffer = None
        self.primary_links = []
        self._in_primary = False
        self.main_text = []
        self._in_main = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.elements.append((tag, a))
        if tag == 'nav':
            self._in_primary = a.get('aria-label') == 'Primary'
        if tag == 'a' and self._in_primary:
            self.primary_links.append(a)
        if tag == 'main':
            self._in_main = True
        self.counts[tag] += 1
        if 'id' in a:
            assert a['id'] not in self.ids, f'{self.name}: duplicate ID {a["id"]}'
            self.ids.add(a['id'])
        for key in ('src', 'href', 'poster'):
            if a.get(key):
                self.links.append(a[key])
        if a.get('srcset'):
            self.links.extend(entry.strip().split()[0] for entry in a['srcset'].split(',') if entry.strip())
        if tag == 'html':
            assert a.get('lang') == 'en', f'{self.name}: missing document language'
            assert a.get('data-theme') == 'light', f'{self.name}: source must default to Light Frost'
        if tag == 'img':
            assert 'alt' in a, f'{self.name}: image needs an alt attribute'
        if tag == 'video':
            self._active_video = {'attrs': a, 'sources': [a['src']] if a.get('src') else [], 'tracks': []}
            self.videos.append(self._active_video)
            assert a.get('preload') == 'none', f'{self.name}: defer optional video downloads'
            assert 'autoplay' not in a, f'{self.name}: unexpected video autoplay'
        if self._active_video is not None:
            if tag == 'source' and a.get('src'):
                self._active_video['sources'].append(a['src'])
            if tag == 'track':
                self._active_video['tracks'].append(a)
        if tag == 'meta':
            key = a.get('name') or a.get('property')
            if key:
                assert key not in self.meta, f'{self.name}: duplicate metadata {key}'
                self.meta[key] = a.get('content', '').strip()
        if tag == 'link' and 'canonical' in a.get('rel', '').split():
            self.canonicals.append(a.get('href'))
        if tag == 'title':
            self._in_title = True
        if tag == 'script' and a.get('type') == 'application/ld+json':
            self._json_buffer = ''

    def handle_data(self, data):
        if self._in_main:
            self.main_text.append(data)
        if self._in_title:
            self.title += data
        if self._json_buffer is not None:
            self._json_buffer += data

    def handle_endtag(self, tag):
        if tag == 'nav':
            self._in_primary = False
        if tag == 'main':
            self._in_main = False
        if tag == 'video':
            self._active_video = None
        if tag == 'title':
            self._in_title = False
        if tag == 'script' and self._json_buffer is not None:
            self.structured_data.append(json.loads(self._json_buffer))
            self._json_buffer = None

    def with_class(self, name):
        return [(tag, a) for tag, a in self.elements if name in a.get('class', '').split()]


for name, expected in VERIFICATION_FILES.items():
    assert (ROOT / name).read_bytes() == expected, f'{name}: Google verification file must remain unchanged'

pages = {}
for path in sorted(ROOT.glob('*.html')):
    if path.name in VERIFICATION_FILES:
        continue  # Provider verification files are not portfolio documents.
    page = Page(path.name)
    page.feed(path.read_text(encoding='utf-8'))
    page.close()
    pages[path.name] = page

assert pages, 'No generated HTML pages found'
for name, page in pages.items():
    assert page.counts['html'] == page.counts['title'] == page.counts['h1'] == page.counts['main'] == 1, f'{name}: expected one document, title, main and h1'
    assert page.title.strip(), f'{name}: empty title'
    assert len(page.canonicals) == 1, f'{name}: expected one canonical URL'
    canonical = page.canonicals[0]
    expected = ORIGIN + ('/' if name == 'index.html' else '/' + name)
    assert canonical == expected, f'{name}: canonical must be {expected}'
    for key in ('description', 'og:title', 'og:description', 'og:url', 'og:type', 'og:image', 'twitter:card', 'twitter:image'):
        assert page.meta.get(key), f'{name}: missing {key}'
    assert page.meta['og:url'] == canonical, f'{name}: Open Graph URL differs from canonical'
    assert page.meta['twitter:card'] == 'summary_large_image', f'{name}: expected a large social preview'
    for key in ('og:image', 'twitter:image'):
        image_url = urlsplit(page.meta[key])
        assert image_url.scheme == 'https' and image_url.netloc == urlsplit(ORIGIN).netloc, f'{name}: {key} must be an absolute hosted image URL'
        assert (ROOT / unquote(image_url.path).lstrip('/')).is_file(), f'{name}: missing social preview image'
    assert page.structured_data, f'{name}: missing structured data'
    for item in page.structured_data:
        items = item if isinstance(item, list) else [item]
        assert all(isinstance(node, dict) for node in items), f'{name}: invalid JSON-LD object'
        assert any(node.get('@context') in ('https://schema.org', 'https://schema.org/') for node in items), f'{name}: missing schema.org context'
    assert 'theme' in page.ids, f'{name}: missing theme control'
    assert 'menu-toggle' in page.ids, f'{name}: missing mobile navigation control'
    assert [link.get('href') for link in page.primary_links] == ['/' + slug for slug in CHAPTER_PAGES], f'{name}: primary menu must link all eight sections in order'
    if name in CHAPTER_PAGES:
        current = [link['href'] for link in page.primary_links if link.get('aria-current') == 'page']
        assert current == ['/' + name], f'{name}: primary navigation must identify the open section'
    for link in page.links:
        url = urlsplit(link)
        if url.netloc and url.netloc != urlsplit(ORIGIN).netloc:
            continue
        if url.scheme and url.scheme not in ('http', 'https'):
            continue
        path = unquote(url.path)
        if path.startswith('/'):
            path = path.lstrip('/') or 'index.html'
        elif not path:
            path = name
        if path.endswith('/'):
            path += 'index.html'
        target = (ROOT / path).resolve()
        assert target.is_relative_to(ROOT), f'{name}: local link escapes the site root: {link}'
        assert target.is_file(), f'{name}: missing local resource {link}'
        if url.fragment and target.name in pages and target.parent == ROOT:
            assert unquote(url.fragment) in pages[target.name].ids, f'{name}: missing anchor {link}'

assert len({p.title.strip() for p in pages.values()}) == len(pages), 'Page titles must be distinct'
assert len({p.meta['description'] for p in pages.values()}) == len(pages), 'Page descriptions must be distinct'
print(f'PASS: {len(pages)} pages, internal links, semantic landmarks, themes, social metadata and JSON-LD')

profile = json.loads((ROOT / 'data/profile.json').read_text(encoding='utf-8'))
for project in profile['projects']:
    assert project['slug'] + '.html' in pages, f'Missing project page: {project["slug"]}'
for image in profile['photos'].values():
    path = ROOT / image.lstrip('/')
    assert path.read_bytes()[:4] == b'RIFF', f'Invalid WebP image: {image}'
certifications = profile['certifications']
assert certifications and len({c['name'] for c in certifications}) == len(certifications), 'Credentials must be nonempty and distinct'
expired_count = sum(bool(c.get('expired')) for c in certifications)
for name in ('credentials.html', 'resume.html'):
    assert len(pages[name].with_class('cert-card')) == len(certifications), f'{name}: missing credential cards'
    assert len(pages[name].with_class('cert-expired')) == expired_count, f'{name}: incorrect historical expiration count'
assert 'publicRepositories' not in profile
assert not ({'repo-grid', 'refresh-repos'} & pages['index.html'].ids), 'Repository dashboard must stay removed'
for script in (ROOT / 'assets').glob('*.js'):
    assert 'api.github.com/users/' not in script.read_text(encoding='utf-8'), f'{script.name}: unexpected repository API fetching'
print(f'PASS: {len(certifications)} credentials, {expired_count} historical expirations, and repository-dashboard removal')

home = pages['index.html']
assert len(home.with_class('hero')) == len(home.with_class('hero-art')) == 1, 'Missing introduction or glass artwork'
hero_copy = (
    'Mobile engineering · Quality · Delivery',
    profile['name'],
    'Engineering Delivery Lead',
    'Building reliable mobile experiences, thoughtful automation and practical AI workflows.',
    'Explore My Work', 'LinkedIn',
    'Engineering with purpose.',
    'Experience meets curiosity.',
)
remaining = ' '.join(' '.join(home.main_text).split())
for phrase in hero_copy:
    _, match, remaining = remaining.partition(phrase)
    assert match, f'Homepage copy missing or out of order: {phrase}'
assert profile['linkedin'] in home.links, 'Homepage needs the verified LinkedIn URL'
featured = [attrs.get('href') for tag, attrs in home.with_class('feature-link') if tag == 'a']
assert featured == ['/projects.html', '/writing.html', '/learn-financial-security.html'], 'Check featured destinations'
for filename, photo in [('overview.html', 'travel'), ('resume.html', 'portrait')]:
    assert any(tag == 'img' and attrs.get('src', '').lstrip('/') == profile['photos'][photo].lstrip('/')
               for tag, attrs in pages[filename].elements), f'{filename}: keep the original {photo} photo'
print('PASS: primary navigation, homepage copy and actions, featured links and profile photos')
assert not any('data-panel' in a for _, a in home.elements), 'Chapters should be standalone documents'
assert set(CHAPTER_PAGES) <= pages.keys(), 'A chapter document is missing'
home_links = {urljoin('/', link) for link in home.links}
for index, chapter in enumerate(CHAPTER_PAGES):
    assert '/' + chapter in home_links, f'Missing home link to {chapter}'
    body = next(attrs for tag, attrs in pages[chapter].elements if tag == 'body')
    page = pages[chapter]
    assert page.with_class('book-pager'), f'{chapter}: missing page navigation'
    assert any(tag == 'nav' and attrs.get('aria-label') == 'Breadcrumb' for tag, attrs in page.elements), f'{chapter}: missing breadcrumb'
    assert any(tag == 'a' and attrs.get('href') == '/' for tag, attrs in page.with_class('running-home')), f'{chapter}: breadcrumb must link home'
    assert any(attrs.get('aria-current') == 'page' for _, attrs in page.elements), f'{chapter}: breadcrumb must identify the current page'
    for offset, attribute in ((-1, 'data-previous-page'), (1, 'data-next-page')):
        adjacent = index + offset
        if 0 <= adjacent < len(CHAPTER_PAGES):
            target = '/' + CHAPTER_PAGES[adjacent]
            assert urljoin('/', body.get(attribute, '')) == target, f'{chapter}: {attribute} should be {target}'
for page in pages.values():
    assert '@@' not in (ROOT / page.name).read_text(encoding='utf-8'), f'{page.name}: unresolved template placeholder'
stories = profile['stories']
assert stories, 'Published stories must not disappear'
assert len({s['url'] for s in stories}) == len(stories), 'Duplicate story URLs'
for story in stories:
    assert story['url'] in pages['writing.html'].links, f'Writing chapter omits {story["title"]}'
    if story.get('resource'):
        assert (ROOT / story['resource'].lstrip('/')).is_file(), 'Missing story companion resource'
print(f'PASS: {len(CHAPTER_PAGES)} individually addressable chapters and {len(stories)} published stories')

def hosted_asset(href):
    url = urlsplit(urljoin(ORIGIN + '/learn-financial-security.html', href))
    assert (url.scheme, url.netloc) == ('https', urlsplit(ORIGIN).netloc), f'Guide media must be hosted on the portfolio: {href}'
    path = (ROOT / unquote(url.path).lstrip('/')).resolve()
    assert path.is_relative_to(ROOT) and path.is_file() and path.stat().st_size, f'Missing or empty guide asset: {href}'
    return path


def validate_english_captions(path):
    caption_text = path.read_text(encoding='utf-8-sig')
    assert caption_text.startswith('WEBVTT\n'), f'{path.name}: missing WebVTT header'
    timestamps = r'(?:(\d{2,}):)?([0-5]\d):([0-5]\d)\.(\d{3})'
    def milliseconds(parts):
        hours, minutes, seconds, fraction = map(int, (part or '0' for part in parts))
        return ((hours * 60 + minutes) * 60 + seconds) * 1000 + fraction
    cue_count = 0
    for block in re.split(r'\n\s*\n', caption_text.strip()):
        lines = block.splitlines()
        for index, line in enumerate(lines):
            if ' --> ' in line:
                match = re.fullmatch(timestamps + r' --> ' + timestamps + r'(?:\s+.*)?', line)
                assert match, f'{path.name}: invalid cue timestamps'
                start, end = milliseconds(match.groups()[:4]), milliseconds(match.groups()[4:])
                assert start < end and any(lines[index + 1:]), f'{path.name}: invalid or empty cue'
                cue_count += 1
    assert cue_count, f'{path.name}: caption track has no timed dialogue'


guide = pages['learn-financial-security.html']
assert len(guide.videos) == 8, 'Expected eight video players on the financial security guide'
assert not {'delivery', 'next', 'style'} & guide.ids, 'Public lessons must omit private production notes and future episode concepts'
media_paths = set()
caption_paths = set()
for video in guide.videos:
    attrs = video['attrs']
    label_ids = attrs.get('aria-labelledby', '').split()
    assert attrs.get('aria-label', '').strip() or (label_ids and set(label_ids) <= guide.ids), 'A lesson player lacks an accessible label'
    assert 'controls' in attrs and 'playsinline' in attrs, 'Lesson needs native controls and inline mobile playback'
    assert attrs.get('poster'), 'Missing lesson poster'
    hosted_asset(attrs['poster'])
    sources = [hosted_asset(url) for url in video['sources']]
    mp4 = next((path for path in sources if path.suffix.lower() == '.mp4'), None)
    assert mp4 is not None, 'Lesson needs a hosted MP4'
    media_paths.add(mp4)
    track = next((t for t in video['tracks'] if t.get('kind') == 'captions' and t.get('srclang', '').lower().split('-')[0] == 'en'), None)
    assert track and track.get('src'), f'{mp4.name}: English captions required'
    caption_path = hosted_asset(track['src'])
    validate_english_captions(caption_path)
    caption_paths.add(caption_path)
assert len(media_paths) == len(caption_paths) == 8, 'Each lesson needs its own video and caption file'
print('PASS: eight hosted lessons with controls, accessible labels, posters and timed English captions')

sitemap = ET.parse(ROOT / 'sitemap.xml')
locations = [node.text for node in sitemap.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
assert len(locations) == len(set(locations)), 'Duplicate sitemap URLs'
indexable = {p.canonicals[0] for p in pages.values() if 'noindex' not in p.meta.get('robots', '').lower()}
assert indexable <= set(locations), 'Sitemap omits indexable pages: ' + ', '.join(sorted(indexable - set(locations)))
assert set(locations) <= {p.canonicals[0] for p in pages.values()}, 'Sitemap contains unavailable pages'
robots = (ROOT / 'robots.txt').read_text(encoding='utf-8')
assert f'Sitemap: {ORIGIN}/sitemap.xml' in robots, 'robots.txt must point to the sitemap'
assert 'Disallow: /\n' not in robots, 'robots.txt blocks the whole site'
feed = ET.parse(ROOT / 'feed.xml')
assert feed.getroot().tag in ('rss', '{http://www.w3.org/2005/Atom}feed'), 'Expected RSS or Atom feed'
assert feed.findall('.//item') or feed.findall('.//{http://www.w3.org/2005/Atom}entry'), 'Published feed is empty'
print('PASS: sitemap, robots.txt and publication feed')
