import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { services } from "@/data/services";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { publicSiteConfig, serviceRegionsLabel } from "@/config/public-site";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo, jsonLd, contactPageSchema, breadcrumbSchema, faqSchema } from "@/lib/seo";

export const Route = createFileRoute("/contact")({
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/contact",
      title: "Contact Growavro — Book a Free Consultation",
      description:
        "Talk to Growavro about your project. Book a free consultation, chat on WhatsApp, or email us — we typically respond within one business day.",
    }),
    scripts: [
      jsonLd(contactPageSchema("/contact")),
      jsonLd(
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ]),
      ),
      jsonLd(
        faqSchema([
          {
            q: "How quickly does Growavro reply?",
            a: "Most enquiries receive a response within one business day. Urgent requests over WhatsApp or email are usually answered faster.",
          },
          {
            q: "Do you offer a free consultation?",
            a: "Yes — the first call is a free scoping conversation where we discuss goals, budget and timeline before quoting anything.",
          },
          {
            q: "Which regions do you work with?",
            a: `We deliver globally, including ${serviceRegionsLabel(", ")}.`,
          },
        ]),
      ),
    ],
  }),
  component: ContactPage,
});

const schema = z.object({
  name: z.string().min(2, "Please enter your full name"),
  business: z.string().optional(),
  email: z.string().email("Enter a valid email"),
  phone: z.string().min(6, "Enter a valid phone number"),
  country: z.string().min(2, "Please select a country"),
  service: z.string().min(1, "Select a service"),
  budget: z.string().min(1, "Select a budget"),
  timeline: z.string().min(1, "Select a timeline"),
  message: z.string().min(10, "Tell us a bit more (min 10 characters)"),
  contact: z.string().min(1, "Preferred contact method"),
  consent: z.literal(true, { errorMap: () => ({ message: "Consent is required" }) }),
});

type FormData = z.infer<typeof schema>;

const COUNTRIES = [
  "India",
  "United States",
  "Canada",
  "United Kingdom",
  "Australia",
  "Nepal",
  "Other",
];
const BUDGETS = ["Under ₹50k", "₹50k–₹1.5L", "₹1.5L–₹5L", "₹5L–₹15L", "₹15L+"];
const TIMELINES = ["ASAP", "In 1 month", "In 1–3 months", "Just exploring"];

