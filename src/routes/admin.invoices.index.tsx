import { createFileRoute } from "@tanstack/react-router";
import { InvoicesPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/invoices/")({
  head: () => ({
    meta: [{ title: "Invoices - Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: InvoicesPage,
});
