# Growavro Production Backup And Recovery

This document is a production runbook template. It must be completed with the actual deployment owner, provider settings, and verified restore evidence before Growavro is marked production ready. Do not add credentials, connection strings, access tokens, or personal contact details here.

## Ownership

- Business owner: `<name or role>`
- Technical owner: `<name or role>`
- Deployment owner: `<platform/team>`
- Database owner: `<Atlas organization/project owner>`
- Media owner: `<Cloudinary account owner>`
- Incident channel: `<placeholder>`

## MongoDB Atlas Backups

Required configuration:

- Dedicated production cluster and database.
- Continuous backups or scheduled snapshots enabled.
- Retention period documented.
- Point-in-time recovery enabled where the Atlas tier supports it.
- Restore permissions limited to approved operators.
- Backup alerts routed to the incident channel.

Verification checklist:

- Confirm backups are enabled in Atlas.
- Record snapshot frequency and retention in the production handoff.
- Restore the latest backup into a safe staging database.
- Run `npm run db:ping` against the restored staging database.
- Run `npm run db:audit:indexes` against the restored staging database.
- Smoke test login, admin records, client records, invoices/payments, support tickets, and notifications.

## Media Recovery

Cloudinary is the production media source of truth.

- Keep Cloudinary credentials server-side only.
- Use a production folder prefix and a separate staging/test prefix.
- Verify media metadata in MongoDB points to recoverable Cloudinary public IDs.
- Document whether Cloudinary backups, asset versioning, or account-level exports are enabled.
- Do not store binary media data in MongoDB.

## Financial And Audit Data

Invoices, payments, webhook records, support tickets, and audit logs are retention-sensitive.

- Do not hard-delete production financial records during normal operations.
- Keep payment webhook audit records for provider dispute/retry analysis.
- Document retention requirements before fulfilling account deletion requests.
- Validate restored payment records against invoice totals and webhook event IDs.

## Restore Procedure

1. Open an incident and assign owner roles.
2. Freeze destructive admin operations if data integrity is in question.
3. Identify the restore point and affected collections.
4. Restore Atlas backup to a staging database first.
5. Run DB ping and index audit against staging.
6. Verify application smoke tests against staging.
7. Decide whether to restore whole database or perform targeted repair.
8. Apply production restore using Atlas-approved procedure.
9. Run production health checks and smoke tests.
10. Document root cause, restored timestamp, and validation evidence.

## Validation Commands

```bash
npm run db:ping
npm run db:audit:indexes
npm run integrations:audit -- --require-live
npm run test:e2e:staging
```

Only run production smoke tests with dedicated test records and explicit production approval.

## Current Status

Backup and recovery are documented but not verified in this repository. Atlas backup configuration and a staging restore test must be completed in the provider console before this item is production ready.
