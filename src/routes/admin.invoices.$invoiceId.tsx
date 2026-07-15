import { createFileRoute } from "@tanstack/react-router";
import { InvoiceDetailPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/invoices/$invoiceId")({
  head: () => ({
    meta: [
      { title: "Invoice detail - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: InvoiceDetailRoute,
});

function InvoiceDetailRoute() {
  const { invoiceId } = Route.useParams();
  return <InvoiceDetailPage invoiceId={invoiceId} />;
}
