# Growavro Phase 3G Production Excellence Report

Date: 2026-07-21

Final decision: `PHASE 3G CODE VERIFIED - DEPLOYED PRODUCTION MEASUREMENT REMAINS`

Phase 3G code-side production excellence work is implemented and locally verified against a
production-like build. A deployed production URL was not available, so real Lighthouse scorecards,
field Core Web Vitals, and live-provider checks are not claimed here.

## Changes Completed

- Added client-only Vite/Rolldown manual chunks for React, TanStack, Radix, charts, motion, and form
  dependencies while leaving Nitro/server output alone.
- Kept admin dashboard and Phase 2D analytics charts lazy-loaded, with Recharts isolated in
  `vendor-charts`.
- Added `npm run bundle:audit` with budgets for main, routes, Phase 2D, largest JS, CSS, public
  source maps, and chart isolation.
- Added `npm run performance:audit` for a local Chromium timing/console/network baseline.
- Added reusable public/private cache header helpers and applied public page/API, sitemap, and
  private no-store headers.
- Added image dimensions/loading/decoding/fetch-priority improvements for logos, blog/media/rich
  content, and trusted brand logos.
- Added Phase 3G MongoDB indexes for lead follow-up, contact status/date, quote status/date, and
  media category/date access patterns.
- Expanded the DB index audit to cover the Phase 3G index checklist.
- Cleared TanStack Query caches on login/logout and set conservative query defaults.
- Fixed mobile public overflow from long category labels and constrained CTA background decoration.
- Hardened E2E auth/navigation helpers around logout and local preview rehydration timing.

## Bundle Results

Latest `npm run bundle:audit`:

- Total JS assets: 221
- Total CSS: 121.25 kB
- Main chunk: `index-ml-NZHvX.js` 330.31 kB, gzip 98.05 kB
- Routes chunk: `routes-Cb8LS0xc.js` 23.02 kB, gzip 6.66 kB
- Chart chunk: `vendor-charts-B6qnIEeP.js` 404.06 kB, gzip 104.39 kB
- Public source maps: none
- Main chunk Recharts check: clean

## Performance Baseline

`npm run performance:audit -- --base-url=http://127.0.0.1:4173 --out=docs/phase3g-performance-baseline.md`
completed against a local production-like build.

- Routes measured: `/`, `/services`, `/services/website-development`, `/projects`, `/blog`,
  `/about`, `/industries`, `/solutions`, `/contact`, `/get-quote`, legal pages, `/login`,
  `/signup`, `/admin/login`, `/client/login`.
- All measured routes returned 200.
- Captured console/page/network issues: 0.
- INP and Lighthouse scores are not claimed because this script is not an interaction benchmark or
  Lighthouse runner.

## Verification Results

| Area                         | Result                                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| TypeScript                   | Passed                                                                                                            |
| Lint                         | Passed with 8 existing Fast Refresh warnings                                                                      |
| Unit/security header tests   | Passed                                                                                                            |
| Production build             | Passed                                                                                                            |
| JSX runtime check            | Passed                                                                                                            |
| Bundle audit                 | Passed                                                                                                            |
| Performance audit            | Passed for local anonymous public/login route set                                                                 |
| Plain preview smoke          | Passed; homepage 200, capabilities 200                                                                            |
| CSP smoke                    | Passed; nonce matched public/login/404 scripts                                                                    |
| Secret exposure scan         | Passed; `SECRET_EXPOSURE_CLEAN`                                                                                   |
| MongoDB ping                 | Passed against local `growavro_e2e`                                                                               |
| MongoDB index audit          | Passed                                                                                                            |
| Public responsive regression | Passed after long-label overflow fix                                                                              |
| Phase 3D targeted reruns     | Passed for role navigation and mobile client dashboard                                                            |
| Full E2E                     | Latest broad run: 89 passed, 2 skipped, 1 Windows worker-process exit; exact failed test passed on targeted rerun |

## Verification Commands

Passed:

```bash
npm install
npm run typecheck
npm run lint
npm run test
npm run build
npm run build:check-jsx-runtime
npm run bundle:audit
npm run performance:audit -- --base-url=http://127.0.0.1:4173 --out=docs/phase3g-performance-baseline.md
npm run preview:plain-smoke
npm run csp:smoke
npm run db:ping
npm run db:audit:indexes
npm run security:scan-secrets
npx playwright test tests/e2e/phase3d.spec.ts -g "role-aware public navigation" --reporter=line
npx playwright test tests/e2e/phase3d.spec.ts --project=chromium-mobile -g "client dashboard supports linked metrics" --reporter=line
```

Broad E2E note:

```bash
npx playwright test --reporter=line
```

Final broad run result: 89 passed, 2 skipped, 1 failed due `worker process exited unexpectedly
(code=3221226505)` in the mobile Phase 3D client dashboard case. The same case passed immediately
on targeted rerun, so this is recorded as a local Windows Playwright worker/runtime instability
rather than an app assertion failure.

## Known Limitations

- No deployed production URL was available for Lighthouse scorecards or production Core Web Vitals.
- No field INP/LCP/CLS data was available.
- SMTP/OAuth/Razorpay/Cloudinary live-provider behavior was not exercised against production
  providers.
- Production database indexes still need deliberate review/application in the production cluster.
- The 8 retained Fast Refresh warnings are pre-existing shadcn/auth hook export warnings and should
  be handled in a separate low-risk cleanup.
