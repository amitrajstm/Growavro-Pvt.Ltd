import { createFileRoute } from "@tanstack/react-router";
import { MediaLibraryAdmin } from "@/components/admin/content/MediaLibraryAdmin";

export const Route = createFileRoute("/admin/media")({
  head: () => ({
    meta: [
      { title: "Media Library - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: MediaLibraryAdmin,
});
