# Growavro

Growavro is a TanStack Start, React, TypeScript, Tailwind CSS, and shadcn/ui application for the public Growavro website, admin dashboard, and client portal. The app includes a MongoDB/Mongoose server layer for authentication, admin records, client records, project deliveries, invoices, payments, support tickets, notifications, contact submissions, and quote requests.

## Stack

- TanStack Start and TanStack Router
- Vite, React, TypeScript
- Tailwind CSS, shadcn/ui, Lucide React, Recharts
- MongoDB with Mongoose
- HttpOnly cookie sessions with CSRF protection on authenticated mutations
- Local email/password auth, email OTP verification, Google OAuth, LinkedIn OAuth
- Nodemailer-compatible SMTP email delivery
- Playwright E2E tests

## Client Portal

Client access lives under `/client` with `/client/login` as the fallback sign-in route. Client APIs enforce server-side client/session checks and return only client-visible records for assigned projects, deliveries, invoices, payments, maintenance plans, support tickets, notifications, profile, and security settings.

## Local Setup

1. Install dependencies:

```bash
npm install
```

1. Copy `.env.example` to `.env` and fill in the required values.
1. Start MongoDB locally or provide a MongoDB Atlas URI.
1. Seed an admin account:

```bash
npm run db:seed:admin
```

1. Seed demo services, projects, and deliveries for local development:

```bash
npm run db:seed
```

1. Start the app:

```bash
npm run dev
```

## Environment

Server secrets must not use the `VITE_` prefix. Required production values include:

- `MONGODB_URI`
- `MONGODB_DB_NAME`
- `SESSION_SECRET`
- `COOKIE_SECRET`
- `CSRF_SECRET`
- `TOKEN_ENCRYPTION_KEY`
- `APP_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_CALLBACK_URL`
- `LINKEDIN_CLIENT_ID`
- `LINKEDIN_CLIENT_SECRET`
- `LINKEDIN_CALLBACK_URL`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `EMAIL_FROM_NAME`
- `EMAIL_FROM_ADDRESS`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `CRON_SECRET`

Google and LinkedIn OAuth require valid provider applications with callback URLs that match the deployed `APP_URL`. SMTP requires a real provider before OTP and password-reset emails can be delivered outside development.
Razorpay payment order creation and webhook verification require real test or live Razorpay credentials. The deployment scheduler should call `POST /api/jobs/run` with `x-deployment-secret: CRON_SECRET`.

When `NODE_ENV=production`, the server validates the mandatory database and auth secrets before handling requests. OAuth and SMTP settings are still validated by the routes/services that exercise those integrations.

## Database Commands

```bash
npm run db:ping
npm run db:seed:admin
npm run db:seed:e2e-admin
npm run db:seed
npm run db:seed:content
npm run db:seed:blog
npm run db:seed:testimonials
npm run db:seed:team
npm run db:reset:dev
```

Phase 2C content seed commands are development-only and refuse to run with `NODE_ENV=production`.
They use idempotent upserts with `$setOnInsert`, so existing admin-edited content is not overwritten.
The blog seed publishes the existing public blog slugs; testimonial seeds are created unpublished so
testimonials are never published automatically.

`db:ping` loads the server environment, connects through the shared MongoDB utility, runs a MongoDB ping, and prints only the database name, sanitized host and duration. It never prints the complete URI.

`db:seed:e2e-admin` creates or updates only the dedicated `E2E_ADMIN_EMAIL` user, refuses `NODE_ENV=production`, hashes `E2E_ADMIN_PASSWORD`, marks the account verified, and does not print credentials.

`db:reset:dev` refuses production environments and requires `ALLOW_DB_RESET=true`.

For MongoDB Atlas, verify the cluster is active, the database user has the required permissions, the test/deploy environment is in the Atlas IP access list, the password is URL-encoded in the connection string, TLS is enabled, the hostname is correct, and the runtime supports DNS SRV records when using `mongodb+srv://`. Do not use `0.0.0.0/0` as a production access-list rule.

## Verification

Useful local checks:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run db:ping
npm run test:e2e
npm run test:e2e:full
```

`npm run test` runs lightweight server validation checks that do not require live MongoDB, SMTP, Google or LinkedIn credentials.

`npm run test:e2e` runs the public Playwright regression spec against the built E2E server.

`npm run test:e2e:full` sets `REQUIRE_BACKEND_E2E=true`. In this mode Playwright fails before opening browsers when `MONGODB_URI`, `E2E_ADMIN_EMAIL` or `E2E_ADMIN_PASSWORD` are missing, and it runs `db:ping` as a MongoDB preflight.

## Security Notes

- Passwords are hashed with bcrypt.
- OTP values and session tokens are hashed before persistence.
- Session cookies are HttpOnly and become `Secure` in production.
- Authenticated mutations require CSRF tokens.
- Admin APIs verify the server session and admin role.
- Client APIs verify the server session, client profile, and resource ownership.
- OAuth state and PKCE verifier cookies are server-generated.
- Razorpay webhooks require raw-body signature verification before invoice state changes.
- Do not commit `.env`, SMTP credentials, OAuth secrets, database URIs, OTPs, raw session tokens, or provider access tokens.
- Production cookie security requires HTTPS.

See `docs/phase3-production-readiness.md` for deployment, backup, retention, health endpoint, payment, and live-provider verification notes.

## Remaining Limitations

- Live MongoDB, SMTP, Google OAuth, LinkedIn OAuth, Razorpay, production media storage, and cron scheduling must be configured in the deployment environment before end-to-end runtime verification can be completed.
- Full browser coverage for live OAuth callbacks, SMTP delivery and MongoDB mutations requires valid provider credentials plus seeded test data.
- Blog content remains file/static-data backed in this pass.
- Legal policy copy is draft content and should be reviewed by qualified counsel before production launch.
