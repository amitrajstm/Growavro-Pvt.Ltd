import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { DeliveryRecord, Milestone, ProjectRecord, ServiceRecord } from "./types";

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
type Topic = "services" | "projects" | "deliveries";

const listeners = new Map<Topic, Set<Listener>>();
const cache = {
  services: [] as ServiceRecord[],
  projects: [] as ProjectRecord[],
  deliveries: [] as DeliveryRecord[],
};
const loaded: Record<Topic, boolean> = {
  services: false,
  projects: false,
  deliveries: false,
};
const inflight: Partial<Record<Topic, Promise<unknown>>> = {};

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
    inflight[topic] = requestJson<ListResult<T>>(path)
      .then((result) => {
        assign(result.rows);
        loaded[topic] = true;
        emit(topic);
        return result.rows;
      })
      .finally(() => {
        delete inflight[topic];
      });
  }
  return inflight[topic] as Promise<T[]>;
}

function computeOverallProgress(milestones: Milestone[]): number {
  if (!milestones.length) return 0;
  return Math.round(
    milestones.reduce((sum, milestone) => sum + (milestone.progress || 0), 0) / milestones.length,
  );
}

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
    cache.services = upsert(cache.services, record, "id");
    emit("services");
    return record;
  },
  async delete(id: string): Promise<void> {
    await requestJson<{ ok: true }>(`/api/admin/services/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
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
    cache.services = upsert(cache.services, record, "id");
    emit("services");
    return record;
  },
  async bulkUpdate(ids: string[], patch: Partial<ServiceRecord>): Promise<void> {
    await requestJson<{ ok: true }>("/api/admin/services/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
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
    cache.projects = upsert(cache.projects, record, "id");
    emit("projects");
    return record;
  },
  async delete(id: string): Promise<void> {
    await requestJson<{ ok: true }>(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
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

// --- cache refresh ---------------------------------------------------------

export async function refreshAdminData(): Promise<void> {
  await Promise.all([servicesRepo.fetchAll(), projectsRepo.fetchAll(), deliveriesRepo.fetchAll()]);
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

// SSR-safe hydration guard retained for components that need client-only APIs.
export function useHasMounted(): boolean {
  const subscribeNoop = () => () => {};
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}
