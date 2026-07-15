import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AdminApiError } from "./repositories";
import type {
  BlogAuthorRecord,
  BlogCategoryRecord,
  BlogPostRecord,
  BlogTagRecord,
  ContentDashboardStats,
  MediaAssetRecord,
  TeamMemberRecord,
  TestimonialRecord,
} from "./content-types";

interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

interface ApiFailure {
  success: false;
  error: { code: string; message: string; fieldErrors?: Record<string, string[]> };
}

interface ListResult<T> {
  rows: T[];
  page: number;
  pageSize: number;
  total: number;
}

type Topic =
  | "media"
  | "blogPosts"
  | "blogCategories"
  | "blogTags"
  | "blogAuthors"
  | "testimonials"
  | "team"
  | "dashboard";
type Listener = () => void;

const listeners = new Map<Topic, Set<Listener>>();
const loaded: Record<Topic, boolean> = {
  media: false,
  blogPosts: false,
  blogCategories: false,
  blogTags: false,
  blogAuthors: false,
  testimonials: false,
  team: false,
  dashboard: false,
};
const inflight: Partial<Record<Topic, Promise<unknown>>> = {};
const versions: Record<Topic, number> = {
  media: 0,
  blogPosts: 0,
  blogCategories: 0,
  blogTags: 0,
  blogAuthors: 0,
  testimonials: 0,
  team: 0,
  dashboard: 0,
};
const cache = {
  media: [] as MediaAssetRecord[],
  blogPosts: [] as BlogPostRecord[],
  blogCategories: [] as BlogCategoryRecord[],
  blogTags: [] as BlogTagRecord[],
  blogAuthors: [] as BlogAuthorRecord[],
  testimonials: [] as TestimonialRecord[],
  team: [] as TeamMemberRecord[],
  dashboard: null as ContentDashboardStats | null,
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

function emit(topic: Topic) {
  listeners.get(topic)?.forEach((listener) => listener());
}

function markMutated(...topics: Topic[]) {
  topics.forEach((topic) => {
    versions[topic] += 1;
    delete inflight[topic];
    loaded[topic] = false;
  });
}

function upsert<T extends { id: string }>(rows: T[], record: T): T[] {
  const idx = rows.findIndex((row) => row.id === record.id);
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
    if (payload.error.code === "FORBIDDEN" || payload.error.code === "UNAUTHORIZED")
      csrfToken = null;
    throw new AdminApiError(payload.error);
  }
  return payload.data;
}

