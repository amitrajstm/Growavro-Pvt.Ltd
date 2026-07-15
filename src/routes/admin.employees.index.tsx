import { createFileRoute } from "@tanstack/react-router";
import { EmployeesPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/employees/")({
  head: () => ({
    meta: [
      { title: "Employees - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EmployeesPage,
});
