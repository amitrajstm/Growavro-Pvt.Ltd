import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/admin/PageHeader";
import { ServiceForm } from "@/components/admin/ServiceForm";
import { useServiceRecord } from "@/features/admin/repositories";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/services/$serviceId/edit")({
  head: ({ params }) => ({
    meta: [
      { title: "Edit service — Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EditServicePage,
  notFoundComponent: () => <ServiceNotFound />,
});

function EditServicePage() {
  const { serviceId } = Route.useParams();
  const { record, loading, error } = useServiceRecord(serviceId);
  if (loading) return <LoadingState label="Loading service..." />;
  if (error) return <ServiceNotFound message={error} />;
  if (!record) return <ServiceNotFound />;
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Edit: ${record.title}`}
        description={`/${record.slug}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/services">Back</Link>
          </Button>
        }
      />
      <ServiceForm record={record} />
    </div>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="rounded-lg border border-border p-8 text-center">
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

function ServiceNotFound({ message = "Service not found." }: { message?: string }) {
  return (
    <div className="rounded-lg border border-border p-8 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button asChild size="sm" className="mt-3">
        <Link to="/admin/services">Back to services</Link>
      </Button>
    </div>
  );
}
