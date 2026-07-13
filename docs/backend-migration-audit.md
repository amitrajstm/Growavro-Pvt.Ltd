# Growavro Backend Migration Audit

Last reviewed: July 13, 2026

## Existing Architecture

- Framework: TanStack Start with file routes under `src/routes`.
- Routing: generated TanStack Router route tree in `src/routeTree.gen.ts`.
- Rendering/runtime: Vite build through the current TanStack Start server entry wrapper in `src/server.ts`.
- State/data: React Query is provided in router context. Admin services, projects, and deliveries now use API-backed repository wrappers with an in-memory client cache.
- UI: public site and admin dashboard are React/Tailwind/shadcn/ui components. The approved UI should be preserved.
- SEO: `src/lib/seo.ts`, route `head` metadata, JSON-LD helpers, `/sitemap.xml`, and `public/robots.txt`.
- Tests: Playwright E2E suites under `tests/e2e`.

## Mock And Local-Only Surfaces Reviewed

- The old browser-only authentication context and mock users were replaced by server-backed auth and HttpOnly session cookies.
- Legacy Playwright helpers still reference the retired `growavro:auth-session:v1` mock session and need a backend-auth rewrite before the E2E suite can pass.
- Admin services, projects, and deliveries now persist through MongoDB-backed API routes; `src/features/admin/repositories.ts` is the browser API/cache wrapper.
- Contact submissions post to `/api/contact` and quote requests post to `/api/quote`.
- Quote requests still retain non-sensitive draft progress in `growavro-quote`; this is an intentional UI draft, not primary business persistence.

## Server Route Surface

- Existing API-like server route pattern is `/sitemap.xml` using `createFileRoute(...).server.handlers`.
- New backend APIs should use TanStack Start server route handlers and server-only modules under `src/server`.

## Origin-Specific Surfaces Found

- `vite.config.ts` previously used an origin-specific wrapper around TanStack Start.
- `package.json`, lockfiles, and Bun configuration previously included origin-specific packages/tooling.
- `src/routes/__root.tsx` previously called an origin-specific client error bridge.
- `AGENTS.md` contains required workspace collaboration guidance; it should not be removed casually because it is an active instruction file.

## Cleanup Constraints

- Do not delete generated route files, public content, SEO utilities, Playwright tests, shared UI components, or admin components only because static analysis does not detect dynamic use.
- Keep localStorage only for safe UI preferences and non-sensitive drafts while migration is in progress.
- Do not trust or migrate old mock sessions into backend sessions.
