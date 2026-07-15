import { createFileRoute } from "@tanstack/react-router";
import { MaintenancePlanFormPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/maintenance-plans/new")({
  head: () => ({
    meta: [
      { title: "New Maintenance Plan - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => <MaintenancePlanFormPage />,
});
