import type { BlogPostInput } from "../validation/content.ts";

type MediaReference = NonNullable<BlogPostInput["featuredImage"]>;
type RichBlock = BlogPostInput["content"][number];

const ENTITY_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ENTITY_MAP[char] ?? char);
}

function cleanText(value: unknown, max = 12000): string {
  if (typeof value !== "string") return "";
  return escapeHtml(value.split(String.fromCharCode(0)).join("").trim()).slice(0, max);
}

function cleanUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const url = new URL(trimmed);
    if (["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) return trimmed;
  } catch {
    return undefined;
  }
  return undefined;
}

export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 180);
}

export function sanitizeMediaReference(media?: MediaReference) {
  if (!media) return undefined;
  const mediaId = typeof media.mediaId === "string" && media.mediaId ? media.mediaId : undefined;
  const url = cleanUrl(media.url);
  if (!mediaId && !url) return undefined;
  return {
    ...(mediaId ? { mediaId } : {}),
    ...(url ? { url } : {}),
    altText: cleanText(media.altText ?? "", 220),
    caption: cleanText(media.caption ?? "", 320),
  };
}

export function sanitizeContentBlocks(blocks: RichBlock[]) {
  return blocks
    .map((block) => {
      const base = {
        id: cleanText(block.id, 80) || crypto.randomUUID(),
        type: block.type,
        text: cleanText(block.text ?? ""),
        items: (block.items ?? []).map((item) => cleanText(item, 400)).filter(Boolean),
        language: cleanText(block.language ?? "", 40),
        href: cleanUrl(block.href),
        media: sanitizeMediaReference(block.media),
        question: cleanText(block.question ?? "", 300),
        answer: cleanText(block.answer ?? "", 3000),
      };

      if (base.type === "separator") return { id: base.id, type: base.type };
      if (base.type === "image" && base.media)
        return { id: base.id, type: base.type, media: base.media };
      if (base.type === "faq" && base.question && base.answer) {
        return { id: base.id, type: base.type, question: base.question, answer: base.answer };
      }
      if ((base.type === "bulleted-list" || base.type === "numbered-list") && base.items.length) {
        return { id: base.id, type: base.type, items: base.items };
      }
      if (base.text) {
        return {
          id: base.id,
          type: base.type,
          text: base.text,
          ...(base.href ? { href: base.href } : {}),
          ...(base.language ? { language: base.language } : {}),
        };
      }
      return null;
    })
    .filter(Boolean);
}

export function countContentWords(blocks: Array<Record<string, unknown>>): number {
  const text = blocks
    .flatMap((block) => [
      block.text,
      block.question,
      block.answer,
      ...(Array.isArray(block.items) ? block.items : []),
    ])
    .filter((value): value is string => typeof value === "string")
    .join(" ");
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function readingTimeFromWords(words: number): number {
  return Math.max(1, Math.ceil(words / 220));
}
