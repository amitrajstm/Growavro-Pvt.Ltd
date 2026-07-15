# Growavro Phase 3 Production Readiness Runbook

This document records the Phase 3 operational setup expected before Growavro is declared production-ready. It is intentionally credential-free.

## External Configuration Still Required

- MongoDB Atlas production cluster, database user, network access list, TLS connection string, and `MONGODB_DB_NAME=growavro`.
- Real SMTP provider with SPF, DKIM, and DMARC configured for the sending domain.
- Google OAuth production app with exact production origins and callback URL.
- LinkedIn OpenID Connect/OAuth app with exact production redirect URL and approved scopes.
- Production media storage provider. Local disk is not production-safe for serverless deployment.
- Razorpay test or live keys plus a signed webhook pointing to `/api/payments/razorpay/webhook`.
- Deployment scheduler calling `POST /api/jobs/run` with `x-deployment-secret: CRON_SECRET`.
- Primary production domain and canonical `APP_URL`.

## Environment Separation

- Development and E2E must use non-production databases and non-production credentials.
- E2E runs must not target a production `APP_URL` or production MongoDB cluster.
- Production secrets must never be committed and must not use the `VITE_` prefix.
- `.env.example` contains only empty placeholders for secrets.

## MongoDB Atlas Checklist

- Use a dedicated production database.
- Use a least-privilege database user for the app runtime.
- URL-encode the database password in `MONGODB_URI`.
- Confirm TLS and DNS SRV support when using `mongodb+srv://`.
- Avoid broad `0.0.0.0/0` production access unless the platform requires it and compensating controls are documented.
- Verify `npm run db:ping` from the production runtime.
- Verify indexes after deployment by inspecting MongoDB Atlas collection indexes for auth, invoice, payment, notification, support ticket, and content collections.

## Payment Operations

- Razorpay order creation happens server-side from the invoice amount due.
- The frontend success callback only verifies the Razorpay signature and moves the payment to `processing`.
- Invoices are marked paid or partially paid from signed webhook events.
- Webhooks use raw-body HMAC verification and duplicate event handling.
- Do not log Razorpay secrets, webhook signatures, card data, or checkout payloads beyond safe IDs.

## Background Jobs

The deployment platform should call:

```http
POST /api/jobs/run
x-deployment-secret: <CRON_SECRET>
```

Current idempotent jobs:

- Mark overdue invoices.
- Queue invoice due-soon notifications.
- Queue maintenance renewal notifications.

Planned platform-specific jobs before final go-live:

- Scheduled blog publishing.
- Newsletter campaign queue delivery.
- Lead follow-up reminders.
- Expired OTP/session cleanup verification beyond MongoDB TTL indexes.
- Notification email dispatch.
- Orphaned media cleanup.
- Audit retention review.

## Backup And Recovery

- Enable MongoDB Atlas automated backups or snapshots for production.
- Set retention according to business and legal requirements before launch.
- Test restore into a non-production cluster before declaring recovery verified.
- Keep recovery steps for user/auth, invoices/payments, support tickets, and media metadata.
- Media binary recovery depends on the selected storage provider and must be tested separately.

## Data Retention And Privacy

- OTP and session records use TTL indexes.
- Financial records, invoices, payments, and project delivery records should not be hard-deleted through account deletion.
- Account deletion is implemented as a request and admin notification, not immediate destructive deletion.
- Support tickets and audit logs require a retention schedule before legal sign-off.
- Public legal policy copy must be reviewed by qualified counsel.

## Production Verification

Run after credentials and deployment are configured:

```bash
npm install
npm run typecheck
npm run lint
npm run test
npm run build
npm run db:ping
npm run test:e2e
npm run test:e2e:full -- --reporter=line
```

Also verify:

- Real SMTP delivery for OTP, password reset, invoice, payment, delivery, and support notifications.
- Google OAuth and LinkedIn OAuth with real test accounts.
- Razorpay test transaction and signed duplicate webhook handling.
- Production media upload/delete/public URL health.
- No internal notes in client APIs.
- No cross-client access by direct ID tampering.
- Security headers do not block the public site, admin dashboard, client portal, OAuth, media, or Razorpay checkout.
