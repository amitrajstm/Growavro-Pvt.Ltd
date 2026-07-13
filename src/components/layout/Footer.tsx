import { Link } from "@tanstack/react-router";
import { Facebook, Instagram, Linkedin, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SERVICES = [
  { label: "Website Development", slug: "website-development" },
  { label: "App Development", slug: "mobile-app-development" },
  { label: "SEO & Local SEO", slug: "seo" },
  { label: "AEO / GEO / LLMO", slug: "aeo-geo-llmo" },
  { label: "WhatsApp Automation", slug: "whatsapp-automation" },
  { label: "Ecommerce", slug: "ecommerce-development" },
];

export function Footer() {
  return (
    <footer className="border-t bg-primary text-primary-foreground">
      <div className="container-page py-16">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Logo />
            <p className="mt-4 max-w-sm text-sm text-primary-foreground/70">
              Growavro creates high-performance websites, mobile apps, SEO strategies, AI search
              optimization and business automation systems for ambitious brands worldwide.
            </p>
            <div className="mt-6 space-y-2 text-sm text-primary-foreground/80">
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-brand" /> hello@growavro.com
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-brand" /> +91 00000 00000
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand" /> Serving India, US, Canada, UK, Australia,
                Nepal & Global
              </p>
            </div>
            <div className="mt-6 flex items-center gap-2">
              {[Linkedin, Facebook, Instagram, Youtube].map((Icon, i) => (
                <a
                  key={i}
                  href="#"
                  className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-primary-foreground/80 transition hover:border-brand hover:text-brand"
                  aria-label="Social link"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-3 lg:col-span-6 lg:grid-cols-4">
            <FooterCol
              title="Services"
              items={SERVICES.map((s) => ({ label: s.label, to: `/services/${s.slug}` }))}
            />
            <FooterCol
              title="Company"
              items={[
                { label: "About", to: "/about" },
                { label: "Projects", to: "/projects" },
                { label: "Industries", to: "/industries" },
                { label: "Blog", to: "/blog" },
                { label: "Contact", to: "/contact" },
              ]}
            />
            <FooterCol
              title="Resources"
              items={[
                { label: "Get a Quote", to: "/get-quote" },
                { label: "Solutions", to: "/solutions" },
                { label: "Case Studies", to: "/projects" },
              ]}
            />
            <FooterCol
              title="Legal"
              items={[
                { label: "Privacy Policy", to: "/privacy-policy" },
                { label: "Terms & Conditions", to: "/terms-and-conditions" },
                { label: "Cookie Policy", to: "/cookie-policy" },
              ]}
            />
          </div>

          <div className="lg:col-span-2">
            <h4 className="font-semibold">Newsletter</h4>
            <p className="mt-2 text-sm text-primary-foreground/70">
              Digital growth insights, once a month. No spam.
            </p>
            <form
              className="mt-4 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                (e.currentTarget.querySelector("input") as HTMLInputElement).value = "";
              }}
            >
              <Input
                type="email"
                required
                placeholder="you@company.com"
                className="border-white/15 bg-white/5 text-primary-foreground placeholder:text-primary-foreground/50"
              />
              <Button variant="brand" className="w-full" type="submit">
                Subscribe
              </Button>
            </form>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 text-sm text-primary-foreground/60 sm:flex-row sm:items-center">
          <p>© 2026 Growavro. All rights reserved.</p>
          <p>Global digital services · Delivered from India to the world.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, items }: { title: string; items: { label: string; to: string }[] }) {
  return (
    <div>
      <h4 className="text-sm font-semibold uppercase tracking-wider text-primary-foreground/90">
        {title}
      </h4>
      <ul className="mt-4 space-y-2">
        {items.map((i) => (
          <li key={i.to + i.label}>
            <Link
              to={i.to}
              className="text-sm text-primary-foreground/70 transition hover:text-brand"
            >
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
