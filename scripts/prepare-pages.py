"""Prepare the static site for its assigned GitHub Pages URL."""

import base64
import hashlib
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

site = Path("site")
base_url = sys.argv[1].rstrip("/")
url = urlsplit(base_url)
if url.scheme != "https" or not url.netloc or url.query or url.fragment:
    raise SystemExit("Expected an HTTPS deployment URL")

production = "https://rasa-center.ru"
assets = re.compile(r'((?:src|href)=")((?:\.\./|/)?[\w.-]+\.(?:js|css))"')
schema = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.DOTALL)

for page in site.rglob("*.html"):
    html = page.read_text(encoding="utf-8").replace(production, base_url)
    def version_asset(match):
        prefix, link = match.groups()
        if link.startswith("/"):
            local_path = site / link[1:]
        else:
            local_path = page.parent / link
        version = hashlib.sha256(local_path.read_bytes()).hexdigest()[:12]
        return f'{prefix}{link}?v={version}"'

    html = assets.sub(version_asset, html)
    if page.name == "404.html" and url.path:
        html = html.replace('href="/', f'href="{url.path}/')
    structured_data = schema.search(html)
    if structured_data:
        digest = hashlib.sha256(structured_data.group(1).encode()).digest()
        hash_value = base64.b64encode(digest).decode()
        html = re.sub(r"sha256-[A-Za-z0-9+/=]+", f"sha256-{hash_value}", html, count=1)
    page.write_text(html, encoding="utf-8")

for filename in ("sitemap.xml", "robots.txt"):
    path = site / filename
    path.write_text(path.read_text(encoding="utf-8").replace(production, base_url), encoding="utf-8")
