import { createFileRoute } from "@tanstack/react-router";
import { BlogPostEditorAdmin } from "@/components/admin/content/BlogAdmin";

export const Route = createFileRoute("/admin/blog/$postId/edit")({
  component: EditBlogPostRoute,
});

function EditBlogPostRoute() {
  const { postId } = Route.useParams();
  return <BlogPostEditorAdmin postId={postId} />;
}
