import { AdminNotificationModel } from "@/server/models/AdminNotification";
import { LeadModel } from "@/server/models/Lead";
import { ClientNotificationModel } from "@/server/models/ClientNotification";
import { InvoiceModel } from "@/server/models/Invoice";
import { MaintenancePlanModel } from "@/server/models/MaintenancePlan";
import { NewsletterCampaignModel } from "@/server/models/NewsletterCampaign";
import { OtpVerificationModel } from "@/server/models/OtpVerification";
import { PaymentModel } from "@/server/models/Payment";
import { SessionModel } from "@/server/models/Session";
import { publishScheduledBlogPosts } from "@/server/services/content.service";

const BATCH_LIMIT = 100;

export async function runBackgroundJobs() {
  const startedAt = new Date();
  const now = new Date();
  const in7 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const in30 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const scheduledBlogPosts = await publishScheduledBlogPosts();

  const overdue = await InvoiceModel.updateMany(
    {
      status: { $in: ["sent", "viewed", "partially-paid"] },
      dueDate: { $lt: now },
      amountDue: { $gt: 0 },
    },
    { $set: { status: "overdue" } },
  );

  const dueSoonInvoices = await InvoiceModel.find({
    status: { $in: ["sent", "viewed", "partially-paid"] },
    dueDate: { $gte: now, $lte: in7 },
    amountDue: { $gt: 0 },
  }).limit(100);

  for (const invoice of dueSoonInvoices) {
    await ClientNotificationModel.updateOne(
      {
        clientId: invoice.clientId,
        type: "invoice-due-soon",
        entityId: invoice._id,
      },
      {
        $setOnInsert: {
          clientId: invoice.clientId,
          recipientRole: "client",
          module: "invoices",
          type: "invoice-due-soon",
          title: "Invoice due soon",
          body: invoice.invoiceNumber,
          href: `/client/invoices/${invoice._id}`,
          entityType: "Invoice",
          entityId: invoice._id,
          emailStatus: "queued",
        },
      },
      { upsert: true },
    );
  }

  const renewals = await MaintenancePlanModel.find({
    status: "active",
    renewalDate: { $gte: now, $lte: in30 },
  }).limit(100);

  for (const plan of renewals) {
    await ClientNotificationModel.updateOne(
      {
        clientId: plan.clientId,
        type: "maintenance-renewal-due",
        entityId: plan._id,
      },
      {
        $setOnInsert: {
          clientId: plan.clientId,
          recipientRole: "client",
          module: "maintenance",
          type: "maintenance-renewal-due",
          title: "Maintenance renewal due",
          body: plan.name,
          href: `/client/maintenance/${plan._id}`,
          entityType: "MaintenancePlan",
          entityId: plan._id,
          emailStatus: "queued",
        },
      },
      { upsert: true },
    );
  }

  const dueLeadFollowUps = await LeadModel.find({
    status: { $nin: ["converted", "lost"] },
    nextFollowUpAt: { $lte: now },
  })
    .sort({ nextFollowUpAt: 1 })
    .limit(BATCH_LIMIT);

  for (const lead of dueLeadFollowUps) {
    await AdminNotificationModel.updateOne(
      {
        type: "lead.follow_up_due",
        href: `/admin/leads/${lead._id}`,
      },
      {
        $setOnInsert: {
          recipientRole: "admin",
          module: "leads",
          entityType: "Lead",
          entityId: lead._id,
          type: "lead.follow_up_due",
          title: "Lead follow-up due",
          body: lead.company ? `${lead.name} at ${lead.company}` : lead.name,
          href: `/admin/leads/${lead._id}`,
        },
      },
      { upsert: true },
    );
  }

  const expiredOtps = await OtpVerificationModel.find({ expiresAt: { $lt: now } })
    .select("_id")
    .limit(BATCH_LIMIT);
  const expiredOtpCleanup = expiredOtps.length
    ? await OtpVerificationModel.deleteMany({ _id: { $in: expiredOtps.map((otp) => otp._id) } })
    : { deletedCount: 0 };

  const expiredSessions = await SessionModel.find({
    $or: [{ expiresAt: { $lt: now } }, { revoked: true, revokedAt: { $lt: thirtyDaysAgo } }],
  })
    .select("_id")
    .limit(BATCH_LIMIT);
  const expiredSessionCleanup = expiredSessions.length
    ? await SessionModel.deleteMany({
        _id: { $in: expiredSessions.map((session) => session._id) },
      })
    : { deletedCount: 0 };

  const [dueNewsletterCampaigns, queuedNotificationEmails, paymentReconciliationCandidates] =
    await Promise.all([
      NewsletterCampaignModel.countDocuments({ status: "scheduled", scheduledAt: { $lte: now } }),
      ClientNotificationModel.countDocuments({ emailStatus: "queued" }),
      PaymentModel.countDocuments({ provider: "razorpay", status: "processing" }),
    ]);

  return {
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    jobs: {
      scheduledBlogPostsPublished: scheduledBlogPosts.published,
      overdueInvoicesUpdated: overdue.modifiedCount,
      invoiceDueSoonNotifications: dueSoonInvoices.length,
      maintenanceRenewalNotifications: renewals.length,
      leadFollowUpNotifications: dueLeadFollowUps.length,
      expiredOtpsDeleted: expiredOtpCleanup.deletedCount ?? 0,
      expiredSessionsDeleted: expiredSessionCleanup.deletedCount ?? 0,
      dueNewsletterCampaigns,
      queuedNotificationEmails,
      paymentReconciliationCandidates,
      skipped: [
        "newsletter_campaign_batches_require_a_delivery_worker",
        "notification_email_delivery_requires_smtp_delivery_worker",
        "orphaned_media_cleanup_requires_reference_graph_audit",
        "payment_reconciliation_requires_provider_lookup_credentials",
      ],
    },
  };
}
