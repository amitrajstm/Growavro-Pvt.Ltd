import { createFileRoute } from "@tanstack/react-router";
import { BlogPostEditorAdmin } from "@/components/admin/content/BlogAdmin";

export const Route = createFileRoute("/admin/blog/new")({
  component: () => <BlogPostEditorAdmin />,
});
