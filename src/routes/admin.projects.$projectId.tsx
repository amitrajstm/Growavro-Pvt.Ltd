import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useProjectRecord } from "@/features/admin/repositories";
import { ExternalLink, Edit, PackageCheck } from "lucide-react";

export const Route = createFileRoute("/admin/projects/$projectId")({
  head: () => ({
    meta: [
      { title: "Project detail — Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ProjectDetailPage,
});

function ProjectDetailPage() {
  const { projectId } = Route.useParams();
  const location = useLocation();
  const { record: p, loading, error } = useProjectRecord(projectId);
  if (normalizePath(location.pathname) !== `/admin/projects/${projectId}`) return <Outlet />;

  if (loading) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-sm text-muted-foreground">Loading project...</p>
      </div>
    );
  }

  if (!p) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-sm text-muted-foreground">{error ?? "Project not found."}</p>
        <Button asChild size="sm" className="mt-3">
          <Link to="/admin/projects">Back</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={p.title}
        description={`${p.clientName} — ${p.industry}`}
        actions={
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/deliveries/$projectId" params={{ projectId: p.id }}>
                <PackageCheck className="mr-1.5 h-4 w-4" /> Delivery
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/admin/projects/$projectId/edit" params={{ projectId: p.id }}>
                <Edit className="mr-1.5 h-4 w-4" /> Edit
              </Link>
            </Button>
          </div>
        }
      />

      <Card className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={p.status} />
          <span className="text-sm text-muted-foreground">
            Progress: <strong className="text-foreground">{p.progress}%</strong>
          </span>
          {p.featured && (
            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-600">
              Featured
            </span>
          )}
          {p.published ? (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600">
              Published
            </span>
          ) : (
            <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-xs font-medium text-slate-600">
              Draft
            </span>
          )}
        </div>
        <div className="grid gap-4 text-sm md:grid-cols-3">
          <Info label="Start date" value={p.startDate} />
          <Info label="Expected delivery" value={p.expectedDeliveryDate} />
          <Info label="Actual delivery" value={p.actualDeliveryDate ?? "—"} />
          <Info label="Country" value={p.clientCountry || "—"} />
          <Info label="Services" value={p.services.join(", ") || "—"} />
          <Info label="Technologies" value={p.technologies.join(", ") || "—"} />
        </div>
      </Card>

      {p.summary && (
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Summary</p>
          <p className="mt-1 text-sm">{p.summary}</p>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {p.challenge && (
          <Card className="p-5">
            <h3 className="text-sm font-semibold">Challenge</h3>
            <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{p.challenge}</p>
          </Card>
        )}
        {p.solution && (
          <Card className="p-5">
            <h3 className="text-sm font-semibold">Solution</h3>
            <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{p.solution}</p>
          </Card>
        )}
      </div>

      {p.features.length > 0 && (
        <Card className="p-5">
          <h3 className="text-sm font-semibold">Features</h3>
          <ul className="mt-2 grid list-disc gap-1 pl-5 text-sm text-muted-foreground sm:grid-cols-2">
            {p.features.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </Card>
      )}

      {(p.liveUrl || p.appUrl || p.githubUrl) && (
        <Card className="p-5">
          <h3 className="text-sm font-semibold">Links</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {p.liveUrl && <LinkPill href={p.liveUrl} label="Live site" />}
            {p.appUrl && <LinkPill href={p.appUrl} label="App" />}
            {p.githubUrl && <LinkPill href={p.githubUrl} label="GitHub" />}
          </div>
        </Card>
      )}
    </div>
  );
}

function normalizePath(pathname: string) {
  return pathname !== "/" ? pathname.replace(/\/$/, "") : pathname;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-medium">{value}</p>
    </div>
  );
}

function LinkPill({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
    >
      {label} <ExternalLink className="h-3 w-3" />
    </a>
  );
}
