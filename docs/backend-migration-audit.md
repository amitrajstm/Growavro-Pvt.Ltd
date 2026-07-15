# Growavro Backend Migration Audit

Last reviewed: July 14, 2026

## Existing Architecture

- Framework: TanStack Start with file routes under `src/routes`.
- Routing: generated TanStack Router route tree in `src/routeTree.gen.ts`.
- Rendering/runtime: Vite build through the current TanStack Start server entry wrapper in `src/server.ts`.
- State/data: React Query is provided in router context. Admin services, projects, and deliveries now use API-backed repository wrappers with an in-memory client cache.
- UI: public site and admin dashboard are React/Tailwind/shadcn/ui components. The approved UI should be preserved.
- SEO: `src/lib/seo.ts`, route `head` metadata, JSON-LD helpers, `/sitemap.xml`, and `public/robots.txt`.
- Tests: Playwright E2E suites under `tests/e2e`.
- Runtime checks: `npm run db:ping` verifies MongoDB connectivity through the shared connection utility without printing the full URI.

## Mock And Local-Only Surfaces Reviewed

- The old browser-only authentication context and mock users were replaced by server-backed auth and HttpOnly session cookies.
- Playwright admin/auth helpers now log in through the backend when seeded credentials are configured. Legacy `growavro:auth-session:v1` setup is retained only for an explicit regression check that old browser sessions are ignored.
- Backend/admin Playwright coverage requires explicit `E2E_ADMIN_PASSWORD`. The normal `npm run test:e2e` command runs the public regression spec against the built E2E server; `npm run test:e2e:full` fails before browsers if backend credentials or MongoDB connectivity are missing.
- Admin services, projects, and deliveries now persist through MongoDB-backed API routes; `src/features/admin/repositories.ts` is the browser API/cache wrapper.
- Contact submissions post to `/api/contact` and quote requests post to `/api/quote`.
- Quote requests still retain non-sensitive draft progress in `growavro-quote`; this is an intentional UI draft, not primary business persistence.

## Server Route Surface

- Existing API-like server route pattern is `/sitemap.xml` using `createFileRoute(...).server.handlers`.
- New backend APIs should use TanStack Start server route handlers and server-only modules under `src/server`.
- Production request startup validates `MONGODB_URI`, `SESSION_SECRET`, `COOKIE_SECRET`, `CSRF_SECRET`, and `TOKEN_ENCRYPTION_KEY` when `NODE_ENV=production`.

## Runtime Verification Notes

- Current local `.env` MongoDB connectivity was verified with `npm run db:ping` against a sanitized host of `mongodb://127.0.0.1:27017` and database `growavro`.
- A previous Atlas `mongodb+srv://` attempt failed before authentication with Node DNS SRV error `querySrv ECONNREFUSED _mongodb._tcp.cluster0.9t8c2.mongodb.net`.
- Windows DNS resolution for that Atlas SRV record succeeded, so the observed Atlas failure category is a Node/runtime DNS SRV resolver failure in the execution environment, not proven bad credentials, RBAC, TLS, cluster pause, or Atlas IP access-list rejection.
- Required Atlas setup remains: active cluster, correct hostname, URL-encoded password, database user permissions, deployment/test IP access-list entry, TLS, database name, and DNS SRV support for `mongodb+srv://`.
- `db:seed:e2e-admin` is the dedicated test admin provisioning path. It refuses production, uses only `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`, hashes the password, marks the account verified, and only upserts the matching normalized email.

## Origin-Specific Surfaces Found

- `vite.config.ts` previously used an origin-specific wrapper around TanStack Start.
- `package.json`, lockfiles, and Bun configuration previously included origin-specific packages/tooling.
- `src/routes/__root.tsx` previously called an origin-specific client error bridge.
- `AGENTS.md` contains required workspace collaboration guidance; it should not be removed casually because it is an active instruction file.

## Final Cleanup Review

- `vite.config.ts` currently retains TanStack Start, React, Tailwind, tsconfig paths, and Nitro. No Lovable tagger, `componentTagger`, `data-tsd-source`, or debug transform remains.
- `public/favicon.ico` was inspected as a Growavro-styled green/yellow G icon with no Lovable text match. Preserve it unless a separately approved brand asset replaces it.
- Generated Playwright output belongs in ignored paths: `playwright-report/`, `test-results/`, `blob-report/`, and `playwright/.cache/`.

## Cleanup Constraints

- Do not delete generated route files, public content, SEO utilities, Playwright tests, shared UI components, or admin components only because static analysis does not detect dynamic use.
- Keep localStorage only for safe UI preferences and non-sensitive drafts while migration is in progress.
- Do not trust or migrate old mock sessions into backend sessions.
