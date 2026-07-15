import { createFileRoute } from "@tanstack/react-router";
import { CampaignFormPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/newsletter/campaigns/$campaignId/edit")({
  head: () => ({
    meta: [
      { title: "Edit Campaign - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: CampaignEditRoute,
});

function CampaignEditRoute() {
  const { campaignId } = Route.useParams();
  return <CampaignFormPage campaignId={campaignId} />;
}
