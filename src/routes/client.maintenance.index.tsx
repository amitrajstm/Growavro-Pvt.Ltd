import { createFileRoute } from "@tanstack/react-router";
import { ClientMaintenancePage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/maintenance/")({
  component: ClientMaintenancePage,
});
