import { createFileRoute } from "@tanstack/react-router";
import { BlogCategoriesAdmin } from "@/components/admin/content/BlogAdmin";

export const Route = createFileRoute("/admin/blog/categories")({
  component: BlogCategoriesAdmin,
});
