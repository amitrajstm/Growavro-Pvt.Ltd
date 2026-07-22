import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo } from "@/lib/seo";

export const Route = createFileRoute("/privacy-policy")({
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/privacy-policy",
      title: "Privacy Policy - Growavro",
      description:
        "How Growavro collects, uses and protects information about visitors and clients.",
    }),
  }),
  component: () => (
    <SiteLayout>
      <LegalShell title="Privacy Policy" updated="July 13, 2026">
        <p>
          This draft Privacy Policy explains how Growavro, as the operator of this website, handles
          information submitted through the site. It is written for the current frontend-only demo
          and public website and should be reviewed by qualified legal counsel before production
          launch.
        </p>
        <h3>Information Growavro collects</h3>
        <p>
          When you use the contact form, quote form, or similar inquiry flows, Growavro may collect
          the details you choose to provide, such as your name, email address, phone number,
          company, country, project goals, budget range, timeline, and message content. We also
          collect basic technical and usage information, such as pages viewed, approximate
          device/browser details, and referral source, when analytics tools are enabled.
        </p>
        <h3>How Growavro uses information</h3>
        <ul>
          <li>To respond to inquiries, consultation requests, and quote requests.</li>
          <li>To understand project requirements and prepare relevant follow-up.</li>
          <li>To improve website content, usability, performance, and lead forms.</li>
          <li>To keep a local demo experience working during evaluation and testing.</li>
        </ul>
        <h3>Application storage and admin behavior</h3>
        <p>
          Account sessions use secure server-managed cookies when backend configuration is present.
          Safe interface preferences, such as theme and sidebar state, may be stored locally in your
          browser and can be cleared through browser storage controls.
        </p>
        <h3>Cookies and analytics</h3>
        <p>
          Growavro uses essential browser storage for preferences and demo functionality. Analytics
          cookies or similar technologies may be used to understand website traffic and improve the
          site. Analytics should be configured to avoid collecting more information than necessary
          for those purposes.
        </p>
        <h3>Sharing and retention</h3>
        <p>
          Growavro does not sell personal information. Inquiry information may be shared with
          service providers that help operate the website, receive messages, or analyze website
          performance, only as needed for those purposes. Information should be kept only as long as
          needed for the inquiry, engagement, legal, or operational purpose that justified
          collecting it.
        </p>
        <h3>Your choices</h3>
        <p>
          You can ask Growavro to review, correct, or delete information you provided through the
          website by emailing <a href="mailto:privacy@growavro.com">privacy@growavro.com</a>. You
          can also control cookies through your browser settings, though disabling essential storage
          may affect site or demo behavior.
        </p>
        <h3>Contact</h3>
        <p>
          Questions about this draft policy can be sent to{" "}
          <a href="mailto:hello@growavro.com">hello@growavro.com</a>.
        </p>
      </LegalShell>
    </SiteLayout>
  ),
});

export function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <section className="border-b bg-surface py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading eyebrow="Legal" title={title} description={`Last updated: ${updated}`} />
        </div>
      </section>
      <section className="py-16 sm:py-24">
        <div className="container-page">
          <article className="prose prose-slate mx-auto max-w-3xl dark:prose-invert">
            {children}
          </article>
        </div>
      </section>
    </>
  );
}
