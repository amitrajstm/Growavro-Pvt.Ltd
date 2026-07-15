import { createFileRoute } from "@tanstack/react-router";
import { ClientSupportPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/support/")({
  component: ClientSupportPage,
});
