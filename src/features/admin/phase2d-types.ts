import type {
  EmployeeDepartment,
  EmployeePermission,
  PermissionModule,
} from "@/lib/employee-permissions";

export type SubscriberStatus = "pending" | "active" | "unsubscribed" | "bounced" | "complained";

export type SubscriberSource = "footer" | "blog" | "contact" | "admin" | "import" | "other";

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  name?: string;
  status: SubscriberStatus;
  source: SubscriberSource;
  tags: string[];
  verified: boolean;
  consent: {
    accepted: boolean;
    acceptedAt?: string;
    source?: string;
  };
  subscribedAt?: string;
  unsubscribedAt?: string;
  bounceReason?: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type CampaignStatus = "draft" | "scheduled" | "sending" | "sent" | "cancelled" | "failed";

export interface EmailContentBlock {
  id: string;
  type: "paragraph" | "heading" | "button" | "divider";
  text?: string;
  url?: string;
}

export interface NewsletterCampaignRecord {
  id: string;
  name: string;
  subject: string;
  previewText?: string;
  content: EmailContentBlock[];
  status: CampaignStatus;
  audience: {
    statuses: SubscriberStatus[];
    tags: string[];
    sources: SubscriberSource[];
  };
  senderName: string;
  senderEmail: string;
  replyTo?: string;
  scheduledAt?: string;
  sentAt?: string;
  cancelledAt?: string;
  statistics: {
    targeted: number;
    queued: number;
    delivered: number;
    failed: number;
    opened?: number;
    clicked?: number;
    unsubscribed?: number;
  };
  failures: { id: string; email?: string; reason?: string; failedAt: string }[];
  archivedAt?: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminUserRole = "admin" | "employee" | "client";
export type AdminUserStatus = "pending" | "active" | "suspended";
export type AuthProvider = "local" | "google" | "linkedin";

export interface AdminSessionRecord {
  id: string;
  expiresAt: string;
  lastUsedAt?: string;
  userAgent?: string;
  revoked: boolean;
  revokedAt?: string;
  createdAt: string;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: AdminUserRole;
  status: AdminUserStatus;
  authProviders: AuthProvider[];
  emailVerified: boolean;
  lastLoginAt?: string;
  linkedProviders: { provider: AuthProvider; providerEmail?: string; createdAt?: string }[];
  sessions: AdminSessionRecord[];
  clientId?: string;
  employeeAccess?: EmployeeAccessRecord;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeAccessRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  department?: EmployeeDepartment;
  permissions: EmployeePermission[];
  active: boolean;
  lastLoginAt?: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentStatus =
  "pending" | "processing" | "paid" | "failed" | "partially-refunded" | "refunded" | "cancelled";

export type PaymentMethod =
  "bank-transfer" | "upi" | "cash" | "card" | "razorpay" | "stripe" | "other";

export interface PaymentRecord {
  id: string;
  clientId?: string;
  projectId?: string;
  invoiceId?: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  provider?: string;
  providerTransactionId?: string;
  status: PaymentStatus;
  paidAt?: string;
  failedAt?: string;
  refundedAmount: number;
  dueDate?: string;
  notes?: string;
  receiptMediaId?: string;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type InvoiceStatus =
  "draft" | "sent" | "viewed" | "partially-paid" | "paid" | "overdue" | "cancelled";

export interface InvoiceLineItemRecord {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  amount: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  clientId: string;
  projectId?: string;
  lineItems: InvoiceLineItemRecord[];
  subtotal: number;
  taxTotal: number;
  discountType?: "fixed" | "percentage";
  discountValue?: number;
  discountTotal: number;
  total: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  sentAt?: string;
  viewedAt?: string;
  paidAt?: string;
  billingDetails: {
    billingName: string;
    billingEmail?: string;
    company?: string;
    address?: string;
    taxId?: string;
    country?: string;
  };
  notes?: string;
  terms?: string;
  internalNotes?: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type MaintenancePlanStatus = "draft" | "active" | "paused" | "expired" | "cancelled";

export type BillingCycle = "monthly" | "quarterly" | "half-yearly" | "yearly" | "custom";

export interface MaintenancePlanRecord {
  id: string;
  name: string;
  clientId: string;
  projectId?: string;
  description: string;
  includedServices: string[];
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  startDate: string;
  renewalDate?: string;
  endDate?: string;
  status: MaintenancePlanStatus;
  supportHours?: string;
  responseSla?: string;
  internalNotes?: string;
  clientNotes?: string;
  invoiceIds: string[];
  paymentIds: string[];
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SeoSettingsRecord {
  id: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultOgImage: string;
  defaultTwitterCard: string;
  canonicalBaseUrl: string;
  siteName: string;
  titleTemplate: string;
  organization: Record<string, unknown>;
  professionalService: Record<string, unknown>;
  verification: Record<string, unknown>;
  indexing: Record<string, unknown>;
  pages: Record<
    string,
    {
      title?: string;
      description?: string;
      canonicalPath?: string;
      ogImage?: string;
      robots?: string;
    }
  >;
  updatedAt?: string;
}

export interface WebsiteSettingsRecord {
  id: string;
  general: Record<string, unknown>;
  branding: Record<string, unknown>;
  socialProfiles: Record<string, unknown>;
  forms: Record<string, unknown>;
  footer: Record<string, unknown>;
  featureFlags: Record<string, unknown>;
  authentication: {
    localLoginEnabled: boolean;
    googleOAuthEnabled: boolean;
    linkedinOAuthEnabled: boolean;
    googleOAuthConfigured: boolean;
    linkedinOAuthConfigured: boolean;
    googleOAuthAvailable: boolean;
    linkedinOAuthAvailable: boolean;
  };
  maintenanceMode: Record<string, unknown>;
  updatedAt?: string;
}

export interface TrustedBrandRecord {
  id: string;
  name: string;
  logoMediaId?: string;
  logoMedia?: {
    mediaId: string;
    url: string;
    altText: string;
    fileName: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    width?: number;
    height?: number;
  };
  logoUrl?: string;
  legacyLogoUrl?: string;
  websiteUrl?: string;
  altText: string;
  active: boolean;
  displayOrder: number;
  openInNewTab: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminNotificationRecord {
  id: string;
  recipientRole?: "admin" | "employee" | "client" | "user";
  recipientUserId?: string;
  recipientEmployeeAccessId?: string;
  module?: PermissionModule;
  entityType?: string;
  entityId?: string;
  type: string;
  title: string;
  body?: string;
  href: string;
  sensitive: boolean;
  readAt?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface StorageHealthRecord {
  provider: string;
  configured: boolean;
  productionSafe: boolean;
  message: string;
}

export interface AnalyticsSummaryRecord {
  range: {
    from: string;
    to: string;
    label: string;
  };
  sales: Record<string, number>;
  projects: Record<string, number>;
  finance: Record<string, number>;
  content: Record<string, number>;
  customers: Record<string, number>;
  series: {
    revenueByMonth: { month: string; paid: number; recorded: number }[];
    leadsByStatus: { name: string; value: number }[];
    leadsBySource: { name: string; value: number }[];
    projectsByStatus: { name: string; value: number }[];
    revenueByClient: { name: string; value: number }[];
  };
}

export interface Phase2DListResult<T> {
  rows: T[];
  page: number;
  pageSize: number;
  total: number;
}

export const SUBSCRIBER_STATUS_LABELS: Record<SubscriberStatus, string> = {
  pending: "Pending",
  active: "Active",
  unsubscribed: "Unsubscribed",
  bounced: "Bounced",
  complained: "Complained",
};

export const SUBSCRIBER_SOURCE_LABELS: Record<SubscriberSource, string> = {
  footer: "Footer",
  blog: "Blog",
  contact: "Contact",
  admin: "Admin",
  import: "Import",
  other: "Other",
};

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  sending: "Sending",
  sent: "Sent",
  cancelled: "Cancelled",
  failed: "Failed",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  paid: "Paid",
  failed: "Failed",
  "partially-refunded": "Partially refunded",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  viewed: "Viewed",
  "partially-paid": "Partially paid",
  paid: "Paid",
  overdue: "Overdue",
  cancelled: "Cancelled",
};

export const MAINTENANCE_STATUS_LABELS: Record<MaintenancePlanStatus, string> = {
  draft: "Draft",
  active: "Active",
  paused: "Paused",
  expired: "Expired",
  cancelled: "Cancelled",
};
