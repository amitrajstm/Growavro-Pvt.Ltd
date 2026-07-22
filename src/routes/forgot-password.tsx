import { createFileRoute, useLocation } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { AuthForm } from "@/components/auth/AuthForm";
import { privateNoStoreHeaders } from "@/lib/http-cache";

export const Route = createFileRoute("/forgot-password")({
  headers: privateNoStoreHeaders,
  head: () => ({
    meta: [
      { title: "Forgot password — Growavro" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const location = useLocation();
  const email = new URLSearchParams(location.searchStr).get("email") ?? "";
  return (
    <SiteLayout>
      <section className="py-16 sm:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <AuthForm initialMode="forgot" initialEmail={email} />
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
