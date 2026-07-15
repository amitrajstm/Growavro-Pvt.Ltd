import { createFileRoute } from "@tanstack/react-router";
import { BlogTagsAdmin } from "@/components/admin/content/BlogAdmin";

export const Route = createFileRoute("/admin/blog/tags")({
  component: BlogTagsAdmin,
});
