import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type {
  ClientRecord,
  ContactMessageRecord,
  DeliveryRecord,
  LeadRecord,
  Milestone,
  ProjectRecord,
  QuoteRequestRecord,
  ServiceRecord,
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

interface ListResult<T> {
  rows: T[];
  page: number;
  pageSize: number;
  total: number;
}

type Listener = () => void;
type Topic =
  | "services"
  | "projects"
  | "deliveries"
  | "leads"
  | "contactMessages"
  | "quoteRequests"
  | "clients";

const listeners = new Map<Topic, Set<Listener>>();
const cache = {
  services: [] as ServiceRecord[],
  projects: [] as ProjectRecord[],
  deliveries: [] as DeliveryRecord[],
  leads: [] as LeadRecord[],
  contactMessages: [] as ContactMessageRecord[],
  quoteRequests: [] as QuoteRequestRecord[],
  clients: [] as ClientRecord[],
};
const loaded: Record<Topic, boolean> = {
  services: false,
  projects: false,
  deliveries: false,
  leads: false,
  contactMessages: false,
  quoteRequests: false,
  clients: false,
};
const inflight: Partial<Record<Topic, Promise<unknown>>> = {};
const topicVersion: Record<Topic, number> = {
  services: 0,
  projects: 0,
  deliveries: 0,
  leads: 0,
  contactMessages: 0,
  quoteRequests: 0,
  clients: 0,
};

let csrfToken: string | null = null;

export class AdminApiError extends Error {
  code: string;
  fieldErrors?: Record<string, string[]>;

  constructor(error: ApiFailure["error"]) {
    super(error.message);
    this.name = "AdminApiError";
    this.code = error.code;
    this.fieldErrors = error.fieldErrors;
  }
}

function subscribe(topic: Topic, listener: Listener): () => void {
  let set = listeners.get(topic);
  if (!set) {
    set = new Set();
    listeners.set(topic, set);
  }
  set.add(listener);
  return () => set!.delete(listener);
}

function emit(topic: Topic) {
  listeners.get(topic)?.forEach((listener) => listener());
}

function upsert<T extends { id?: string; projectId?: string }>(
  rows: T[],
  record: T,
  key: keyof T,
): T[] {
  const value = record[key];
  const idx = rows.findIndex((row) => row[key] === value);
  if (idx < 0) return [record, ...rows];
  const next = rows.slice();
  next[idx] = record;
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

async function loadTopic<T>(topic: Topic, path: string, assign: (rows: T[]) => void): Promise<T[]> {
  if (!inflight[topic]) {
    const version = topicVersion[topic];
    inflight[topic] = requestJson<ListResult<T>>(path)
      .then((result) => {
        if (version === topicVersion[topic]) {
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

function markMutated(topic: Topic) {
  topicVersion[topic] += 1;
  delete inflight[topic];
}

function computeOverallProgress(milestones: Milestone[]): number {
  if (!milestones.length) return 0;
  return Math.round(
    milestones.reduce((sum, milestone) => sum + (milestone.progress || 0), 0) / milestones.length,
  );
}

type AdminListParams = {
  search?: string;
  status?: string;
  source?: string;
  service?: string;
  sort?: string;
  pageSize?: number;
};

function useRepo<T>(topic: Topic, read: () => T, hydrate: () => Promise<unknown>): T {
  const subscribeToTopic = useCallback((listener: Listener) => subscribe(topic, listener), [topic]);
  const snapshot = useSyncExternalStore(subscribeToTopic, read, read);

  useEffect(() => {
    void hydrate().catch((error) => {
      console.error(error);
    });
  }, [hydrate]);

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

// --- services --------------------------------------------------------------

export const servicesRepo = {
  async fetchAll(params: { search?: string; published?: boolean; pageSize?: number } = {}) {
    return loadTopic<ServiceRecord>(
      "services",
      `/api/admin/services${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
      (rows) => {
        cache.services = rows;
      },
    );
  },
  async fetchById(id: string) {
    const record = await requestJson<ServiceRecord>(
      `/api/admin/services/${encodeURIComponent(id)}`,
    );
    markMutated("services");
    cache.services = upsert(cache.services, record, "id");
    loaded.services = true;
    emit("services");
    return record;
  },
  getAll(): ServiceRecord[] {
    return cache.services;
  },
  getById(id: string): ServiceRecord | null {
    return cache.services.find((service) => service.id === id) ?? null;
  },
  getBySlug(slug: string): ServiceRecord | null {
    return cache.services.find((service) => service.slug === slug) ?? null;
  },
  async create(input: Partial<ServiceRecord> & { title: string }): Promise<ServiceRecord> {
    const record = await requestJson<ServiceRecord>("/api/admin/services", {
      method: "POST",
      body: JSON.stringify(input),
    });
    markMutated("services");
    cache.services = upsert(cache.services, record, "id");
    loaded.services = true;
    emit("services");
    return record;
  },
  async update(id: string, patch: Partial<ServiceRecord>): Promise<ServiceRecord> {
    const record = await requestJson<ServiceRecord>(
      `/api/admin/services/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      },
    );
    markMutated("services");
    cache.services = upsert(cache.services, record, "id");
    emit("services");
    return record;
  },
  async delete(id: string): Promise<void> {
    await requestJson<{ ok: true }>(`/api/admin/services/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
    markMutated("services");
    cache.services = cache.services.filter((service) => service.id !== id);
    emit("services");
  },
  async duplicate(id: string): Promise<ServiceRecord> {
    const record = await requestJson<ServiceRecord>(
      `/api/admin/services/${encodeURIComponent(id)}/duplicate`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    );
    markMutated("services");
    cache.services = upsert(cache.services, record, "id");
    emit("services");
    return record;
  },
  async bulkUpdate(ids: string[], patch: Partial<ServiceRecord>): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/services/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
    markMutated("services");
    const now = new Date().toISOString();
    cache.services = cache.services.map((service) =>
      ids.includes(service.id) ? { ...service, ...patch, updatedAt: now } : service,
    );
    emit("services");
  },
  async bulkDelete(ids: string[]): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/services/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, delete: true }),
    });
    markMutated("services");
    const idSet = new Set(ids);
    cache.services = cache.services.filter((service) => !idSet.has(service.id));
    emit("services");
  },
  async reorder(orderedIds: string[]): Promise<void> {
    const ordered = orderedIds
      .map((id, displayOrder) => ({ id, displayOrder }))
      .filter(({ id }) => cache.services.some((service) => service.id === id));
    await Promise.all(ordered.map(({ id, displayOrder }) => this.update(id, { displayOrder })));
  },
  subscribe(listener: Listener) {
    return subscribe("services", listener);
  },
};

// --- projects --------------------------------------------------------------

export const projectsRepo = {
  async fetchAll(params: { search?: string; published?: boolean; pageSize?: number } = {}) {
    return loadTopic<ProjectRecord>(
      "projects",
      `/api/admin/projects${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
      (rows) => {
        cache.projects = rows;
      },
    );
  },
  async fetchById(id: string) {
    const record = await requestJson<ProjectRecord>(
      `/api/admin/projects/${encodeURIComponent(id)}`,
    );
    markMutated("projects");
    cache.projects = upsert(cache.projects, record, "id");
    loaded.projects = true;
    emit("projects");
    return record;
  },
  getAll(): ProjectRecord[] {
    return cache.projects;
  },
  getById(id: string): ProjectRecord | null {
    return cache.projects.find((project) => project.id === id) ?? null;
  },
  async create(
    input: Partial<ProjectRecord> & { title: string; clientName: string },
  ): Promise<ProjectRecord> {
    const record = await requestJson<ProjectRecord>("/api/admin/projects", {
      method: "POST",
      body: JSON.stringify(input),
    });
    markMutated("projects");
    cache.projects = upsert(cache.projects, record, "id");
    loaded.projects = true;
    emit("projects");
    void deliveriesRepo.fetchAll().catch((error) => console.error(error));
    return record;
  },
  async update(id: string, patch: Partial<ProjectRecord>): Promise<ProjectRecord> {
    const record = await requestJson<ProjectRecord>(
      `/api/admin/projects/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      },
    );
    markMutated("projects");
    cache.projects = upsert(cache.projects, record, "id");
    emit("projects");
    return record;
  },
  async delete(id: string): Promise<void> {
    await requestJson<{ ok: true }>(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
    markMutated("projects");
    markMutated("deliveries");
    cache.projects = cache.projects.filter((project) => project.id !== id);
    cache.deliveries = cache.deliveries.filter((delivery) => delivery.projectId !== id);
    emit("projects");
    emit("deliveries");
  },
  async duplicate(id: string): Promise<ProjectRecord> {
    const record = await requestJson<ProjectRecord>(
      `/api/admin/projects/${encodeURIComponent(id)}/duplicate`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    );
    markMutated("projects");
    cache.projects = upsert(cache.projects, record, "id");
    emit("projects");
    void deliveriesRepo.fetchAll().catch((error) => console.error(error));
    return record;
  },
  async bulkUpdate(ids: string[], patch: Partial<ProjectRecord>): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/projects/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
    markMutated("projects");
    const now = new Date().toISOString();
    cache.projects = cache.projects.map((project) =>
      ids.includes(project.id) ? { ...project, ...patch, updatedAt: now } : project,
    );
    emit("projects");
  },
  async bulkDelete(ids: string[]): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/projects/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, delete: true }),
    });
    markMutated("projects");
    markMutated("deliveries");
    const idSet = new Set(ids);
    cache.projects = cache.projects.filter((project) => !idSet.has(project.id));
    cache.deliveries = cache.deliveries.filter((delivery) => !idSet.has(delivery.projectId));
    emit("projects");
    emit("deliveries");
  },
  subscribe(listener: Listener) {
    return subscribe("projects", listener);
  },
};

// --- deliveries ------------------------------------------------------------

export const deliveriesRepo = {
  async fetchAll(params: { pageSize?: number } = {}) {
    return loadTopic<DeliveryRecord>(
      "deliveries",
      `/api/admin/deliveries${formatQuery({ pageSize: params.pageSize ?? 100 })}`,
      (rows) => {
        cache.deliveries = rows;
      },
    );
  },
  async fetchByProjectId(projectId: string) {
    const record = await requestJson<DeliveryRecord>(
      `/api/admin/deliveries/${encodeURIComponent(projectId)}`,
    );
    markMutated("deliveries");
    cache.deliveries = upsert(cache.deliveries, record, "projectId");
    loaded.deliveries = true;
    emit("deliveries");
    return record;
  },
  getAll(): DeliveryRecord[] {
    return cache.deliveries;
  },
  getByProjectId(projectId: string): DeliveryRecord | null {
    return cache.deliveries.find((delivery) => delivery.projectId === projectId) ?? null;
  },
  async update(projectId: string, patch: Partial<DeliveryRecord>): Promise<DeliveryRecord> {
    const record = await requestJson<DeliveryRecord>(
      `/api/admin/deliveries/${encodeURIComponent(projectId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      },
    );
    markMutated("deliveries");
    cache.deliveries = upsert(cache.deliveries, record, "projectId");
    emit("deliveries");
    return record;
  },
  async upsertMilestone(projectId: string, milestone: Milestone): Promise<DeliveryRecord | null> {
    const delivery = this.getByProjectId(projectId) ?? (await this.fetchByProjectId(projectId));
    if (!delivery) return null;
    const idx = delivery.milestones.findIndex((item) => item.id === milestone.id);
    const milestones =
      idx >= 0
        ? delivery.milestones.map((item) => (item.id === milestone.id ? milestone : item))
        : [...delivery.milestones, milestone];
    return this.update(projectId, {
      milestones,
      overallProgress: computeOverallProgress(milestones),
    });
  },
  async removeMilestone(projectId: string, milestoneId: string): Promise<DeliveryRecord | null> {
    const delivery = this.getByProjectId(projectId) ?? (await this.fetchByProjectId(projectId));
    if (!delivery) return null;
    const milestones = delivery.milestones.filter((milestone) => milestone.id !== milestoneId);
    return this.update(projectId, {
      milestones,
      overallProgress: computeOverallProgress(milestones),
    });
  },
  subscribe(listener: Listener) {
    return subscribe("deliveries", listener);
  },
};

// --- phase 2B: leads -------------------------------------------------------

export const leadsRepo = {
  async fetchAll(params: AdminListParams = {}) {
    return loadTopic<LeadRecord>(
      "leads",
      `/api/admin/leads${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
      (rows) => {
        cache.leads = rows;
      },
    );
  },
  async fetchById(id: string) {
    const record = await requestJson<LeadRecord>(`/api/admin/leads/${encodeURIComponent(id)}`);
    markMutated("leads");
    cache.leads = upsert(cache.leads, record, "id");
    loaded.leads = true;
    emit("leads");
    return record;
  },
  getAll(): LeadRecord[] {
    return cache.leads;
  },
  getById(id: string): LeadRecord | null {
    return cache.leads.find((lead) => lead.id === id) ?? null;
  },
  async create(input: Partial<LeadRecord> & { name: string; email: string }): Promise<LeadRecord> {
    const record = await requestJson<LeadRecord>("/api/admin/leads", {
      method: "POST",
      body: JSON.stringify(input),
    });
    markMutated("leads");
    cache.leads = upsert(cache.leads, record, "id");
    loaded.leads = true;
    emit("leads");
    return record;
  },
  async update(id: string, patch: Partial<LeadRecord>): Promise<LeadRecord> {
    const record = await requestJson<LeadRecord>(`/api/admin/leads/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    markMutated("leads");
    cache.leads = upsert(cache.leads, record, "id");
    emit("leads");
    return record;
  },
  async addNote(id: string, body: string): Promise<LeadRecord> {
    const record = await requestJson<LeadRecord>(
      `/api/admin/leads/${encodeURIComponent(id)}/notes`,
      {
        method: "POST",
        body: JSON.stringify({ body }),
      },
    );
    markMutated("leads");
    cache.leads = upsert(cache.leads, record, "id");
    emit("leads");
    return record;
  },
  async convertToClient(id: string) {
    const result = await requestJson<{ lead: LeadRecord; client: ClientRecord }>(
      `/api/admin/leads/${encodeURIComponent(id)}/convert`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    );
    markMutated("leads");
    markMutated("clients");
    cache.leads = upsert(cache.leads, result.lead, "id");
    cache.clients = upsert(cache.clients, result.client, "id");
    loaded.clients = true;
    emit("leads");
    emit("clients");
    return result;
  },
  async delete(id: string): Promise<void> {
    await requestJson<{ ok: true }>(`/api/admin/leads/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
    markMutated("leads");
    cache.leads = cache.leads.filter((lead) => lead.id !== id);
    emit("leads");
  },
  async bulkUpdate(ids: string[], patch: Partial<LeadRecord>): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/leads/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
    markMutated("leads");
    const now = new Date().toISOString();
    cache.leads = cache.leads.map((lead) =>
      ids.includes(lead.id) ? { ...lead, ...patch, updatedAt: now } : lead,
    );
    emit("leads");
  },
  async bulkDelete(ids: string[]): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/leads/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, delete: true }),
    });
    markMutated("leads");
    const idSet = new Set(ids);
    cache.leads = cache.leads.filter((lead) => !idSet.has(lead.id));
    emit("leads");
  },
  subscribe(listener: Listener) {
    return subscribe("leads", listener);
  },
};

// --- phase 2B: contact messages ------------------------------------------

export const contactMessagesRepo = {
  async fetchAll(params: AdminListParams = {}) {
    return loadTopic<ContactMessageRecord>(
      "contactMessages",
      `/api/admin/contact-messages${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
      (rows) => {
        cache.contactMessages = rows;
      },
    );
  },
  async fetchById(id: string) {
    const record = await requestJson<ContactMessageRecord>(
      `/api/admin/contact-messages/${encodeURIComponent(id)}`,
    );
    markMutated("contactMessages");
    cache.contactMessages = upsert(cache.contactMessages, record, "id");
    loaded.contactMessages = true;
    emit("contactMessages");
    return record;
  },
  getAll(): ContactMessageRecord[] {
    return cache.contactMessages;
  },
  getById(id: string): ContactMessageRecord | null {
    return cache.contactMessages.find((message) => message.id === id) ?? null;
  },
  async update(id: string, patch: Partial<ContactMessageRecord>): Promise<ContactMessageRecord> {
    const record = await requestJson<ContactMessageRecord>(
      `/api/admin/contact-messages/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      },
    );
    markMutated("contactMessages");
    cache.contactMessages = upsert(cache.contactMessages, record, "id");
    emit("contactMessages");
    return record;
  },
  async addNote(id: string, body: string): Promise<ContactMessageRecord> {
    const record = await requestJson<ContactMessageRecord>(
      `/api/admin/contact-messages/${encodeURIComponent(id)}/notes`,
      {
        method: "POST",
        body: JSON.stringify({ body }),
      },
    );
    markMutated("contactMessages");
    cache.contactMessages = upsert(cache.contactMessages, record, "id");
    emit("contactMessages");
    return record;
  },
  async convertToLead(id: string) {
    const result = await requestJson<{ message: ContactMessageRecord; lead: LeadRecord }>(
      `/api/admin/contact-messages/${encodeURIComponent(id)}/convert`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    );
    markMutated("contactMessages");
    markMutated("leads");
    cache.contactMessages = upsert(cache.contactMessages, result.message, "id");
    cache.leads = upsert(cache.leads, result.lead, "id");
    loaded.leads = true;
    emit("contactMessages");
    emit("leads");
    return result;
  },
  async delete(id: string): Promise<void> {
    await requestJson<{ ok: true }>(`/api/admin/contact-messages/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
    markMutated("contactMessages");
    cache.contactMessages = cache.contactMessages.filter((message) => message.id !== id);
    emit("contactMessages");
  },
  async bulkUpdate(ids: string[], patch: Partial<ContactMessageRecord>): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/contact-messages/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
    markMutated("contactMessages");
    const now = new Date().toISOString();
    cache.contactMessages = cache.contactMessages.map((message) =>
      ids.includes(message.id) ? { ...message, ...patch, updatedAt: now } : message,
    );
    emit("contactMessages");
  },
  async bulkDelete(ids: string[]): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/contact-messages/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, delete: true }),
    });
    markMutated("contactMessages");
    const idSet = new Set(ids);
    cache.contactMessages = cache.contactMessages.filter((message) => !idSet.has(message.id));
    emit("contactMessages");
  },
  subscribe(listener: Listener) {
    return subscribe("contactMessages", listener);
  },
};

// --- phase 2B: quote requests --------------------------------------------

export const quoteRequestsRepo = {
  async fetchAll(params: AdminListParams = {}) {
    return loadTopic<QuoteRequestRecord>(
      "quoteRequests",
      `/api/admin/quote-requests${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
      (rows) => {
        cache.quoteRequests = rows;
      },
    );
  },
  async fetchById(id: string) {
    const record = await requestJson<QuoteRequestRecord>(
      `/api/admin/quote-requests/${encodeURIComponent(id)}`,
    );
    markMutated("quoteRequests");
    cache.quoteRequests = upsert(cache.quoteRequests, record, "id");
    loaded.quoteRequests = true;
    emit("quoteRequests");
    return record;
  },
  getAll(): QuoteRequestRecord[] {
    return cache.quoteRequests;
  },
  getById(id: string): QuoteRequestRecord | null {
    return cache.quoteRequests.find((quote) => quote.id === id) ?? null;
  },
  async update(id: string, patch: Partial<QuoteRequestRecord>): Promise<QuoteRequestRecord> {
    const record = await requestJson<QuoteRequestRecord>(
      `/api/admin/quote-requests/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      },
    );
    markMutated("quoteRequests");
    cache.quoteRequests = upsert(cache.quoteRequests, record, "id");
    emit("quoteRequests");
    return record;
  },
  async addNote(id: string, body: string): Promise<QuoteRequestRecord> {
    const record = await requestJson<QuoteRequestRecord>(
      `/api/admin/quote-requests/${encodeURIComponent(id)}/notes`,
      {
        method: "POST",
        body: JSON.stringify({ body }),
      },
    );
    markMutated("quoteRequests");
    cache.quoteRequests = upsert(cache.quoteRequests, record, "id");
    emit("quoteRequests");
    return record;
  },
  async convertToLead(id: string) {
    const result = await requestJson<{ quote: QuoteRequestRecord; lead: LeadRecord }>(
      `/api/admin/quote-requests/${encodeURIComponent(id)}/convert`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    );
    markMutated("quoteRequests");
    markMutated("leads");
    cache.quoteRequests = upsert(cache.quoteRequests, result.quote, "id");
    cache.leads = upsert(cache.leads, result.lead, "id");
    loaded.leads = true;
    emit("quoteRequests");
    emit("leads");
    return result;
  },
  async convertToClient(id: string) {
    const result = await requestJson<{
      quote: QuoteRequestRecord;
      lead: LeadRecord;
      client: ClientRecord;
    }>(`/api/admin/quote-requests/${encodeURIComponent(id)}/convert-client`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    markMutated("quoteRequests");
    markMutated("leads");
    markMutated("clients");
    cache.quoteRequests = upsert(cache.quoteRequests, result.quote, "id");
    cache.leads = upsert(cache.leads, result.lead, "id");
    cache.clients = upsert(cache.clients, result.client, "id");
    loaded.leads = true;
    loaded.clients = true;
    emit("quoteRequests");
    emit("leads");
    emit("clients");
    return result;
  },
  async delete(id: string): Promise<void> {
    await requestJson<{ ok: true }>(`/api/admin/quote-requests/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
    markMutated("quoteRequests");
    cache.quoteRequests = cache.quoteRequests.filter((quote) => quote.id !== id);
    emit("quoteRequests");
  },
  async bulkUpdate(ids: string[], patch: Partial<QuoteRequestRecord>): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/quote-requests/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
    markMutated("quoteRequests");
    const now = new Date().toISOString();
    cache.quoteRequests = cache.quoteRequests.map((quote) =>
      ids.includes(quote.id) ? { ...quote, ...patch, updatedAt: now } : quote,
    );
    emit("quoteRequests");
  },
  async bulkDelete(ids: string[]): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/quote-requests/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, delete: true }),
    });
    markMutated("quoteRequests");
    const idSet = new Set(ids);
    cache.quoteRequests = cache.quoteRequests.filter((quote) => !idSet.has(quote.id));
    emit("quoteRequests");
  },
  subscribe(listener: Listener) {
    return subscribe("quoteRequests", listener);
  },
};

// --- phase 2B: clients -----------------------------------------------------

export const clientsRepo = {
  async fetchAll(params: AdminListParams = {}) {
    return loadTopic<ClientRecord>(
      "clients",
      `/api/admin/clients${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
      (rows) => {
        cache.clients = rows;
      },
    );
  },
  async fetchById(id: string) {
    const record = await requestJson<ClientRecord>(`/api/admin/clients/${encodeURIComponent(id)}`);
    markMutated("clients");
    cache.clients = upsert(cache.clients, record, "id");
    loaded.clients = true;
    emit("clients");
    return record;
  },
  getAll(): ClientRecord[] {
    return cache.clients;
  },
  getById(id: string): ClientRecord | null {
    return cache.clients.find((client) => client.id === id) ?? null;
  },
  async create(
    input: Partial<ClientRecord> & { name: string; email: string },
  ): Promise<ClientRecord> {
    const record = await requestJson<ClientRecord>("/api/admin/clients", {
      method: "POST",
      body: JSON.stringify(input),
    });
    markMutated("clients");
    cache.clients = upsert(cache.clients, record, "id");
    loaded.clients = true;
    emit("clients");
    return record;
  },
  async update(id: string, patch: Partial<ClientRecord>): Promise<ClientRecord> {
    const record = await requestJson<ClientRecord>(`/api/admin/clients/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    markMutated("clients");
    cache.clients = upsert(cache.clients, record, "id");
    emit("clients");
    return record;
  },
  subscribe(listener: Listener) {
    return subscribe("clients", listener);
  },
};

// --- cache refresh ---------------------------------------------------------

export async function refreshAdminData(): Promise<void> {
  await Promise.all([
    servicesRepo.fetchAll(),
    projectsRepo.fetchAll(),
    deliveriesRepo.fetchAll(),
    leadsRepo.fetchAll(),
    contactMessagesRepo.fetchAll(),
    quoteRequestsRepo.fetchAll(),
    clientsRepo.fetchAll(),
  ]);
}

// --- hooks -----------------------------------------------------------------

export function useServices() {
  return useRepo(
    "services",
    () => servicesRepo.getAll(),
    () => servicesRepo.fetchAll(),
  );
}

export function useServiceRecord(serviceId: string) {
  const getCached = useCallback(() => servicesRepo.getById(serviceId), [serviceId]);
  const hydrateList = useCallback(() => servicesRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => servicesRepo.fetchById(serviceId), [serviceId]);
  return useRecord("services", getCached, hydrateList, hydrateRecord);
}

export function useProjects() {
  return useRepo(
    "projects",
    () => projectsRepo.getAll(),
    () => projectsRepo.fetchAll(),
  );
}

export function useProjectRecord(projectId: string) {
  const getCached = useCallback(() => projectsRepo.getById(projectId), [projectId]);
  const hydrateList = useCallback(() => projectsRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => projectsRepo.fetchById(projectId), [projectId]);
  return useRecord("projects", getCached, hydrateList, hydrateRecord);
}

export function useDeliveries() {
  return useRepo(
    "deliveries",
    () => deliveriesRepo.getAll(),
    () => deliveriesRepo.fetchAll(),
  );
}

export function useDeliveryRecord(projectId: string) {
  const getCached = useCallback(() => deliveriesRepo.getByProjectId(projectId), [projectId]);
  const hydrateList = useCallback(() => deliveriesRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => deliveriesRepo.fetchByProjectId(projectId), [projectId]);
  return useRecord("deliveries", getCached, hydrateList, hydrateRecord);
}

export function useLeads() {
  return useRepo(
    "leads",
    () => leadsRepo.getAll(),
    () => leadsRepo.fetchAll(),
  );
}

export function useLeadRecord(leadId: string) {
  const getCached = useCallback(() => leadsRepo.getById(leadId), [leadId]);
  const hydrateList = useCallback(() => leadsRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => leadsRepo.fetchById(leadId), [leadId]);
  return useRecord("leads", getCached, hydrateList, hydrateRecord);
}

export function useContactMessages() {
  return useRepo(
    "contactMessages",
    () => contactMessagesRepo.getAll(),
    () => contactMessagesRepo.fetchAll(),
  );
}

export function useContactMessageRecord(messageId: string) {
  const getCached = useCallback(() => contactMessagesRepo.getById(messageId), [messageId]);
  const hydrateList = useCallback(() => contactMessagesRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => contactMessagesRepo.fetchById(messageId), [messageId]);
  return useRecord("contactMessages", getCached, hydrateList, hydrateRecord);
}

export function useQuoteRequests() {
  return useRepo(
    "quoteRequests",
    () => quoteRequestsRepo.getAll(),
    () => quoteRequestsRepo.fetchAll(),
  );
}

export function useQuoteRequestRecord(quoteId: string) {
  const getCached = useCallback(() => quoteRequestsRepo.getById(quoteId), [quoteId]);
  const hydrateList = useCallback(() => quoteRequestsRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => quoteRequestsRepo.fetchById(quoteId), [quoteId]);
  return useRecord("quoteRequests", getCached, hydrateList, hydrateRecord);
}

export function useClients() {
  return useRepo(
    "clients",
    () => clientsRepo.getAll(),
    () => clientsRepo.fetchAll(),
  );
}

export function useClientRecord(clientId: string) {
  const getCached = useCallback(() => clientsRepo.getById(clientId), [clientId]);
  const hydrateList = useCallback(() => clientsRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => clientsRepo.fetchById(clientId), [clientId]);
  return useRecord("clients", getCached, hydrateList, hydrateRecord);
}

// SSR-safe hydration guard retained for components that need client-only APIs.
export function useHasMounted(): boolean {
  const subscribeNoop = () => () => {};
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}
