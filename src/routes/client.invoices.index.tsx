import { createFileRoute } from "@tanstack/react-router";
import { ClientInvoicesPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/invoices/")({
  component: ClientInvoicesPage,
});
