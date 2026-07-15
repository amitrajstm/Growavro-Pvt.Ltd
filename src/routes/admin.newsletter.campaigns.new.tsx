import { createFileRoute } from "@tanstack/react-router";
import { CampaignFormPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/newsletter/campaigns/new")({
  head: () => ({
    meta: [
      { title: "New Campaign - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => <CampaignFormPage />,
});
