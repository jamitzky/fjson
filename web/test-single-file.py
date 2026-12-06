"""Static contract for the generated Studio HTML and public site."""
from html.parser import HTMLParser
from pathlib import Path
import re
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
source = (ROOT / 'web/fjson-studio.html').read_bytes()
assert source == (DIST / 'web/fjson-studio.html').read_bytes()
assert source == (DIST / 'web/index.html').read_bytes()

class OfflineHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = 0
        self.styles = 0
        self.in_style = False
        self.css = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        assert tag not in ('base', 'iframe', 'object', 'embed'), tag
        if tag == 'script':
            self.scripts += 1
            assert not a.get('src') and a.get('type') != 'module'
        if tag == 'style':
            self.styles += 1
            self.in_style = True
        if tag in ('link','img','image','use','audio','video','source','track','script'):
            for key in ('href','xlink:href','src','srcset','poster'):
                assert not a.get(key) or a[key].startswith(('data:','#')), (tag,key,a[key])
    def handle_endtag(self, tag):
        if tag == 'style':
            self.in_style = False
    def handle_data(self, data):
        if self.in_style:
            self.css.append(data)

parser = OfflineHTML()
parser.feed(source.decode('utf-8'))
assert parser.scripts == 1 and parser.styles == 1
css = '\n'.join(parser.css)
assert not re.search(r'@import\b', css, re.I)
for match in re.finditer(r'url\(\s*["\']?([^)"\']+)', css, re.I):
    assert match.group(1).startswith(('data:','#')), match.group(1)

class SiteLinks(HTMLParser):
    def handle_starttag(self, tag, attrs):
        if tag != 'a':
            return
        href = dict(attrs).get('href', '')
        if href and '://' not in href and not href.startswith('#'):
            path = DIST / href
            if path.is_dir():
                path /= 'index.html'
            assert path.is_file(), href

SiteLinks().feed((DIST / 'index.html').read_text(encoding='utf-8'))
with ZipFile(DIST / 'source.zip') as archive:
    assert 'fjson/web/build-standalone.mjs' in archive.namelist()
    assert 'fjson/LICENSE' in archive.namelist()
assert (DIST / 'LICENSE.txt').read_bytes() == (ROOT / 'LICENSE').read_bytes()
print(f'Single-file contract OK: {len(source)} bytes, aliases and source archive verified')
