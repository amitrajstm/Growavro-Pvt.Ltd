import { createFileRoute } from "@tanstack/react-router";
import { TestimonialsListAdmin } from "@/components/admin/content/PeopleAdmin";

export const Route = createFileRoute("/admin/testimonials/")({
  component: TestimonialsListAdmin,
});
