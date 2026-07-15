import { createFileRoute } from "@tanstack/react-router";
import { BlogAuthorsAdmin } from "@/components/admin/content/BlogAdmin";

export const Route = createFileRoute("/admin/blog/authors")({
  component: BlogAuthorsAdmin,
});
