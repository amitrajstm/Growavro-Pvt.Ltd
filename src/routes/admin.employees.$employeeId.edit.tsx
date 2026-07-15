import { createFileRoute } from "@tanstack/react-router";
import { EmployeeEditPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/employees/$employeeId/edit")({
  head: () => ({
    meta: [
      { title: "Edit Employee Access - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EmployeeEditRoute,
});

function EmployeeEditRoute() {
  const { employeeId } = Route.useParams();
  return <EmployeeEditPage employeeId={employeeId} />;
}
