import { createFileRoute } from "@tanstack/react-router";
import { BlogPostPreviewAdmin } from "@/components/admin/content/BlogAdmin";

export const Route = createFileRoute("/admin/blog/$postId")({
  component: BlogPostPreviewRoute,
});

function BlogPostPreviewRoute() {
  const { postId } = Route.useParams();
  return <BlogPostPreviewAdmin postId={postId} />;
}
