import { createFileRoute } from "@tanstack/react-router";
import { CampaignsPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/newsletter/campaigns/")({
  head: () => ({
    meta: [
      { title: "Newsletter Campaigns - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: CampaignsPage,
});
