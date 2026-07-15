import { createFileRoute } from "@tanstack/react-router";
import { ClientNotificationsPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/notifications")({
  component: ClientNotificationsPage,
});
