import { createFileRoute, useLocation } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { AuthForm } from "@/components/auth/AuthForm";
import { privateNoStoreHeaders } from "@/lib/http-cache";
import { safeRedirectPath } from "@/lib/redirects";

export const Route = createFileRoute("/login")({
  headers: privateNoStoreHeaders,
  head: () => ({
    meta: [{ title: "Login — Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: LoginPage,
});

function LoginPage() {
  const location = useLocation();
  const redirect = safeRedirectPath(new URLSearchParams(location.searchStr).get("redirect"), "/");
  return (
    <SiteLayout>
      <section className="py-16 sm:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <AuthForm initialMode="login" redirectTo={redirect} />
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
