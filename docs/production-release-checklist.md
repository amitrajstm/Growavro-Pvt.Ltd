# Growavro Production Release Checklist

Use this checklist before promoting a Growavro deployment to production. Do not include secrets in
this document, tickets, logs, or screenshots.

## Source And Deployment Target

- Confirm the exact Git commit SHA to deploy.
- Confirm the connected deployment repository is the intended Growavro repository.
- Confirm the branch is the approved release branch.
- Confirm the Lovable-connected branch history has not been rewritten.
- Confirm no unrelated local changes are included in the release.
- Confirm `.env` files remain untracked.

## Environment Variables

- `NODE_ENV` is exactly `production` in production, with no custom value.
- `APP_URL` is the canonical HTTPS production domain.
- `MONGODB_URI` points to the production MongoDB cluster.
- `MONGODB_DB_NAME` is the intended production database.
- Session/cookie secrets are production values and not reused from development.
- SMTP host, port, user, password, from name, and from email are set.
- Google OAuth client ID, secret, and callback URL are set if Google login is enabled.
- LinkedIn OAuth settings are either fully configured or intentionally disabled.
- Razorpay key ID, key secret, webhook secret, and mode are either fully configured or intentionally disabled.
- Cloudinary/media storage configuration is set for the selected production provider.
- Cron/deployment job secret is set.
- No secret uses the `VITE_` prefix.

## Database

- MongoDB production cluster is reachable from the deployment runtime.
- `npm run db:ping` succeeds from the production-equivalent environment.
- `npm run db:audit:indexes` succeeds after reviewed production index creation.
- Backups or snapshots are enabled.
- Restore into a non-production cluster has been tested.
- No destructive migration is pending without a reviewed rollback plan.

## Security

- CSP nonce works on public, auth, admin, and client pages.
- `script-src` does not require `unsafe-inline`.
- HTTPS and secure cookies are active on the production domain.
- HSTS is enabled only if the domain is ready for strict HTTPS.
- CSRF protection is active for mutating requests.
- Rate limits are active for auth, contact, quote, newsletter, media, support, payment, and deletion flows.
- Server-side RBAC is verified for admin, employee, and client roles.
- Employee permissions are verified for allowed and forbidden modules.
- Client ownership filtering is verified against direct ID access.
- OAuth state and redirect validation are verified.
- Razorpay webhook signature verification is verified if payments are enabled.
- `npm run security:scan-secrets` passes.

## Public Site

- Production domain resolves to the deployment.
- Homepage, services, projects, blog, about, contact, and get-quote pages return valid status codes.
- Logo uses `/Growavro-Logo.png`.
- Public pages have unique metadata and canonical URLs.
- Open Graph and Twitter metadata are valid.
- Structured data parses as valid JSON-LD.
- Sitemap uses the production domain and only includes indexable public URLs.
- Robots points to the production sitemap and does not block production globally.
- Public cache headers are present where intended.
- Contact, quote, and newsletter forms remain uncached and functional.

## Auth And Portals

- Public login and signup pages load.
- Admin login works for a dedicated production admin.
- Employee login works for a dedicated test employee.
- Client login works for a dedicated test client.
- Logout clears protected state and returns to the public site.
- Admin dashboard and one read-only list page load.
- Employee allowed and forbidden modules behave correctly.
- Client dashboard, projects, and invoices load only owned data.
- Provider buttons match configured provider capabilities.

## Integrations

- SMTP sends and receives OTP/password reset test messages.
- Google OAuth login works if enabled.
- LinkedIn login shows disabled state or works if enabled.
- Cloudinary/media upload, thumbnail display, and delete behavior are verified.
- Razorpay test order, callback verification, and webhook processing are verified if enabled.
- Disabled providers do not expose secrets and do not load unnecessary SDKs.

## Verification Commands

Run in a production-like environment before final approval:

```bash
npm install
npm run typecheck
npm run lint
npm run test
npm run build
npm run build:check-jsx-runtime
npm run bundle:audit
npm run performance:audit -- --base-url=<production-like-url> --out=docs/phase3g-performance-baseline.md
npm run preview:plain-smoke
npm run csp:smoke
npm run db:ping
npm run db:audit:indexes
npm run security:scan-secrets
npm run test:e2e
npm run test:e2e:phase3d -- --reporter=line
npm run test:e2e:full -- --reporter=line
```

Run Lighthouse or equivalent against at least:

- `/`
- `/services`
- A published blog article
- `/contact`

Record performance, accessibility, best practices, SEO, main issues, device profile, date, and base
URL. Do not claim scores that were not measured.

## Final Approval

- Monitoring/log access is confirmed.
- Error reference IDs and request correlation IDs are visible in logs.
- No logs expose passwords, OTPs, session tokens, OAuth tokens, provider secrets, MongoDB URI, SMTP
  password, payment signatures, or unnecessary personal form contents.
- Rollback target is known.
- Rollback runbook has been reviewed.
- Stakeholders approve the release window.
