/**
 * Admin-editable record types. Serializable (no icon components etc.), so
 * they can move through the API-backed admin repository without leaking
 * database documents into React components.
 */

export interface ServiceRecord {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  category: string;
  icon: string; // lucide name
  heroImage?: string;
  deliverables: string[];
  benefits: string[];
  processSteps: string[];
  technologies: string[];
  industries: string[];
  faqs: { q: string; a: string }[];
  relatedServices: string[]; // service ids
  seoTitle: string;
  seoDescription: string;
  canonicalOverride?: string;
  ogImage?: string;
  featured: boolean;
  published: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus =
  | "new"
  | "planning"
  | "design"
  | "development"
  | "testing"
  | "review"
  | "delivered"
  | "maintenance"
  | "on_hold"
  | "cancelled";

export interface ProjectStatusMeta {
  value: ProjectStatus;
  label: string;
  badgeClass: string;
  description: string;
}

export const PROJECT_STATUSES: ProjectStatusMeta[] = [
  {
    value: "new",
    label: "New",
    badgeClass: "bg-slate-500/15 text-slate-800 dark:text-slate-300 border-slate-500/30",
    description: "Recently created, not started",
  },
  {
    value: "planning",
    label: "Planning",
    badgeClass: "bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-500/30",
    description: "Requirements & scoping",
  },
  {
    value: "design",
    label: "UI/UX Design",
    badgeClass: "bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-500/30",
    description: "Design phase",
  },
  {
    value: "development",
    label: "Development",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    description: "Actively being built",
  },
  {
    value: "testing",
    label: "Testing",
    badgeClass: "bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border-cyan-500/30",
    description: "QA and bug-fixing",
  },
  {
    value: "review",
    label: "Client Review",
    badgeClass: "bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-500/30",
    description: "Awaiting client feedback",
  },
  {
    value: "delivered",
    label: "Delivered",
    badgeClass: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
    description: "Handed over to client",
  },
  {
    value: "maintenance",
    label: "Maintenance",
    badgeClass: "bg-teal-500/15 text-teal-800 dark:text-teal-300 border-teal-500/30",
    description: "Post-delivery support",
  },
  {
    value: "on_hold",
    label: "On Hold",
    badgeClass: "bg-yellow-500/15 text-yellow-800 dark:text-yellow-300 border-yellow-500/30",
    description: "Temporarily paused",
  },
  {
    value: "cancelled",
    label: "Cancelled",
    badgeClass: "bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30",
    description: "Cancelled",
  },
];

export interface ProjectRecord {
  id: string;
  slug: string;
  title: string;
  clientName: string;
  clientCompany: string;
  clientCountry: string;
  industry: string;
  services: string[];
  technologies: string[];
  summary: string;
  description: string;
  challenge: string;
  solution: string;
  features: string[];
  results: { label: string; value: string }[];
  startDate: string;
  expectedDeliveryDate: string;
  actualDeliveryDate?: string;
  status: ProjectStatus;
  progress: number; // 0-100
  images: string[];
  liveUrl?: string;
  appUrl?: string;
  githubUrl?: string;
  internalNotes?: string;
  clientNotes?: string;
  seoTitle: string;
  seoDescription: string;
  ogImage?: string;
  featured: boolean;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MilestoneStatus = "not_started" | "in_progress" | "blocked" | "in_review" | "completed";

export const MILESTONE_STATUS_LABEL: Record<MilestoneStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  blocked: "Blocked",
  in_review: "In Review",
  completed: "Completed",
};

export interface Milestone {
  id: string;
  title: string;
  description: string;
  status: MilestoneStatus;
  dueDate?: string;
  completedAt?: string;
  progress: number; // 0-100
  clientVisible: boolean;
  notes?: string;
}

export interface DeliveryFile {
  id: string;
  name: string;
  type: string;
  sizeKB: number;
  addedAt: string;
  category: "source" | "docs" | "design" | "credentials" | "report" | "invoice" | "deployment";
}

export interface DeliveryRecord {
  projectId: string;
  clientEmail?: string;
  overallProgress: number;
  milestones: Milestone[];
  deliveryDate?: string;
  liveWebsiteUrl?: string;
  appDownloadUrl?: string;
  deploymentDetails?: string;
  hostingDetails?: string;
  clientInstructions?: string;
  internalNotes?: string;
  revisionRequests: { id: string; note: string; createdAt: string; resolved: boolean }[];
  readyForReview: boolean;
  deliveredAt?: string;
  files: DeliveryFile[];
  updatedAt: string;
}

export const DEFAULT_MILESTONES: Omit<Milestone, "id">[] = [
  {
    title: "Requirements completed",
    description: "Kickoff, scope, requirements sign-off",
    status: "not_started",
    progress: 0,
    clientVisible: true,
  },
  {
    title: "Research completed",
    description: "Discovery and competitor research",
    status: "not_started",
    progress: 0,
    clientVisible: true,
  },
  {
    title: "UI/UX approved",
    description: "Design mockups approved by client",
    status: "not_started",
    progress: 0,
    clientVisible: true,
  },
  {
    title: "Development completed",
    description: "All core features built",
    status: "not_started",
    progress: 0,
    clientVisible: true,
  },
  {
    title: "Content added",
    description: "Final copy and assets in place",
    status: "not_started",
    progress: 0,
    clientVisible: true,
  },
  {
    title: "Testing completed",
    description: "QA pass complete, no blockers",
    status: "not_started",
    progress: 0,
    clientVisible: false,
  },
  {
    title: "Client review",
    description: "Client walkthrough & feedback",
    status: "not_started",
    progress: 0,
    clientVisible: true,
  },
  {
    title: "Final delivery",
    description: "Handover, credentials & assets",
    status: "not_started",
    progress: 0,
    clientVisible: true,
  },
];

export type LeadStatus =
  "new" | "contacted" | "qualified" | "proposal-sent" | "negotiation" | "converted" | "lost";

export type LeadSource = "contact-form" | "quote-form" | "manual" | "referral" | "social" | "other";

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  "proposal-sent": "Proposal sent",
  negotiation: "Negotiation",
  converted: "Converted",
  lost: "Lost",
};

