import { Link } from "@tanstack/react-router";
import { ArrowRight, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicSiteConfig } from "@/config/public-site";

export function CTASection() {
  return (
    <section className="relative overflow-hidden bg-primary py-20 text-primary-foreground sm:py-28">
      <div className="absolute inset-0 grid-dots opacity-40" />
      <div
        aria-hidden
        className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand/20 blur-3xl"
      />
      <div
        aria-hidden
        className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-brand/10 blur-3xl"
      />
      <div className="container-page relative">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" /> Ready when you are
          </div>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            Ready to Grow Your Business Digitally?
          </h2>
          <p className="mt-4 text-base text-primary-foreground/70 sm:text-lg">
            Tell us what you want to build, improve or automate. Our team will help you create the
            right digital solution — with transparent pricing and clear timelines.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild variant="brand" size="lg">
              <Link to="/contact">
                Get Free Consultation
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
            {publicSiteConfig.contact.whatsappUrl && (
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/20 bg-white/5 text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
              >
                <a href={publicSiteConfig.contact.whatsappUrl} target="_blank" rel="noreferrer">
                  <MessageCircle className="mr-1 h-4 w-4" />
                  Chat on WhatsApp
                </a>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
