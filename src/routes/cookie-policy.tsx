import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { LegalShell } from "./privacy-policy";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo } from "@/lib/seo";

export const Route = createFileRoute("/cookie-policy")({
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/cookie-policy",
      title: "Cookie Policy - Growavro",
      description: "How Growavro uses cookies and similar technologies.",
    }),
  }),
  component: () => (
    <SiteLayout>
      <LegalShell title="Cookie Policy" updated="July 13, 2026">
        <p>
          This draft Cookie Policy explains how Growavro, as the operator of this website, uses
          cookies and browser storage. It should be reviewed by qualified legal counsel before
          production launch.
        </p>
        <h3>Essential storage</h3>
        <p>
          Growavro uses essential cookies and browser storage to keep authentication sessions,
          security checks, theme preference, sidebar preference, and non-sensitive form progress
          working. Authentication cookies are managed by the server when backend configuration is
          present.
        </p>
        <h3>Analytics</h3>
        <p>
          Growavro may use analytics cookies or similar technologies to understand page visits,
          traffic sources, device/browser patterns, and form-flow performance. Analytics should be
          configured to measure website usage without pretending that additional certifications or
          production systems are already in place.
        </p>
        <h3>Categories</h3>
        <ul>
          <li>
            <strong>Essential:</strong> required for site preferences, navigation state, forms, and
            local demo behavior.
          </li>
          <li>
            <strong>Analytics:</strong> helps Growavro understand aggregate website usage and
            improve content.
          </li>
          <li>
            <strong>Preferences:</strong> remembers choices such as theme where supported.
          </li>
          <li>
            <strong>Marketing:</strong> not required for the current frontend-only demo and should
            only be added with appropriate notice and consent controls.
          </li>
        </ul>
        <h3>Managing cookies</h3>
        <p>
          You can control cookies and localStorage through your browser settings. Clearing Growavro
          storage will remove local demo records and preferences from your browser. Blocking
          essential storage may affect demo functionality.
        </p>
        <h3>Contact</h3>
        <p>
          Questions about this draft Cookie Policy can be sent to{" "}
          <a href="mailto:hello@growavro.com">hello@growavro.com</a>.
        </p>
      </LegalShell>
    </SiteLayout>
  ),
});
