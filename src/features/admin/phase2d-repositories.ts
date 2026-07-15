import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type DependencyList,
} from "react";
import { AdminApiError } from "./repositories";
import type {
  AdminNotificationRecord,
  AdminUserRecord,
  AnalyticsSummaryRecord,
  EmployeeAccessRecord,
  InvoiceRecord,
  MaintenancePlanRecord,
  NewsletterCampaignRecord,
  NewsletterSubscriberRecord,
  PaymentRecord,
  Phase2DListResult,
  SeoSettingsRecord,
  StorageHealthRecord,
  TrustedBrandRecord,
  WebsiteSettingsRecord,
} from "./phase2d-types";

interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

interface ApiFailure {
  success: false;
  error: { code: string; message: string; fieldErrors?: Record<string, string[]> };
}

type Topic =
  | "subscribers"
  | "campaigns"
  | "users"
  | "employees"
  | "payments"
  | "invoices"
  | "maintenancePlans"
  | "analytics"
  | "seoSettings"
  | "websiteSettings"
  | "notifications"
  | "storageHealth"
  | "trustedBrands";

type Listener = () => void;

const listeners = new Map<Topic, Set<Listener>>();
const loaded: Record<Topic, boolean> = {
  subscribers: false,
  campaigns: false,
  users: false,
  employees: false,
  payments: false,
  invoices: false,
  maintenancePlans: false,
  analytics: false,
  seoSettings: false,
  websiteSettings: false,
  notifications: false,
  storageHealth: false,
  trustedBrands: false,
};
const versions: Record<Topic, number> = {
  subscribers: 0,
  campaigns: 0,
  users: 0,
  employees: 0,
  payments: 0,
  invoices: 0,
  maintenancePlans: 0,
  analytics: 0,
  seoSettings: 0,
  websiteSettings: 0,
  notifications: 0,
  storageHealth: 0,
  trustedBrands: 0,
};
const inflight: Partial<Record<Topic, Promise<unknown>>> = {};
const cache = {
  subscribers: [] as NewsletterSubscriberRecord[],
  campaigns: [] as NewsletterCampaignRecord[],
  users: [] as AdminUserRecord[],
  employees: [] as EmployeeAccessRecord[],
  payments: [] as PaymentRecord[],
  invoices: [] as InvoiceRecord[],
  maintenancePlans: [] as MaintenancePlanRecord[],
  analytics: null as AnalyticsSummaryRecord | null,
  seoSettings: null as SeoSettingsRecord | null,
  websiteSettings: null as WebsiteSettingsRecord | null,
  notifications: [] as AdminNotificationRecord[],
  notificationsUnread: 0,
  notificationsSnapshot: {
    rows: [] as AdminNotificationRecord[],
    unread: 0,
  },
  storageHealth: null as StorageHealthRecord | null,
  trustedBrands: [] as TrustedBrandRecord[],
};

let csrfToken: string | null = null;

function subscribe(topic: Topic, listener: Listener): () => void {
  let set = listeners.get(topic);
  if (!set) {
    set = new Set();
    listeners.set(topic, set);
  }
  set.add(listener);
  return () => set!.delete(listener);
}

function emit(...topics: Topic[]) {
  topics.forEach((topic) => listeners.get(topic)?.forEach((listener) => listener()));
}

function markMutated(...topics: Topic[]) {
  topics.forEach((topic) => {
    versions[topic] += 1;
    loaded[topic] = false;
    delete inflight[topic];
  });
}

function syncNotificationsSnapshot() {
  cache.notificationsSnapshot = {
    rows: cache.notifications,
    unread: cache.notificationsUnread,
  };
}

function upsert<T extends { id: string }>(rows: T[], record: T): T[] {
  const index = rows.findIndex((row) => row.id === record.id);
  if (index < 0) return [record, ...rows];
  const next = rows.slice();
  next[index] = record;
  return next;
}

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  const response = await fetch("/api/auth/csrf", { credentials: "same-origin" });
  const payload = (await response.json()) as ApiSuccess<{ csrfToken: string }> | ApiFailure;
  if (!payload.success) throw new AdminApiError(payload.error);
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
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    if (!response.ok) throw new Error("Request failed.");
    return undefined as T;
  }
  const payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  if (!payload.success) {
    if (payload.error.code === "FORBIDDEN" || payload.error.code === "UNAUTHORIZED") {
      csrfToken = null;
    }
    throw new AdminApiError(payload.error);
  }
  return payload.data;
}

