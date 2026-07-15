import { createFileRoute } from "@tanstack/react-router";
import { EmployeeDetailPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/employees/$employeeId")({
  head: () => ({
    meta: [
      { title: "Employee Access - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EmployeeDetailRoute,
});

function EmployeeDetailRoute() {
  const { employeeId } = Route.useParams();
  return <EmployeeDetailPage employeeId={employeeId} />;
}
