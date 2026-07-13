import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { Service } from "@/data/services";

export function ServiceCard({ service }: { service: Service }) {
  const Icon = service.icon;
  return (
    <Link
      to="/services/$slug"
      params={{ slug: service.slug }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-brand/40 hover:shadow-elegant"
    >
      <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-brand/30 bg-brand/10 text-brand-strong dark:text-brand">
        <Icon className="h-5 w-5" strokeWidth={2.2} />
      </div>
      <h3 className="text-lg font-bold tracking-tight">{service.title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{service.short}</p>
      <p className="mt-4 text-sm font-medium text-foreground/80">
        <span className="text-brand-strong dark:text-brand">Benefit — </span>
        {service.benefit}
      </p>
      <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-brand-strong dark:text-brand">
        Explore Service
        <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -bottom-24 h-40 rounded-full bg-brand/10 blur-3xl opacity-0 transition-opacity group-hover:opacity-100"
      />
    </Link>
  );
}
