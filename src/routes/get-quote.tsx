import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, ArrowRight, Check, CheckCircle2 } from "lucide-react";
import { services } from "@/data/services";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo, jsonLd, breadcrumbSchema } from "@/lib/seo";

export const Route = createFileRoute("/get-quote")({
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/get-quote",
      title: "Get a Custom Quote — Growavro",
      description:
        "Tell us about your project in six quick steps and get a transparent estimate from the Growavro team.",
    }),
    scripts: [
      jsonLd(
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Get a Quote", path: "/get-quote" },
        ]),
      ),
    ],
  }),
  component: QuotePage,
});

const BUDGETS = ["Under ₹50k", "₹50k–₹1.5L", "₹1.5L–₹5L", "₹5L–₹15L", "₹15L+"];
const TIMELINES = ["ASAP", "In 1 month", "In 1–3 months", "Just exploring"];

interface QuoteData {
  service: string;
  business: string;
  country: string;
  description: string;
  budget: string;
  timeline: string;
  name: string;
  email: string;
  phone: string;
}

const EMPTY: QuoteData = {
  service: "",
  business: "",
  country: "",
  description: "",
  budget: "",
  timeline: "",
  name: "",
  email: "",
  phone: "",
};

const STEPS = [
  "Service",
  "Business",
  "Requirements",
  "Budget",
  "Timeline",
  "Contact",
  "Review",
] as const;

