import type { DeliveryDocument } from "@/server/models/Delivery";
import type { ProjectDocument } from "@/server/models/Project";
import type { ServiceDocument } from "@/server/models/Service";

function iso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : value;
}

function dateOnly(value: Date | string | null | undefined): string | undefined {
  const out = iso(value);
  return out?.slice(0, 10);
}

export function serviceRecord(doc: ServiceDocument) {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    shortDescription: doc.shortDescription,
    fullDescription: doc.fullDescription,
    category: doc.category,
    icon: doc.icon,
    heroImage: doc.heroImage,
    deliverables: doc.deliverables,
    benefits: doc.benefits,
    processSteps: doc.processSteps,
    technologies: doc.technologies,
    industries: doc.industries,
    faqs: doc.faqs,
    relatedServices: doc.relatedServices.map((id) => id.toString()),
    seoTitle: doc.seoTitle ?? doc.title,
    seoDescription: doc.seoDescription ?? doc.shortDescription,
    canonicalOverride: doc.canonicalOverride,
    ogImage: doc.ogImage,
    featured: doc.featured,
    published: doc.published,
    displayOrder: doc.displayOrder,
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function projectRecord(doc: ProjectDocument) {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    clientName: doc.clientName,
    clientCompany: doc.clientCompany ?? doc.clientName,
    clientCountry: doc.clientCountry ?? "",
    industry: doc.industry ?? "",
    services: doc.services,
    technologies: doc.technologies,
    summary: doc.summary ?? "",
    description: doc.description ?? "",
    challenge: doc.challenge ?? "",
    solution: doc.solution ?? "",
    features: doc.features,
    results: doc.results,
    startDate: dateOnly(doc.startDate)!,
    expectedDeliveryDate: dateOnly(doc.expectedDeliveryDate)!,
    actualDeliveryDate: dateOnly(doc.actualDeliveryDate),
    status: doc.status,
    progress: doc.progress,
    images: doc.images,
    liveUrl: doc.liveUrl,
    appUrl: doc.appUrl,
    githubUrl: doc.githubUrl,
    internalNotes: doc.internalNotes,
    clientNotes: doc.clientNotes,
    seoTitle: doc.seoTitle ?? doc.title,
    seoDescription: doc.seoDescription ?? doc.summary ?? "",
    ogImage: doc.ogImage,
    featured: doc.featured,
    published: doc.published,
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function deliveryRecord(doc: DeliveryDocument) {
  return {
    projectId: doc.projectId.toString(),
    clientEmail: doc.clientEmail,
    overallProgress: doc.overallProgress,
    milestones: doc.milestones.map((m) => ({
      id: m._id?.toString() ?? "",
      title: m.title,
      description: m.description,
      status: m.status,
      dueDate: dateOnly(m.dueDate),
      completedAt: iso(m.completedAt),
      progress: m.progress,
      clientVisible: m.clientVisible,
      notes: m.notes,
    })),
    deliveryDate: dateOnly(doc.deliveryDate),
    liveWebsiteUrl: doc.liveWebsiteUrl,
    appDownloadUrl: doc.appDownloadUrl,
    deploymentDetails: doc.deploymentDetails,
    hostingDetails: doc.hostingDetails,
    clientInstructions: doc.clientInstructions,
    internalNotes: doc.internalNotes,
    revisionRequests: doc.revisionRequests.map((r) => ({
      id: r._id?.toString() ?? "",
      note: r.note,
      createdAt: iso(r.createdAt)!,
      resolved: r.resolved,
    })),
    readyForReview: doc.readyForReview,
    deliveredAt: iso(doc.deliveredAt),
    files: doc.files.map((f) => ({
      id: f._id?.toString() ?? "",
      name: f.name,
      type: f.type,
      sizeKB: f.sizeKB,
      addedAt: iso(f.addedAt)!,
      category: f.category,
    })),
    updatedAt: iso(doc.updatedAt)!,
  };
}
