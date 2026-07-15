import { createFileRoute } from "@tanstack/react-router";
import { MaintenancePlansPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/maintenance-plans/")({
  head: () => ({
    meta: [
      { title: "Maintenance Plans - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: MaintenancePlansPage,
});
