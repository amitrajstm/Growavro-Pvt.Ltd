import { createFileRoute } from "@tanstack/react-router";
import { BlogListAdmin } from "@/components/admin/content/BlogAdmin";

export const Route = createFileRoute("/admin/blog/")({
  component: BlogListAdmin,
});
