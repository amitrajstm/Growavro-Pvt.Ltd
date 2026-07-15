import { createFileRoute } from "@tanstack/react-router";
import { TeamFormAdmin } from "@/components/admin/content/PeopleAdmin";

export const Route = createFileRoute("/admin/team/new")({
  component: () => <TeamFormAdmin />,
});
