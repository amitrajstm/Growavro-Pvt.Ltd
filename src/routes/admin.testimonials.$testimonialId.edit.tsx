import { createFileRoute } from "@tanstack/react-router";
import { TestimonialFormAdmin } from "@/components/admin/content/PeopleAdmin";

export const Route = createFileRoute("/admin/testimonials/$testimonialId/edit")({
  component: EditTestimonialRoute,
});

function EditTestimonialRoute() {
  const { testimonialId } = Route.useParams();
  return <TestimonialFormAdmin testimonialId={testimonialId} />;
}
