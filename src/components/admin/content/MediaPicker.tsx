import { ImagePlus, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mediaRepo, useMediaAssets } from "@/features/admin/content-repositories";
import type { MediaAssetRecord, MediaReferenceRecord } from "@/features/admin/content-types";
import { toast } from "sonner";

export function MediaPicker({
  value,
  onChange,
  category = "other",
  label = "Media",
  selectLabel = "Select",
  uploadLabel = "Upload",
  allowUpload = true,
}: {
  value?: MediaReferenceRecord;
  onChange: (value?: MediaReferenceRecord) => void;
  category?: MediaAssetRecord["category"];
  label?: string;
  selectLabel?: string;
  uploadLabel?: string;
  allowUpload?: boolean;
}) {
  const assets = useMediaAssets();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [uploading, setUploading] = useState(false);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return assets.filter((asset) =>
      needle
        ? `${asset.fileName} ${asset.originalName} ${asset.altText}`.toLowerCase().includes(needle)
        : asset.category === category || asset.category === "image" || category === "other",
    );
  }, [assets, category, q]);

  const selectedUrl = value?.url;

  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      const record = await mediaRepo.upload({
        file,
        category,
        altText: value?.altText ?? "",
      });
      onChange({
        mediaId: record.id,
        url: record.publicUrl,
        altText: record.altText,
        fileName: record.fileName,
        originalName: record.originalName,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
        width: record.width,
        height: record.height,
      });
      toast.success("Media uploaded");
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to upload media.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap items-center gap-2">
        {selectedUrl ? (
          <div className="flex min-w-0 items-center gap-2 rounded-md border border-border px-2 py-1">
            <img
              src={selectedUrl}
              alt={value?.altText || ""}
              width={value?.width ?? 72}
              height={value?.height ?? 72}
              loading="lazy"
              decoding="async"
              className="h-9 w-9 rounded object-cover"
            />
            <span className="grid min-w-0 gap-0.5 text-xs text-muted-foreground">
              <span className="max-w-52 truncate font-medium text-foreground">
                {value?.originalName ?? value?.fileName ?? selectedUrl}
              </span>
              {value?.width && value.height ? (
                <span>
                  {value.width} x {value.height}
                </span>
              ) : (
                <span className="max-w-52 truncate">{selectedUrl}</span>
              )}
            </span>
          </div>
        ) : (
          <span className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
            No media selected
          </span>
        )}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button" size="sm" variant="outline">
              <ImagePlus className="mr-1.5 h-4 w-4" />
              {selectedUrl ? "Replace" : selectLabel}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Select media</DialogTitle>
              <DialogDescription>Choose an existing asset or upload a new one.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                  placeholder="Search media..."
                />
                {allowUpload ? (
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium hover:bg-accent">
                    <Upload className="mr-1.5 h-4 w-4" />
                    {uploading ? "Uploading..." : uploadLabel}
                    <input
                      type="file"
                      className="sr-only"
                      disabled={uploading}
                      onChange={(event) => void upload(event.target.files?.[0])}
                    />
                  </label>
                ) : (
                  <div className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                    Upload permission is required to add new media.
                  </div>
                )}
              </div>
              <div className="grid max-h-[420px] gap-3 overflow-auto sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      onChange({
                        mediaId: asset.id,
                        url: asset.publicUrl,
                        altText: asset.altText,
                        caption: asset.caption,
                        fileName: asset.fileName,
                        originalName: asset.originalName,
                        mimeType: asset.mimeType,
                        sizeBytes: asset.sizeBytes,
                        width: asset.width,
                        height: asset.height,
                      });
                      setOpen(false);
                    }}
                    className="rounded-md border border-border p-2 text-left hover:border-emerald-500"
                  >
                    {asset.mimeType.startsWith("image/") ? (
                      <img
                        src={asset.publicUrl}
                        alt={asset.altText || asset.originalName}
                        width={asset.width ?? 320}
                        height={asset.height ?? 180}
                        loading="lazy"
                        decoding="async"
                        className="aspect-video w-full rounded object-cover"
                      />
                    ) : (
                      <div className="grid aspect-video w-full place-items-center rounded bg-muted text-xs">
                        {asset.mimeType}
                      </div>
                    )}
                    <p className="mt-2 truncate text-xs font-medium">{asset.originalName}</p>
                  </button>
                ))}
              </div>
            </div>
          </DialogContent>
        </Dialog>
        {selectedUrl && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={() => onChange(undefined)}
            aria-label="Remove selected media"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      <Input
        value={value?.altText ?? ""}
        placeholder="Alt text"
        onChange={(event) => onChange({ ...(value ?? {}), altText: event.target.value })}
      />
    </div>
  );
}
