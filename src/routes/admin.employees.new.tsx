import { createFileRoute } from "@tanstack/react-router";
import { EmployeeNewPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/employees/new")({
  head: () => ({
    meta: [
      { title: "New Employee - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EmployeeNewPage,
});
