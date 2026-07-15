import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { RichContentBlockRecord } from "@/features/admin/content-types";
import { blankContentBlock } from "./rich-content-utils";

const BLOCK_TYPES: { value: RichContentBlockRecord["type"]; label: string }[] = [
  { value: "paragraph", label: "Paragraph" },
  { value: "h2", label: "H2" },
  { value: "h3", label: "H3" },
  { value: "bulleted-list", label: "Bullet list" },
  { value: "numbered-list", label: "Numbered list" },
  { value: "blockquote", label: "Blockquote" },
  { value: "image", label: "Image" },
  { value: "code", label: "Code block" },
  { value: "separator", label: "Separator" },
  { value: "callout", label: "Callout" },
  { value: "direct-answer", label: "Direct answer" },
  { value: "key-takeaway", label: "Key takeaway" },
  { value: "faq", label: "FAQ" },
];

export function RichContentEditor({
  value,
  onChange,
  saveStatus,
  onPreview,
}: {
  value: RichContentBlockRecord[];
  onChange: (blocks: RichContentBlockRecord[]) => void;
  saveStatus?: string;
  onPreview?: () => void;
}) {
  const words = value
    .flatMap((block) => [block.text, block.question, block.answer, ...(block.items ?? [])])
    .filter(Boolean)
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const readingTime = Math.max(1, Math.ceil(words / 220));

  const update = (id: string, patch: Partial<RichContentBlockRecord>) => {
    onChange(value.map((block) => (block.id === id ? { ...block, ...patch } : block)));
  };
  const remove = (id: string) => onChange(value.filter((block) => block.id !== id));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <span>
          {words} words · {readingTime} min read
        </span>
        <span aria-live="polite">{saveStatus ?? "Draft not saved yet"}</span>
        {onPreview && (
          <Button type="button" size="sm" variant="outline" onClick={onPreview}>
            Preview
          </Button>
        )}
      </div>

      {value.map((block, index) => (
        <div key={block.id} className="rounded-md border border-border bg-background p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select
              value={block.type}
              onValueChange={(type: RichContentBlockRecord["type"]) =>
                update(block.id, { type, text: "", items: [], question: "", answer: "" })
              }
            >
              <SelectTrigger className="sm:w-44" aria-label={`Block ${index + 1} type`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BLOCK_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex flex-1 justify-end gap-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (index === 0) return;
                  const next = value.slice();
                  [next[index - 1], next[index]] = [next[index], next[index - 1]];
                  onChange(next);
                }}
              >
                Up
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (index === value.length - 1) return;
                  const next = value.slice();
                  [next[index + 1], next[index]] = [next[index], next[index + 1]];
                  onChange(next);
                }}
              >
                Down
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => remove(block.id)}
                aria-label="Remove block"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="mt-3">
            {block.type === "separator" ? (
              <div className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">
                Horizontal separator
              </div>
            ) : block.type === "faq" ? (
              <div className="grid gap-3">
                <Field
                  label="Question"
                  value={block.question ?? ""}
                  onChange={(question) => update(block.id, { question })}
                />
                <TextField
                  label="Answer"
                  value={block.answer ?? ""}
                  onChange={(answer) => update(block.id, { answer })}
                />
              </div>
            ) : block.type === "image" ? (
              <div className="grid gap-3 md:grid-cols-2">
                <Field
                  label="Image URL"
                  value={block.media?.url ?? ""}
                  onChange={(url) => update(block.id, { media: { ...(block.media ?? {}), url } })}
                />
                <Field
                  label="Alt text"
                  value={block.media?.altText ?? ""}
                  onChange={(altText) =>
                    update(block.id, { media: { ...(block.media ?? {}), altText } })
                  }
                />
              </div>
            ) : block.type === "bulleted-list" || block.type === "numbered-list" ? (
              <TextField
                label="Items, one per line"
                value={(block.items ?? []).join("\n")}
                onChange={(items) =>
                  update(block.id, {
                    items: items
                      .split("\n")
                      .map((item) => item.trim())
                      .filter(Boolean),
                  })
                }
              />
            ) : (
              <TextField
                label={block.type === "code" ? "Code" : "Text"}
                value={block.text ?? ""}
                onChange={(text) => update(block.id, { text })}
              />
            )}
          </div>
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        {BLOCK_TYPES.slice(0, 8).map((type) => (
          <Button
            key={type.value}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChange([...value, blankContentBlock(type.value)])}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            {type.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Math.random()
    .toString(36)
    .slice(2)}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `textarea-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Math.random()
    .toString(36)
    .slice(2)}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={4} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
