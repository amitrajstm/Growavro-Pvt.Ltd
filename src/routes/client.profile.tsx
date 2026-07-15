import { createFileRoute } from "@tanstack/react-router";
import { ClientProfilePage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/profile")({
  component: ClientProfilePage,
});
