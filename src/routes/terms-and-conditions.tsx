import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { LegalShell } from "./privacy-policy";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo } from "@/lib/seo";

export const Route = createFileRoute("/terms-and-conditions")({
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/terms-and-conditions",
      title: "Terms & Conditions - Growavro",
      description: "Terms governing use of Growavro's website and services.",
    }),
  }),
  component: () => (
    <SiteLayout>
      <LegalShell title="Terms & Conditions" updated="July 13, 2026">
        <p>
          These draft Terms and Conditions describe use of the Growavro website operated by
          Growavro. They are prepared for the current website and frontend-only demo and should be
          reviewed by qualified legal counsel before production launch.
        </p>
        <h3>Use of the site</h3>
        <p>
          You may use this website to learn about Growavro, review services and case studies,
          contact the team, and request a quote. You agree not to misuse the site, attempt
          unauthorized access, interfere with its operation, submit harmful content, or copy website
          materials in a way that infringes Growavro's rights or the rights of others.
        </p>
        <h3>Inquiries and quotes</h3>
        <p>
          Information submitted through contact and quote forms is used to understand your request
          and respond to you. Website descriptions, estimates, examples, and timelines are
          informational only. A binding project scope, price, timeline, deliverables, payment
          schedule, and ownership terms should be confirmed in a separate written proposal,
          statement of work, or agreement.
        </p>
        <h3>Admin and account areas</h3>
        <p>
          Admin and account areas require configured backend services and authorized access.
          Proposals, payments, delivery obligations, and client-management terms must be confirmed
          in a separate written agreement before production work begins.
        </p>
        <h3>Intellectual property</h3>
        <p>
          Unless otherwise stated, website text, layout, branding, and other materials are owned by
          Growavro or used with permission. Client deliverables, source files, licenses, and
          portfolio usage rights should be handled under the applicable written project agreement.
        </p>
        <h3>Third-party services</h3>
        <p>
          The site may reference or link to third-party tools, hosting providers, analytics
          services, platforms, or client websites. Growavro is not responsible for third-party
          websites or services that it does not control.
        </p>
        <h3>Liability</h3>
        <p>
          The website is provided on an "as is" and "as available" basis. To the extent permitted by
          applicable law, Growavro disclaims implied warranties related to the website and is not
          responsible for indirect, incidental, or consequential losses arising from website use.
        </p>
        <h3>Contact</h3>
        <p>
          Questions about these draft Terms can be sent to{" "}
          <a href="mailto:hello@growavro.com">hello@growavro.com</a>.
        </p>
      </LegalShell>
    </SiteLayout>
  ),
});
