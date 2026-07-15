import { createFileRoute } from "@tanstack/react-router";
import { ClientSupportNewPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/support/new")({
  component: ClientSupportNewPage,
});
