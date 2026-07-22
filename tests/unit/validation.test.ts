import assert from "node:assert/strict";

import {
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyEmailSchema,
} from "../../src/server/validation/auth.ts";
import { zodFieldErrors } from "../../src/server/http/response.ts";
import { safeRedirectPath } from "../../src/server/utils/crypto.ts";
import { normalizeInternalRedirect } from "../../src/lib/redirects.ts";
import {
  normalizeAuthenticationProviderSettings,
  resolvePublicAuthCapabilities,
} from "../../src/lib/auth-provider-settings.ts";
import {
  contactSubmissionSchema,
  quoteRequestSchema,
} from "../../src/server/validation/submissions.ts";
import {
  clientInputSchema,
  contactMessagePatchSchema,
  leadInputSchema,
  quoteRequestPatchSchema,
} from "../../src/server/validation/phase-2b.ts";
import { trustedBrandInputSchema } from "../../src/server/validation/phase-2d.ts";
import {
  blogPostInputSchema,
  mediaMetadataInputSchema,
  teamMemberInputSchema,
  testimonialInputSchema,
} from "../../src/server/validation/content.ts";
import { sanitizeContentBlocks } from "../../src/server/services/content-sanitizer.ts";
import {
  accountDeletionRequestSchema,
  deliveryApprovalSchema,
  paymentVerifySchema,
  revisionRequestSchema,
  supportTicketCreateSchema,
} from "../../src/server/validation/client-portal.ts";
import {
  normalizeEmployeePermissions,
  permissionAllows,
} from "../../src/lib/employee-permissions.ts";

function testSignupValidation() {
  const valid = signupSchema.parse({
    name: "  Demo Client  ",
    email: "CLIENT@example.COM ",
    password: "Strong1!",
    confirmPassword: "Strong1!",
    termsAccepted: true,
  });

  assert.equal(valid.name, "Demo Client");
  assert.equal(valid.email, "client@example.com");
  assert.equal(valid.termsAccepted, true);
  assert.equal("otp" in valid, false);
  assert.throws(() =>
    signupSchema.parse({
      name: "Demo Client",
      email: "client@example.com",
      password: "weak",
      confirmPassword: "weak",
      termsAccepted: true,
    }),
  );
  assert.throws(() =>
    signupSchema.parse({
      name: "Demo Client",
      email: "client@example.com",
      password: "Strong1!",
      confirmPassword: "Different1!",
      termsAccepted: true,
    }),
  );
  assert.throws(() =>
    signupSchema.parse({
      name: "Demo Client",
      email: "client@example.com",
      password: "Strong1!",
      confirmPassword: "Strong1!",
      termsAccepted: false,
    }),
  );
  assert.doesNotThrow(() =>
    signupSchema.parse({
      name: "Demo Client",
      email: "client@example.com",
      password: "Strong1!",
      confirmPassword: "Strong1!",
      termsAccepted: true,
    }),
  );
}

function testAuthSchemas() {
  assert.equal(
    loginSchema.parse({
      email: "admin@growavro.com",
      password: "not-validated-here",
      expectedRole: "admin",
    }).expectedRole,
    "admin",
  );

  assert.throws(() => loginSchema.parse({ email: "bad", password: "x", expectedRole: "owner" }));
  assert.throws(() => verifyEmailSchema.parse({ email: "client@example.com", otp: "12345" }));
  assert.equal(
    verifyEmailSchema.parse({ email: "CLIENT@example.COM ", otp: "123456" }).email,
    "client@example.com",
  );
  assert.doesNotThrow(() =>
    resetPasswordSchema.parse({
      email: "client@example.com",
      otp: "123456",
      password: "AnotherPass1!",
      confirmPassword: "AnotherPass1!",
    }),
  );
}

function testBackendFieldErrors() {
  const result = signupSchema.safeParse({
    name: "",
    email: "not-email",
    password: "weak",
    confirmPassword: "different",
    termsAccepted: false,
  });
  assert.equal(result.success, false);
  if (result.success) return;

  const fields = zodFieldErrors(result.error);
  assert.ok(fields.name?.[0]);
  assert.ok(fields.email?.[0]);
  assert.ok(fields.password?.[0]);
  assert.ok(fields.confirmPassword?.[0]);
  assert.ok(fields.termsAccepted?.[0]);
}

