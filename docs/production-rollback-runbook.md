# Growavro Production Rollback Runbook

Use this runbook when a Growavro production deployment causes a material regression that cannot be
fixed safely inside the release window.

## When To Roll Back

Rollback is appropriate when one or more of the following is true:

- Public site or auth pages are unavailable.
- Admin, employee, or client access is broken for normal users.
- Server-side RBAC or client ownership checks regress.
- Payments, invoices, or webhook processing produce incorrect financial state.
- Contact, quote, signup, login, password reset, or support flows fail broadly.
- CSP, cookies, or security headers block core runtime behavior.
- A severe accessibility or responsive issue blocks critical user actions.
- Error rate is high and the cause is not understood.

## Identify The Previous Stable Deployment

- Confirm the currently deployed commit SHA.
- Find the previous known-good deployment in the hosting provider deployment history.
- Confirm the previous deployment used compatible environment variables.
- Confirm whether any database schema/index/data changes happened after the previous deployment.
- Confirm whether media records or storage provider objects changed after the previous deployment.

## Vercel Rollback

If Vercel is the active host:

1. Open the Growavro project in Vercel.
2. Go to Deployments.
3. Select the previous stable deployment.
4. Promote or roll back to that deployment according to Vercel's current UI.
5. Confirm the production domain points to the restored deployment.
6. Record the rollback deployment URL, commit SHA, operator, and time.

If another host is active, use that provider's deployment history to promote the previous stable
artifact. Do not rebuild from a different commit unless the deployment artifact is unavailable and
the release lead approves.

## Database Limitations

Database rollback is not automatic.

- Index creation is generally forward-compatible, but index deletion must not be done during an
  incident without review.
- Data written by the failed release may remain after code rollback.
- Financial records, invoices, payments, support tickets, users, and audit logs need manual review
  before any corrective data changes.
- Restore from backup only after confirming data loss risk and obtaining explicit approval.
- If a restore is required, restore into a non-production cluster first when time allows.

## Media Changes

Media storage rollback is not automatic.

- Uploaded files may remain in Cloudinary or the configured media provider after code rollback.
- Deleted or overwritten provider objects require provider-specific recovery.
- Media metadata in MongoDB and binary objects in the provider can diverge and must be reconciled.

## Cache Invalidation

After rollback:

- Purge deployment/CDN cache for HTML documents.
- Purge or wait out public API cache windows for services, projects, blogs, testimonials, team,
  trusted brands, website settings, and SEO settings.
- Confirm hashed static assets load from the rolled-back deployment.
- Confirm sitemap and robots responses match the restored release.

## OAuth And Payment Callback Implications

- Google and LinkedIn callback URLs must still point to the production domain.
- OAuth state validation must be tested after rollback.
- Razorpay webhook URL should not change if the production domain is unchanged.
- If payment code was involved, verify webhook signature handling and duplicate event handling after
  rollback.
- Do not replay payment webhooks without an incident-specific plan.

## Post-Rollback Verification

Run a minimal non-destructive smoke:

- `/`
- `/services`
- `/projects`
- `/blog`
- `/contact`
- `/get-quote`
- `/login`
- `/admin/login`
- `/client/login`
- `/sitemap.xml`
- `/robots.txt`
- `/api/health`

Then verify role-specific access with dedicated test accounts:

- Admin dashboard and one read-only list page.
- Employee allowed module and forbidden module.
- Client dashboard, projects, and invoices.

Run or trigger these commands in a safe production-like environment when possible:

```bash
npm run db:ping
npm run security:scan-secrets
npm run csp:smoke
npm run test:e2e
```

## Incident Log

Record:

- Incident start time.
- Detected symptom and affected routes/users.
- Failed deployment commit SHA and deployment URL.
- Rolled-back commit SHA and deployment URL.
- Database or media changes observed.
- Cache invalidations performed.
- Verification commands and results.
- Remaining follow-up fixes.
- Owner for post-incident review.
