import type { RichContentBlockRecord } from "@/features/admin/content-types";

export function blankContentBlock(type: RichContentBlockRecord["type"] = "paragraph") {
  return { id: crypto.randomUUID(), type, text: "" } satisfies RichContentBlockRecord;
}
