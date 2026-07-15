import { createFileRoute } from "@tanstack/react-router";
import { ClientDeliveryDetailPage } from "@/components/client/ClientPortalPages";

export const Route = createFileRoute("/client/deliveries/$deliveryId")({
  component: ClientDeliveryRoute,
});

function ClientDeliveryRoute() {
  const { deliveryId } = Route.useParams();
  return <ClientDeliveryDetailPage deliveryId={deliveryId} />;
}
