import { createFileRoute } from "@tanstack/react-router";
import { ClientMaintenanceDetailPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/maintenance/$planId")({
  component: ClientMaintenancePlanRoute,
});

function ClientMaintenancePlanRoute() {
  const { planId } = Route.useParams();
  return <ClientMaintenanceDetailPage planId={planId} />;
}
