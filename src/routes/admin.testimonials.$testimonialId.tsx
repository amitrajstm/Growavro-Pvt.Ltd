import { createFileRoute } from "@tanstack/react-router";
import { TestimonialDetailAdmin } from "@/components/admin/content/PeopleAdmin";

export const Route = createFileRoute("/admin/testimonials/$testimonialId")({
  component: TestimonialDetailRoute,
});

function TestimonialDetailRoute() {
  const { testimonialId } = Route.useParams();
  return <TestimonialDetailAdmin testimonialId={testimonialId} />;
}
