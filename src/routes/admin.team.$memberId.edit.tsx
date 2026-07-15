import { createFileRoute } from "@tanstack/react-router";
import { TeamFormAdmin } from "@/components/admin/content/PeopleAdmin";

export const Route = createFileRoute("/admin/team/$memberId/edit")({
  component: EditTeamMemberRoute,
});

function EditTeamMemberRoute() {
  const { memberId } = Route.useParams();
  return <TeamFormAdmin memberId={memberId} />;
}