function testSafeRedirects() {
  assert.equal(
    safeRedirectPath("/admin/services?tab=draft#top", "/"),
    "/admin/services?tab=draft#top",
  );
  assert.equal(normalizeInternalRedirect("%2Fadmin%2Fteam"), "/admin/team");
  assert.equal(normalizeInternalRedirect("%252Fadmin%252Fteam"), null);
  assert.equal(safeRedirectPath("https://evil.example/admin", "/"), "/");
  assert.equal(safeRedirectPath("//evil.example/admin", "/"), "/");
  assert.equal(safeRedirectPath("%2F%2Fevil.example", "/"), "/");
  assert.equal(safeRedirectPath("/login?redirect=%2Fadmin", "/"), "/");
  assert.equal(safeRedirectPath("/admin/login?redirect=/admin/team", "/"), "/");
}

function testAuthProviderCapabilities() {
  const defaults = normalizeAuthenticationProviderSettings({});
  assert.equal(defaults.localLoginEnabled, true);
  assert.equal(defaults.googleOAuthEnabled, true);
  assert.equal(defaults.linkedinOAuthEnabled, true);
  assert.deepEqual(
    resolvePublicAuthCapabilities(defaults, {
      googleConfigured: true,
      linkedinConfigured: true,
    }),
    { local: true, google: true, linkedin: true },
  );
  assert.deepEqual(
    resolvePublicAuthCapabilities(
      { ...defaults, linkedinOAuthEnabled: false },
      { googleConfigured: true, linkedinConfigured: true },
    ),
    { local: true, google: true, linkedin: false },
  );
  assert.deepEqual(
    resolvePublicAuthCapabilities(defaults, {
      googleConfigured: true,
      linkedinConfigured: false,
    }),
    { local: true, google: true, linkedin: false },
  );
}

function testTrustedBrandValidation() {
  const mediaId = "507f1f77bcf86cd799439011";
  assert.equal(
    trustedBrandInputSchema.parse({
      name: "Example",
      logoMediaId: mediaId,
      altText: "Example logo",
    }).logoMediaId,
    mediaId,
  );
  assert.equal(
    trustedBrandInputSchema.parse({
      name: "Legacy",
      logoUrl: "/images/legacy-logo.svg",
      altText: "Legacy logo",
    }).logoUrl,
    "/images/legacy-logo.svg",
  );
  assert.throws(() =>
    trustedBrandInputSchema.parse({
      name: "Unsafe",
      logoUrl: "data:image/svg+xml,%3Csvg onload='alert(1)'%3E%3C/svg%3E",
      altText: "Unsafe logo",
    }),
  );
  assert.throws(() =>
    trustedBrandInputSchema.parse({
      name: "Missing",
      altText: "Missing logo",
    }),
  );
}

function testSubmissionSchemas() {
  const contact = {
    name: "Amit",
    business: "Growavro",
    email: "amit@example.com",
    phone: "+919999999999",
    country: "India",
    service: "Website Development",
    budget: "$5k-$10k",
    timeline: "This quarter",
    message: "We need a production-ready website.",
    contact: "Email",
    website: "",
  };
  assert.equal(contactSubmissionSchema.parse(contact).service, "Website Development");
  assert.throws(() => contactSubmissionSchema.parse({ ...contact, website: "spam" }));

  const quote = {
    service: "Website Development",
    business: "Growavro",
    country: "India",
    description: "We need a full website build.",
    budget: "$5k-$10k",
    timeline: "This quarter",
    name: "Amit",
    email: "amit@example.com",
    phone: "+919999999999",
    website: "",
  };
  assert.equal(quoteRequestSchema.parse(quote).business, "Growavro");
  assert.throws(() => quoteRequestSchema.parse({ ...quote, website: "spam" }));
}

function testPhase2BAdminSchemas() {
  const lead = leadInputSchema.parse({
    name: "Amit",
    email: "amit@example.com",
    source: "manual",
    status: "new",
    tags: ["SEO", "seo", "Website"],
  });
  assert.equal(lead.status, "new");
  assert.equal(lead.source, "manual");
  assert.throws(() => leadInputSchema.parse({ ...lead, email: "not-email" }));
  assert.throws(() => leadInputSchema.parse({ ...lead, status: "fake" }));

  assert.equal(contactMessagePatchSchema.parse({ status: "replied" }).status, "replied");
  assert.throws(() => contactMessagePatchSchema.parse({ assignedTo: "bad-id" }));

  const quotePatch = quoteRequestPatchSchema.parse({
    status: "proposal-sent",
    estimatedAmount: "5000",
    proposalStatus: "sent",
  });
  assert.equal(quotePatch.estimatedAmount, 5000);
  assert.equal(quotePatch.proposalStatus, "sent");

  const client = clientInputSchema.parse({
    name: "Growavro Client",
    email: "client@example.com",
    status: "prospect",
  });
  assert.equal(client.status, "prospect");
  assert.throws(() => clientInputSchema.parse({ ...client, status: "customer" }));
}

