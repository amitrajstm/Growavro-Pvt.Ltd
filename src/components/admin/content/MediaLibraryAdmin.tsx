import { Copy, Grid2X2, List, Search, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { mediaRepo, useMediaAssets } from "@/features/admin/content-repositories";
import type { MediaAssetRecord } from "@/features/admin/content-types";
import { toast } from "sonner";

const CATEGORIES: MediaAssetRecord["category"][] = [
  "image",
  "document",
  "blog",
  "project",
  "team",
  "testimonial",
  "seo",
  "other",
];

export function MediaLibraryAdmin() {
  const assets = useMediaAssets();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<MediaAssetRecord["category"] | "all">("all");
  const [uploading, setUploading] = useState(false);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return assets
      .filter((asset) => (category === "all" ? true : asset.category === category))
      .filter((asset) =>
        needle
          ? `${asset.fileName} ${asset.originalName} ${asset.altText}`
              .toLowerCase()
              .includes(needle)
          : true,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [assets, q, category]);

  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      await mediaRepo.upload({ file, category: category === "all" ? "other" : category });
      toast.success("Media uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media Library"
        description="Upload, search and reuse media across content modules."
        actions={
          <label className="inline-flex cursor-pointer items-center justify-center rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Upload className="mr-1.5 h-4 w-4" />
            {uploading ? "Uploading..." : "Upload"}
            <input
              type="file"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => void upload(event.target.files?.[0])}
            />
          </label>
        }
      />
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search media..."
              className="pl-8"
            />
          </div>
          <Select value={category} onValueChange={(value: typeof category) => setCategory(value)}>
            <SelectTrigger className="md:w-44" aria-label="Filter category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {CATEGORIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex gap-1">
            <Button
              size="icon"
              variant={view === "grid" ? "secondary" : "ghost"}
              onClick={() => setView("grid")}
              aria-label="Grid view"
            >
              <Grid2X2 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant={view === "list" ? "secondary" : "ghost"}
              onClick={() => setView("list")}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {view === "grid" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((asset) => (
              <MediaCard key={asset.id} asset={asset} />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Asset</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Category</th>
                  <th className="px-4 py-3 text-left">Usage</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((asset) => (
                  <tr key={asset.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{asset.originalName}</p>
                      <p className="text-xs text-muted-foreground">{asset.publicUrl}</p>
                    </td>
                    <td className="px-4 py-3">{asset.mimeType}</td>
                    <td className="px-4 py-3">{asset.category}</td>
                    <td className="px-4 py-3">{asset.usageCount}</td>
                    <td className="px-4 py-3 text-right">
                      <MediaActions asset={asset} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function MediaCard({ asset }: { asset: MediaAssetRecord }) {
  return (
    <div className="rounded-md border border-border bg-background p-3">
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
        <div className="grid aspect-video place-items-center rounded bg-muted text-xs">
          {asset.mimeType}
        </div>
      )}
      <div className="mt-3 min-w-0">
        <p className="truncate text-sm font-medium">{asset.originalName}</p>
        <p className="truncate text-xs text-muted-foreground">
          {asset.category} · {Math.round(asset.sizeBytes / 1024)} KB
        </p>
      </div>
      <div className="mt-3 flex justify-end">
        <MediaActions asset={asset} />
      </div>
    </div>
  );
}

function MediaActions({ asset }: { asset: MediaAssetRecord }) {
  return (
    <div className="inline-flex gap-1">
      <Button
        size="icon"
        variant="ghost"
        onClick={() => {
          void navigator.clipboard?.writeText(asset.publicUrl);
          toast.success("URL copied");
        }}
        aria-label="Copy URL"
      >
        <Copy className="h-4 w-4" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        onClick={() =>
          void mediaRepo.delete(asset.id).then(
            () => toast.success("Deleted"),
            (error) => toast.error(error instanceof Error ? error.message : "Delete failed"),
          )
        }
        aria-label="Delete media"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}
