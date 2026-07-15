import { createFileRoute } from "@tanstack/react-router";
import { ClientProjectDetailPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/projects/$projectId")({
  component: ClientProjectRoute,
});

function ClientProjectRoute() {
  const { projectId } = Route.useParams();
  return <ClientProjectDetailPage projectId={projectId} />;
}
