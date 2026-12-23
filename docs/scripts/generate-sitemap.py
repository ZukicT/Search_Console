#!/usr/bin/env python3
"""Generate sitemap.xml from indexable HTML pages.

Follows Google Search Central sitemap guidance:
- Absolute canonical URLs only (parsed from each page)
- UTF-8 XML urlset
- lastmod from the last commit that changed the page, or now if it has uncommitted changes
- Fails when locales/en.json would replace a page title or description with a different one
- Exclude noindex pages (for example 404)
- Omit changefreq and priority (Google ignores them)
"""

from __future__ import annotations

import html
import json
import re
import subprocess
from datetime import UTC, datetime
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1]
SITEMAP = DOCS / "sitemap.xml"
SITE_ORIGIN = "https://www.search-console.org"
EXCLUDE_FILES = {"404.html"}

HOMEPAGE_IMAGES = [
    {
        "loc": f"{SITE_ORIGIN}/img/overview.webp",
        "title": "Search Console iOS app overview dashboard on iPhone",
        "caption": "Overview dashboard with site visits and performance summary",
    },
    {
        "loc": f"{SITE_ORIGIN}/app-icon-512.jpg",
        "title": "Search Console for iOS app icon",
        "caption": "App icon for the independent Search Console iOS app",
    },
]


def parse_canonical(page_html: str) -> str | None:
    match = re.search(
        r'<link\s+rel="canonical"\s+href="([^"]+)"',
        page_html,
        re.I,
    )
    return match.group(1) if match else None


def is_noindex(page_html: str) -> bool:
    return bool(re.search(r'<meta\s+name="robots"\s+content="[^"]*noindex', page_html, re.I))


def lastmod_for(path: Path) -> str:
    def git(*args: str) -> str:
        return subprocess.run(["git", *args, "--", str(path)], cwd=DOCS, capture_output=True, text=True, check=True).stdout.strip()

    committed = git("log", "-1", "--format=%ct")
    stamp = datetime.now(tz=UTC) if git("status", "--porcelain") or not committed else datetime.fromtimestamp(int(committed), tz=UTC)
    return stamp.strftime("%Y-%m-%dT%H:%M:%SZ")


def check_metadata(page_html: str, path: Path) -> None:
    """i18n.js rewrites the title and description after load, so both sources must agree."""
    english = json.loads((DOCS / "locales/en.json").read_text(encoding="utf-8"))
    for kind, pattern in (
        ("title", r"<title>(.*?)</title>"),
        ("description", r'<meta\s+name="description"\s+content="(.*?)"'),
    ):
        key = re.search(rf'data-i18n-{kind}-key="([^"]+)"', page_html)
        if not key:
            continue
        value = english
        for part in key.group(1).split("."):
            value = value[part]
        shown = html.unescape(re.search(pattern, page_html, re.S).group(1))
        if value != shown:
            raise ValueError(f"{path.relative_to(DOCS)}: {kind} differs from {key.group(1)} in locales/en.json. Make them equal.")


def discover_entries() -> list[tuple[str, str, Path]]:
    entries: list[tuple[str, str, Path]] = []

    for html_path in sorted(DOCS.rglob("*.html")):
        if html_path.name in EXCLUDE_FILES:
            continue
        if "node_modules" in html_path.parts:
            continue
        if "partials" in html_path.parts:
            continue
        if "marketing" in html_path.parts:
            continue

        page_html = html_path.read_text(encoding="utf-8")
        if is_noindex(page_html):
            continue

        canonical = parse_canonical(page_html)
        if not canonical:
            raise ValueError(f"Missing canonical in {html_path.relative_to(DOCS)}")

        if not canonical.startswith(SITE_ORIGIN):
            raise ValueError(f"Non-site canonical in {html_path}: {canonical}")

        check_metadata(page_html, html_path)
        entries.append((canonical, lastmod_for(html_path), html_path))

    entries.sort(key=lambda item: (item[0] != f"{SITE_ORIGIN}/", item[0]))
    return entries


def render_url_block(loc: str, lastmod: str, path: Path) -> str:
    lines = [
        "  <url>",
        f"    <loc>{html.escape(loc)}</loc>",
        f"    <lastmod>{lastmod}</lastmod>",
    ]

    if path == DOCS / "index.html":
        for image in HOMEPAGE_IMAGES:
            lines.extend(
                [
                    "    <image:image>",
                    f"      <image:loc>{html.escape(image['loc'])}</image:loc>",
                    f"      <image:title>{html.escape(image['title'])}</image:title>",
                    f"      <image:caption>{html.escape(image['caption'])}</image:caption>",
                    "    </image:image>",
                ]
            )

        lines.extend(
            [
                "    <video:video>",
                f"      <video:thumbnail_loc>{SITE_ORIGIN}/img/film-poster.jpg</video:thumbnail_loc>",
                "      <video:title>Search Console for iPhone, with Blink</video:title>",
                "      <video:description>A 32-second look at the app: clicks and rankings, website comparisons, PDF reports, alerts and widgets.</video:description>",
                f"      <video:content_loc>{SITE_ORIGIN}/img/blink-film.mp4</video:content_loc>",
                "      <video:duration>32</video:duration>",
                "    </video:video>",
            ]
        )

    lines.append("  </url>")
    return "\n".join(lines)


def build_sitemap(entries: list[tuple[str, str, Path]]) -> str:
    header = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
"""
    body = "\n\n".join(render_url_block(loc, lastmod, path) for loc, lastmod, path in entries)
    return f"{header}\n{body}\n\n</urlset>\n"


def main() -> None:
    entries = discover_entries()
    SITEMAP.write_text(build_sitemap(entries), encoding="utf-8")
    print(f"wrote {SITEMAP.name} ({len(entries)} urls)")


if __name__ == "__main__":
    main()
