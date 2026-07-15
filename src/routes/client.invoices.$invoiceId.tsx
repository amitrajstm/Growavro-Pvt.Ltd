import { createFileRoute } from "@tanstack/react-router";
import { ClientInvoiceDetailPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/invoices/$invoiceId")({
  component: ClientInvoiceRoute,
});

function ClientInvoiceRoute() {
  const { invoiceId } = Route.useParams();
  return <ClientInvoiceDetailPage invoiceId={invoiceId} />;
}
