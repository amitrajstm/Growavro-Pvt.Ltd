import { createFileRoute } from "@tanstack/react-router";
import { ClientDashboardPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/")({
  component: ClientDashboardPage,
});
