import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Trash2,
  Copy,
  Edit,
  MoreHorizontal,
  Download,
  ArrowUpDown,
} from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState } from "@/components/admin/EmptyState";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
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
import { AdminApiError, projectsRepo, useProjects } from "@/features/admin/repositories";
import { PROJECT_STATUSES, type ProjectStatus } from "@/features/admin/types";

export const Route = createFileRoute("/admin/projects/")({
  head: () => ({
    meta: [{ title: "Projects — Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: ProjectsListPage,
});

function ProjectsListPage() {
  const projects = useProjects();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ProjectStatus | "all">("all");
  const [sort, setSort] = useState<"updated" | "title" | "due">("updated");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<{ ids: string[] } | null>(null);

  const filtered = useMemo(() => {
    let rows = projects.slice();
    if (q.trim()) {
      const n = q.toLowerCase();
      rows = rows.filter(
        (p) =>
          p.title.toLowerCase().includes(n) ||
          p.clientName.toLowerCase().includes(n) ||
          p.industry.toLowerCase().includes(n),
      );
    }
    if (status !== "all") rows = rows.filter((p) => p.status === status);
    if (sort === "title") rows.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === "due")
      rows.sort((a, b) => a.expectedDeliveryDate.localeCompare(b.expectedDeliveryDate));
    else rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return rows;
  }, [projects, q, status, sort]);

  const allSelected = filtered.length > 0 && filtered.every((s) => selected.has(s.id));
  const visibleIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selectedVisibleCount = visibleIds.filter((id) => selected.has(id)).length;
  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) filtered.forEach((s) => next.delete(s.id));
      else filtered.forEach((s) => next.add(s.id));
      return next;
    });
  };

  const selectVisible = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      visibleIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const exportCsv = () => {
    const cols = [
      "title",
      "clientName",
      "industry",
      "status",
      "progress",
      "startDate",
      "expectedDeliveryDate",
    ];
    const header = cols.join(",");
    const rows = filtered.map((r) =>
      cols.map((c) => JSON.stringify((r as unknown as Record<string, unknown>)[c] ?? "")).join(","),
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `growavro-projects-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const showMutationError = (error: unknown) => {
    toast.error(error instanceof AdminApiError ? error.message : "Unable to update projects.");
  };

  const executeDelete = async () => {
    const ids = confirmDelete?.ids ?? [];
    try {
      await projectsRepo.bulkDelete(ids);
      toast.success(`${ids.length} project(s) deleted`);
      setSelected(new Set());
      setConfirmDelete(null);
    } catch (error) {
      showMutationError(error);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Manage case studies, delivery status and client engagements."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <Download className="mr-1.5 h-4 w-4" /> Export CSV
            </Button>
            <Button asChild size="sm">
              <Link to="/admin/projects/new">
                <Plus className="mr-1.5 h-4 w-4" /> New project
              </Link>
            </Button>
          </div>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, client, industry…"
              className="pl-8"
            />
          </div>
          <Select value={status} onValueChange={(v: ProjectStatus | "all") => setStatus(v)}>
            <SelectTrigger className="sm:w-44" aria-label="Filter projects by status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {PROJECT_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v: "updated" | "title" | "due") => setSort(v)}>
            <SelectTrigger className="sm:w-36" aria-label="Sort projects">
              <ArrowUpDown className="mr-1 h-3.5 w-3.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="updated">Updated</SelectItem>
              <SelectItem value="title">Title</SelectItem>
              <SelectItem value="due">Due date</SelectItem>
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={selectVisible}
            disabled={visibleIds.length === 0}
          >
            Select all visible
          </Button>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/50 px-4 py-2 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <span className="text-xs text-muted-foreground">{selectedVisibleCount} visible</span>
            <Button size="sm" variant="outline" onClick={selectVisible}>
              Select current page
            </Button>
            <Button size="sm" variant="outline" onClick={selectVisible}>
              Select all visible
            </Button>
            <Select
              onValueChange={async (v: ProjectStatus) => {
                try {
                  await projectsRepo.bulkUpdate([...selected], { status: v });
                  toast.success("Status updated");
                  setSelected(new Set());
                } catch (error) {
                  showMutationError(error);
                }
              }}
            >
              <SelectTrigger className="h-8 w-40" aria-label="Set bulk project status">
                <SelectValue placeholder="Set status" />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
              title="No projects match your filters"
              action={
                <Button asChild size="sm">
                  <Link to="/admin/projects/new">
                    <Plus className="mr-1 h-4 w-4" />
                    New project
                  </Link>
                </Button>
              }
            />
          </div>
        ) : (
          <>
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
                    <th className="px-4 py-3 text-left">Project</th>
                    <th className="px-4 py-3 text-left">Client</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Progress</th>
                    <th className="px-4 py-3 text-left">Due</th>
                    <th className="w-12 px-4 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={selected.has(p.id)}
                          onCheckedChange={(v) =>
                            setSelected((prev) => {
                              const n = new Set(prev);
                              if (v) n.add(p.id);
                              else n.delete(p.id);
                              return n;
                            })
                          }
                          aria-label={`Select ${p.title}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to="/admin/projects/$projectId"
                          params={{ projectId: p.id }}
                          className="font-medium hover:underline"
                        >
                          {p.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">{p.industry}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{p.clientName}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${p.progress}%` }}
                            />
                          </div>
                          <span className="text-xs text-muted-foreground">{p.progress}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {p.expectedDeliveryDate}
                      </td>
                      <td className="px-4 py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="ghost" aria-label="Actions">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() =>
                                navigate({
                                  to: "/admin/projects/$projectId/edit",
                                  params: { projectId: p.id },
                                })
                              }
                            >
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                navigate({
                                  to: "/admin/deliveries/$projectId",
                                  params: { projectId: p.id },
                                })
                              }
                            >
                              Manage delivery
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={async () => {
                                try {
                                  await projectsRepo.duplicate(p.id);
                                  toast.success("Duplicated");
                                } catch (error) {
                                  showMutationError(error);
                                }
                              }}
                            >
                              <Copy className="mr-2 h-4 w-4" /> Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={async () => {
                                try {
                                  await projectsRepo.update(p.id, { published: !p.published });
                                  toast.success(!p.published ? "Published" : "Unpublished");
                                } catch (error) {
                                  showMutationError(error);
                                }
                              }}
                            >
                              {p.published ? "Unpublish" : "Publish"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setConfirmDelete({ ids: [p.id] })}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-border md:hidden">
              {filtered.map((p) => (
                <li key={p.id} className="p-3">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={selected.has(p.id)}
                      onCheckedChange={(v) =>
                        setSelected((prev) => {
                          const n = new Set(prev);
                          if (v) n.add(p.id);
                          else n.delete(p.id);
                          return n;
                        })
                      }
                      className="mt-1"
                      aria-label={`Select ${p.title}`}
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to="/admin/projects/$projectId"
                        params={{ projectId: p.id }}
                        className="block truncate text-sm font-medium"
                      >
                        {p.title}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {p.clientName} • {p.industry}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <StatusBadge status={p.status} />
                        <span className="text-xs text-muted-foreground">{p.progress}%</span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.ids.length ?? 0} project(s)?`}
        description="This cannot be undone. Associated delivery records will also be removed from the local demo repository."
        destructive
        confirmLabel="Delete"
        onConfirm={executeDelete}
      />
    </div>
  );
}
