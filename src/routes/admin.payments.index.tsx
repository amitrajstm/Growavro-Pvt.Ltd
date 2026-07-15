import { createFileRoute } from "@tanstack/react-router";
import { PaymentsPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/payments/")({
  head: () => ({
    meta: [{ title: "Payments - Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: PaymentsPage,
});
