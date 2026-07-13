import { services as publicServices } from "@/data/services";
import { projects as publicProjects } from "@/data/projects";
import type { DeliveryRecord, ProjectRecord, ProjectStatus, ServiceRecord } from "./types";
import { DEFAULT_MILESTONES } from "./types";

const now = () => new Date().toISOString();

function id(prefix: string, seed: string): string {
  return `${prefix}_${seed}`;
}

export function seedServices(): ServiceRecord[] {
  return publicServices.map((s, i) => ({
    id: id("svc", s.slug),
    slug: s.slug,
    title: s.title,
    shortDescription: s.short,
    fullDescription: s.benefit,
    category: s.category,
    icon: "Sparkles",
    deliverables: s.deliverables,
    benefits: [s.benefit, ...s.features.slice(0, 3)],
    processSteps: [
      "Discovery & requirements",
      "Design & planning",
      "Build & iterate",
      "Launch & handover",
    ],
    technologies: s.technologies,
    industries: s.industries,
    faqs: s.faqs,
    relatedServices: [],
    seoTitle: `${s.title} — Growavro`,
    seoDescription: s.short,
    featured: i < 4,
    published: true,
    displayOrder: i,
    createdAt: now(),
    updatedAt: now(),
  }));
}

const PUBLIC_TO_STATUS: Record<string, ProjectStatus> = {
  delivered: "delivered",
};

export function seedProjects(): ProjectRecord[] {
  return publicProjects.map((p, i) => ({
    id: id("prj", p.slug),
    slug: p.slug,
    title: p.title,
    clientName: p.client,
    clientCompany: p.client,
    clientCountry: p.country,
    industry: p.industry,
    services: p.services,
    technologies: p.technologies,
    summary: p.result,
    description: p.challenge,
    challenge: p.challenge,
    solution: p.solution,
    features: p.features,
    results: p.stats,
    startDate: new Date(Date.now() - (60 + i * 15) * 86400000).toISOString().slice(0, 10),
    expectedDeliveryDate: new Date(Date.now() + (30 - i * 5) * 86400000).toISOString().slice(0, 10),
    actualDeliveryDate:
      i % 3 === 0 ? new Date(Date.now() - i * 86400000).toISOString().slice(0, 10) : undefined,
    status: (i % 3 === 0 ? "delivered" : i % 3 === 1 ? "development" : "review") as ProjectStatus,
    progress: i % 3 === 0 ? 100 : i % 3 === 1 ? 55 : 85,
    images: [],
    liveUrl: "https://example.com",
    seoTitle: `${p.title} — Case Study — Growavro`,
    seoDescription: p.result,
    featured: !!p.featured,
    published: true,
    createdAt: now(),
    updatedAt: now(),
  }));
}

export function seedDeliveries(projects: ProjectRecord[]): DeliveryRecord[] {
  return projects.map((p, i) => {
    const milestones = DEFAULT_MILESTONES.map((m, j) => ({
      ...m,
      id: `ms_${p.id}_${j}`,
      status:
        j < 3
          ? ("completed" as const)
          : j === 3
            ? ("in_progress" as const)
            : ("not_started" as const),
      progress: j < 3 ? 100 : j === 3 ? 60 : 0,
      completedAt: j < 3 ? now() : undefined,
    }));
    const overall = Math.round(milestones.reduce((s, m) => s + m.progress, 0) / milestones.length);
    return {
      projectId: p.id,
      overallProgress: overall,
      milestones,
      liveWebsiteUrl: p.liveUrl,
      readyForReview: p.status === "review",
      deliveredAt: p.status === "delivered" ? now() : undefined,
      revisionRequests: [],
      files:
        i === 0
          ? [
              {
                id: "f1",
                name: "final-design.fig",
                type: "design",
                sizeKB: 4200,
                addedAt: now(),
                category: "design",
              },
              {
                id: "f2",
                name: "handover-doc.pdf",
                type: "application/pdf",
                sizeKB: 820,
                addedAt: now(),
                category: "docs",
              },
            ]
          : [],
      updatedAt: now(),
    };
  });
}
