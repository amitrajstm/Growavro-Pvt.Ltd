import { createFileRoute } from "@tanstack/react-router";
import { TrustedBrandNewPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/trusted-brands/new")({
  head: () => ({
    meta: [
      { title: "New Trusted Brand - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TrustedBrandNewPage,
});
