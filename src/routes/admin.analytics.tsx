import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AnalyticsPage,
});
