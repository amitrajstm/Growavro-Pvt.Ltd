import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { Button } from "@/components/ui/button";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/features/auth/auth-context";

export const Route = createFileRoute("/unauthorized")({
  head: () => ({
    meta: [{ title: "Access denied — Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: UnauthorizedPage,
});

function UnauthorizedPage() {
  const { logout, user } = useAuth();
  return (
    <SiteLayout>
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Access denied</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {user ? `Signed in as ${user.email} (${user.role}). ` : ""}
          You don't have permission to view that page.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline">
            <Link to="/">Go home</Link>
          </Button>
          {user && <Button onClick={logout}>Sign out & switch account</Button>}
        </div>
      </div>
    </SiteLayout>
  );
}
