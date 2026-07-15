import { createFileRoute } from "@tanstack/react-router";
import { TestimonialFormAdmin } from "@/components/admin/content/PeopleAdmin";

export const Route = createFileRoute("/admin/testimonials/new")({
  component: () => <TestimonialFormAdmin />,
});
