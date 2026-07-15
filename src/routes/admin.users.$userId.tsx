import { createFileRoute } from "@tanstack/react-router";
import { UserDetailPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/users/$userId")({
  head: () => ({
    meta: [
      { title: "User detail - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: UserDetailRoute,
});

function UserDetailRoute() {
  const { userId } = Route.useParams();
  return <UserDetailPage userId={userId} />;
}