async function requestForm<T>(path: string, form: FormData): Promise<T> {
  const headers = new Headers();
  headers.set("x-csrf-token", await getCsrfToken());
  const response = await fetch(path, {
    method: "POST",
    headers,
    body: form,
    credentials: "same-origin",
  });
  const payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  if (!payload.success) throw new AdminApiError(payload.error);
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

async function loadTopic<T>(topic: Topic, path: string, assign: (rows: T[]) => void) {
  if (!inflight[topic]) {
    const version = versions[topic];
    inflight[topic] = requestJson<ListResult<T>>(path)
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

function useRepo<T>(topic: Topic, read: () => T, hydrate: () => Promise<unknown>): T {
  const subscribeToTopic = useCallback((listener: Listener) => subscribe(topic, listener), [topic]);
  const snapshot = useSyncExternalStore(subscribeToTopic, read, read);
  useEffect(() => {
    void hydrate().catch((error) => console.error(error));
  }, [hydrate]);
  return snapshot;
}

function useRecord<T>(
  topic: Topic,
  getCached: () => T | null,
  hydrateList: () => Promise<unknown>,
  hydrateRecord?: () => Promise<T>,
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
        if (!getCached() && hydrateRecord) await hydrateRecord();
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

export const mediaRepo = {
  fetchAll(params: { search?: string; category?: string; pageSize?: number } = {}) {
    return loadTopic<MediaAssetRecord>(
      "media",
      `/api/admin/media${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
      (rows) => {
        cache.media = rows;
      },
    );
  },
  getAll: () => cache.media,
  getById: (id: string) => cache.media.find((item) => item.id === id) ?? null,
  async upload(input: {
    file: File;
    category: MediaAssetRecord["category"];
    folder?: string;
    altText?: string;
    caption?: string;
  }) {
    const form = new FormData();
    form.set("file", input.file);
    form.set("category", input.category);
    if (input.folder) form.set("folder", input.folder);
    if (input.altText) form.set("altText", input.altText);
    if (input.caption) form.set("caption", input.caption);
    const record = await requestForm<MediaAssetRecord>("/api/admin/media", form);
    markMutated("media", "dashboard");
    cache.media = upsert(cache.media, record);
    loaded.media = true;
    emit("media");
    return record;
  },
  async update(id: string, patch: Partial<MediaAssetRecord>) {
    const record = await requestJson<MediaAssetRecord>(
      `/api/admin/media/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      },
    );
    cache.media = upsert(cache.media, record);
    emit("media");
    return record;
  },
  async delete(id: string) {
    await requestJson<{ ok: true }>(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
    markMutated("media", "dashboard");
    cache.media = cache.media.filter((item) => item.id !== id);
    emit("media");
  },
};

export const blogCategoriesRepo = crudRepo<BlogCategoryRecord>(
  "blogCategories",
  "/api/admin/blog/categories",
  () => cache.blogCategories,
  (rows) => {
    cache.blogCategories = rows;
  },
);
export const blogTagsRepo = {
  ...crudRepo<BlogTagRecord>(
    "blogTags",
    "/api/admin/blog/tags",
    () => cache.blogTags,
    (rows) => {
      cache.blogTags = rows;
    },
  ),
  async merge(sourceTagIds: string[], targetTagId: string) {
    await requestJson<{ ok: true }>("/api/admin/blog/tags/merge", {
      method: "POST",
      body: JSON.stringify({ sourceTagIds, targetTagId }),
    });
    markMutated("blogTags", "blogPosts");
    await Promise.all([this.fetchAll(), blogPostsRepo.fetchAll()]);
  },
};
export const blogAuthorsRepo = crudRepo<BlogAuthorRecord>(
  "blogAuthors",
  "/api/admin/blog/authors",
  () => cache.blogAuthors,
  (rows) => {
    cache.blogAuthors = rows;
  },
);

export const blogPostsRepo = {
  fetchAll(params: { search?: string; status?: string; pageSize?: number } = {}) {
    return loadTopic<BlogPostRecord>(
      "blogPosts",
      `/api/admin/blog${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
      (rows) => {
        cache.blogPosts = rows;
      },
    );
  },
  async fetchById(id: string) {
    const record = await requestJson<BlogPostRecord>(`/api/admin/blog/${encodeURIComponent(id)}`);
    markMutated("blogPosts");
    cache.blogPosts = upsert(cache.blogPosts, record);
    loaded.blogPosts = true;
    emit("blogPosts");
    return record;
  },
  getAll: () => cache.blogPosts,
  getById: (id: string) => cache.blogPosts.find((item) => item.id === id) ?? null,
  async create(input: Partial<BlogPostRecord>) {
    const record = await requestJson<BlogPostRecord>("/api/admin/blog", {
      method: "POST",
      body: JSON.stringify(input),
    });
    markMutated("blogPosts", "dashboard");
    cache.blogPosts = upsert(cache.blogPosts, record);
    loaded.blogPosts = true;
    emit("blogPosts");
    return record;
  },
  async update(id: string, patch: Partial<BlogPostRecord>) {
    const record = await requestJson<BlogPostRecord>(`/api/admin/blog/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    markMutated("blogPosts", "dashboard");
    cache.blogPosts = upsert(cache.blogPosts, record);
    emit("blogPosts");
    return record;
  },
  async duplicate(id: string) {
    const record = await requestJson<BlogPostRecord>(
      `/api/admin/blog/${encodeURIComponent(id)}/duplicate`,
      { method: "POST", body: JSON.stringify({}) },
    );
    markMutated("blogPosts", "dashboard");
    cache.blogPosts = upsert(cache.blogPosts, record);
    emit("blogPosts");
    return record;
  },
  async delete(id: string) {
    await requestJson<{ ok: true }>(`/api/admin/blog/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({}),
    });
    markMutated("blogPosts", "dashboard");
    cache.blogPosts = cache.blogPosts.filter((item) => item.id !== id);
    emit("blogPosts");
  },
  async bulkUpdate(ids: string[], patch: Partial<BlogPostRecord>) {
    await requestJson<{ ok: true }>("/api/admin/blog/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
    markMutated("blogPosts", "dashboard");
    await this.fetchAll();
  },
  async bulkDelete(ids: string[]) {
    await requestJson<{ ok: true }>("/api/admin/blog/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, delete: true }),
    });
    markMutated("blogPosts", "dashboard");
    const idSet = new Set(ids);
    cache.blogPosts = cache.blogPosts.filter((item) => !idSet.has(item.id));
    emit("blogPosts");
  },
};

export const testimonialsRepo = {
  ...crudRepo<TestimonialRecord>(
    "testimonials",
    "/api/admin/testimonials",
    () => cache.testimonials,
    (rows) => {
      cache.testimonials = rows;
    },
  ),
  async bulkUpdate(ids: string[], patch: Partial<TestimonialRecord>) {
    await requestJson<{ ok: true }>("/api/admin/testimonials/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
    markMutated("testimonials", "dashboard");
    await this.fetchAll();
  },
  async bulkDelete(ids: string[]) {
    await requestJson<{ ok: true }>("/api/admin/testimonials/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, delete: true }),
    });
    markMutated("testimonials", "dashboard");
    const idSet = new Set(ids);
    cache.testimonials = cache.testimonials.filter((item) => !idSet.has(item.id));
    emit("testimonials");
  },
};

export const teamRepo = {
  ...crudRepo<TeamMemberRecord>(
    "team",
    "/api/admin/team",
    () => cache.team,
    (rows) => {
      cache.team = rows;
    },
  ),
  async bulkUpdate(ids: string[], patch: Partial<TeamMemberRecord>) {
    await requestJson<{ ok: true }>("/api/admin/team/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, patch }),
    });
    markMutated("team", "dashboard");
    await this.fetchAll();
  },
  async bulkDelete(ids: string[]) {
    await requestJson<{ ok: true }>("/api/admin/team/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, delete: true }),
    });
    markMutated("team", "dashboard");
    const idSet = new Set(ids);
    cache.team = cache.team.filter((item) => !idSet.has(item.id));
    emit("team");
  },
};

function crudRepo<T extends { id: string }>(
  topic: Topic,
  path: string,
  getRows: () => T[],
  setRows: (rows: T[]) => void,
) {
  return {
    fetchAll(params: { search?: string; pageSize?: number } = {}) {
      return loadTopic<T>(
        topic,
        `${path}${formatQuery({ pageSize: params.pageSize ?? 100, ...params })}`,
        setRows,
      );
    },
    getAll: getRows,
    getById: (id: string) => getRows().find((item) => item.id === id) ?? null,
    async create(input: Partial<T>) {
      const record = await requestJson<T>(path, { method: "POST", body: JSON.stringify(input) });
      markMutated(topic, "dashboard");
      setRows(upsert(getRows(), record));
      loaded[topic] = true;
      emit(topic);
      return record;
    },
    async update(id: string, patch: Partial<T>) {
      const record = await requestJson<T>(`${path}/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      markMutated(topic, "dashboard");
      setRows(upsert(getRows(), record));
      emit(topic);
      return record;
    },
    async delete(id: string, extra: Record<string, unknown> = {}) {
      await requestJson<{ ok: true }>(`${path}/${encodeURIComponent(id)}`, {
        method: "DELETE",
        body: JSON.stringify(extra),
      });
      markMutated(topic, "dashboard");
      setRows(getRows().filter((item) => item.id !== id));
      emit(topic);
    },
  };
}

export const contentDashboardRepo = {
  async fetch() {
    const data = await requestJson<ContentDashboardStats>("/api/admin/content-dashboard");
    cache.dashboard = data;
    loaded.dashboard = true;
    emit("dashboard");
    return data;
  },
  get: () => cache.dashboard,
};

export function useMediaAssets() {
  return useRepo(
    "media",
    () => mediaRepo.getAll(),
    () => mediaRepo.fetchAll(),
  );
}

export function useBlogPosts() {
  return useRepo(
    "blogPosts",
    () => blogPostsRepo.getAll(),
    () => blogPostsRepo.fetchAll(),
  );
}

export function useBlogPostRecord(postId: string) {
  const getCached = useCallback(() => blogPostsRepo.getById(postId), [postId]);
  const hydrateList = useCallback(() => blogPostsRepo.fetchAll(), []);
  const hydrateRecord = useCallback(() => blogPostsRepo.fetchById(postId), [postId]);
  return useRecord("blogPosts", getCached, hydrateList, hydrateRecord);
}

export function useBlogCategories() {
  return useRepo(
    "blogCategories",
    () => blogCategoriesRepo.getAll(),
    () => blogCategoriesRepo.fetchAll(),
  );
}

export function useBlogTags() {
  return useRepo(
    "blogTags",
    () => blogTagsRepo.getAll(),
    () => blogTagsRepo.fetchAll(),
  );
}

export function useBlogAuthors() {
  return useRepo(
    "blogAuthors",
    () => blogAuthorsRepo.getAll(),
    () => blogAuthorsRepo.fetchAll(),
  );
}

export function useTestimonials() {
  return useRepo(
    "testimonials",
    () => testimonialsRepo.getAll(),
    () => testimonialsRepo.fetchAll(),
  );
}

export function useTestimonialRecord(id: string) {
  const getCached = useCallback(() => testimonialsRepo.getById(id), [id]);
  const hydrateList = useCallback(() => testimonialsRepo.fetchAll(), []);
  return useRecord("testimonials", getCached, hydrateList);
}

export function useTeamMembers() {
  return useRepo(
    "team",
    () => teamRepo.getAll(),
    () => teamRepo.fetchAll(),
  );
}

export function useTeamMemberRecord(id: string) {
  const getCached = useCallback(() => teamRepo.getById(id), [id]);
  const hydrateList = useCallback(() => teamRepo.fetchAll(), []);
  return useRecord("team", getCached, hydrateList);
}

export function useContentDashboardStats() {
  return useRepo(
    "dashboard",
    () => contentDashboardRepo.get(),
    () => contentDashboardRepo.fetch(),
  );
}
