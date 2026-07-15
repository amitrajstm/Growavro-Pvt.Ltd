import { createFileRoute } from "@tanstack/react-router";
import { SeoSettingsPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/seo-settings")({
  head: () => ({
    meta: [
      { title: "SEO Settings - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: SeoSettingsPage,
});
