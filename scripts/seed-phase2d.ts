import { connectMongo } from "@/server/db/mongodb";
import { ClientModel } from "@/server/models/Client";
import { InvoiceModel } from "@/server/models/Invoice";
import { MaintenancePlanModel } from "@/server/models/MaintenancePlan";
import { NewsletterSubscriberModel } from "@/server/models/NewsletterSubscriber";
import { PaymentModel } from "@/server/models/Payment";
import { SeoSettingsModel } from "@/server/models/SeoSettings";
import { UserModel } from "@/server/models/User";
import { WebsiteSettingsModel } from "@/server/models/WebsiteSettings";

function refuseProduction() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed Phase 2D demo data in production.");
  }
}

async function seedSettings() {
  await SeoSettingsModel.updateOne(
    { key: "global" },
    {
      $setOnInsert: {
        key: "global",
        defaultTitle: "Growavro",
        defaultDescription: "Growavro digital services.",
        defaultOgImage: "/images/growavro-og-cover.png",
        defaultTwitterCard: "summary_large_image",
        siteName: "Growavro",
        titleTemplate: "%s - Growavro",
        indexing: {
          indexingEnabled: true,
          sitemapEnabled: true,
          blogIndexing: true,
          projectIndexing: true,
          serviceIndexing: true,
        },
      },
    },
    { upsert: true },
  );

  await WebsiteSettingsModel.updateOne(
    { key: "global" },
    {
      $setOnInsert: {
        key: "global",
        general: {
          siteName: "Growavro",
          tagline: "Digital product design, development and growth.",
          defaultLanguage: "en",
        },
        branding: { officialLogo: "/Growavro-Logo.png", brandName: "Growavro" },
        forms: {
          contactFormEnabled: true,
          quoteFormEnabled: true,
          newsletterEnabled: true,
        },
        featureFlags: {
          blogEnabled: true,
          testimonialsEnabled: true,
          teamEnabled: true,
          projectsEnabled: true,
          newsletterEnabled: true,
          maintenanceMode: false,
        },
        maintenanceMode: { enabled: false, adminBypass: true },
      },
    },
    { upsert: true },
  );
}

async function seedDemo() {
  await NewsletterSubscriberModel.updateOne(
    { emailNormalized: "demo.subscriber@growavro.test" },
    {
      $setOnInsert: {
        email: "demo.subscriber@growavro.test",
        emailNormalized: "demo.subscriber@growavro.test",
        name: "Demo Subscriber",
        status: "active",
        source: "admin",
        tags: ["demo"],
        verified: true,
        subscribedAt: new Date(),
        consent: { accepted: true, acceptedAt: new Date(), source: "seed" },
      },
    },
    { upsert: true },
  );

  const [client, admin] = await Promise.all([
    ClientModel.findOne().sort({ createdAt: 1 }),
    UserModel.findOne({ role: "admin" }).sort({ createdAt: 1 }),
  ]);
  if (!client || !admin) return;

  const invoice = await InvoiceModel.findOneAndUpdate(
    { invoiceNumber: "GA-DEMO-0001" },
    {
      $setOnInsert: {
        invoiceNumber: "GA-DEMO-0001",
        clientId: client._id,
        lineItems: [
          {
            description: "Demo maintenance service",
            quantity: 1,
            unitPrice: 25000,
            taxRate: 0,
            amount: 25000,
          },
        ],
        subtotal: 25000,
        taxTotal: 0,
        discountTotal: 0,
        total: 25000,
        amountPaid: 0,
        amountDue: 25000,
        currency: "INR",
        status: "sent",
        issueDate: new Date(),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        billingDetails: { billingName: client.name, billingEmail: client.email },
        createdBy: admin._id,
        updatedBy: admin._id,
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  await PaymentModel.updateOne(
    { providerTransactionId: "DEMO-PAYMENT-0001" },
    {
      $setOnInsert: {
        clientId: client._id,
        invoiceId: invoice._id,
        amount: 10000,
        currency: "INR",
        method: "bank-transfer",
        provider: "manual",
        providerTransactionId: "DEMO-PAYMENT-0001",
        status: "paid",
        paidAt: new Date(),
        refundedAmount: 0,
        notes: "Demo payment seeded for development only.",
        recordedBy: admin._id,
      },
    },
    { upsert: true },
  );

  await MaintenancePlanModel.updateOne(
    { name: "Demo Care Plan", clientId: client._id },
    {
      $setOnInsert: {
        name: "Demo Care Plan",
        clientId: client._id,
        description: "Development-only maintenance plan example.",
        includedServices: ["monthly updates", "uptime checks"],
        billingCycle: "monthly",
        amount: 15000,
        currency: "INR",
        startDate: new Date(),
        renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: "active",
        createdBy: admin._id,
        updatedBy: admin._id,
      },
    },
    { upsert: true },
  );
}

async function main() {
  refuseProduction();
  await connectMongo();
  await seedSettings();
  if (process.argv.includes("--demo")) await seedDemo();
  console.log("Phase 2D settings seeded.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
