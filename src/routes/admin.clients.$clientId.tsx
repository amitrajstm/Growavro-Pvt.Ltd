import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Mail } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/PageHeader";
import { DetailGrid, DetailItem, RecordStatusBadge } from "@/components/admin/Phase2BAdmin";
import { detailValue } from "@/components/admin/phase2b-utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminApiError, clientsRepo, useClientRecord } from "@/features/admin/repositories";
import { CLIENT_STATUS_LABELS, type ClientStatus } from "@/features/admin/types";

export const Route = createFileRoute("/admin/clients/$clientId")({
  head: () => ({
    meta: [
      { title: "Client detail - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ClientDetailPage,
});

function ClientDetailPage() {
  const { clientId } = Route.useParams();
  const { record: client, loading, error } = useClientRecord(clientId);

  if (loading) return <div role="status" aria-label="Loading" className="py-12" />;
  if (error || !client) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/clients">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Link>
        </Button>
        <Card className="p-6 text-sm text-muted-foreground">{error ?? "Client not found."}</Card>
      </div>
    );
  }

  const showError = (caught: unknown) =>
    toast.error(caught instanceof AdminApiError ? caught.message : "Unable to update client.");

  return (
    <div className="space-y-6">
      <PageHeader
        title={client.name}
        description={`Client record created ${new Date(client.createdAt).toLocaleDateString()}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/clients">
                <ArrowLeft className="mr-1 h-4 w-4" />
                Back
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`mailto:${client.email}`}>
                <Mail className="mr-1 h-4 w-4" />
                Email
              </a>
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="p-4">
          <div className="mb-4">
            <RecordStatusBadge
              label={CLIENT_STATUS_LABELS[client.status]}
              tone={client.status === "active" ? "good" : "neutral"}
            />
          </div>
          <DetailGrid>
            <DetailItem label="Email" value={client.email} />
            <DetailItem label="Phone" value={detailValue(client.phone)} />
            <DetailItem label="Company" value={detailValue(client.company)} />
            <DetailItem label="Country" value={detailValue(client.country)} />
            <DetailItem label="Industry" value={detailValue(client.industry)} />
            <DetailItem label="Projects" value={client.projects.length} />
            <DetailItem label="Maintenance plans" value={client.maintenancePlans.length} />
            <DetailItem label="Updated" value={new Date(client.updatedAt).toLocaleString()} />
          </DetailGrid>
        </Card>

        <Card className="space-y-4 p-4">
          <h2 className="text-sm font-semibold">Client controls</h2>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={client.status}
              onValueChange={async (status: ClientStatus) => {
                try {
                  await clientsRepo.update(client.id, { status });
                  toast.success("Client status updated");
                } catch (caught) {
                  showError(caught);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(CLIENT_STATUS_LABELS) as ClientStatus[]).map((status) => (
                  <SelectItem key={status} value={status}>
                    {CLIENT_STATUS_LABELS[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {client.sourceLeadId && (
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/leads/$leadId" params={{ leadId: client.sourceLeadId }}>
                View source lead
              </Link>
            </Button>
          )}
        </Card>
      </div>
    </div>
  );
}
