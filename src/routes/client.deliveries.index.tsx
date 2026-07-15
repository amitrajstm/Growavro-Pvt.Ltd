import { createFileRoute } from "@tanstack/react-router";
import { ClientDeliveriesPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/deliveries/")({
  component: ClientDeliveriesPage,
});
