export const PUBLIC_PAGE_CACHE_CONTROL = "public, max-age=60, stale-while-revalidate=300";
export const PUBLIC_API_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=600";
export const SITEMAP_CACHE_CONTROL = "public, max-age=3600, stale-while-revalidate=86400";
export const PRIVATE_NO_STORE_CACHE_CONTROL = "no-store";

export function publicPageHeaders() {
  return { "Cache-Control": PUBLIC_PAGE_CACHE_CONTROL };
}

export function publicApiHeaders() {
  return { "Cache-Control": PUBLIC_API_CACHE_CONTROL };
}

export function sitemapHeaders() {
  return { "Cache-Control": SITEMAP_CACHE_CONTROL };
}

export function privateNoStoreHeaders() {
  return { "Cache-Control": PRIVATE_NO_STORE_CACHE_CONTROL };
}
