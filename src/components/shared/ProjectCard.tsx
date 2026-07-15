import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface PublicProjectCard {
  slug: string;
  title: string;
  client: string;
  country: string;
  industry: string;
  services: string[];
  technologies: string[];
  result: string;
  cover: string;
}

export function ProjectCard({ project }: { project: PublicProjectCard }) {
  return (
    <Link
      to="/projects/$slug"
      params={{ slug: project.slug }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-1 hover:border-brand/40 hover:shadow-elegant"
    >
      <div
        className={`relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br ${project.cover}`}
      >
        <div className="absolute inset-0 grid-dots opacity-30" />
        <div className="absolute inset-0 flex items-end p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground/60">
              {project.industry} · {project.country}
            </p>
            <p className="mt-1 text-lg font-bold text-foreground">{project.client}</p>
          </div>
        </div>
        <div className="absolute right-4 top-4 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur">
          {project.result}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-lg font-bold tracking-tight">{project.title}</h3>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {project.services.slice(0, 3).map((s) => (
            <Badge key={s} variant="secondary" className="font-normal">
              {s}
            </Badge>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {project.technologies.slice(0, 4).map((t, i) => (
            <span key={t} className="flex items-center gap-2">
              {i > 0 && <span className="opacity-40">·</span>}
              {t}
            </span>
          ))}
        </div>
        <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-brand-strong dark:text-brand">
          View Case Study
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </Link>
  );
}