function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const siteContact = publicSiteConfig.contact;
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...data, sourceRoute: "/contact" }),
    });
    if (!response.ok) {
      toast.error("We could not send your message. Please try again.");
      return;
    }
    toast.success("Thanks! We'll be in touch within one business day.");
    setSubmitted(true);
  };

  return (
    <SiteLayout>
      <section className="border-b bg-surface py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Contact us"
            title="Tell us about your project"
            description="Book a free consultation. We'll get back within one business day with next steps."
          />
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="container-page grid min-w-0 gap-10 lg:grid-cols-3">
          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
            <ContactCard
              icon={<Mail className="h-4 w-4" />}
              title="Email"
              body={siteContact.email}
              href={siteContact.email ? `mailto:${siteContact.email}` : undefined}
            />
            <ContactCard
              icon={<Phone className="h-4 w-4" />}
              title="Call"
              body={siteContact.phoneDisplay}
              href={siteContact.phoneE164 ? `tel:${siteContact.phoneE164}` : undefined}
            />
            {siteContact.whatsappUrl && (
              <ContactCard
                icon={<MessageCircle className="h-4 w-4" />}
                title="WhatsApp"
                body="Chat with our team"
                href={siteContact.whatsappUrl}
              />
            )}
            <ContactCard
              icon={<MapPin className="h-4 w-4" />}
              title="Serving"
              body={serviceRegionsLabel(" / ")}
            />
            <div className="rounded-2xl border border-border bg-card p-5 text-sm">
              <p className="font-semibold">Business hours</p>
              <p className="mt-1 text-muted-foreground">{siteContact.businessHours}</p>
              <p className="mt-4 font-semibold">Response time</p>
              <p className="mt-1 text-muted-foreground">{siteContact.responseTime}</p>
            </div>
          </aside>

          <div className="min-w-0 lg:col-span-2">
            {submitted ? (
              <div className="rounded-2xl border border-brand/40 bg-brand/5 p-10 text-center">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full gradient-brand text-brand-foreground">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-2xl font-bold">Message received</h3>
                <p className="mt-2 text-muted-foreground">
                  Thanks — we'll be in touch within one business day.
                </p>
                <Button variant="outline" className="mt-6" onClick={() => setSubmitted(false)}>
                  Send another message
                </Button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="grid gap-5 rounded-2xl border border-border bg-card p-6 sm:p-8"
                noValidate
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Full name" error={errors.name?.message}>
                    <Input {...register("name")} placeholder="Priya Sharma" />
                  </Field>
                  <Field label="Business name" error={errors.business?.message} optional>
                    <Input {...register("business")} placeholder="Company (optional)" />
                  </Field>
                  <Field label="Email" error={errors.email?.message}>
                    <Input type="email" {...register("email")} placeholder="you@company.com" />
                  </Field>
                  <Field label="Phone" error={errors.phone?.message}>
                    <Input {...register("phone")} placeholder="+91 00000 00000" />
                  </Field>
                  <Field label="Country" error={errors.country?.message}>
                    <Select
                      onValueChange={(v) => setValue("country", v, { shouldValidate: true })}
                      value={watch("country")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select country" />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTRIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Required service" error={errors.service?.message}>
                    <Select
                      onValueChange={(v) => setValue("service", v, { shouldValidate: true })}
                      value={watch("service")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select service" />
                      </SelectTrigger>
                      <SelectContent>
                        {services.map((s) => (
                          <SelectItem key={s.slug} value={s.title}>
                            {s.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Estimated budget" error={errors.budget?.message}>
                    <Select
                      onValueChange={(v) => setValue("budget", v, { shouldValidate: true })}
                      value={watch("budget")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select budget" />
                      </SelectTrigger>
                      <SelectContent>
                        {BUDGETS.map((b) => (
                          <SelectItem key={b} value={b}>
                            {b}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Project timeline" error={errors.timeline?.message}>
                    <Select
                      onValueChange={(v) => setValue("timeline", v, { shouldValidate: true })}
                      value={watch("timeline")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select timeline" />
                      </SelectTrigger>
                      <SelectContent>
                        {TIMELINES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <Field label="Preferred contact method" error={errors.contact?.message}>
                  <Select
                    onValueChange={(v) => setValue("contact", v, { shouldValidate: true })}
                    value={watch("contact")}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Email / Phone / WhatsApp" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Email">Email</SelectItem>
                      <SelectItem value="Phone">Phone</SelectItem>
                      <SelectItem value="WhatsApp">WhatsApp</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Tell us about your project" error={errors.message?.message}>
                  <Textarea
                    rows={5}
                    {...register("message")}
                    placeholder="Goals, features, deadlines, references…"
                  />
                </Field>

                <div className="flex items-start gap-3">
                  <Checkbox
                    id="consent"
                    onCheckedChange={(v) =>
                      setValue(
                        "consent",
                        (v as boolean) === true ? true : (undefined as unknown as true),
                        { shouldValidate: true },
                      )
                    }
                  />
                  <div className="text-sm">
                    <Label htmlFor="consent" className="font-medium">
                      I agree to be contacted about my inquiry.
                    </Label>
                    {errors.consent && (
                      <p className="mt-1 text-xs text-destructive">{errors.consent.message}</p>
                    )}
                  </div>
                </div>

                <Button type="submit" variant="brand" size="lg" disabled={isSubmitting}>
                  {isSubmitting ? "Sending…" : "Send message"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>

      <section className="bg-surface py-16">
        <div className="container-page">
          <h2 className="text-2xl font-bold">FAQs about working with us</h2>
          <Accordion type="single" collapsible className="mt-6 max-w-3xl">
            {[
              {
                q: "How soon can we start?",
                a: "For most projects, kickoff happens within 1–2 weeks of signing.",
              },
              {
                q: "Do you sign NDAs?",
                a: "Yes — we happily sign mutual NDAs before deep-dive discussions.",
              },
              {
                q: "Which time zones do you cover?",
                a: "We work across IST, GMT, EST and AEST with async-first workflows.",
              },
            ].map((f, i) => (
              <AccordionItem key={f.q} value={`c-${i}`}>
                <AccordionTrigger className="text-left font-semibold">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </SiteLayout>
  );
}

function Field({
  label,
  optional,
  children,
  error,
}: {
  label: string;
  optional?: boolean;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <div>
      <Label className="mb-1.5 block text-sm font-medium">
        {label} {optional && <span className="ml-1 text-xs text-muted-foreground">(optional)</span>}
      </Label>
      {children}
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function ContactCard({
  icon,
  title,
  body,
  href,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  href?: string;
}) {
  if (!body) return null;

  const inner = (
    <div className="flex min-w-0 items-start gap-3 rounded-2xl border border-border bg-card p-5">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-brand/30 bg-brand/10 text-brand-strong dark:text-brand">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
        <p className="mt-0.5 wrap-break-word font-semibold">{body}</p>
      </div>
    </div>
  );
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="block min-w-0 transition hover:-translate-y-0.5"
    >
      {inner}
    </a>
  ) : (
    inner
  );
}