export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  "contact-form": "Contact form",
  "quote-form": "Quote form",
  manual: "Manual",
  referral: "Referral",
  social: "Social",
  other: "Other",
};

export interface InternalNoteRecord {
  id: string;
  body: string;
  createdBy?: string;
  createdAt: string;
}

export interface LeadRecord {
  id: string;
  name: string;
  company?: string;
  email: string;
  phone?: string;
  country?: string;
  service?: string;
  budget?: string;
  timeline?: string;
  source: LeadSource;
  status: LeadStatus;
  assignedTo?: string;
  score?: number;
  tags: string[];
  notes: InternalNoteRecord[];
  sourceHistory: {
    source: LeadSource;
    sourceId?: string;
    sourceModel?: string;
    submittedAt: string;
  }[];
  nextFollowUpAt?: string;
  convertedClientId?: string;
  createdAt: string;
  updatedAt: string;
}

export type ContactMessageStatus =
  "new" | "read" | "replied" | "archived" | "spam" | "reviewed" | "contacted" | "closed";

export const CONTACT_MESSAGE_STATUS_LABELS: Record<ContactMessageStatus, string> = {
  new: "New",
  read: "Read",
  replied: "Replied",
  archived: "Archived",
  spam: "Spam",
  reviewed: "Reviewed",
  contacted: "Contacted",
  closed: "Closed",
};

export interface ContactMessageRecord {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  country?: string;
  service?: string;
  budget?: string;
  timeline?: string;
  message: string;
  preferredContactMethod?: string;
  sourceRoute?: string;
  status: ContactMessageStatus;
  assignedTo?: string;
  internalNotes: InternalNoteRecord[];
  leadId?: string;
  repliedAt?: string;
  archivedAt?: string;
  spamAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type QuoteRequestStatus =
  | "new"
  | "reviewing"
  | "contacted"
  | "qualified"
  | "proposal-sent"
  | "negotiation"
  | "accepted"
  | "rejected"
  | "archived"
  | "reviewed"
  | "closed"
  | "spam";

export const QUOTE_REQUEST_STATUS_LABELS: Record<QuoteRequestStatus, string> = {
  new: "New",
  reviewing: "Reviewing",
  contacted: "Contacted",
  qualified: "Qualified",
  "proposal-sent": "Proposal sent",
  negotiation: "Negotiation",
  accepted: "Accepted",
  rejected: "Rejected",
  archived: "Archived",
  reviewed: "Reviewed",
  closed: "Closed",
  spam: "Spam",
};

export interface QuoteRequestRecord {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  country?: string;
  service: string;
  budget?: string;
  timeline?: string;
  message?: string;
  preferredContactMethod?: string;
  sourceRoute?: string;
  status: QuoteRequestStatus;
  assignedTo?: string;
  internalNotes: InternalNoteRecord[];
  leadId?: string;
  clientId?: string;
  projectId?: string;
  estimatedAmount?: number;
  proposalStatus: "not-started" | "drafting" | "sent" | "accepted" | "rejected";
  nextFollowUpAt?: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ClientStatus = "prospect" | "active" | "inactive" | "on-hold";

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  prospect: "Prospect",
  active: "Active",
  inactive: "Inactive",
  "on-hold": "On hold",
};

export interface ClientRecord {
  id: string;
  name: string;
  company?: string;
  email: string;
  phone?: string;
  country?: string;
  industry?: string;
  status: ClientStatus;
  associatedUserId?: string;
  projects: string[];
  maintenancePlans: string[];
  notes: InternalNoteRecord[];
  billingInformation?: {
    billingName?: string;
    billingEmail?: string;
    address?: string;
    taxId?: string;
  };
  sourceLeadId?: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}
