import { createFileRoute } from "@tanstack/react-router";
import { UsersPage } from "@/components/admin/phase2d/Phase2DModulePages";

export const Route = createFileRoute("/admin/users/")({
  head: () => ({
    meta: [{ title: "Users - Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: UsersPage,
});
