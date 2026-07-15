import type {
  ClientDeliveryRecord,
  ClientInvoiceRecord,
  ClientListResult,
  ClientMaintenancePlanRecord,
  ClientNotificationRecord,
  ClientPaymentRecord,
  ClientPortalSummary,
  ClientProfileRecord,
  ClientProjectRecord,
  ClientSecurityRecord,
  ClientSupportTicketRecord,
} from "./types";

interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export class ClientApiError extends Error {
  code: string;
  fieldErrors?: Record<string, string[]>;

  constructor(error: ApiFailure["error"]) {
    super(error.message);
    this.name = "ClientApiError";
    this.code = error.code;
    this.fieldErrors = error.fieldErrors;
  }
}

let csrfToken: string | null = null;

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  const response = await fetch("/api/auth/csrf", { credentials: "same-origin" });
  const payload = (await response.json()) as ApiSuccess<{ csrfToken: string }> | ApiFailure;
  if (!payload.success) throw new ClientApiError(payload.error);
  csrfToken = payload.data.csrfToken;
  return csrfToken;
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (method !== "GET" && method !== "HEAD") {
    headers.set("content-type", "application/json");
    headers.set("x-csrf-token", await getCsrfToken());
  }
  const response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  const payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  if (!payload.success) {
    if (payload.error.code === "FORBIDDEN" || payload.error.code === "UNAUTHORIZED")
      csrfToken = null;
    throw new ClientApiError(payload.error);
  }
  return payload.data;
}

function query(params: Record<string, string | number | boolean | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const clientApi = {
  dashboard: () => requestJson<ClientPortalSummary>("/api/client/dashboard"),
  projects: () => requestJson<ClientListResult<ClientProjectRecord>>("/api/client/projects"),
  project: (projectId: string) =>
    requestJson<{
      project: ClientProjectRecord;
      delivery: ClientDeliveryRecord | null;
      invoices: ClientInvoiceRecord[];
      maintenancePlans: ClientMaintenancePlanRecord[];
    }>(`/api/client/projects/${encodeURIComponent(projectId)}`),
  deliveries: () => requestJson<ClientListResult<ClientDeliveryRecord>>("/api/client/deliveries"),
  delivery: (deliveryId: string) =>
    requestJson<ClientDeliveryRecord>(`/api/client/deliveries/${encodeURIComponent(deliveryId)}`),
  requestRevision: (
    deliveryId: string,
    input: { category: string; description: string; priority: string; attachments?: unknown[] },
  ) =>
    requestJson<ClientDeliveryRecord>(
      `/api/client/deliveries/${encodeURIComponent(deliveryId)}/revisions`,
      { method: "POST", body: JSON.stringify({ ...input, attachments: input.attachments ?? [] }) },
    ),
  approveDelivery: (
    deliveryId: string,
    input: { type: string; milestoneId?: string; confirmFinal?: boolean; comment?: string },
  ) =>
    requestJson<ClientDeliveryRecord>(
      `/api/client/deliveries/${encodeURIComponent(deliveryId)}/approval`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  invoices: (params: { status?: string } = {}) =>
    requestJson<ClientListResult<ClientInvoiceRecord>>(`/api/client/invoices${query(params)}`),
  invoice: (invoiceId: string) =>
    requestJson<{ invoice: ClientInvoiceRecord; payments: ClientPaymentRecord[] }>(
      `/api/client/invoices/${encodeURIComponent(invoiceId)}`,
    ),
  payments: () => requestJson<ClientListResult<ClientPaymentRecord>>("/api/client/payments"),
  createPaymentOrder: (invoiceId: string) =>
    requestJson<{
      orderId: string;
      amount: number;
      currency: string;
      keyId: string;
      invoiceId: string;
      paymentId: string;
    }>("/api/client/payments/orders", { method: "POST", body: JSON.stringify({ invoiceId }) }),
  verifyPayment: (input: {
    invoiceId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) =>
    requestJson<ClientPaymentRecord>("/api/client/payments/verify", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  maintenance: () =>
    requestJson<ClientListResult<ClientMaintenancePlanRecord>>("/api/client/maintenance"),
  maintenancePlan: (planId: string) =>
    requestJson<{
      plan: ClientMaintenancePlanRecord;
      invoices: ClientInvoiceRecord[];
      payments: ClientPaymentRecord[];
    }>(`/api/client/maintenance/${encodeURIComponent(planId)}`),
  requestMaintenance: (planId: string, input: { action: string; message?: string }) =>
    requestJson<ClientSupportTicketRecord>(
      `/api/client/maintenance/${encodeURIComponent(planId)}/request`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  supportTickets: () =>
    requestJson<ClientListResult<ClientSupportTicketRecord>>("/api/client/support"),
  supportTicket: (ticketId: string) =>
    requestJson<ClientSupportTicketRecord>(`/api/client/support/${encodeURIComponent(ticketId)}`),
  createSupportTicket: (input: {
    projectId?: string;
    maintenancePlanId?: string;
    subject: string;
    category: string;
    priority: string;
    message: string;
    attachments?: unknown[];
  }) =>
    requestJson<ClientSupportTicketRecord>("/api/client/support", {
      method: "POST",
      body: JSON.stringify({ ...input, attachments: input.attachments ?? [] }),
    }),
  replySupportTicket: (ticketId: string, input: { message: string; attachments?: unknown[] }) =>
    requestJson<ClientSupportTicketRecord>(`/api/client/support/${encodeURIComponent(ticketId)}`, {
      method: "POST",
      body: JSON.stringify({ ...input, attachments: input.attachments ?? [] }),
    }),
  updateSupportTicketStatus: (ticketId: string, status: "open" | "closed") =>
    requestJson<ClientSupportTicketRecord>(`/api/client/support/${encodeURIComponent(ticketId)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  notifications: (params: { status?: string } = {}) =>
    requestJson<ClientListResult<ClientNotificationRecord>>(
      `/api/client/notifications${query(params)}`,
    ),
  markNotificationRead: (notificationId: string) =>
    requestJson<ClientNotificationRecord>(
      `/api/client/notifications/${encodeURIComponent(notificationId)}`,
      { method: "PATCH", body: JSON.stringify({}) },
    ),
  markAllNotificationsRead: () =>
    requestJson<{ ok: true }>("/api/client/notifications/mark-all", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  profile: () => requestJson<ClientProfileRecord>("/api/client/profile"),
  updateProfile: (input: ClientProfileRecord) =>
    requestJson<ClientProfileRecord>("/api/client/profile", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  security: () => requestJson<ClientSecurityRecord>("/api/client/security"),
  changePassword: (input: { currentPassword?: string; newPassword: string }) =>
    requestJson<{ ok: true }>("/api/client/security/password", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  revokeOtherSessions: () =>
    requestJson<ClientSecurityRecord>("/api/client/security/sessions", {
      method: "POST",
      body: JSON.stringify({ revokeOtherSessions: true }),
    }),
  requestAccountDeletion: (input: { reason?: string; confirmation: string }) =>
    requestJson<{ ok: true }>("/api/client/security/account-deletion", {
      method: "POST",
      body: JSON.stringify(input),
    }),
};
