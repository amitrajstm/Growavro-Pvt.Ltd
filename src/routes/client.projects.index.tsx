import { createFileRoute } from "@tanstack/react-router";
import { ClientProjectsPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/projects/")({
  component: ClientProjectsPage,
});
