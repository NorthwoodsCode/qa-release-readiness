"""Validate HTML elements without mistaking JavaScript strings for tags."""
from html.parser import HTMLParser
from pathlib import Path


class SiteParser(HTMLParser):
    scripts = 0
    styles = 0
    closed = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script':
            self.scripts += 1
            if attrs:
                raise ValueError("Expected an inline classic script")
        if tag == 'style':
            self.styles += 1
        if tag == 'link':
            if attrs.get('rel') != 'icon' or not attrs.get('href', '').startswith('data:'):
                raise ValueError("Expected an embedded favicon")
        if tag in ('img', 'iframe', 'embed', 'object', 'source') or 'src' in attrs:
            raise ValueError("Unexpected resource element " + tag)

    def handle_endtag(self, tag):
        if tag == 'script':
            self.closed += 1


parser = SiteParser()
parser.feed(Path('docs/index.html').read_text(encoding='utf-8'))
parser.close()
if (parser.scripts, parser.closed, parser.styles) != (1, 1, 1):
    raise ValueError("Expected one complete script and one inline stylesheet")
