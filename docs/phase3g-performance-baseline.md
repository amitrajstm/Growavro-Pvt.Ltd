# Growavro Phase 3G Performance Baseline

Generated: 2026-07-21T19:59:46.068Z
Base URL: http://127.0.0.1:4173
Environment: local production-like Vite preview unless noted otherwise.
Device profile: Playwright Chromium default desktop viewport.

INP is not reported because this audit does not perform representative user interactions.
Lighthouse scores are intentionally not fabricated here; run Lighthouse separately for scorecards.

| Route                         | Status |  TTFB |    HTML response | JS transfer | CSS transfer | Requests |    FCP |     LCP |   CLS | Console/Page/Network issues |
| ----------------------------- | -----: | ----: | ---------------: | ----------: | -----------: | -------: | -----: | ------: | ----: | --------------------------- |
| /                             |    200 | 65 ms | 71 ms / 122.0 kB |   1338.0 kB |    2312.2 kB |       38 | 848 ms | 2176 ms | 0.017 | 0                           |
| /services                     |    200 | 25 ms |  27 ms / 72.5 kB |   1298.4 kB |    2383.5 kB |       34 | 252 ms |  252 ms | 0.017 | 0                           |
| /services/website-development |    200 | 23 ms |  27 ms / 49.3 kB |   1315.7 kB |    2383.5 kB |       41 | 172 ms |  172 ms | 0.017 | 0                           |
| /projects                     |    200 | 21 ms |  24 ms / 29.4 kB |   1301.1 kB |    2383.5 kB |       35 | 156 ms |  156 ms | 0.017 | 0                           |
| /blog                         |    200 | 32 ms |  34 ms / 29.9 kB |   1301.4 kB |    2383.5 kB |       35 | 148 ms |  148 ms | 0.017 | 0                           |
| /about                        |    200 | 17 ms |  19 ms / 33.3 kB |   1299.4 kB |    2383.5 kB |       31 | 116 ms |  116 ms | 0.017 | 0                           |
| /industries                   |    200 | 34 ms |  37 ms / 59.6 kB |   1297.1 kB |    2383.5 kB |       31 | 160 ms |  160 ms | 0.017 | 0                           |
| /solutions                    |    200 | 19 ms |  21 ms / 38.2 kB |   1296.7 kB |    2383.5 kB |       32 | 120 ms |  120 ms | 0.017 | 0                           |
| /contact                      |    200 | 26 ms |  28 ms / 43.1 kB |   1308.0 kB |    2383.5 kB |       35 | 152 ms |  152 ms | 0.017 | 0                           |
| /get-quote                    |    200 | 15 ms |  18 ms / 36.3 kB |   1303.2 kB |    2383.5 kB |       34 | 124 ms |  124 ms | 0.017 | 0                           |
| /privacy-policy               |    200 | 15 ms |  18 ms / 25.0 kB |   1296.7 kB |    2383.5 kB |       30 | 112 ms |  112 ms | 0.017 | 0                           |
| /terms-and-conditions         |    200 | 15 ms |  17 ms / 24.8 kB |   1295.8 kB |    2383.5 kB |       30 | 116 ms |  116 ms | 0.017 | 0                           |
| /cookie-policy                |    200 | 18 ms |  21 ms / 24.1 kB |   1295.3 kB |    2383.5 kB |       30 | 116 ms |  116 ms | 0.017 | 0                           |
| /login                        |    200 | 18 ms |  20 ms / 29.0 kB |   1293.6 kB |    2383.5 kB |       31 | 112 ms |  112 ms | 0.017 | 0                           |
| /signup                       |    200 | 21 ms |  23 ms / 31.2 kB |   1293.6 kB |    2383.5 kB |       31 | 128 ms |  128 ms | 0.017 | 0                           |
| /admin/login                  |    200 | 12 ms |  13 ms / 13.9 kB |   1314.8 kB |    2383.5 kB |       40 | 180 ms |  180 ms | 0.000 | 0                           |
| /client/login                 |    200 | 16 ms |  20 ms / 26.4 kB |   1311.6 kB |    2383.5 kB |       39 | 144 ms |  144 ms | 0.017 | 0                           |

## Issues

No console errors, page errors, or failed network requests were captured.
