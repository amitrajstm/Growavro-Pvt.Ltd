import { createFileRoute } from "@tanstack/react-router";
import { PaymentDetailPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/payments/$paymentId")({
  head: () => ({
    meta: [
      { title: "Payment detail - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: PaymentDetailRoute,
});

function PaymentDetailRoute() {
  const { paymentId } = Route.useParams();
  return <PaymentDetailPage paymentId={paymentId} />;
}