function formatQuery(params: Record<string, string | number | boolean | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  });
  const text = query.toString();
  return text ? `?${text}` : "";
}

async function loadList<T>(topic: Topic, path: string, assign: (rows: T[]) => void): Promise<T[]> {
  if (!inflight[topic]) {
    const version = versions[topic];
    inflight[topic] = requestJson<Phase2DListResult<T>>(path)
      .then((result) => {
        if (version === versions[topic]) {
          assign(result.rows);
          loaded[topic] = true;
          emit(topic);
        }
        return result.rows;
      })
      .finally(() => {
        delete inflight[topic];
      });
  }
  return inflight[topic] as Promise<T[]>;
}

function useRepo<T>(
  topic: Topic,
  read: () => T,
  hydrate: () => Promise<unknown>,
  deps: DependencyList = [],
): T {
  const subscribeToTopic = useCallback((listener: Listener) => subscribe(topic, listener), [topic]);
  const snapshot = useSyncExternalStore(subscribeToTopic, read, read);
  const hydrateRef = useRef(hydrate);

  useEffect(() => {
    hydrateRef.current = hydrate;
  }, [hydrate]);

  useEffect(() => {
    void hydrateRef.current().catch((error) => console.error(error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic, ...deps]);

  return snapshot;
}

function useRecord<T>(
  topic: Topic,
  getCached: () => T | null,
  hydrateList: () => Promise<unknown>,
  hydrateRecord: () => Promise<T>,
) {
  const subscribeToTopic = useCallback((listener: Listener) => subscribe(topic, listener), [topic]);
  const record = useSyncExternalStore(subscribeToTopic, getCached, getCached);
  const [loading, setLoading] = useState(() => !record);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setLoading(!getCached());
    setError(null);
    Promise.resolve()
      .then(async () => {
        if (!loaded[topic]) await hydrateList();
        if (!getCached()) await hydrateRecord();
      })
      .catch((caught) => {
        if (!cancelled)
          setError(caught instanceof Error ? caught.message : "Unable to load record.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [getCached, hydrateList, hydrateRecord, topic]);
  return useMemo(() => ({ record, loading, error }), [record, loading, error]);
}

function crudRepo<T extends { id: string }>(
  topic: Topic,
  path: string,
  getRows: () => T[],
  setRows: (rows: T[]) => void,
) {
  return {
    fetchAll(params: Record<string, string | number | boolean | undefined> = {}) {
      return loadList<T>(
        topic,
        `${path}${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
        setRows,
      );
    },
    async fetchById(id: string) {
      const record = await requestJson<T>(`${path}/${encodeURIComponent(id)}`);
      markMutated(topic);
      setRows(upsert(getRows(), record));
      loaded[topic] = true;
      emit(topic);
      return record;
    },
    getAll: getRows,
    getById: (id: string) => getRows().find((item) => item.id === id) ?? null,
    async create(input: Record<string, unknown>) {
      const record = await requestJson<T>(path, { method: "POST", body: JSON.stringify(input) });
      markMutated(topic, "analytics");
      setRows(upsert(getRows(), record));
      loaded[topic] = true;
      emit(topic);
      return record;
    },
    async update(id: string, patch: Record<string, unknown>) {
      const record = await requestJson<T>(`${path}/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      markMutated(topic, "analytics");
      setRows(upsert(getRows(), record));
      emit(topic);
      return record;
    },
    async delete(id: string) {
      await requestJson<{ ok: true }>(`${path}/${encodeURIComponent(id)}`, {
        method: "DELETE",
        body: JSON.stringify({}),
      });
      markMutated(topic, "analytics");
      setRows(getRows().filter((item) => item.id !== id));
      emit(topic);
    },
  };
}

export const subscribersRepo = {
  ...crudRepo<NewsletterSubscriberRecord>(
    "subscribers",
    "/api/admin/newsletter/subscribers",
    () => cache.subscribers,
    (rows) => {
      cache.subscribers = rows;
    },
  ),
  async bulk(input: { ids: string[]; tag?: string; status?: string; delete?: boolean }) {
    await requestJson<{ ok: true }>("/api/admin/newsletter/subscribers/bulk", {
      method: "POST",
      body: JSON.stringify(input),
    });
    markMutated("subscribers", "analytics");
    await this.fetchAll();
  },
};

export const campaignsRepo = {
  ...crudRepo<NewsletterCampaignRecord>(
    "campaigns",
    "/api/admin/newsletter/campaigns",
    () => cache.campaigns,
    (rows) => {
      cache.campaigns = rows;
    },
  ),
  async action(id: string, input: Record<string, unknown>) {
    const result = await requestJson<
      NewsletterCampaignRecord | { ok: true; delivered?: boolean; message?: string }
    >(`/api/admin/newsletter/campaigns/${encodeURIComponent(id)}/action`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    markMutated("campaigns", "notifications", "analytics");
    if ("id" in result) {
      cache.campaigns = upsert(cache.campaigns, result);
      emit("campaigns");
    }
    return result;
  },
};

export const usersRepo = {
  ...crudRepo<AdminUserRecord>(
    "users",
    "/api/admin/users",
    () => cache.users,
    (rows) => {
      cache.users = rows;
    },
  ),
  async revokeSessions(userId: string, sessionId?: string) {
    const record = await requestJson<AdminUserRecord>(
      `/api/admin/users/${encodeURIComponent(userId)}/sessions`,
      { method: "POST", body: JSON.stringify({ sessionId }) },
    );
    cache.users = upsert(cache.users, record);
    emit("users");
    return record;
  },
};

export const employeesRepo = {
  ...crudRepo<EmployeeAccessRecord>(
    "employees",
    "/api/admin/employees",
    () => cache.employees,
    (rows) => {
      cache.employees = rows;
    },
  ),
  async preset(preset: string) {
    return requestJson<{ preset: string; permissions: EmployeeAccessRecord["permissions"] }>(
      `/api/admin/employees/presets/${encodeURIComponent(preset)}`,
    );
  },
};

export const paymentsRepo = crudRepo<PaymentRecord>(
  "payments",
  "/api/admin/payments",
  () => cache.payments,
  (rows) => {
    cache.payments = rows;
  },
);

export const invoicesRepo = crudRepo<InvoiceRecord>(
  "invoices",
  "/api/admin/invoices",
  () => cache.invoices,
  (rows) => {
    cache.invoices = rows;
  },
);

export const maintenancePlansRepo = crudRepo<MaintenancePlanRecord>(
  "maintenancePlans",
  "/api/admin/maintenance-plans",
  () => cache.maintenancePlans,
  (rows) => {
    cache.maintenancePlans = rows;
  },
);

export const analyticsRepo = {
  async fetch(params: Record<string, string | undefined> = {}) {
    const data = await requestJson<AnalyticsSummaryRecord>(
      `/api/admin/analytics${formatQuery(params)}`,
    );
    cache.analytics = data;
    loaded.analytics = true;
    emit("analytics");
    return data;
  },
  get: () => cache.analytics,
};

export const seoSettingsRepo = {
  async fetch() {
    const data = await requestJson<SeoSettingsRecord>("/api/admin/seo-settings");
    cache.seoSettings = data;
    loaded.seoSettings = true;
    emit("seoSettings");
    return data;
  },
  get: () => cache.seoSettings,
  async update(input: Record<string, unknown>) {
    const data = await requestJson<SeoSettingsRecord>("/api/admin/seo-settings", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    cache.seoSettings = data;
    emit("seoSettings");
    return data;
  },
};

export const websiteSettingsRepo = {
  async fetch() {
    const data = await requestJson<WebsiteSettingsRecord>("/api/admin/website-settings");
    cache.websiteSettings = data;
    loaded.websiteSettings = true;
    emit("websiteSettings");
    return data;
  },
  get: () => cache.websiteSettings,
  async update(input: Record<string, unknown>) {
    const data = await requestJson<WebsiteSettingsRecord>("/api/admin/website-settings", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    cache.websiteSettings = data;
    emit("websiteSettings");
    return data;
  },
};

export const notificationsRepo = {
  async fetchAll(params: Record<string, string | number | boolean | undefined> = {}) {
    const data = await requestJson<Phase2DListResult<AdminNotificationRecord> & { unread: number }>(
      `/api/admin/notifications${formatQuery({ pageSize: params.pageSize ?? 10, ...params })}`,
    );
    cache.notifications = data.rows;
    cache.notificationsUnread = data.unread;
    syncNotificationsSnapshot();
    loaded.notifications = true;
    emit("notifications");
    return data.rows;
  },
  getAll: () => cache.notifications,
  getUnreadCount: () => cache.notificationsUnread,
  async markRead(id: string) {
    const record = await requestJson<AdminNotificationRecord>(
      `/api/admin/notifications/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify({}) },
    );
    cache.notifications = upsert(cache.notifications, record);
    cache.notificationsUnread = Math.max(0, cache.notificationsUnread - 1);
    syncNotificationsSnapshot();
    emit("notifications");
    return record;
  },
  async markAllRead() {
    await requestJson<{ ok: true }>("/api/admin/notifications/mark-all", {
      method: "POST",
      body: JSON.stringify({}),
    });
    cache.notifications = cache.notifications.map((notification) => ({
      ...notification,
      readAt: notification.readAt ?? new Date().toISOString(),
    }));
    cache.notificationsUnread = 0;
    syncNotificationsSnapshot();
    emit("notifications");
  },
  async delete(id: string) {
    await requestJson<{ ok: true }>(`/api/admin/notifications/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
    cache.notifications = cache.notifications.filter((notification) => notification.id !== id);
    syncNotificationsSnapshot();
    emit("notifications");
  },
};

export const storageHealthRepo = {
  async fetch() {
    const data = await requestJson<StorageHealthRecord>("/api/admin/media/storage-health");
    cache.storageHealth = data;
    loaded.storageHealth = true;
    emit("storageHealth");
    return data;
  },
  get: () => cache.storageHealth,
};

export const trustedBrandsRepo = {
  ...crudRepo<TrustedBrandRecord>(
    "trustedBrands",
    "/api/admin/trusted-brands",
    () => cache.trustedBrands,
    (rows) => {
      cache.trustedBrands = rows;
    },
  ),
  async bulk(input: { ids: string[]; active?: boolean; delete?: boolean }) {
    await requestJson<{ ok: true }>("/api/admin/trusted-brands/bulk", {
      method: "POST",
      body: JSON.stringify(input),
    });
    markMutated("trustedBrands");
    await this.fetchAll();
  },
};

export function useNewsletterSubscribers() {
  return useRepo(
    "subscribers",
    () => subscribersRepo.getAll(),
    () => subscribersRepo.fetchAll(),
  );
}

export function useNewsletterSubscriber(subscriberId: string) {
  const getCached = useCallback(() => subscribersRepo.getById(subscriberId), [subscriberId]);
  const hydrateList = useCallback(() => subscribersRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => subscribersRepo.fetchById(subscriberId), [subscriberId]);
  return useRecord("subscribers", getCached, hydrateList, hydrateRecord);
}

export function useNewsletterCampaigns() {
  return useRepo(
    "campaigns",
    () => campaignsRepo.getAll(),
    () => campaignsRepo.fetchAll(),
  );
}

export function useNewsletterCampaign(campaignId: string) {
  const getCached = useCallback(() => campaignsRepo.getById(campaignId), [campaignId]);
  const hydrateList = useCallback(() => campaignsRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => campaignsRepo.fetchById(campaignId), [campaignId]);
  return useRecord("campaigns", getCached, hydrateList, hydrateRecord);
}

export function useAdminUsers() {
  return useRepo(
    "users",
    () => usersRepo.getAll(),
    () => usersRepo.fetchAll(),
  );
}

export function useEmployeeAccessList() {
  return useRepo(
    "employees",
    () => employeesRepo.getAll(),
    () => employeesRepo.fetchAll(),
  );
}

export function useEmployeeAccess(employeeId: string) {
  const getCached = useCallback(() => employeesRepo.getById(employeeId), [employeeId]);
  const hydrateList = useCallback(() => employeesRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => employeesRepo.fetchById(employeeId), [employeeId]);
  return useRecord("employees", getCached, hydrateList, hydrateRecord);
}

export function useAdminUser(userId: string) {
  const getCached = useCallback(() => usersRepo.getById(userId), [userId]);
  const hydrateList = useCallback(() => usersRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => usersRepo.fetchById(userId), [userId]);
  return useRecord("users", getCached, hydrateList, hydrateRecord);
}

export function usePayments() {
  return useRepo(
    "payments",
    () => paymentsRepo.getAll(),
    () => paymentsRepo.fetchAll(),
  );
}

export function usePayment(paymentId: string) {
  const getCached = useCallback(() => paymentsRepo.getById(paymentId), [paymentId]);
  const hydrateList = useCallback(() => paymentsRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => paymentsRepo.fetchById(paymentId), [paymentId]);
  return useRecord("payments", getCached, hydrateList, hydrateRecord);
}

export function useInvoices() {
  return useRepo(
    "invoices",
    () => invoicesRepo.getAll(),
    () => invoicesRepo.fetchAll(),
  );
}

export function useInvoice(invoiceId: string) {
  const getCached = useCallback(() => invoicesRepo.getById(invoiceId), [invoiceId]);
  const hydrateList = useCallback(() => invoicesRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => invoicesRepo.fetchById(invoiceId), [invoiceId]);
  return useRecord("invoices", getCached, hydrateList, hydrateRecord);
}

export function useMaintenancePlans() {
  return useRepo(
    "maintenancePlans",
    () => maintenancePlansRepo.getAll(),
    () => maintenancePlansRepo.fetchAll(),
  );
}

export function useMaintenancePlan(planId: string) {
  const getCached = useCallback(() => maintenancePlansRepo.getById(planId), [planId]);
  const hydrateList = useCallback(() => maintenancePlansRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => maintenancePlansRepo.fetchById(planId), [planId]);
  return useRecord("maintenancePlans", getCached, hydrateList, hydrateRecord);
}

export function useAnalyticsSummary(params: Record<string, string | undefined> = {}) {
  const key = JSON.stringify(params);
  return useRepo(
    "analytics",
    () => analyticsRepo.get(),
    () => analyticsRepo.fetch(JSON.parse(key) as Record<string, string | undefined>),
    [key],
  );
}

export function useSeoSettings() {
  return useRepo(
    "seoSettings",
    () => seoSettingsRepo.get(),
    () => seoSettingsRepo.fetch(),
  );
}

export function useWebsiteSettings() {
  return useRepo(
    "websiteSettings",
    () => websiteSettingsRepo.get(),
    () => websiteSettingsRepo.fetch(),
  );
}

export function useAdminNotifications() {
  return useRepo(
    "notifications",
    () => cache.notificationsSnapshot,
    () => notificationsRepo.fetchAll(),
  );
}

export function useStorageHealth() {
  return useRepo(
    "storageHealth",
    () => storageHealthRepo.get(),
    () => storageHealthRepo.fetch(),
  );
}

export function useTrustedBrands() {
  return useRepo(
    "trustedBrands",
    () => trustedBrandsRepo.getAll(),
    () => trustedBrandsRepo.fetchAll(),
  );
}

export function useTrustedBrand(brandId: string) {
  const getCached = useCallback(() => trustedBrandsRepo.getById(brandId), [brandId]);
  const hydrateList = useCallback(() => trustedBrandsRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => trustedBrandsRepo.fetchById(brandId), [brandId]);
  return useRecord("trustedBrands", getCached, hydrateList, hydrateRecord);
}

export async function refreshPhase2DData() {
  await Promise.all([
    subscribersRepo.fetchAll(),
    campaignsRepo.fetchAll(),
    usersRepo.fetchAll(),
    employeesRepo.fetchAll(),
    paymentsRepo.fetchAll(),
    invoicesRepo.fetchAll(),
    maintenancePlansRepo.fetchAll(),
    analyticsRepo.fetch(),
    notificationsRepo.fetchAll(),
    storageHealthRepo.fetch(),
    trustedBrandsRepo.fetchAll(),
  ]);
}
