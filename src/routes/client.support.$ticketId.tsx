import { createFileRoute } from "@tanstack/react-router";
import { ClientSupportDetailPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/support/$ticketId")({
  component: ClientSupportTicketRoute,
});

function ClientSupportTicketRoute() {
  const { ticketId } = Route.useParams();
  return <ClientSupportDetailPage ticketId={ticketId} />;
}
