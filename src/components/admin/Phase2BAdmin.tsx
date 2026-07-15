import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { InternalNoteRecord } from "@/features/admin/types";

export function RecordStatusBadge({ label, tone = "neutral" }: { label: string; tone?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap",
        tone === "good" && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
        tone === "warn" && "border-amber-500/30 bg-amber-500/10 text-amber-700",
        tone === "bad" && "border-rose-500/30 bg-rose-500/10 text-rose-700",
        tone === "info" && "border-blue-500/30 bg-blue-500/10 text-blue-700",
      )}
    >
      {label}
    </Badge>
  );
}

export function DetailGrid({ children }: { children: ReactNode }) {
  return <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</dl>;
}

export function DetailItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-md border border-border bg-background/60 p-3">
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm text-foreground">{value}</dd>
    </div>
  );
}

export function NotesCard({
  notes,
  value,
  onChange,
  onSubmit,
  saving,
}: {
  notes: InternalNoteRecord[];
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void | Promise<void>;
  saving?: boolean;
}) {
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold">Internal notes</h2>
      <div className="mt-3 space-y-3">
        {notes.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
            No internal notes yet.
          </p>
        ) : (
          notes.map((note) => (
            <div key={note.id} className="rounded-md border border-border bg-background p-3">
              <p className="whitespace-pre-wrap text-sm">{note.body}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {new Date(note.createdAt).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
      <div className="mt-4 space-y-2">
        <Textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Add a private admin note"
          rows={4}
        />
        <Button size="sm" onClick={onSubmit} disabled={saving || !value.trim()}>
          {saving ? "Saving..." : "Add note"}
        </Button>
      </div>
    </Card>
  );
}
