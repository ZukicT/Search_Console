#!/usr/bin/env python3
"""Builds the blog front page and every article from scripts/blog-articles.txt.

The text file is the only place to edit an article. Each page keeps its own <head>, header and
footer; this script replaces <main>, the headline data and the stylesheet links.

Run from docs/:  python3 scripts/build-blog.py

Format, one article after another:
  @slug                     then  key: value  lines, then  ---  and the text
  photo: name|alt|caption|photographer|record URL   (img/news/<name>.webp and <name>-800.webp)
  src: Title|URL            numbered sources, cited in the text as [1]
  ## heading   > large quote   * bullet   + step
  !stat value|label         !bars title|note   = label|number|shown|hi
  !table caption            = first row is the head, the others are rows
  !facts                    = value|title|text
  !photo name|alt|caption|photographer|record URL   a second picture inside the text
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1]
SITE = "https://www.search-console.org"
STORE = "https://apps.apple.com/us/app/search-console/id6758431981"
UPDATED = "2026-12-23"
NEWS_CSS_VERSION = "5"
LEAD = "why-query-totals-dont-add-up"
BESIDE = ["improve-search-click-through-rate", "find-pages-losing-traffic"]

# On the home page: the three questions most people arrive with.
HOME_ARTICLES = ("find-pages-losing-traffic", "catch-indexing-issues-early", "improve-search-click-through-rate")

# The front page finder: what the reader sees, and the article that explains it.
FINDER = [
    ("My clicks dropped", "find-pages-losing-traffic"),
    ("People see my page and do not click", "improve-search-click-through-rate"),
    ("My new page is not on Google", "catch-indexing-issues-early"),
    ("My site is marked as slow", "prioritize-core-web-vitals-fixes"),
    ("My position is different when I look", "why-average-position-is-not-your-rank"),
    ("My search terms do not add up", "why-query-totals-dont-add-up"),
    ("Analytics shows another number", "why-search-console-and-analytics-disagree"),
    ("The wrong page gets the clicks", "why-the-canonical-url-gets-the-click"),
    ("I am lost in my DNS settings", "what-a-aaaa-www-and-at-mean"),
]
MONTHS = "January February March April May June July August September October November December".split()


def nice_date(iso: str) -> str:
    year, month, day = iso.split("-")
    return f"{MONTHS[int(month) - 1]} {int(day)}, {year}"


def parse() -> list[dict]:
    articles = []
    for block in re.split(r"^@", (DOCS / "scripts/blog-articles.txt").read_text(), flags=re.M)[1:]:
        head, body = block.split("\n---\n", 1)
        lines = head.split("\n")
        article = {"slug": lines[0].strip(), "src": [], "body": body.strip()}
        for line in lines[1:]:
            key, value = line.split(": ", 1)
            if key == "src":
                article["src"].append(value.split("|"))
            else:
                article[key] = value
        article["words"] = len(re.sub(r"[^\w\s]", " ", body).split())
        articles.append(article)
    return articles


def inline(text: str, sources: list) -> str:
    text = html.escape(text, quote=False)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)

    def cite(match: re.Match) -> str:
        number = int(match.group(1))
        assert 1 <= number <= len(sources), f"no source {number}"
        return f'<sup><a href="#source-{number}" aria-label="Source {number}">{number}</a></sup>'

    return re.sub(r" ?\[(\d+)\]", cite, text)


def heading_id(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def render_body(article: dict) -> tuple[str, list[str]]:
    src = article["src"]
    out: list[str] = []
    contents: list[str] = []
    text_open = False
    lines = article["body"].split("\n")
    index = 0

    def text(open_it: bool) -> None:
        nonlocal text_open
        if open_it and not text_open:
            out.append('<div class="nw-text">')
        elif not open_it and text_open:
            out.append("</div>")
        text_open = open_it

    def rows() -> list[list[str]]:
        nonlocal index
        found = []
        while index < len(lines) and lines[index].startswith("= "):
            found.append(lines[index][2:].split("|"))
            index += 1
        return found

    while index < len(lines):
        line = lines[index]
        index += 1
        if not line.strip():
            continue
        if line.startswith("## "):
            text(True)
            contents.append(line[3:])
            out.append(f'<h2 id="{heading_id(line[3:])}">{inline(line[3:], src)}</h2>')
        elif line.startswith("> "):
            text(True)
            out.append(f'<p class="nw-pull">{inline(line[2:], src)}</p>')
        elif line[:2] in ("* ", "+ "):
            text(True)
            mark = line[:2]
            items = [line[2:]]
            while index < len(lines) and lines[index].startswith(mark):
                items.append(lines[index][2:])
                index += 1
            tag = "ul" if mark == "* " else "ol"
            out.append(f"<{tag}>" + "".join(f"<li>{inline(item, src)}</li>" for item in items) + f"</{tag}>")
        elif line.startswith("!stat "):
            text(False)
            value, label = line[6:].split("|")
            out.append(f'<aside class="nw-stat"><strong>{html.escape(value)}</strong><span>{inline(label, src)}</span></aside>')
        elif line.startswith("!bars "):
            text(False)
            title, note = line[6:].split("|")
            data = rows()
            top = max(float(row[1]) for row in data)
            bars = "".join(
                f'<li{" class=nw-hi" if len(row) > 3 else ""}><span>{html.escape(row[0])}</span>'
                f'<i style="--w:{float(row[1]) / top * 100:.1f}%"></i><b>{html.escape(row[2])}</b></li>'
                for row in data
            )
            out.append(f'<figure class="nw-figure"><figcaption>{html.escape(title)}</figcaption>'
                       f'<ul class="nw-bars">{bars}</ul><p>{html.escape(note)}</p></figure>')
        elif line.startswith("!table "):
            text(False)
            data = rows()
            head = "".join(f'<th scope="col">{html.escape(cell)}</th>' for cell in data[0])
            body = "".join(
                "<tr>" + "".join(
                    f'<th scope="row">{inline(cell, src)}</th>' if i == 0
                    else f'<td data-label="{html.escape(data[0][i])}">{inline(cell, src)}</td>'
                    for i, cell in enumerate(row)
                ) + "</tr>" for row in data[1:]
            )
            out.append(f'<figure class="nw-figure"><figcaption>{inline(line[7:], src)}</figcaption>'
                       f'<table class="nw-table" data-columns="{len(data[0])}"><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></figure>')
        elif line.startswith("!photo "):
            text(False)
            second = {"photo": line[7:]}
            out.append(f'<figure class="nw-inset">{picture(second, "../", "(min-width: 1080px) 660px, 100vw", alt=True)}'
                       f'<figcaption>{html.escape(line[7:].split("|")[2], quote=False)} <small>Photo: {credit(second)}</small></figcaption></figure>')
        elif line.startswith("!facts"):
            text(False)
            data = rows()
            facts = "".join(f"<li><strong>{html.escape(v)}</strong><h3>{html.escape(t)}</h3><p>{inline(b, src)}</p></li>" for v, t, b in data)
            out.append(f'<ul class="nw-facts" data-count="{len(data)}">{facts}</ul>')
        else:
            text(True)
            out.append(f"<p>{inline(line, src)}</p>")
    text(False)
    return "\n          ".join(out), contents


def credit(article: dict) -> str:
    """The photographer and the archive, linked to the record that states the rights."""
    _, _, _, by, url = article["photo"].split("|")
    who = f"{html.escape(by)} / Library of Congress" if by else "Library of Congress"
    return f'<a href="{url}" target="_blank" rel="noopener">{who}</a>'


def picture(article: dict, root: str, sizes: str, *, eager: bool = False, alt: bool = False) -> str:
    name, words, *_ = article["photo"].split("|")
    base = f"{root}img/news/{name}"
    load = 'fetchpriority="high"' if eager else 'loading="lazy" decoding="async"'
    return (f'<img src="{base}-800.webp" srcset="{base}-800.webp 800w, {base}.webp 1600w" sizes="{sizes}" '
            f'width="1600" height="1066" alt="{html.escape(words) if alt else ""}" {load}>')


def teaser(article: dict, look: str, prefix: str, heading: str = "h3") -> str:
    href = f"{prefix}{article['slug']}.html"
    root = "" if prefix else "../"
    value, label = article["tile"].split("|")
    number = f'<p class="nw-teaser__number"><strong>{html.escape(value)}</strong><span>{html.escape(label, quote=False)}</span></p>' if look == "lead" else ""
    sizes = "(min-width: 1000px) 860px, 100vw" if look == "lead" else "(min-width: 1000px) 420px, (min-width: 640px) 50vw, 100vw"
    return (f'<article class="nw-teaser" data-look="{look}"><a class="nw-photo" href="{href}" tabindex="-1" aria-hidden="true">'
            f'{picture(article, root, sizes, eager=look == "lead")}</a>'
            f'<div><p class="nw-kicker">{article["cat"]}</p><{heading}><a href="{href}">{html.escape(article["h1"], quote=False)}</a></{heading}>'
            f'<p class="nw-teaser__text">{html.escape(article["stand"], quote=False)}</p>'
            f'<p class="nw-meta">{minutes(article)} min read</p>{number}</div></article>')


def minutes(article: dict) -> int:
    return max(2, round(article["words"] / 220))


def article_main(article: dict, by_slug: dict) -> str:
    body, contents = render_body(article)
    value, label = article["tile"].split("|")
    toc = "".join(f'<li><a href="#{heading_id(c)}">{html.escape(c, quote=False)}</a></li>' for c in contents)
    sources = "".join(f'<li id="source-{i}"><a href="{url}" target="_blank" rel="noopener">{html.escape(title, quote=False)}</a></li>'
                      for i, (title, url) in enumerate(article["src"], 1))
    related = "".join(teaser(by_slug[slug], "card", "") for slug in article["rel"].split(","))
    return f'''<main id="main" class="nw">
    <article class="nw-story">
      <header class="nw-head">
        <p class="nw-crumb"><a href="../blog.html">Blog</a> <span aria-hidden="true">/</span> {article["cat"]}</p>
        <h1>{html.escape(article["h1"], quote=False)}</h1>
        <p class="nw-stand">{html.escape(article["stand"], quote=False)}</p>
        <p class="nw-byline"><span>By <a href="../about.html">Tarik Zukic</a></span> <time datetime="{UPDATED}">Updated {nice_date(UPDATED)}</time> <span>{minutes(article)} min read</span></p>
      </header>
      <div class="nw-lead">
        <figure>{picture(article, "../", "(min-width: 1000px) 900px, 100vw", eager=True, alt=True)}<figcaption>{html.escape(article["photo"].split("|")[2], quote=False)} <small>Photo: {credit(article)}</small></figcaption></figure>
        <p class="nw-number"><strong>{html.escape(value)}</strong><span>{html.escape(label, quote=False)}</span></p>
      </div>
      <div class="nw-body">
        <nav class="nw-toc" aria-label="In this article"><p>In this article</p><ol>{toc}</ol></nav>
        <aside class="nw-short" aria-label="The short answer"><h2>The short answer</h2><p>{inline(article["short"], article["src"])}</p><a class="nw-try" href="{STORE}" target="_blank" rel="noopener" data-cta="article-short">Check your own site on iPhone <span aria-hidden="true">&rarr;</span></a></aside>
        <div class="nw-column">
          {body}
          <aside class="nw-app">
            <p>{html.escape(article["app"], quote=False)}</p>
            <a class="nw-cta" href="{STORE}" target="_blank" rel="noopener" data-cta="article-end"><span>Get Search Console for iPhone</span><span aria-hidden="true">&rarr;</span></a>
            <small>An independent app, not made by Google.</small>
          </aside>
          <section class="nw-sources" aria-label="Sources"><h2>Sources</h2><ol>{sources}</ol></section>
        </div>
      </div>
      <section class="nw-related"><h2>Read next</h2><div class="nw-grid">{related}</div></section>
    </article>
  </main>'''


def front_main(articles: list[dict], by_slug: dict) -> str:
    lead = by_slug[LEAD]
    beside = [by_slug[slug] for slug in BESIDE]
    rest = [a for a in articles if a not in (lead, *beside)]
    finder = "".join(f'<li><a href="blog/{slug}.html"><span>{html.escape(words)}</span><span aria-hidden="true">&rarr;</span></a></li>' for words, slug in FINDER)
    photographers = sorted({a["photo"].split("|")[3] for a in articles} - {""}, key=lambda name: name.split()[-1])
    return f'''<main id="main" class="nw">
    <div class="nw-front">
      <header class="nw-plate"><h1>Blog</h1><p>Why your search numbers do what they do. Told with real studies, in plain words.</p></header>
      <div class="nw-top">{teaser(lead, "lead", "blog/", "h2")}<div class="nw-beside">{"".join(teaser(a, "side", "blog/", "h2") for a in beside)}</div></div>
      <section class="nw-finder" aria-labelledby="finder-title"><h2 id="finder-title">What brought you here?</h2><ul>{finder}</ul></section>
      <div class="nw-grid">{"".join(teaser(a, "card", "blog/", "h2") for a in rest[:3])}</div>
      <aside class="nw-band">
        <div>
          <h2>That was the theory.<br><strong>See it on your own site.</strong></h2>
          <p>The app opens on what changed since last week, and names the searches behind it. Your last 7 days are free.</p>
          <a class="nw-cta" href="{STORE}" target="_blank" rel="noopener" data-cta="blog-band"><span>Download on the App Store</span><span aria-hidden="true">&rarr;</span></a>
          <small>An independent app, not made by Google.</small>
        </div>
        <div class="nw-band__phone"><img src="img/overview.webp" alt="The app's Overview screen with clicks, a chart and three searches to look at" width="720" height="1565" loading="lazy" decoding="async"></div>
      </aside>
      <div class="nw-grid">{"".join(teaser(a, "card", "blog/", "h2") for a in rest[3:])}</div>
      <p class="nw-credits">Photographs by {", ".join(photographers[:-1])} and {photographers[-1]}, from the <a href="https://www.loc.gov/collections/fsa-owi-black-and-white-negatives/" target="_blank" rel="noopener">Farm Security Administration collection</a> at the Library of Congress. Each article credits its own.</p>
    </div>
  </main>'''


def home_previews(text: str, by_slug: dict) -> str:
    """Three articles on the home page, from the same source as the blog."""
    cards = "".join(teaser(by_slug[slug], "card", "blog/") for slug in HOME_ARTICLES)
    names = [name for name in dict.fromkeys(by_slug[slug]["photo"].split("|")[3] for slug in HOME_ARTICLES) if name]
    cards += f'<p class="hp-credit">Photographs by {", ".join(names[:-1])} and {names[-1]}, Library of Congress.</p>'
    done, count = re.subn(r"(<!-- articles:start -->).*?(<!-- articles:end -->)", lambda m: m[1] + cards + m[2], text, flags=re.S)
    if count != 1:
        raise ValueError("The home page has no place for the articles")
    return done


def replace_main(text: str, main: str) -> str:
    start, end = text.index('<main id="main"'), text.index("</main>") + 7
    return text[:start] + main + text[end:]


def tidy_shell(text: str, prefix: str) -> str:
    link = f'  <link rel="stylesheet" href="{prefix}css/news.css?v={NEWS_CSS_VERSION}">\n'
    text = re.sub(r'  <link rel="stylesheet" href="[^"]*css/(?:blog-visuals|news)\.css[^"]*">\n', "", text)
    text = re.sub(r'(  <link rel="stylesheet" href="[^"]*css/style-pages\.css[^"]*">\n)', lambda m: m.group(1) + link, text, count=1)
    text = re.sub(r'  <script src="[^"]*js/(?:blog-visuals|blog-toc)\.js[^"]*" defer></script>\n', "", text)
    # The articles are English only, so the tab title is not swapped with the language picker.
    return re.sub(r' data-i18n-(?:title|description)-key="[^"]*"', "", text)


def set_head(text: str, article: dict) -> str:
    """The tab title, the search and sharing text, and the article's own sharing picture (og/<photo>.jpg)."""
    title, desc = html.escape(article["title"]), html.escape(article["desc"])
    text = re.sub(r"<title>.*?</title>", lambda _: f"<title>{title}</title>", text, count=1)
    for name in ("og:title", "twitter:title"):
        text = re.sub(rf'(="{name}" content=")[^"]*', lambda m: m.group(1) + title, text)
    for name in ("description", "og:description", "twitter:description"):
        text = re.sub(rf'(="{name}" content=")[^"]*', lambda m: m.group(1) + desc, text)
    text = re.sub(r'"description": "[^"]*"', lambda _: f'"description": {json.dumps(article["desc"], ensure_ascii=False)}'.replace('\\"', "'"), text, count=1)
    photo, alt = article["photo"].split("|")[:2]
    card = f"{SITE}/og/{photo}.jpg"
    text = re.sub(r"https://www\.search-console\.org/og/[\w-]+\.jpg(?:\?v=\d+)?", card, text)
    for name in ("og:image:alt", "twitter:image:alt"):
        text = re.sub(rf'(="{name}" content=")[^"]*', lambda m: m.group(1) + html.escape(alt), text)
    return text


