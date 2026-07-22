import { createFileRoute, useLocation } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { AuthForm } from "@/components/auth/AuthForm";
import { privateNoStoreHeaders } from "@/lib/http-cache";

export const Route = createFileRoute("/reset-password")({
  headers: privateNoStoreHeaders,
  head: () => ({
    meta: [{ title: "Reset password — Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const location = useLocation();
  const email = new URLSearchParams(location.searchStr).get("email") ?? "";
  return (
    <SiteLayout>
      <section className="py-16 sm:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <AuthForm initialMode="reset" initialEmail={email} />
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
