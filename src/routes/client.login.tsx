import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/auth-context";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { privateNoStoreHeaders } from "@/lib/http-cache";
import { normalizeInternalRedirect } from "@/lib/redirects";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(6, "Password is required"),
});
type FormValues = z.infer<typeof schema>;

export const Route = createFileRoute("/client/login")({
  headers: privateNoStoreHeaders,
  head: () => ({
    meta: [{ title: "Client sign in — Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: ClientLoginPage,
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
});

function ClientLoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [showPass, setShowPass] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (d: FormValues) => {
    const r = await login(d.email, d.password, { role: "client" });
    if (!r.ok) return toast.error(r.error);
    toast.success("Signed in");
    const path = normalizeInternalRedirect(redirect);
    const to = path?.startsWith("/client") && path !== "/client/login" ? path : "/client";
    navigate({ to, replace: true });
  };

  return (
    <SiteLayout>
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="mb-6">
          <BrandLogo size="auth" priority />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Client sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">Access your project delivery portal.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" {...register("email")} />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPass ? "text" : "password"}
                autoComplete="current-password"
                className="pr-10"
                {...register("password")}
              />
              <button
                type="button"
                aria-label="Toggle password"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>
          <div className="flex items-center justify-between text-sm">
            <Link
              to="/forgot-password"
              className="text-brand-strong hover:underline dark:text-brand"
            >
              Forgot password?
            </Link>
          </div>
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Sign in
          </Button>
        </form>
      </div>
    </SiteLayout>
  );
}
