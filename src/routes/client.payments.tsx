import { createFileRoute } from "@tanstack/react-router";
import { ClientPaymentsPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/payments")({
  component: ClientPaymentsPage,
});
