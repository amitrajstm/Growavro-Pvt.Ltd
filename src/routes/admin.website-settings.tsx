import { createFileRoute } from "@tanstack/react-router";
import { WebsiteSettingsPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/website-settings")({
  head: () => ({
    meta: [
      { title: "Website Settings - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: WebsiteSettingsPage,
});
