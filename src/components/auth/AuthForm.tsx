import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Linkedin, Mail } from "lucide-react";
import {
  Controller,
  type FieldErrors,
  type UseFormSetError,
  type UseFormRegisterReturn,
  useForm,
} from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { authApi, ApiClientError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { signupSchema } from "@/server/validation/auth";

type Mode = "login" | "signup" | "verify" | "forgot" | "reset";
type SignupInput = z.infer<typeof signupSchema>;

const signupFieldOrder: Array<keyof SignupInput> = [
  "name",
  "email",
  "password",
  "confirmPassword",
  "termsAccepted",
];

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
  const [otp, setOtp] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signupSummaryError, setSignupSummaryError] = useState<string | null>(null);
  const { login, refreshSession } = useAuth();
  const navigate = useNavigate();

  const safeRedirectTo = redirectTo === undefined ? undefined : safeRedirectPath(redirectTo, "/");
  const currentPath =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}${window.location.hash}`
      : "/";
  const oauthRedirect = encodeURIComponent(safeRedirectTo ?? safeRedirectPath(currentPath, "/"));

  const signupForm = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: initialEmail,
      password: "",
      confirmPassword: "",
      termsAccepted: false,
    },
  });

  async function finish() {
    await refreshSession();
    onSuccess?.();
    if (safeRedirectTo) await navigate({ to: safeRedirectTo, replace: true });
  }

  async function run(action: () => Promise<void>) {
    setSubmitting(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : "Something went wrong.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      const result = await login(email, password, { remember });
      if (!result.ok) throw new Error(result.error);
      toast.success("Signed in");
      onSuccess?.();
      if (safeRedirectTo) await navigate({ to: safeRedirectTo, replace: true });
    });
  }

  async function handleSignup(values: SignupInput) {
    setSignupSummaryError(null);
    setError(null);
    try {
      await authApi.signup(values);
      toast.success("Verification code sent");
      setEmail(values.email);
      signupForm.reset({
        name: values.name,
        email: values.email,
        password: "",
        confirmPassword: "",
        termsAccepted: values.termsAccepted,
      });
      setMode("verify");
    } catch (err) {
      if (err instanceof ApiClientError) {
        const firstField = applySignupServerErrors(err, signupForm.setError);
        if (firstField) {
          setSignupSummaryError("Please correct the highlighted fields.");
          signupForm.setFocus(firstField);
          return;
        }
        setSignupSummaryError(err.message);
        return;
      }
      setSignupSummaryError("Unable to create your account. Please try again.");
    }
  }

  function handleSignupInvalid(errors: FieldErrors<SignupInput>) {
    const firstField = getFirstSignupError(errors);
    if (firstField) signupForm.setFocus(firstField);
    setSignupSummaryError(
      firstField ? "Please correct the highlighted fields." : "Unable to validate the form.",
    );
  }

  return (
    <div className="w-full">
      <div className="mb-5 flex justify-center">
        <BrandLogo size="auth" />
      </div>
      {mode === "verify" ? (
        <div className="space-y-4">
          <AuthHeading
            title="Verify your email"
            description="Enter the six-digit code sent to your inbox."
          />
          <Field id="auth-verify-email" label="Email">
            <Input
              id="auth-verify-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field id="auth-verify-otp" label="Verification code">
            <Input
              id="auth-verify-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </Field>
          <ErrorText error={error} />
          <Button
            type="button"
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
        <Tabs
          value={mode}
          onValueChange={(value) => {
            setMode(value as Mode);
            setError(null);
            setSignupSummaryError(null);
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Login</TabsTrigger>
            <TabsTrigger value="signup">Signup</TabsTrigger>
          </TabsList>
          <TabsContent value="login" className="mt-5">
            <form className="space-y-4" onSubmit={handleLoginSubmit} noValidate>
              <AuthHeading title="Welcome back" description="Sign in to continue with Growavro." />
              <OAuthButtons redirect={oauthRedirect} />
              <Field id="auth-login-email" label="Email">
                <Input
                  id="auth-login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <PasswordField
                id="auth-login-password"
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
              <Button type="submit" className="w-full" variant="brand" disabled={submitting}>
                {submitting ? "Signing in..." : "Sign in"}
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="signup" className="mt-5">
            <form
              className="space-y-4"
              onSubmit={signupForm.handleSubmit(handleSignup, handleSignupInvalid)}
              noValidate
            >
              <AuthHeading
                title="Create your account"
                description="Verify your email to activate access."
              />
              <OAuthButtons redirect={oauthRedirect} />
              <Field
                id="auth-signup-name"
                label="Full name"
                error={signupForm.formState.errors.name?.message}
              >
                <Input
                  id="auth-signup-name"
                  autoComplete="name"
                  aria-invalid={!!signupForm.formState.errors.name}
                  aria-describedby={
                    signupForm.formState.errors.name ? "auth-signup-name-error" : undefined
                  }
                  {...signupForm.register("name")}
                />
              </Field>
              <Field
                id="auth-signup-email"
                label="Email"
                error={signupForm.formState.errors.email?.message}
              >
                <Input
                  id="auth-signup-email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={!!signupForm.formState.errors.email}
                  aria-describedby={
                    signupForm.formState.errors.email ? "auth-signup-email-error" : undefined
                  }
                  {...signupForm.register("email")}
                />
              </Field>
              <SignupPasswordField
                id="auth-signup-password"
                label="Password"
                registration={signupForm.register("password")}
                show={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                autoComplete="new-password"
                error={signupForm.formState.errors.password?.message}
              />
              <SignupPasswordField
                id="auth-signup-confirm-password"
                label="Confirm password"
                registration={signupForm.register("confirmPassword")}
                show={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                autoComplete="new-password"
                error={signupForm.formState.errors.confirmPassword?.message}
              />
              <div className="space-y-1.5">
                <div className="flex items-start gap-2 text-sm">
                  <Controller
                    control={signupForm.control}
                    name="termsAccepted"
                    render={({ field }) => (
                      <Checkbox
                        id="auth-signup-terms"
                        name={field.name}
                        ref={field.ref}
                        checked={field.value}
                        onBlur={field.onBlur}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                        aria-invalid={!!signupForm.formState.errors.termsAccepted}
                        aria-describedby={
                          signupForm.formState.errors.termsAccepted
                            ? "auth-signup-terms-error"
                            : undefined
                        }
                      />
                    )}
                  />
                  <div>
                    <Label htmlFor="auth-signup-terms" className="cursor-pointer text-sm">
                      I agree to the
                    </Label>{" "}
                    <Link to="/terms-and-conditions" className="text-brand-strong hover:underline">
                      terms
                    </Link>{" "}
                    and{" "}
                    <Link to="/privacy-policy" className="text-brand-strong hover:underline">
                      privacy policy
                    </Link>
                    .
                  </div>
                </div>
                {signupForm.formState.errors.termsAccepted && (
                  <p id="auth-signup-terms-error" role="alert" className="text-xs text-destructive">
                    {signupForm.formState.errors.termsAccepted.message}
                  </p>
                )}
              </div>
              <ErrorText error={signupSummaryError} />
              <Button
                type="submit"
                className="w-full"
                variant="brand"
                disabled={signupForm.formState.isSubmitting}
              >
                {signupForm.formState.isSubmitting ? "Creating..." : "Create account"}
              </Button>
            </form>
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
      <Field id="auth-recovery-email" label="Email">
        <Input
          id="auth-recovery-email"
          type="email"
          value={props.email}
          onChange={(e) => props.setEmail(e.target.value)}
        />
      </Field>
      {props.mode === "reset" && (
        <>
          <Field id="auth-reset-otp" label="Reset code">
            <Input
              id="auth-reset-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={props.otp}
              onChange={(e) => props.setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </Field>
          <PasswordField
            id="auth-reset-password"
            label="New password"
            value={props.password}
            onChange={props.setPassword}
            show={props.showPassword}
            onToggle={() => props.setShowPassword((v) => !v)}
            autoComplete="new-password"
          />
          <PasswordField
            id="auth-reset-confirm-password"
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
        type="button"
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
  const capabilities = useQuery({
    queryKey: ["public-capabilities"],
    queryFn: async () => {
      const response = await fetch("/api/capabilities", { credentials: "same-origin" });
      const payload = (await response.json()) as {
        success: boolean;
        data?: { auth?: { google?: boolean; linkedin?: boolean } };
      };
      return payload.data;
    },
    staleTime: 60_000,
  });
  const googleEnabled = capabilities.data?.auth?.google ?? true;
  const linkedinEnabled = capabilities.data?.auth?.linkedin ?? false;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {googleEnabled ? (
        <Button asChild type="button" variant="outline">
          <a href={`/api/auth/google?redirect=${redirect}`}>
            <Mail className="mr-2 h-4 w-4" />
            Google
          </a>
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled
          title="Google login is not available right now."
        >
          <Mail className="mr-2 h-4 w-4" />
          Google
        </Button>
      )}
      <Button
        asChild={linkedinEnabled}
        type="button"
        variant="outline"
        disabled={!linkedinEnabled}
        aria-describedby={!linkedinEnabled ? "linkedin-login-unavailable" : undefined}
        title={!linkedinEnabled ? "LinkedIn login is not available right now." : undefined}
      >
        {linkedinEnabled ? (
          <a href={`/api/auth/linkedin?redirect=${redirect}`}>
            <Linkedin className="mr-2 h-4 w-4" />
            LinkedIn
          </a>
        ) : (
          <span>
            <Linkedin className="mr-2 h-4 w-4" />
            LinkedIn
          </span>
        )}
      </Button>
      {!linkedinEnabled && (
        <p id="linkedin-login-unavailable" className="text-xs text-muted-foreground sm:col-span-2">
          LinkedIn login is not available right now.
        </p>
      )}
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

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  show,
  onToggle,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  autoComplete: string;
}) {
  return (
    <Field id={id} label={label}>
      <div className="relative">
        <Input
          id={id}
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

function SignupPasswordField({
  id,
  label,
  registration,
  show,
  onToggle,
  autoComplete,
  error,
}: {
  id: string;
  label: string;
  registration: UseFormRegisterReturn;
  show: boolean;
  onToggle: () => void;
  autoComplete: string;
  error?: string;
}) {
  return (
    <Field id={id} label={label} error={error}>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          className="pr-10"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          {...registration}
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

function getFirstSignupError(errors: FieldErrors<SignupInput>): keyof SignupInput | undefined {
  return signupFieldOrder.find((field) => !!errors[field]);
}

function applySignupServerErrors(
  error: ApiClientError,
  setError: UseFormSetError<SignupInput>,
): keyof SignupInput | undefined {
  const fieldErrors = error.fieldErrors ?? {};
  const knownFields = new Set<string>(signupFieldOrder);

  for (const [field, messages] of Object.entries(fieldErrors)) {
    if (!knownFields.has(field)) continue;
    setError(field as keyof SignupInput, {
      type: "server",
      message: messages?.[0] ?? error.message,
    });
  }

  return signupFieldOrder.find((field) => !!fieldErrors[field]?.length);
}

function safeRedirectPath(input: string | undefined | null, fallback: string): string {
  if (!input) return fallback;
  try {
    const decoded = decodeURIComponent(input);
    if (!decoded.startsWith("/") || decoded.startsWith("//")) return fallback;
    const parsed = new URL(decoded, "http://growavro.local");
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
