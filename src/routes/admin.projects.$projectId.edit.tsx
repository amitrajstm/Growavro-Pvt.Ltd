import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProjectForm } from "@/components/admin/ProjectForm";
import { useProjectRecord } from "@/features/admin/repositories";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/projects/$projectId/edit")({
  head: () => ({
    meta: [
      { title: "Edit project — Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EditProjectPage,
});

function EditProjectPage() {
  const { projectId } = Route.useParams();
  const { record, loading, error } = useProjectRecord(projectId);
  if (loading) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-sm text-muted-foreground">Loading project...</p>
      </div>
    );
  }
  if (!record) {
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
        title={`Edit: ${record.title}`}
        description={`Client: ${record.clientName}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/projects/$projectId" params={{ projectId: record.id }}>
              View
            </Link>
          </Button>
        }
      />
      <ProjectForm record={record} />
    </div>
  );
}
