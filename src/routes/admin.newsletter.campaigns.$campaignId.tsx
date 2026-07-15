import { createFileRoute } from "@tanstack/react-router";
import { CampaignDetailPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/newsletter/campaigns/$campaignId")({
  head: () => ({
    meta: [
      { title: "Campaign detail - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: CampaignDetailRoute,
});

function CampaignDetailRoute() {
  const { campaignId } = Route.useParams();
  return <CampaignDetailPage campaignId={campaignId} />;
}
