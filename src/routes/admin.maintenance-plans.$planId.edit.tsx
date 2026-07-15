import { createFileRoute } from "@tanstack/react-router";
import { MaintenancePlanFormPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/maintenance-plans/$planId/edit")({
  head: () => ({
    meta: [
      { title: "Edit Maintenance Plan - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: MaintenancePlanEditRoute,
});

function MaintenancePlanEditRoute() {
  const { planId } = Route.useParams();
  return <MaintenancePlanFormPage planId={planId} />;
}