function testPhase2CContentSchemas() {
  const id = "507f1f77bcf86cd799439011";
  const future = new Date(Date.now() + 86400000).toISOString();
  const post = blogPostInputSchema.parse({
    title: "A practical article",
    slug: "a-practical-article",
    excerpt: "This excerpt is long enough to satisfy the server validation rules.",
    content: [{ id: "intro", type: "paragraph", text: "Useful content for readers." }],
    authorId: id,
    categoryId: id,
    tagIds: [id],
    status: "scheduled",
    scheduledAt: future,
  });
  assert.equal(post.status, "scheduled");
  assert.throws(() =>
    blogPostInputSchema.parse({ ...post, scheduledAt: new Date().toISOString() }),
  );

  assert.equal(
    testimonialInputSchema.parse({ clientName: "Amit", review: "Great delivery.", rating: 5 })
      .rating,
    5,
  );
  assert.throws(() =>
    testimonialInputSchema.parse({ clientName: "Amit", review: "Great delivery.", rating: 6 }),
  );
  assert.throws(() =>
    teamMemberInputSchema.parse({
      name: "Amit",
      slug: "amit",
      role: "Founder",
      shortBio: "Builds digital growth systems.",
      featured: true,
      active: false,
    }),
  );
  assert.equal(
    mediaMetadataInputSchema.parse({ category: "blog", altText: "Hero" }).category,
    "blog",
  );

  const sanitized = sanitizeContentBlocks([
    { id: "x", type: "paragraph", text: "<script>alert(1)</script>" },
  ]);
  assert.equal((sanitized[0] as { text: string }).text.includes("<script>"), false);
}

function testClientPortalSchemas() {
  const revision = revisionRequestSchema.parse({
    category: "design",
    description: "Please adjust the homepage spacing before final delivery.",
    priority: "high",
  });
  assert.equal(revision.priority, "high");
  assert.throws(() =>
    revisionRequestSchema.parse({ category: "x", description: "too short", priority: "urgent" }),
  );

  const ticket = supportTicketCreateSchema.parse({
    subject: "Production support",
    category: "maintenance",
    priority: "normal",
    message: "Please check the production deployment status page.",
  });
  assert.equal(ticket.priority, "normal");
  assert.throws(() =>
    supportTicketCreateSchema.parse({
      subject: "x",
      category: "y",
      priority: "invalid",
      message: "short",
    }),
  );

  assert.equal(
    deliveryApprovalSchema.parse({
      type: "final-approved",
      confirmFinal: true,
      comment: "Looks good.",
    }).type,
    "final-approved",
  );
  assert.throws(() => deliveryApprovalSchema.parse({ type: "bad" }));

  assert.equal(
    paymentVerifySchema.parse({
      invoiceId: "507f1f77bcf86cd799439011",
      razorpayOrderId: "order_test",
      razorpayPaymentId: "pay_test",
      razorpaySignature: "a".repeat(64),
    }).invoiceId,
    "507f1f77bcf86cd799439011",
  );
  assert.throws(() =>
    paymentVerifySchema.parse({
      invoiceId: "not-an-id",
      razorpayOrderId: "order_test",
      razorpayPaymentId: "pay_test",
      razorpaySignature: "a".repeat(64),
    }),
  );

  assert.equal(
    accountDeletionRequestSchema.parse({ confirmation: "REQUEST DELETION" }).confirmation,
    "REQUEST DELETION",
  );
  assert.throws(() => accountDeletionRequestSchema.parse({ confirmation: "DELETE" }));
}

function testEmployeePermissions() {
  const permissions = normalizeEmployeePermissions([
    { module: "leads", actions: ["view", "edit", "view", "delete"] },
    { module: "unknown" as "leads", actions: ["view"] },
  ]);

  assert.equal(permissions.length, 1);
  assert.deepEqual(permissions[0], { module: "leads", actions: ["view", "edit", "delete"] });
  assert.equal(permissionAllows(permissions, "leads", "view"), true);
  assert.equal(permissionAllows(permissions, "leads", "create"), false);
  assert.equal(permissionAllows(permissions, "finance", "view"), false);
}

testSignupValidation();
testAuthSchemas();
testBackendFieldErrors();
testSafeRedirects();
testAuthProviderCapabilities();
testSubmissionSchemas();
testPhase2BAdminSchemas();
testPhase2CContentSchemas();
testTrustedBrandValidation();
testClientPortalSchemas();
testEmployeePermissions();

console.log("validation tests passed");
