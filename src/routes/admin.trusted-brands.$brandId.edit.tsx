import { createFileRoute } from "@tanstack/react-router";
import { TrustedBrandEditPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/trusted-brands/$brandId/edit")({
  head: () => ({
    meta: [
      { title: "Edit Trusted Brand - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TrustedBrandEditRoute,
});

function TrustedBrandEditRoute() {
  const { brandId } = Route.useParams();
  return <TrustedBrandEditPage brandId={brandId} />;
}
