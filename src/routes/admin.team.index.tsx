import { createFileRoute } from "@tanstack/react-router";
import { TeamListAdmin } from "@/components/admin/content/PeopleAdmin";

export const Route = createFileRoute("/admin/team/")({
  component: TeamListAdmin,
});
