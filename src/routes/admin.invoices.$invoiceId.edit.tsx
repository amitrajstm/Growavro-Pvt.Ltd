import { createFileRoute } from "@tanstack/react-router";
import { InvoiceFormPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/invoices/$invoiceId/edit")({
  head: () => ({
    meta: [
      { title: "Edit Invoice - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: InvoiceEditRoute,
});

function InvoiceEditRoute() {
  const { invoiceId } = Route.useParams();
  return <InvoiceFormPage invoiceId={invoiceId} />;
}