function QuotePage() {
  const [step, setStep] = useState(0);
  const [data, setData] = useState<QuoteData>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("growavro-quote");
      if (raw) setData({ ...EMPTY, ...JSON.parse(raw) });
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("growavro-quote", JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }, [data]);

  const update = <K extends keyof QuoteData>(k: K, v: QuoteData[K]) =>
    setData((d) => ({ ...d, [k]: v }));

  const canProceed = () => {
    switch (step) {
      case 0:
        return !!data.service;
      case 1:
        return !!data.business && !!data.country;
      case 2:
        return data.description.length > 10;
      case 3:
        return !!data.budget;
      case 4:
        return !!data.timeline;
      case 5:
        return !!data.name && /.+@.+\..+/.test(data.email) && !!data.phone;
      default:
        return true;
    }
  };

  const submit = async () => {
    setSubmitting(true);
    const response = await fetch("/api/quote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...data, sourceRoute: "/get-quote" }),
    });
    setSubmitting(false);
    if (!response.ok) {
      toast.error("We could not submit your request. Please try again.");
      return;
    }
    toast.success("Request received! We'll be in touch soon.");
    setSubmitted(true);
    localStorage.removeItem("growavro-quote");
  };

  const progress = ((step + 1) / STEPS.length) * 100;

  if (submitted) {
    return (
      <SiteLayout>
        <section className="py-24">
          <div className="container-page">
            <div className="mx-auto max-w-xl rounded-3xl border border-brand/40 bg-brand/5 p-10 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full gradient-brand text-brand-foreground">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-3xl font-bold">Request received</h1>
              <p className="mt-3 text-muted-foreground">
                Thanks {data.name || "there"} — our team will review and email you within one
                business day with a tailored estimate.
              </p>
              <Button
                variant="outline"
                className="mt-6"
                onClick={() => {
                  setStep(0);
                  setData(EMPTY);
                  setSubmitted(false);
                }}
              >
                Start another
              </Button>
            </div>
          </div>
        </section>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout>
      <section className="border-b bg-surface py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Get a quote"
            title="Six quick steps to a transparent estimate"
            description="Answer a few questions and we'll come back with a clear scope, timeline and price."
          />
        </div>
      </section>

      <section className="py-16">
        <div className="container-page">
          <div className="mx-auto max-w-3xl">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>
                Step {step + 1} of {STEPS.length}
              </span>
              <span>{STEPS[step]}</span>
            </div>
            <Progress value={progress} className="h-2" />

            <div className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8">
              {step === 0 && (
                <div>
                  <StepHeading title="Which service are you interested in?" />
                  <div className="mt-6 grid gap-2 sm:grid-cols-2">
                    {services.slice(0, 12).map((s) => (
                      <button
                        key={s.slug}
                        type="button"
                        onClick={() => update("service", s.title)}
                        className={`rounded-xl border p-4 text-left text-sm transition ${
                          data.service === s.title
                            ? "border-brand bg-brand/10"
                            : "border-border hover:border-brand/40"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-semibold">
                          <s.icon className="h-4 w-4 text-brand-strong dark:text-brand" /> {s.title}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{s.short}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {step === 1 && (
                <div className="space-y-5">
                  <StepHeading title="Tell us about your business" />
                  <FieldRow label="Business name">
                    <Input
                      value={data.business}
                      onChange={(e) => update("business", e.target.value)}
                    />
                  </FieldRow>
                  <FieldRow label="Country">
                    <Input
                      value={data.country}
                      onChange={(e) => update("country", e.target.value)}
                      placeholder="India / US / UK…"
                    />
                  </FieldRow>
                </div>
              )}
              {step === 2 && (
                <div className="space-y-5">
                  <StepHeading title="What do you want to build or improve?" />
                  <Textarea
                    rows={8}
                    value={data.description}
                    onChange={(e) => update("description", e.target.value)}
                    placeholder="Goals, features, pages, integrations, references…"
                  />
                </div>
              )}
              {step === 3 && (
                <div>
                  <StepHeading title="What's your budget range?" />
                  <RadioGroup
                    value={data.budget}
                    onValueChange={(v) => update("budget", v)}
                    className="mt-6 space-y-3"
                  >
                    {BUDGETS.map((b) => (
                      <label
                        key={b}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                          data.budget === b ? "border-brand bg-brand/10" : "border-border"
                        }`}
                      >
                        <RadioGroupItem value={b} />
                        <span className="font-medium">{b}</span>
                      </label>
                    ))}
                  </RadioGroup>
                </div>
              )}
              {step === 4 && (
                <div>
                  <StepHeading title="When would you like to start?" />
                  <RadioGroup
                    value={data.timeline}
                    onValueChange={(v) => update("timeline", v)}
                    className="mt-6 space-y-3"
                  >
                    {TIMELINES.map((t) => (
                      <label
                        key={t}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                          data.timeline === t ? "border-brand bg-brand/10" : "border-border"
                        }`}
                      >
                        <RadioGroupItem value={t} />
                        <span className="font-medium">{t}</span>
                      </label>
                    ))}
                  </RadioGroup>
                </div>
              )}
              {step === 5 && (
                <div className="space-y-5">
                  <StepHeading title="How can we reach you?" />
                  <FieldRow label="Your name">
                    <Input value={data.name} onChange={(e) => update("name", e.target.value)} />
                  </FieldRow>
                  <FieldRow label="Email">
                    <Input
                      type="email"
                      value={data.email}
                      onChange={(e) => update("email", e.target.value)}
                    />
                  </FieldRow>
                  <FieldRow label="Phone / WhatsApp">
                    <Input value={data.phone} onChange={(e) => update("phone", e.target.value)} />
                  </FieldRow>
                </div>
              )}
              {step === 6 && (
                <div>
                  <StepHeading title="Review and submit" />
                  <dl className="mt-6 space-y-3">
                    {[
                      ["Service", data.service],
                      ["Business", `${data.business} · ${data.country}`],
                      ["Requirements", data.description],
                      ["Budget", data.budget],
                      ["Timeline", data.timeline],
                      ["Contact", `${data.name} · ${data.email} · ${data.phone}`],
                    ].map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-start justify-between gap-4 border-b border-border pb-3 text-sm"
                      >
                        <dt className="w-32 shrink-0 font-semibold text-muted-foreground">{k}</dt>
                        <dd className="flex-1 whitespace-pre-wrap">{v || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between">
              <Button
                variant="outline"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
              >
                <ArrowLeft className="mr-1 h-4 w-4" /> Back
              </Button>
              {step < STEPS.length - 1 ? (
                <Button
                  variant="brand"
                  onClick={() => setStep((s) => s + 1)}
                  disabled={!canProceed()}
                >
                  Next <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button variant="brand" onClick={submit} disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit request"}{" "}
                  <Check className="ml-1 h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}

function StepHeading({ title }: { title: string }) {
  return <h2 className="text-2xl font-bold tracking-tight">{title}</h2>;
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="mb-1.5 block text-sm font-medium">{label}</Label>
      {children}
    </div>
  );
}
