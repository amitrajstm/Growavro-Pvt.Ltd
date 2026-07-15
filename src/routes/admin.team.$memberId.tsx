import { createFileRoute } from "@tanstack/react-router";
import { TeamDetailAdmin } from "@/components/admin/content/PeopleAdmin";

export const Route = createFileRoute("/admin/team/$memberId")({
  component: TeamMemberDetailRoute,
});

function TeamMemberDetailRoute() {
  const { memberId } = Route.useParams();
  return <TeamDetailAdmin memberId={memberId} />;
}
