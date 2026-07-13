import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Linkedin, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authApi, ApiClientError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";

type Mode = "login" | "signup" | "verify" | "forgot" | "reset";

interface AuthFormProps {
  initialMode?: Mode;
  initialEmail?: string;
  redirectTo?: string;
  onSuccess?: () => void;
}

export function AuthForm({
  initialMode = "login",
  initialEmail = "",
  redirectTo,
  onSuccess,
}: AuthFormProps) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login, refreshSession } = useAuth();
  const navigate = useNavigate();

  const callback = redirectTo ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  const oauthRedirect = encodeURIComponent(callback);

  async function finish() {
    await refreshSession();
    onSuccess?.();
    if (redirectTo) await navigate({ to: redirectTo, replace: true });
  }

  async function run(action: () => Promise<void>) {
    setSubmitting(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full">
      {mode === "verify" ? (
        <div className="space-y-4">
          <AuthHeading
            title="Verify your email"
            description="Enter the six-digit code sent to your inbox."
          />
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Verification code">
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </Field>
          <ErrorText error={error} />
          <Button
            className="w-full"
            variant="brand"
            disabled={submitting}
            onClick={() =>
              run(async () => {
                await authApi.verifyEmail({ email, otp, remember });
                toast.success("Email verified");
                await finish();
              })
            }
          >
            {submitting ? "Verifying..." : "Verify and continue"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => setMode("signup")}
          >
            Change signup details
          </Button>
        </div>
      ) : mode === "forgot" || mode === "reset" ? (
        <PasswordRecovery
          mode={mode}
          email={email}
          setEmail={setEmail}
          otp={otp}
          setOtp={setOtp}
          password={password}
          setPassword={setPassword}
          confirmPassword={confirmPassword}
          setConfirmPassword={setConfirmPassword}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          submitting={submitting}
          error={error}
          run={run}
          setMode={setMode}
        />
      ) : (
        <Tabs value={mode} onValueChange={(value) => setMode(value as Mode)}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Login</TabsTrigger>
            <TabsTrigger value="signup">Signup</TabsTrigger>
          </TabsList>
          <TabsContent value="login" className="mt-5 space-y-4">
            <AuthHeading title="Welcome back" description="Sign in to continue with Growavro." />
            <OAuthButtons redirect={oauthRedirect} />
            <Field label="Email">
              <Input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <PasswordField
              label="Password"
              value={password}
              onChange={setPassword}
              show={showPassword}
              onToggle={() => setShowPassword((v) => !v)}
              autoComplete="current-password"
            />
            <div className="flex items-center justify-between gap-3 text-sm">
              <label className="flex items-center gap-2">
                <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
                Remember me
              </label>
              <button
                type="button"
                className="text-brand-strong hover:underline"
                onClick={() => setMode("forgot")}
              >
                Forgot password?
              </button>
            </div>
            <ErrorText error={error} />
            <Button
              className="w-full"
              variant="brand"
              disabled={submitting}
              onClick={() =>
                run(async () => {
                  const result = await login(email, password, { remember });
                  if (!result.ok) throw new Error(result.error);
                  toast.success("Signed in");
                  onSuccess?.();
                  if (redirectTo) await navigate({ to: redirectTo, replace: true });
                })
              }
            >
              {submitting ? "Signing in..." : "Sign in"}
            </Button>
          </TabsContent>
          <TabsContent value="signup" className="mt-5 space-y-4">
            <AuthHeading
              title="Create your account"
              description="Verify your email to activate access."
            />
            <OAuthButtons redirect={oauthRedirect} />
            <Field label="Full name">
              <Input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <PasswordField
              label="Password"
              value={password}
              onChange={setPassword}
              show={showPassword}
              onToggle={() => setShowPassword((v) => !v)}
              autoComplete="new-password"
            />
            <PasswordField
              label="Confirm password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              show={showPassword}
              onToggle={() => setShowPassword((v) => !v)}
              autoComplete="new-password"
            />
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                checked={termsAccepted}
                onCheckedChange={(v) => setTermsAccepted(v === true)}
              />
              <span>
                I agree to the{" "}
                <Link to="/terms-and-conditions" className="text-brand-strong hover:underline">
                  terms
                </Link>{" "}
                and{" "}
                <Link to="/privacy-policy" className="text-brand-strong hover:underline">
                  privacy policy
                </Link>
                .
              </span>
            </label>
            <ErrorText error={error} />
            <Button
              className="w-full"
              variant="brand"
              disabled={submitting}
              onClick={() =>
                run(async () => {
                  await authApi.signup({ name, email, password, confirmPassword, termsAccepted });
                  toast.success("Verification code sent");
                  setMode("verify");
                })
              }
            >
              {submitting ? "Creating..." : "Create account"}
            </Button>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function PasswordRecovery(props: {
  mode: Mode;
  email: string;
  setEmail: (value: string) => void;
  otp: string;
  setOtp: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  confirmPassword: string;
  setConfirmPassword: (value: string) => void;
  showPassword: boolean;
  setShowPassword: (value: boolean | ((value: boolean) => boolean)) => void;
  submitting: boolean;
  error: string | null;
  run: (action: () => Promise<void>) => Promise<void>;
  setMode: (mode: Mode) => void;
}) {
  return (
    <div className="space-y-4">
      <AuthHeading
        title={props.mode === "forgot" ? "Reset your password" : "Set a new password"}
        description={
          props.mode === "forgot"
            ? "Enter your email and we will send a verification code."
            : "Enter the code from your email and choose a new password."
        }
      />
      <Field label="Email">
        <Input type="email" value={props.email} onChange={(e) => props.setEmail(e.target.value)} />
      </Field>
      {props.mode === "reset" && (
        <>
          <Field label="Reset code">
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={props.otp}
              onChange={(e) => props.setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </Field>
          <PasswordField
            label="New password"
            value={props.password}
            onChange={props.setPassword}
            show={props.showPassword}
            onToggle={() => props.setShowPassword((v) => !v)}
            autoComplete="new-password"
          />
          <PasswordField
            label="Confirm password"
            value={props.confirmPassword}
            onChange={props.setConfirmPassword}
            show={props.showPassword}
            onToggle={() => props.setShowPassword((v) => !v)}
            autoComplete="new-password"
          />
        </>
      )}
      <ErrorText error={props.error} />
      <Button
        className="w-full"
        variant="brand"
        disabled={props.submitting}
        onClick={() =>
          props.run(async () => {
            if (props.mode === "forgot") {
              await authApi.forgotPassword({ email: props.email });
              toast.success("If the account exists, a code has been sent");
              props.setMode("reset");
              return;
            }
            await authApi.resetPassword({
              email: props.email,
              otp: props.otp,
              password: props.password,
              confirmPassword: props.confirmPassword,
            });
            toast.success("Password updated");
            props.setMode("login");
          })
        }
      >
        {props.submitting
          ? "Please wait..."
          : props.mode === "forgot"
            ? "Send reset code"
            : "Update password"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="w-full"
        onClick={() => props.setMode("login")}
      >
        Back to login
      </Button>
    </div>
  );
}

function OAuthButtons({ redirect }: { redirect: string }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Button asChild variant="outline">
        <a href={`/api/auth/google?redirect=${redirect}`}>
          <Mail className="mr-2 h-4 w-4" />
          Google
        </a>
      </Button>
      <Button asChild variant="outline">
        <a href={`/api/auth/linkedin?redirect=${redirect}`}>
          <Linkedin className="mr-2 h-4 w-4" />
          LinkedIn
        </a>
      </Button>
    </div>
  );
}

function AuthHeading({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  show,
  onToggle,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  autoComplete: string;
}) {
  return (
    <Field label={label}>
      <div className="relative">
        <Input
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pr-10"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-1 top-1 h-8 w-8"
          onClick={onToggle}
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </Button>
      </div>
    </Field>
  );
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
    >
      {error}
    </p>
  );
}
