import { createFileRoute, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/auth-context";

const schema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email").max(255),
  password: z.string().min(6, "Password is required").max(200),
  remember: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

interface Search {
  redirect?: string;
}

export const Route = createFileRoute("/admin/login")({
  head: () => ({
    meta: [{ title: "Admin sign in — Growavro" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { login, isAuthenticated, isAdmin, initializing } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { redirect } = Route.useSearch();
  const [showPass, setShowPass] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "", remember: true },
  });
  const remember = watch("remember");

  // If already signed in, bounce away from the login page.
  useEffect(() => {
    if (initializing || !isAuthenticated) return;
    const dest = isAdmin ? getRedirectDestination(redirect) : "/unauthorized";
    if (normalizePath(location.href) === normalizePath(dest)) return;
    navigate({ to: dest, replace: true, ignoreBlocker: true });
  }, [initializing, isAuthenticated, isAdmin, redirect, navigate, location.href]);

  const onSubmit = async (data: FormValues) => {
    const res = await login(data.email, data.password, {
      role: "admin",
      remember: data.remember,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Welcome back, ${res.user.name}`);
    const dest = getRedirectDestination(redirect);
    navigate({ to: dest, replace: true, ignoreBlocker: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#07111F] px-4 py-10 text-white">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center justify-center gap-2">
          <BrandLogo size="auth" priority />
          <span className="text-sm font-semibold uppercase tracking-[0.2em] text-white/60">
            Admin
          </span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 shadow-2xl backdrop-blur">
          <h1 className="text-xl font-semibold">Sign in to your account</h1>
          <p className="mt-1 text-sm text-white/60">Access the Growavro operations panel.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-white/80">
                Email
              </Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@growavro.com"
                  className="bg-white/5 pl-9 text-white placeholder:text-white/30"
                  aria-invalid={!!errors.email}
                  {...register("email")}
                />
              </div>
              {errors.email && <p className="text-xs text-rose-400">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-white/80">
                Password
              </Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <Input
                  id="password"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="bg-white/5 pl-9 pr-10 text-white placeholder:text-white/30"
                  aria-invalid={!!errors.password}
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-white/60 hover:text-white"
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-rose-400">{errors.password.message}</p>
              )}
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-white/70">
                <Checkbox
                  checked={!!remember}
                  onCheckedChange={(v) => setValue("remember", v === true)}
                  className="border-white/30 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500"
                />
                Remember me
              </label>
              <Link
                to="/forgot-password"
                className="text-sm text-emerald-400 hover:text-emerald-300"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-emerald-500 hover:bg-emerald-600"
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sign in
            </Button>
          </form>

          <div className="mt-6 rounded-md border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-100">
            <p className="font-semibold text-emerald-300">Production authentication</p>
            <p className="mt-1 text-emerald-100/70">
              Admin accounts are created with the server-side seed command and verified against the
              database.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-white/50">
          <Link to="/" className="hover:text-white">
            ← Back to website
          </Link>
        </p>
      </div>
    </div>
  );
}

function getRedirectDestination(redirect?: string): string {
  if (!redirect) return "/admin";
  try {
    const decoded = decodeURIComponent(redirect);
    if (!decoded.startsWith("/") || decoded.startsWith("//")) return "/admin";
    const parsed = new URL(decoded, "http://growavro.local");
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    return path.startsWith("/admin") && path !== "/admin/login" ? path : "/admin";
  } catch {
    return "/admin";
  }
}

function normalizePath(path: string): string {
  return path !== "/" ? path.replace(/\/$/, "") : path;
}
