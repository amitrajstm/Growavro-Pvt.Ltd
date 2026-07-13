import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Star,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  Edit,
  MoreHorizontal,
  ArrowUpDown,
} from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState } from "@/components/admin/EmptyState";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { AdminApiError, servicesRepo, useServices } from "@/features/admin/repositories";
import type { ServiceRecord } from "@/features/admin/types";

export const Route = createFileRoute("/admin/services/")({
  head: () => ({
    meta: [{ title: "Services — Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: ServicesListPage,
});

function ServicesListPage() {
  const services = useServices();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [sort, setSort] = useState<"order" | "title" | "updated">("order");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<{ ids: string[] } | null>(null);

  const categories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category))),
    [services],
  );

  const filtered = useMemo(() => {
    let rows = services.slice();
    if (q.trim()) {
      const needle = q.toLowerCase();
      rows = rows.filter(
        (s) =>
          s.title.toLowerCase().includes(needle) ||
          s.slug.toLowerCase().includes(needle) ||
          s.category.toLowerCase().includes(needle),
      );
    }
    if (category !== "all") rows = rows.filter((s) => s.category === category);
    if (status === "published") rows = rows.filter((s) => s.published);
    if (status === "draft") rows = rows.filter((s) => !s.published);
    if (status === "featured") rows = rows.filter((s) => s.featured);
    if (sort === "title") rows.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === "updated") rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    else rows.sort((a, b) => a.displayOrder - b.displayOrder);
    return rows;
  }, [services, q, category, status, sort]);

  const allSelected = filtered.length > 0 && filtered.every((s) => selected.has(s.id));
  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) filtered.forEach((s) => next.delete(s.id));
      else filtered.forEach((s) => next.add(s.id));
      return next;
    });
  };

  const showMutationError = (error: unknown) => {
    toast.error(error instanceof AdminApiError ? error.message : "Unable to update services.");
  };

  const bulkPublish = async (val: boolean) => {
    try {
      await servicesRepo.bulkUpdate([...selected], { published: val });
      toast.success(`${selected.size} service(s) ${val ? "published" : "unpublished"}`);
      setSelected(new Set());
    } catch (error) {
      showMutationError(error);
    }
  };

  const executeDelete = async () => {
    const ids = confirmDelete?.ids ?? [];
    try {
      await servicesRepo.bulkDelete(ids);
      toast.success(`${ids.length} service(s) deleted`);
      setSelected(new Set());
      setConfirmDelete(null);
    } catch (error) {
      showMutationError(error);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Services"
        description="Manage the service catalogue displayed on the public website."
        actions={
          <Button asChild size="sm">
            <Link to="/admin/services/new">
              <Plus className="mr-1.5 h-4 w-4" /> New service
            </Link>
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, slug, category…"
              className="pl-8"
            />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="sm:w-44" aria-label="Filter services by category">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="sm:w-40" aria-label="Filter services by publication status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="featured">Featured</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v: "order" | "title" | "updated") => setSort(v)}>
            <SelectTrigger className="sm:w-36" aria-label="Sort services">
              <ArrowUpDown className="mr-1 h-3.5 w-3.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="order">Order</SelectItem>
              <SelectItem value="title">Title</SelectItem>
              <SelectItem value="updated">Updated</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/50 px-4 py-2 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <Button size="sm" variant="outline" onClick={() => bulkPublish(true)}>
              Publish
            </Button>
            <Button size="sm" variant="outline" onClick={() => bulkPublish(false)}>
              Unpublish
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setConfirmDelete({ ids: [...selected] })}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Search}
              title="No services match your filters"
              description="Try clearing the search or adjusting filters."
              action={
                <Button asChild size="sm">
                  <Link to="/admin/services/new">
                    <Plus className="mr-1 h-4 w-4" />
                    New service
                  </Link>
                </Button>
              }
            />
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={toggleAll}
                        aria-label="Select all"
                      />
                    </th>
                    <th className="px-4 py-3 text-left">Title</th>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Updated</th>
                    <th className="w-12 px-4 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={selected.has(s.id)}
                          onCheckedChange={(v) => {
                            setSelected((prev) => {
                              const next = new Set(prev);
                              if (v) next.add(s.id);
                              else next.delete(s.id);
                              return next;
                            });
                          }}
                          aria-label={`Select ${s.title}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link
                            to="/admin/services/$serviceId/edit"
                            params={{ serviceId: s.id }}
                            className="font-medium hover:underline"
                          >
                            {s.title}
                          </Link>
                          {s.featured && (
                            <Star
                              className="h-3.5 w-3.5 fill-amber-400 text-amber-500"
                              aria-label="Featured"
                            />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">/{s.slug}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{s.category}</td>
                      <td className="px-4 py-3">
                        <StatusPill published={s.published} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(s.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <RowActions s={s} onDelete={() => setConfirmDelete({ ids: [s.id] })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile card list */}
            <ul className="divide-y divide-border md:hidden">
              {filtered.map((s) => (
                <li key={s.id} className="flex items-start gap-3 p-3">
                  <Checkbox
                    checked={selected.has(s.id)}
                    onCheckedChange={(v) => {
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (v) next.add(s.id);
                        else next.delete(s.id);
                        return next;
                      });
                    }}
                    aria-label={`Select ${s.title}`}
                    className="mt-1"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/admin/services/$serviceId/edit"
                      params={{ serviceId: s.id }}
                      className="block truncate text-sm font-medium"
                    >
                      {s.title}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {s.category} • /{s.slug}
                    </p>
                    <div className="mt-1.5">
                      <StatusPill published={s.published} />
                    </div>
                  </div>
                  <RowActions s={s} onDelete={() => setConfirmDelete({ ids: [s.id] })} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.ids.length ?? 0} service(s)?`}
        description="This cannot be undone. The services will be removed from the admin panel."
        confirmLabel="Delete"
        destructive
        onConfirm={executeDelete}
      />
    </div>
  );

  function RowActions({ s, onDelete }: { s: ServiceRecord; onDelete: () => void }) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label="Row actions">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() =>
              navigate({ to: "/admin/services/$serviceId/edit", params: { serviceId: s.id } })
            }
          >
            <Edit className="mr-2 h-4 w-4" /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={async () => {
              try {
                await servicesRepo.update(s.id, { published: !s.published });
                toast.success(`Service ${!s.published ? "published" : "unpublished"}`);
              } catch (error) {
                showMutationError(error);
              }
            }}
          >
            {s.published ? (
              <>
                <EyeOff className="mr-2 h-4 w-4" /> Unpublish
              </>
            ) : (
              <>
                <Eye className="mr-2 h-4 w-4" /> Publish
              </>
            )}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={async () => {
              try {
                await servicesRepo.update(s.id, { featured: !s.featured });
                toast.success(s.featured ? "Removed from featured" : "Marked featured");
              } catch (error) {
                showMutationError(error);
              }
            }}
          >
            <Star className="mr-2 h-4 w-4" /> {s.featured ? "Unfeature" : "Feature"}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={async () => {
              try {
                await servicesRepo.duplicate(s.id);
                toast.success("Duplicated");
              } catch (error) {
                showMutationError(error);
              }
            }}
          >
            <Copy className="mr-2 h-4 w-4" /> Duplicate
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
            <Trash2 className="mr-2 h-4 w-4" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
}

function StatusPill({ published }: { published: boolean }) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium " +
        (published
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300")
      }
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {published ? "Published" : "Draft"}
    </span>
  );
}
