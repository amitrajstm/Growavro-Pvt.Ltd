# Growavro

Growavro is a TanStack Start, React, TypeScript, Tailwind CSS, and shadcn/ui application for the public Growavro website and admin dashboard. The app now includes a MongoDB/Mongoose server layer for authentication, admin records, contact submissions, and quote requests.

## Stack

- TanStack Start and TanStack Router
- Vite, React, TypeScript
- Tailwind CSS, shadcn/ui, Lucide React, Recharts
- MongoDB with Mongoose
- HttpOnly cookie sessions with CSRF protection on authenticated mutations
- Local email/password auth, email OTP verification, Google OAuth, LinkedIn OAuth
- Nodemailer-compatible SMTP email delivery
- Playwright E2E tests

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

Google and LinkedIn OAuth require valid provider applications with callback URLs that match the deployed `APP_URL`. SMTP requires a real provider before OTP and password-reset emails can be delivered outside development.

## Database Commands

```bash
npm run db:seed:admin
npm run db:seed
npm run db:reset:dev
```

`db:reset:dev` refuses production environments and requires `ALLOW_DB_RESET=true`.

## Verification

Useful local checks:

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run test:e2e
```

This project currently has no `npm run test` script for unit/API tests. The existing Playwright specs still need a backend-auth rewrite before they can be treated as migration acceptance coverage.

## Security Notes

- Passwords are hashed with bcrypt.
- OTP values and session tokens are hashed before persistence.
- Session cookies are HttpOnly and become `Secure` in production.
- Authenticated mutations require CSRF tokens.
- Admin APIs verify the server session and admin role.
- OAuth state and PKCE verifier cookies are server-generated.
- Do not commit `.env`, SMTP credentials, OAuth secrets, database URIs, OTPs, raw session tokens, or provider access tokens.
- Production cookie security requires HTTPS.

## Remaining Limitations

- Live MongoDB, SMTP, Google OAuth, and LinkedIn OAuth must be configured in the deployment environment before end-to-end runtime verification can be completed.
- The existing Playwright suite contains legacy localStorage auth/data assumptions and needs to be updated for backend sessions and seeded MongoDB data.
- Blog content remains file/static-data backed in this pass.
- Legal policy copy is draft content and should be reviewed by qualified counsel before production launch.
