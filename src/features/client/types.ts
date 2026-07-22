export type ClientInvoiceStatus =
  "sent" | "viewed" | "partially-paid" | "paid" | "overdue" | "cancelled";

export interface ClientPortalSummary {
  client: ClientProfileRecord;
  metrics: {
    activeProjects: number;
    averageProjectProgress: number;
    upcomingMilestones: number;
    deliveriesAwaitingReview: number;
    pendingInvoices: number;
    paidInvoices: number;
    activeMaintenancePlans: number;
    upcomingRenewals: number;
    openSupportTickets: number;
    unreadNotifications: number;
  };
  recentProjectUpdates: ClientProjectRecord[];
  upcomingDeadlines: Array<{
    id: string;
    title: string;
    dueDate?: string;
    projectId: string;
    projectTitle: string;
  }>;
  recentInvoices: ClientInvoiceRecord[];
  deliveryProgress: ClientDeliveryRecord[];
  quickActions: Array<{
    label: string;
    href: string;
    kind: "project" | "delivery" | "invoice" | "payment" | "support";
  }>;
}

export interface ClientProfileRecord {
  userId: string;
  clientId: string;
  name: string;
  email: string;
  phone?: string;
  profileImage?: string;
  company?: string;
  country?: string;
  preferredContactMethod: "email" | "phone" | "whatsapp";
  timeZone?: string;
  notificationPreferences: {
    projectUpdates: boolean;
    invoices: boolean;
    payments: boolean;
    maintenance: boolean;
    support: boolean;
    security: boolean;
    email: boolean;
  };
  authProviders: Array<"local" | "google" | "linkedin">;
}

export interface ClientProjectRecord {
  id: string;
  slug: string;
  title: string;
  service: string;
  services: string[];
  status: string;
  progress: number;
  startDate: string;
  expectedDeliveryDate: string;
  lastUpdatedDate: string;
  summary?: string;
  scope?: string;
  approvedServices: string[];
  clientNotes?: string;
  latestMilestone?: string;
  projectManager?: string;
  liveUrl?: string;
  appUrl?: string;
}

export interface ClientDeliveryRecord {
  id: string;
  projectId: string;
  projectTitle?: string;
  overallProgress: number;
  status?: string;
  readyForReview: boolean;
  finalApprovedAt?: string;
  completionConfirmedAt?: string;
  deliveryDate?: string;
  liveWebsiteUrl?: string;
  appDownloadUrl?: string;
  deploymentDetails?: string;
  hostingDetails?: string;
  clientInstructions?: string;
  milestones: ClientDeliveryMilestoneRecord[];
  revisionRequests: ClientRevisionRequestRecord[];
  approvalActions: ClientDeliveryApprovalRecord[];
  files: ClientDeliveryFileRecord[];
  updatedAt: string;
}

export interface ClientDeliveryMilestoneRecord {
  id: string;
  title: string;
  description?: string;
  status: string;
  dueDate?: string;
  completedAt?: string;
  progress: number;
  notes?: string;
}

export interface ClientRevisionRequestRecord {
  id: string;
  category: string;
  description: string;
  priority: "low" | "normal" | "high" | "urgent";
  status: string;
  createdAt: string;
  resolvedAt?: string;
  attachments: ClientMediaReferenceRecord[];
}

export interface ClientDeliveryApprovalRecord {
  id: string;
  type: "milestone-approved" | "final-approved" | "completion-confirmed";
  milestoneId?: string;
  comment?: string;
  createdAt: string;
}

export interface ClientDeliveryFileRecord {
  id: string;
  name: string;
  type: string;
  sizeKB: number;
  category: string;
  downloadUrl?: string;
  addedAt: string;
}

export interface ClientInvoiceRecord {
  id: string;
  invoiceNumber: string;
  projectId?: string;
  projectTitle?: string;
  lineItems: Array<{
    id?: string;
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate: number;
    amount: number;
  }>;
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  total: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  status: ClientInvoiceStatus;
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
  createdAt: string;
  updatedAt: string;
}

export interface ClientPaymentRecord {
  id: string;
  projectId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  amount: number;
  currency: string;
  method: string;
  provider?: string;
  providerTransactionId?: string;
  status: string;
  paidAt?: string;
  failedAt?: string;
  refundedAmount: number;
  receiptMediaId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientMaintenancePlanRecord {
  id: string;
  name: string;
  projectId?: string;
  projectTitle?: string;
  description: string;
  includedServices: string[];
  billingCycle: string;
  amount: number;
  currency: string;
  startDate: string;
  renewalDate?: string;
  endDate?: string;
  status: string;
  supportHours?: string;
  responseSla?: string;
  clientNotes?: string;
  invoiceIds: string[];
  paymentIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ClientSupportTicketRecord {
  id: string;
  projectId?: string;
  maintenancePlanId?: string;
  subject: string;
  category: string;
  priority: "low" | "normal" | "high" | "urgent";
  status: string;
  messages: Array<{
    id: string;
    authorType: "client" | "admin" | "system";
    body: string;
    attachments: ClientMediaReferenceRecord[];
    createdAt: string;
  }>;
  attachments: ClientMediaReferenceRecord[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  closedAt?: string;
}

export interface ClientNotificationRecord {
  id: string;
  recipientRole?: "admin" | "employee" | "client" | "user";
  recipientUserId?: string;
  module?: string;
  type: string;
  title: string;
  body?: string;
  href: string;
  entityType?: string;
  entityId?: string;
  readAt?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface ClientMediaReferenceRecord {
  id?: string;
  mediaId?: string;
  name?: string;
  url?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface ClientListResult<T> {
  rows: T[];
  page: number;
  pageSize: number;
  total: number;
  unread?: number;
}

export interface ClientSecurityRecord {
  authProviders: Array<"local" | "google" | "linkedin">;
  activeSessions: Array<{
    id: string;
    current: boolean;
    expiresAt: string;
    lastUsedAt?: string;
    userAgent?: string;
    createdAt: string;
  }>;
  linkedAccounts: Array<{
    provider: "google" | "linkedin";
    providerEmail?: string;
    createdAt?: string;
  }>;
  accountDeletionRequestedAt?: string;
}
