import { createFileRoute } from "@tanstack/react-router";
import { TrustedBrandsPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/trusted-brands/")({
  head: () => ({
    meta: [
      { title: "Trusted Brands - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TrustedBrandsPage,
});
