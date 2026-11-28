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