def main() -> None:
    articles = parse()
    by_slug = {article["slug"]: article for article in articles}
    for article in articles:
        path = DOCS / "blog" / f"{article['slug']}.html"
        text = tidy_shell(replace_main(path.read_text(), article_main(article, by_slug)), "../")
        headline = json.dumps(article["h1"], ensure_ascii=False)
        text = re.sub(r'"headline": "[^"]*"', lambda _: f'"headline": {headline}', text)
        text = re.sub(r'("position": 3, "name": |"position": 3,\s*"name": )"[^"]*"', lambda m: m.group(1) + headline, text)
        text = re.sub(r'"dateModified": "[^"]*"', f'"dateModified": "{UPDATED}"', text)
        text = re.sub(r'(property="article:modified_time" content=")[^"]*', rf"\g<1>{UPDATED}", text)
        path.write_text(set_head(text, article))
    path = DOCS / "blog.html"
    text = tidy_shell(replace_main(path.read_text(), front_main(articles, by_slug)), "")
    posts = ",\n      ".join(json.dumps({"@type": "BlogPosting", "headline": a["h1"], "url": f"{SITE}/blog/{a['slug']}.html",
                                         "datePublished": a["pub"], "dateModified": UPDATED}, ensure_ascii=False) for a in articles)
    text = re.sub(r'"blogPost": \[.*?\n    \]', lambda _: f'"blogPost": [\n      {posts}\n    ]', text, count=1, flags=re.S)
    path.write_text(text)
    home = DOCS / "index.html"
    home.write_text(home_previews(home.read_text(), by_slug))
    print(f"Built {len(articles)} articles, {sum(a['words'] for a in articles)} words.")


if __name__ == "__main__":
    main()
