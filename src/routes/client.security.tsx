import { createFileRoute } from "@tanstack/react-router";
import { ClientSecurityPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/security")({
  component: ClientSecurityPage,
});
