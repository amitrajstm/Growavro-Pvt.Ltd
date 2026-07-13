import { createFileRoute, useLocation } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { AuthForm } from "@/components/auth/AuthForm";

export const Route = createFileRoute("/verify-email")({
  head: () => ({
    meta: [{ title: "Verify email — Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const location = useLocation();
  const search = new URLSearchParams(location.searchStr);
  return (
    <SiteLayout>
      <section className="py-16 sm:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <AuthForm
              initialMode="verify"
              initialEmail={search.get("email") ?? ""}
              redirectTo={search.get("redirect") ?? "/"}
            />
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
