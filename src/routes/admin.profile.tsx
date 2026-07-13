import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/admin/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";

export const Route = createFileRoute("/admin/profile")({
  head: () => ({
    meta: [{ title: "Profile — Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="space-y-6">
      <PageHeader title="Your profile" description="Account details for this admin session." />
      <Card className="p-5">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-lg font-semibold text-emerald-700 dark:text-emerald-300">
            {user.name.slice(0, 1)}
          </span>
          <div>
            <p className="text-lg font-semibold">{user.name}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Role: {user.role}
            </p>
          </div>
        </div>
        <div className="mt-6 flex gap-2">
          <Button variant="outline" onClick={logout}>
            Sign out
          </Button>
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          Editable profile fields, avatar uploads and password changes ship with Phase 3 when a real
          backend is wired in.
        </p>
      </Card>
    </div>
  );
}
