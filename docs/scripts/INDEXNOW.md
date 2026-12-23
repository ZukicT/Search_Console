# IndexNow

The root key file proves ownership and is intentionally public. The GitHub workflow runs when a push to `main` changes `docs/sitemap.xml`, so run `python3 docs/scripts/generate-sitemap.py` with every page change. It waits up to 10 minutes until Vercel serves that same sitemap, checks the public key file, then submits the URLs to IndexNow. A missing deployment, invalid sitemap, wrong host, or missing key fails without submitting URLs.

Only sitemap page URLs are submitted; image entries are excluded. HTTP 200 means received; HTTP 202 means key validation is pending. Neither response guarantees indexing. Existing privacy and crawler exclusions remain in effect.

Run `node scripts/indexnow.mjs --dry-run --sitemap public/sitemap.xml` to validate without contacting IndexNow. Run `node scripts/indexnow.mjs --wait` after a deployment to submit manually. For the Search Console website, use `docs/scripts/indexnow.mjs` and `docs/sitemap.xml`. For Nuvio use `sitemap.xml`. VectisERP generates its sitemap during the Next.js build.

Run `node --test scripts/indexnow.test.mjs` (or the `docs/scripts` path) for validation tests. To roll back, revert the IndexNow setup commit and redeploy.
