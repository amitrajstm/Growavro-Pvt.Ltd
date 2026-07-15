import { createFileRoute } from "@tanstack/react-router";
import { NewsletterOverviewPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/newsletter/")({
  head: () => ({
    meta: [
      { title: "Newsletter - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: NewsletterOverviewPage,
});
