import { createFileRoute } from "@tanstack/react-router";
import { InvoiceFormPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/invoices/new")({
  head: () => ({
    meta: [
      { title: "New Invoice - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => <InvoiceFormPage />,
});
