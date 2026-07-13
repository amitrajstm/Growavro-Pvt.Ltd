import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProjectForm } from "@/components/admin/ProjectForm";

export const Route = createFileRoute("/admin/projects/new")({
  head: () => ({
    meta: [
      { title: "New project — Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <div className="space-y-6">
      <PageHeader title="New project" description="Add a new engagement." />
      <ProjectForm />
    </div>
  ),
});
