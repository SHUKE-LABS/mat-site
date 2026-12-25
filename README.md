# mat-site

Product site for **My AI Team** (`my-ai-team`) — published at
[mat.shukelabs.com](https://mat.shukelabs.com).

Astro + Tailwind static site, deployed to Cloudflare Pages (project `mat-site`)
by GitHub Actions on every push to `main`.

## Develop

```bash
npm ci
npm run dev      # local dev server
npm run check    # astro check
npm test         # unit tests
npm run build    # static build into dist/
```

## Mac Connector download

`/downloads/MAT-Connector.pkg` redirects to the current MAT Cloud Mac Connector.
MAT Cloud links to that address, so keep it working. To publish a version, take
the package and its `.sha256` file from the release run in `SHUKE-LABS/mat-cloud`,
add both to `public/downloads/`, and change the target in `public/_redirects`.
CI installs the package on a clean Mac and checks its digest, signature and
notarization.

## Cloudflare Pages environment

The production Pages environment supplies the checkout configuration:

- `POLAR_ACCESS_TOKEN` — organization token with `checkouts:write` for creating checkouts.
- `PRICE_LAUNCH_DATE` — the UTC launch date in `YYYY-MM-DD` form (for example, `2026-11-12`).

Preview deployments intentionally do not receive these variables. Their `/buy` route shows the
support error page, while the site keeps its build-time price fallback.
