import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/admin/PageHeader";
import { ServiceForm } from "@/components/admin/ServiceForm";

export const Route = createFileRoute("/admin/services/new")({
  head: () => ({
    meta: [
      { title: "New service — Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <div className="space-y-6">
      <PageHeader title="New service" description="Add a new offering to the catalogue." />
      <ServiceForm />
    </div>
  ),
});
