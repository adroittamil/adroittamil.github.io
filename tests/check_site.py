from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
import json
root=Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=set(); self.links=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids, 'Duplicate ID: '+a['id']
            self.ids.add(a['id'])
        for k in ('src','href'):
            if k in a:self.links.append(a[k])
        if tag=='img': assert a.get('alt'), 'Missing image alt'
pages={}
for f in root.glob('*.html'):
    p=Page();p.feed(f.read_text());pages[f.name]=p
for name,p in pages.items():
    for link in p.links:
        u=urlsplit(link)
        if u.scheme or u.netloc:continue
        path=unquote(u.path) or name
        assert (root/path).is_file(), f'{name}: missing {path}'
        if u.fragment and path in pages: assert u.fragment in pages[path].ids, f'{name}: missing anchor {link}'
data=json.loads((root/'data/profile.json').read_text())
for item in data['projects']:assert (root/(item['slug']+'.html')).is_file()
for image in data['photos'].values():assert (root/image).read_bytes()[:4]==b'RIFF'
print(f'PASS: {len(pages)} HTML pages, internal links, image references and JSON')

assert len(data['certifications']) == 15
assert len({c['name'] for c in data['certifications']}) == 15
assert sum(bool(c['expired']) for c in data['certifications']) == 2
assert 'publicRepositories' not in data
for name in ('index.html','resume.html'):
    content=(root/name).read_text()
    assert content.count('cert-card"')==len(data['certifications'])
assert 'github' not in pages['index.html'].ids and 'repo-grid' not in pages['index.html'].ids
assert 'api.github.com/users/' not in (root/'assets/app.js').read_text()
print('PASS: credentials and public repository dashboard removal')

assert len(data['stories']) >= 2
for story in data['stories']:
    assert story['url'] in (root/'index.html').read_text()
    if story.get('resource'): assert (root/story['resource']).is_file()
assert 'wallet-security.html' in pages
print('PASS: published stories and wallet guide')

home=(root/'index.html').read_text()
assert home.count('role="tabpanel"')==7
assert home.count('role="tab"')==7
assert '@@' not in home
assert 'api.github.com/users/' not in (root/'assets/dashboard.js').read_text()
print('PASS: dashboard panels and legacy links')
