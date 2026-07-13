import { createFileRoute, Link } from "@tanstack/react-router";
import { PackageCheck, ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { EmptyState } from "@/components/admin/EmptyState";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useDeliveries, useProjects } from "@/features/admin/repositories";

export const Route = createFileRoute("/admin/deliveries/")({
  head: () => ({
    meta: [
      { title: "Deliveries — Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: DeliveriesListPage,
});

function DeliveriesListPage() {
  const projects = useProjects();
  const deliveries = useDeliveries();
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const byId = new Map(projects.map((p) => [p.id, p]));
    return deliveries
      .map((d) => ({ d, p: byId.get(d.projectId) }))
      .filter((x) => x.p)
      .filter(
        (x) =>
          !q.trim() ||
          x.p!.title.toLowerCase().includes(q.toLowerCase()) ||
          x.p!.clientName.toLowerCase().includes(q.toLowerCase()),
      )
      .sort(
        (a, b) =>
          (a.d.deliveredAt ? 1 : 0) - (b.d.deliveredAt ? 1 : 0) ||
          a.p!.expectedDeliveryDate.localeCompare(b.p!.expectedDeliveryDate),
      );
  }, [projects, deliveries, q]);

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Project deliveries"
        description="Track milestones, files and handover for every project."
      />

      <Card className="p-3">
        <Input
          placeholder="Search project or client…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="No deliveries"
          description="Create a project first to open a delivery."
        />
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ p, d }) => (
            <Link
              key={d.projectId}
              to="/admin/deliveries/$projectId"
              params={{ projectId: d.projectId }}
              className="group min-w-0 rounded-xl border border-border bg-card p-4 transition hover:border-emerald-500/40 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{p!.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{p!.clientName}</p>
                </div>
                <StatusBadge status={p!.status} />
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Progress</span>
                  <span className="font-medium text-foreground">{d.overallProgress}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${d.overallProgress}%` }}
                  />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>Due {p!.expectedDeliveryDate}</span>
                <span className="inline-flex items-center gap-1 text-brand-strong group-hover:underline dark:text-brand">
                  Manage <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
