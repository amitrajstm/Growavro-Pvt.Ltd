import { createFileRoute } from "@tanstack/react-router";
import { SubscriberDetailPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/newsletter/subscribers/$subscriberId")({
  head: () => ({
    meta: [
      { title: "Subscriber detail - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: SubscriberDetailRoute,
});

function SubscriberDetailRoute() {
  const { subscriberId } = Route.useParams();
  return <SubscriberDetailPage subscriberId={subscriberId} />;
}
