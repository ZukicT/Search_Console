# Website page standard

How the pages in `docs/` are built. Vercel serves this folder as it is; pushing to `main` publishes it.

## Look

- White, black text, one blue (`#0f62fe`), navy (`#001141`) for reports. Square corners everywhere except phones.
- Headlines in two weights: light first, semibold for the part that matters. No typewriter font, no uppercase labels, no small label above a heading, no boxed cards.
- Reading pages (blog, guides, About) use the serif stack `ui-serif, "New York", Georgia`. Everything else uses the system font.
- Real screenshots only, from the current app, with sample data. No sounds, no autoplaying film.

## Stylesheets

| File | Used by |
| --- | --- |
| `css/style.css` | Every page: tokens, header, footer, buttons |
| `css/home.css` | `index.html` |
| `css/style-pages.css`, then `css/pages.css` | Every other page; `pages.css` holds the current look |
| `css/news.css` | `blog.html` and `blog/*.html` |

CSS and JavaScript are cached for a year. After changing one, raise its version in `scripts/sync-site-chrome.py` (or `NEWS_CSS_VERSION` in `scripts/build-blog.py`) and run the script.

## Home page order

Hero with download button, three reasons it is safe to connect, five steps on Google's site against one in the app, all sites, report, alerts, Blink, widgets, free against Pro, questions. Claims must match the app: the free view shows the last 7 days for each site and one ad.

## Blog

Edit `scripts/blog-articles.txt`, then run `python3 scripts/build-blog.py`. Never edit the generated pages.

- Every number links to a source that was opened and checked. Invented examples say so.
- Articles are 1,400 words or more, open on a scene, and end with something to do.
- Photographs come from the Library of Congress FSA/OWI collection, with "No known restrictions" on the record. The caption is true to the record, and the credit links to it. Store `img/news/<name>.webp` (1600 px) and `<name>-800.webp`.
- `title` is what people type into Google (60 characters at most), `desc` is the text under it (160 at most), and `h1` may be the hook.
- Articles are in English only.

## Scripts (run from `docs/`)

| Command | Does |
| --- | --- |
| `python3 scripts/build-blog.py` | Builds the blog |
| `python3 scripts/sync-site-chrome.py` | Header, footer, notice, stylesheet and script versions on every page |
| `python3 scripts/sync-seo-head.py` | Sharing picture and meta tags |
| `python3 scripts/generate-sitemap.py` | `sitemap.xml` |
| `node scripts/generate-faq-schema.mjs` | FAQ structured data |
| `node scripts/locale-sync-keys.mjs --check` | Missing translations, 9 languages |

## Privacy

`privacy.html` and `terms.html` are the only copies; the app links to them. Change them in the same commit as any change to what the app or site sends, and to whom. Google Analytics, Vercel's visit counter and Vercel Speed Insights load only when `window.SitePrivacy.allowed` is true.

## Security

`vercel.json` holds the security headers. Inline scripts run only if their hash is listed there; `sync-site-chrome.py` writes the hashes, so run it after changing an inline script. `scripts/preview.py` sends the same headers at http://localhost:3456. Both forms go through `api/_guard.js` (own origins only, rate limit, size limit). `.vercelignore` keeps tools and notes off the public site. GitHub Pages only redirects here.
