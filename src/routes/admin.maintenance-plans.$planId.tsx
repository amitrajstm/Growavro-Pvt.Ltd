import { createFileRoute } from "@tanstack/react-router";
import { MaintenancePlanDetailPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/maintenance-plans/$planId")({
  head: () => ({
    meta: [
      { title: "Maintenance Plan detail - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: MaintenancePlanDetailRoute,
});

function MaintenancePlanDetailRoute() {
  const { planId } = Route.useParams();
  return <MaintenancePlanDetailPage planId={planId} />;
}
