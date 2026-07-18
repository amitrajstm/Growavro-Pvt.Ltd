import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Copy, Download, Mail, Plus, Printer, Search, Send, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { MediaPicker } from "@/components/admin/content/MediaPicker";
import { downloadCsv } from "@/components/admin/phase2b-utils";
import {
  AdminModuleErrorBoundary,
  AnalyticsChartCard,
  AnalyticsMetricCard,
  CurrencySelect,
  DateRangeFilter,
  ErrorRecoveryPanel,
  InvoiceLineItemsEditor,
  InvoiceTotals,
  MoneyInput,
  NotificationList,
  Phase2DStatusBadge,
  ProviderConfigurationState,
  RoleChangeDialog,
  SessionList,
  SettingsSaveBar,
  SettingsSection,
} from "@/components/admin/phase2d/Phase2DAdmin";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useClients } from "@/features/admin/repositories";
import { useAuth } from "@/features/auth/auth-context";
import type { MediaReferenceRecord } from "@/features/admin/content-types";
import {
  campaignsRepo,
  employeesRepo,
  invoicesRepo,
  maintenancePlansRepo,
  notificationsRepo,
  paymentsRepo,
  seoSettingsRepo,
  storageHealthRepo,
  subscribersRepo,
  trustedBrandsRepo,
  useAdminNotifications,
  useAdminUser,
  useAdminUsers,
  useAnalyticsSummary,
  useEmployeeAccess,
  useEmployeeAccessList,
  useInvoice,
  useInvoices,
  useMaintenancePlan,
  useMaintenancePlans,
  useNewsletterCampaign,
  useNewsletterCampaigns,
  useNewsletterSubscriber,
  useNewsletterSubscribers,
  usePayment,
  usePayments,
  useSeoSettings,
  useStorageHealth,
  useTrustedBrand,
  useTrustedBrands,
  useWebsiteSettings,
  usersRepo,
  websiteSettingsRepo,
} from "@/features/admin/phase2d-repositories";
import type {
  AdminUserRecord,
  CampaignStatus,
  EmployeeAccessRecord,
  InvoiceLineItemRecord,
  InvoiceRecord,
  MaintenancePlanRecord,
  NewsletterCampaignRecord,
  NewsletterSubscriberRecord,
  PaymentRecord,
  SubscriberSource,
  SubscriberStatus,
  TrustedBrandRecord,
  WebsiteSettingsRecord,
} from "@/features/admin/phase2d-types";
import {
  EMPLOYEE_DEPARTMENTS,
  EMPLOYEE_PRESETS,
  permissionAllows,
  PERMISSION_ACTION_LABELS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULE_LABELS,
  PERMISSION_MODULES,
  type EmployeeDepartment,
  type EmployeePreset,
  type PermissionAction,
  type PermissionModule,
} from "@/lib/employee-permissions";
import {
  CAMPAIGN_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  MAINTENANCE_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  SUBSCRIBER_SOURCE_LABELS,
  SUBSCRIBER_STATUS_LABELS,
} from "@/features/admin/phase2d-types";

const PIE_COLORS = ["#22C55E", "#3B82F6", "#F59E0B", "#8B5CF6", "#EF4444", "#06B6D4"];

function fieldId(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className ?? "space-y-1.5"}>
      <Label htmlFor={fieldId(label)}>{label}</Label>
      {children}
    </div>
  );
}

function showError(error: unknown, fallback: string) {
  toast.error(error instanceof Error ? error.message : fallback);
}

function statusTone(status: string) {
  if (["active", "paid", "sent", "published", "completed"].includes(status)) return "good" as const;
  if (["pending", "draft", "scheduled", "processing", "paused"].includes(status))
    return "warn" as const;
  if (["failed", "overdue", "suspended", "unsubscribed", "cancelled"].includes(status))
    return "bad" as const;
  return "info" as const;
}

function listFilter<T>(rows: T[], query: string, fields: (keyof T)[]) {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((row) =>
    fields.some((field) =>
      String(row[field] ?? "")
        .toLowerCase()
        .includes(q),
    ),
  );
}

function LoadingCard() {
  return <Card role="status" aria-label="Loading" className="h-32 animate-pulse" />;
}

function BackButton({ href }: { href: string }) {
  return (
    <Button asChild size="sm" variant="outline">
      <a href={href}>
        <ArrowLeft className="mr-1 h-4 w-4" />
        Back
      </a>
    </Button>
  );
}

function ResponsiveTable({ children }: { children: ReactNode }) {
  return <div className="min-w-0 overflow-x-auto">{children}</div>;
}

// Newsletter ---------------------------------------------------------------

export function NewsletterOverviewPage() {
  const subscribers = useNewsletterSubscribers();
  const campaigns = useNewsletterCampaigns();
  const active = subscribers.filter((subscriber) => subscriber.status === "active").length;
  const scheduled = campaigns.filter((campaign) => campaign.status === "scheduled").length;
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Newsletter"
          description="Manage subscribers, campaign drafts, schedule state and provider-gated test sends."
          actions={
            <Button asChild size="sm">
              <a href="/admin/newsletter/campaigns/new">
                <Plus className="mr-1.5 h-4 w-4" />
                New campaign
              </a>
            </Button>
          }
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <AnalyticsMetricCard label="Active subscribers" value={active} />
          <AnalyticsMetricCard
            label="Draft campaigns"
            value={campaigns.filter((c) => c.status === "draft").length}
          />
          <AnalyticsMetricCard label="Scheduled campaigns" value={scheduled} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Subscribers</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Search, tag, activate and unsubscribe consent-backed records.
            </p>
            <Button asChild className="mt-4" size="sm">
              <a href="/admin/newsletter/subscribers">Open subscribers</a>
            </Button>
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Campaigns</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Draft, preview, duplicate and schedule campaigns. Bulk send remains provider-gated.
            </p>
            <Button asChild className="mt-4" size="sm">
              <a href="/admin/newsletter/campaigns">Open campaigns</a>
            </Button>
          </Card>
        </div>
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function SubscribersPage() {
  const subscribers = useNewsletterSubscribers();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<SubscriberStatus | "all">("all");
  const [source, setSource] = useState<SubscriberSource | "all">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const filtered = useMemo(() => {
    let rows = listFilter(subscribers, query, ["email", "name"]);
    if (status !== "all") rows = rows.filter((row) => row.status === status);
    if (source !== "all") rows = rows.filter((row) => row.source === source);
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [subscribers, query, status, source]);
  const visibleIds = filtered.map((subscriber) => subscriber.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));

  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Newsletter Subscribers"
          description="Consent-backed subscriber records, tagging, unsubscribe state and CSV export."
          actions={
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadCsv(
                    `growavro-subscribers-${new Date().toISOString().slice(0, 10)}.csv`,
                    ["email", "name", "status", "source", "verified", "subscribedAt"],
                    filtered,
                  )
                }
              >
                <Download className="mr-1.5 h-4 w-4" />
                Export CSV
              </Button>
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Add subscriber
              </Button>
            </>
          }
        />

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder="Search email or name..."
                className="pl-8"
              />
            </div>
            <Select
              value={status}
              onValueChange={(value: SubscriberStatus | "all") => setStatus(value)}
            >
              <SelectTrigger className="lg:w-44" aria-label="Subscriber status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {Object.entries(SUBSCRIBER_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={source}
              onValueChange={(value: SubscriberSource | "all") => setSource(value)}
            >
              <SelectTrigger className="lg:w-40" aria-label="Subscriber source">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sources</SelectItem>
                {Object.entries(SUBSCRIBER_SOURCE_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/50 px-4 py-2 text-sm">
              <span className="font-medium">{selected.size} selected</span>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const tag = window.prompt("Tag to add");
                  if (!tag) return;
                  try {
                    await subscribersRepo.bulk({ ids: [...selected], tag });
                    toast.success("Tag applied");
                    setSelected(new Set());
                  } catch (error) {
                    showError(error, "Unable to apply tag.");
                  }
                }}
              >
                Bulk tag
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await subscribersRepo.bulk({ ids: [...selected], status: "unsubscribed" });
                    toast.success("Subscribers unsubscribed");
                    setSelected(new Set());
                  } catch (error) {
                    showError(error, "Unable to unsubscribe records.");
                  }
                }}
              >
                Bulk unsubscribe
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                Clear
              </Button>
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Mail}
                title="No subscribers match your filters"
                description="Add a subscriber manually or wait for public newsletter forms to create records."
                action={
                  <Button size="sm" onClick={() => setDialogOpen(true)}>
                    <Plus className="mr-1 h-4 w-4" />
                    Add subscriber
                  </Button>
                }
              />
            </div>
          ) : (
            <ResponsiveTable>
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={() => {
                          setSelected((previous) => {
                            const next = new Set(previous);
                            if (allSelected) visibleIds.forEach((id) => next.delete(id));
                            else visibleIds.forEach((id) => next.add(id));
                            return next;
                          });
                        }}
                      />
                    </th>
                    <th className="px-4 py-3 text-left">Subscriber</th>
                    <th className="px-4 py-3 text-left">Source</th>
                    <th className="px-4 py-3 text-left">Tags</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((subscriber) => (
                    <tr key={subscriber.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={selected.has(subscriber.id)}
                          onCheckedChange={(checked) =>
                            setSelected((previous) => {
                              const next = new Set(previous);
                              if (checked) next.add(subscriber.id);
                              else next.delete(subscriber.id);
                              return next;
                            })
                          }
                          aria-label={`Select ${subscriber.email}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={`/admin/newsletter/subscribers/${subscriber.id}`}
                          className="font-medium hover:underline"
                        >
                          {subscriber.email}
                        </a>
                        <p className="text-xs text-muted-foreground">
                          {subscriber.name ?? "No name"} -{" "}
                          {subscriber.verified ? "Verified" : "Unverified"}
                        </p>
                      </td>
                      <td className="px-4 py-3">{SUBSCRIBER_SOURCE_LABELS[subscriber.source]}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {subscriber.tags.length ? subscriber.tags.join(", ") : "None"}
                      </td>
                      <td className="px-4 py-3">
                        <Phase2DStatusBadge
                          label={SUBSCRIBER_STATUS_LABELS[subscriber.status]}
                          tone={statusTone(subscriber.status)}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild size="sm" variant="outline">
                          <a href={`/admin/newsletter/subscribers/${subscriber.id}`}>View</a>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ResponsiveTable>
          )}
        </Card>
        <SubscriberDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      </div>
    </AdminModuleErrorBoundary>
  );
}

function SubscriberDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [form, setForm] = useState({
    email: "",
    name: "",
    status: "active",
    source: "admin",
    tags: "",
    verified: true,
    consentAccepted: true,
  });
  const submit = async () => {
    try {
      await subscribersRepo.create({
        ...form,
        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      });
      toast.success("Subscriber created");
      setForm({
        email: "",
        name: "",
        status: "active",
        source: "admin",
        tags: "",
        verified: true,
        consentAccepted: true,
      });
      onOpenChange(false);
    } catch (error) {
      showError(error, "Unable to create subscriber.");
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add subscriber</DialogTitle>
          <DialogDescription>
            Manual subscribers are recorded with admin consent metadata.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email">
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.currentTarget.value })}
            />
          </Field>
          <Field label="Name">
            <Input
              id="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.currentTarget.value })}
            />
          </Field>
          <Field label="Status">
            <Select
              value={form.status}
              onValueChange={(value) => setForm({ ...form, status: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SUBSCRIBER_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Tags">
            <Input
              id="tags"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.currentTarget.value })}
              placeholder="launch, client"
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Create</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SubscriberDetailPage({ subscriberId }: { subscriberId: string }) {
  const { record, loading, error } = useNewsletterSubscriber(subscriberId);
  const [tags, setTags] = useState("");
  if (loading) return <LoadingCard />;
  if (error || !record) return <ErrorRecoveryPanel message={error ?? "Subscriber not found."} />;
  const save = async (patch: Record<string, unknown>) => {
    try {
      await subscribersRepo.update(record.id, patch);
      toast.success("Subscriber updated");
    } catch (caught) {
      showError(caught, "Unable to update subscriber.");
    }
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={record.email}
          description={`Created ${new Date(record.createdAt).toLocaleDateString()}`}
          actions={<BackButton href="/admin/newsletter/subscribers" />}
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card className="p-4">
            <div className="flex flex-wrap gap-2">
              <Phase2DStatusBadge
                label={SUBSCRIBER_STATUS_LABELS[record.status]}
                tone={statusTone(record.status)}
              />
              <Phase2DStatusBadge label={SUBSCRIBER_SOURCE_LABELS[record.source]} tone="info" />
              <Phase2DStatusBadge
                label={record.verified ? "Verified" : "Unverified"}
                tone={record.verified ? "good" : "warn"}
              />
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <Detail label="Name" value={record.name ?? "Not provided"} />
              <Detail
                label="Consent"
                value={record.consent.accepted ? "Accepted" : "Not accepted"}
              />
              <Detail
                label="Subscribed"
                value={
                  record.subscribedAt
                    ? new Date(record.subscribedAt).toLocaleString()
                    : "Not active"
                }
              />
              <Detail
                label="Unsubscribed"
                value={
                  record.unsubscribedAt ? new Date(record.unsubscribedAt).toLocaleString() : "No"
                }
              />
              <Detail label="Tags" value={record.tags.length ? record.tags.join(", ") : "None"} />
            </dl>
          </Card>
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-semibold">Subscriber controls</h2>
            <Field label="Status">
              <Select value={record.status} onValueChange={(value) => save({ status: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SUBSCRIBER_STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Tags">
              <Input
                id="tags"
                value={tags}
                placeholder={record.tags.join(", ")}
                onChange={(event) => setTags(event.currentTarget.value)}
              />
            </Field>
            <Button
              size="sm"
              onClick={() =>
                save({
                  tags: tags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean),
                })
              }
            >
              Save tags
            </Button>
          </Card>
        </div>
      </div>
    </AdminModuleErrorBoundary>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-md border border-border bg-background/60 p-3">
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm">{value}</dd>
    </div>
  );
}

// Campaigns ----------------------------------------------------------------

export function CampaignsPage() {
  const campaigns = useNewsletterCampaigns();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<CampaignStatus | "all">("all");
  const rows = useMemo(() => {
    let filtered = listFilter(campaigns, query, ["name", "subject"]);
    if (status !== "all") filtered = filtered.filter((campaign) => campaign.status === status);
    return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [campaigns, query, status]);
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Newsletter Campaigns"
          description="Draft, preview, duplicate and schedule campaigns. Live bulk send is disabled until a provider is configured."
          actions={
            <Button asChild size="sm">
              <a href="/admin/newsletter/campaigns/new">
                <Plus className="mr-1.5 h-4 w-4" />
                New campaign
              </a>
            </Button>
          }
        />
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder="Search campaign..."
                className="pl-8"
              />
            </div>
            <Select
              value={status}
              onValueChange={(value: CampaignStatus | "all") => setStatus(value)}
            >
              <SelectTrigger className="lg:w-44" aria-label="Campaign status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {Object.entries(CAMPAIGN_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {rows.length ? (
            <ResponsiveTable>
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">Campaign</th>
                    <th className="px-4 py-3 text-left">Audience</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((campaign) => (
                    <tr key={campaign.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <a
                          className="font-medium hover:underline"
                          href={`/admin/newsletter/campaigns/${campaign.id}`}
                        >
                          {campaign.name}
                        </a>
                        <p className="text-xs text-muted-foreground">{campaign.subject}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {campaign.statistics.targeted} estimated
                      </td>
                      <td className="px-4 py-3">
                        <Phase2DStatusBadge
                          label={CAMPAIGN_STATUS_LABELS[campaign.status]}
                          tone={statusTone(campaign.status)}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild size="sm" variant="outline">
                          <a href={`/admin/newsletter/campaigns/${campaign.id}`}>View</a>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ResponsiveTable>
          ) : (
            <div className="p-8">
              <EmptyState
                icon={Mail}
                title="No campaigns yet"
                description="Create a draft campaign to preview and schedule."
              />
            </div>
          )}
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

function blocksFromText(text: string) {
  return text
    .split(/\n{2,}/)
    .map((block, index) => block.trim())
    .filter(Boolean)
    .map((text, index) => ({
      id: `block-${index + 1}`,
      type: index === 0 ? "heading" : "paragraph",
      text,
    }));
}

function textFromCampaign(campaign?: NewsletterCampaignRecord) {
  return (
    campaign?.content
      .map((block) => block.text)
      .filter(Boolean)
      .join("\n\n") ?? ""
  );
}

export function CampaignFormPage({ campaignId }: { campaignId?: string }) {
  if (campaignId) return <CampaignEditForm campaignId={campaignId} />;
  return <CampaignFormInner />;
}

function CampaignEditForm({ campaignId }: { campaignId: string }) {
  const { record, loading, error } = useNewsletterCampaign(campaignId);
  if (loading) return <LoadingCard />;
  if (error || !record) return <ErrorRecoveryPanel message={error ?? "Campaign not found."} />;
  return <CampaignFormInner campaign={record} />;
}

function CampaignFormInner({ campaign }: { campaign?: NewsletterCampaignRecord }) {
  const isEdit = Boolean(campaign);
  const [form, setForm] = useState({
    name: campaign?.name ?? "",
    subject: campaign?.subject ?? "",
    previewText: campaign?.previewText ?? "",
    senderName: campaign?.senderName ?? "Growavro",
    senderEmail: campaign?.senderEmail ?? "no-reply@growavro.com",
    replyTo: campaign?.replyTo ?? "",
    tags: campaign?.audience.tags.join(", ") ?? "",
    body: textFromCampaign(campaign),
  });
  useEffect(() => {
    if (!campaign) return;
    setForm({
      name: campaign.name,
      subject: campaign.subject,
      previewText: campaign.previewText ?? "",
      senderName: campaign.senderName,
      senderEmail: campaign.senderEmail,
      replyTo: campaign.replyTo ?? "",
      tags: campaign.audience.tags.join(", "),
      body: textFromCampaign(campaign),
    });
  }, [campaign]);
  const save = async () => {
    const input = {
      name: form.name,
      subject: form.subject,
      previewText: form.previewText,
      senderName: form.senderName,
      senderEmail: form.senderEmail,
      replyTo: form.replyTo,
      audience: {
        statuses: ["active"],
        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        sources: [],
      },
      content: blocksFromText(form.body),
      status: "draft",
    };
    try {
      const record =
        isEdit && campaign
          ? await campaignsRepo.update(campaign.id, input)
          : await campaignsRepo.create(input);
      toast.success(isEdit ? "Campaign saved" : "Campaign created");
      window.location.href = `/admin/newsletter/campaigns/${record.id}`;
    } catch (error) {
      showError(error, "Unable to save campaign.");
    }
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={isEdit ? "Edit Campaign" : "New Campaign"}
          description="Build a structured email draft. Bulk live sending remains disabled until a provider is configured."
          actions={<BackButton href="/admin/newsletter/campaigns" />}
        />
        <Card className="space-y-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.currentTarget.value })}
              />
            </Field>
            <Field label="Subject">
              <Input
                id="subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.currentTarget.value })}
              />
            </Field>
            <Field label="Preview text">
              <Input
                id="preview-text"
                value={form.previewText}
                onChange={(e) => setForm({ ...form, previewText: e.currentTarget.value })}
              />
            </Field>
            <Field label="Audience tags">
              <Input
                id="audience-tags"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.currentTarget.value })}
                placeholder="Comma-separated"
              />
            </Field>
            <Field label="Sender name">
              <Input
                id="sender-name"
                value={form.senderName}
                onChange={(e) => setForm({ ...form, senderName: e.currentTarget.value })}
              />
            </Field>
            <Field label="Sender email">
              <Input
                id="sender-email"
                value={form.senderEmail}
                onChange={(e) => setForm({ ...form, senderEmail: e.currentTarget.value })}
              />
            </Field>
          </div>
          <Field label="Email body">
            <Textarea
              id="email-body"
              rows={12}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.currentTarget.value })}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button onClick={save}>{isEdit ? "Save campaign" : "Create campaign"}</Button>
          </div>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function CampaignDetailPage({ campaignId }: { campaignId: string }) {
  const { record, loading, error } = useNewsletterCampaign(campaignId);
  const [testEmail, setTestEmail] = useState("");
  if (loading) return <LoadingCard />;
  if (error || !record) return <ErrorRecoveryPanel message={error ?? "Campaign not found."} />;
  const action = async (input: Record<string, unknown>, success: string) => {
    try {
      const result = await campaignsRepo.action(record.id, input);
      toast.success("message" in result && result.message ? result.message : success);
    } catch (caught) {
      showError(caught, "Unable to update campaign.");
    }
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={record.name}
          description={record.subject}
          actions={
            <>
              <BackButton href="/admin/newsletter/campaigns" />
              <Button asChild size="sm" variant="outline">
                <a href={`/admin/newsletter/campaigns/${record.id}/edit`}>Edit</a>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => action({ action: "duplicate" }, "Campaign duplicated")}
              >
                <Copy className="mr-1 h-4 w-4" />
                Duplicate
              </Button>
            </>
          }
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card className="p-4">
            <div className="flex flex-wrap gap-2">
              <Phase2DStatusBadge
                label={CAMPAIGN_STATUS_LABELS[record.status]}
                tone={statusTone(record.status)}
              />
              <Phase2DStatusBadge label={`${record.statistics.targeted} targeted`} tone="info" />
            </div>
            <div className="prose prose-sm mt-5 max-w-none dark:prose-invert">
              {record.content.map((block) =>
                block.type === "heading" ? (
                  <h2 key={block.id}>{block.text}</h2>
                ) : (
                  <p key={block.id}>{block.text}</p>
                ),
              )}
              {!record.content.length && (
                <p className="text-muted-foreground">No content blocks yet.</p>
              )}
            </div>
          </Card>
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-semibold">Campaign controls</h2>
            <Field label="Schedule date">
              <Input
                id="schedule-date"
                type="datetime-local"
                onChange={(e) => (e.currentTarget.dataset.value = e.currentTarget.value)}
              />
            </Field>
            <Button
              size="sm"
              onClick={() => {
                const input = document.getElementById("schedule-date") as HTMLInputElement | null;
                action({ action: "schedule", scheduledAt: input?.value }, "Campaign scheduled");
              }}
            >
              Schedule
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => action({ action: "cancel" }, "Campaign cancelled")}
            >
              Cancel schedule
            </Button>
            <div className="border-t border-border pt-4">
              <Field label="Test email">
                <Input
                  id="test-email"
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.currentTarget.value)}
                />
              </Field>
              <Button
                className="mt-3"
                size="sm"
                onClick={() => action({ action: "send-test", testEmail }, "Test send attempted")}
                disabled={!testEmail}
              >
                <Send className="mr-1 h-4 w-4" />
                Send test
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </AdminModuleErrorBoundary>
  );
}

// Users --------------------------------------------------------------------

export function UsersPage() {
  const users = useAdminUsers();
  const [query, setQuery] = useState("");
  const rows = useMemo(() => listFilter(users, query, ["name", "email"]), [users, query]);
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Users"
          description="Admin and client account administration with session revocation."
        />
        <Card className="overflow-hidden">
          <div className="border-b border-border p-3">
            <Input
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              placeholder="Search users..."
            />
          </div>
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">User</th>
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Sessions</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((user) => (
                  <tr key={user.id}>
                    <td className="px-4 py-3">
                      <a className="font-medium hover:underline" href={`/admin/users/${user.id}`}>
                        {user.name}
                      </a>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </td>
                    <td className="px-4 py-3">{user.role}</td>
                    <td className="px-4 py-3">
                      <Phase2DStatusBadge label={user.status} tone={statusTone(user.status)} />
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{user.sessions.length}</td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild size="sm" variant="outline">
                        <a href={`/admin/users/${user.id}`}>View</a>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function UserDetailPage({ userId }: { userId: string }) {
  const { record, loading, error } = useAdminUser(userId);
  const [pending, setPending] = useState<Record<string, unknown> | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  if (loading) return <LoadingCard />;
  if (error || !record) return <ErrorRecoveryPanel message={error ?? "User not found."} />;
  const commit = async (confirmation: string) => {
    if (!pending) return;
    try {
      await usersRepo.update(record.id, { ...pending, confirmation });
      toast.success("User updated and sessions revoked");
      setConfirmOpen(false);
      setPending(null);
    } catch (caught) {
      showError(caught, "Unable to update user.");
    }
  };
  const requestChange = (patch: Record<string, unknown>) => {
    setPending(patch);
    setConfirmOpen(true);
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={record.name}
          description={record.email}
          actions={<BackButton href="/admin/users" />}
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <Card className="p-4">
            <div className="flex flex-wrap gap-2">
              <Phase2DStatusBadge label={record.role} tone="info" />
              <Phase2DStatusBadge label={record.status} tone={statusTone(record.status)} />
              <Phase2DStatusBadge
                label={record.emailVerified ? "Verified" : "Unverified"}
                tone={record.emailVerified ? "good" : "warn"}
              />
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <Detail label="Providers" value={record.authProviders.join(", ")} />
              <Detail
                label="Last login"
                value={record.lastLoginAt ? new Date(record.lastLoginAt).toLocaleString() : "Never"}
              />
              <Detail
                label="Client relationship"
                value={record.clientId ? "Linked" : "Not linked"}
              />
              <Detail label="Created" value={new Date(record.createdAt).toLocaleString()} />
            </dl>
          </Card>
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-semibold">Account controls</h2>
            <Field label="Role">
              <Select value={record.role} onValueChange={(value) => requestChange({ role: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="client">Client</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select
                value={record.status}
                onValueChange={(value) => requestChange({ status: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Button
              variant="outline"
              onClick={() =>
                usersRepo
                  .revokeSessions(record.id)
                  .then(() => toast.success("Sessions revoked"))
                  .catch((caught) => showError(caught, "Unable to revoke sessions."))
              }
            >
              Revoke all sessions
            </Button>
          </Card>
        </div>
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold">Sessions</h2>
          <SessionList
            sessions={record.sessions}
            onRevoke={async (sessionId) => {
              await usersRepo.revokeSessions(record.id, sessionId);
              toast.success("Session revoked");
            }}
          />
        </Card>
        <RoleChangeDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          email={record.email}
          onConfirm={commit}
        />
      </div>
    </AdminModuleErrorBoundary>
  );
}

// Employees ----------------------------------------------------------------

const EMPTY_PERMISSION_FORM = Object.fromEntries(
  PERMISSION_MODULES.map((module) => [module, [] as PermissionAction[]]),
) as Record<PermissionModule, PermissionAction[]>;

export function EmployeesPage() {
  const employees = useEmployeeAccessList();
  const [query, setQuery] = useState("");
  const rows = useMemo(
    () => listFilter(employees, query, ["userName", "userEmail"]),
    [employees, query],
  );
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Employees"
          description="Granular employee workspace access. Permission changes revoke active sessions."
          actions={
            <Button asChild size="sm">
              <a href="/admin/employees/new">
                <Plus className="mr-1 h-4 w-4" />
                New employee
              </a>
            </Button>
          }
        />
        <Card className="overflow-hidden">
          <div className="border-b border-border p-3">
            <Input
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Search employees..."
            />
          </div>
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Employee</th>
                  <th className="px-4 py-3 text-left">Department</th>
                  <th className="px-4 py-3 text-left">Modules</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((employee) => (
                  <tr key={employee.id}>
                    <td className="px-4 py-3">
                      <a
                        className="font-medium hover:underline"
                        href={`/admin/employees/${employee.id}`}
                      >
                        {employee.userName}
                      </a>
                      <p className="text-xs text-muted-foreground">{employee.userEmail}</p>
                    </td>
                    <td className="px-4 py-3 capitalize">{employee.department ?? "other"}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {employee.permissions.length}
                    </td>
                    <td className="px-4 py-3">
                      <Phase2DStatusBadge
                        label={employee.active ? "Active" : "Suspended"}
                        tone={employee.active ? "good" : "bad"}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild size="sm" variant="outline">
                        <a href={`/admin/employees/${employee.id}`}>View</a>
                      </Button>
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">
                      No employee access records yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </ResponsiveTable>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function EmployeeNewPage() {
  return <EmployeeAccessForm />;
}

export function EmployeeDetailPage({ employeeId }: { employeeId: string }) {
  const { record, loading, error } = useEmployeeAccess(employeeId);
  if (loading) return <LoadingCard />;
  if (error || !record)
    return <ErrorRecoveryPanel message={error ?? "Employee access not found."} />;
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={record.userName}
          description={record.userEmail}
          actions={
            <>
              <BackButton href="/admin/employees" />
              <Button asChild size="sm" variant="outline">
                <a href={`/admin/employees/${record.id}/edit`}>Edit</a>
              </Button>
            </>
          }
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card className="p-4">
            <Phase2DStatusBadge
              label={record.active ? "Active" : "Suspended"}
              tone={record.active ? "good" : "bad"}
            />
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <Detail label="Department" value={record.department ?? "other"} />
              <Detail
                label="Last login"
                value={record.lastLoginAt ? new Date(record.lastLoginAt).toLocaleString() : "Never"}
              />
              <Detail label="Modules" value={record.permissions.length} />
              <Detail label="Updated" value={new Date(record.updatedAt).toLocaleString()} />
            </dl>
          </Card>
          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Access summary</h2>
            {record.permissions.map((permission) => (
              <div key={permission.module} className="rounded-md border border-border p-3 text-sm">
                <p className="font-medium">{PERMISSION_MODULE_LABELS[permission.module]}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {permission.actions.map((action) => PERMISSION_ACTION_LABELS[action]).join(", ")}
                </p>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function EmployeeEditPage({ employeeId }: { employeeId: string }) {
  const { record, loading, error } = useEmployeeAccess(employeeId);
  if (loading) return <LoadingCard />;
  if (error || !record)
    return <ErrorRecoveryPanel message={error ?? "Employee access not found."} />;
  return <EmployeeAccessForm employee={record} />;
}

function EmployeeAccessForm({ employee }: { employee?: EmployeeAccessRecord }) {
  const users = useAdminUsers();
  const [userId, setUserId] = useState(employee?.userId ?? "");
  const [department, setDepartment] = useState<EmployeeDepartment>(employee?.department ?? "other");
  const [active, setActive] = useState(employee?.active ?? true);
  const [permissions, setPermissions] = useState(() => permissionForm(employee?.permissions));
  const candidates = users.filter((user) => user.role !== "admin");
  const save = async () => {
    const payload = {
      userId,
      department,
      active,
      permissions: permissionsToRecords(permissions),
    };
    try {
      const saved = employee
        ? await employeesRepo.update(employee.id, payload)
        : await employeesRepo.create(payload);
      toast.success("Employee access saved. Active sessions were revoked.");
      window.location.href = `/admin/employees/${saved.id}`;
    } catch (error) {
      showError(error, "Unable to save employee access.");
    }
  };
  const remove = async () => {
    if (!employee) return;
    try {
      await employeesRepo.delete(employee.id);
      toast.success("Employee access removed");
      window.location.href = "/admin/employees";
    } catch (error) {
      showError(error, "Unable to remove employee access.");
    }
  };
  const applyPreset = (preset: EmployeePreset) => {
    setDepartment(preset);
    setPermissions(permissionForm(EMPLOYEE_PRESETS[preset]));
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={employee ? "Edit Employee Access" : "New Employee Access"}
          description="Presets are starting points. Review and customize permissions before saving."
          actions={<BackButton href="/admin/employees" />}
        />
        <Card className="space-y-5 p-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="User">
              <Select value={userId || "none"} onValueChange={(value) => setUserId(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Choose user</SelectItem>
                  {candidates.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name} - {user.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Department">
              <Select
                value={department}
                onValueChange={(value) => setDepartment(value as EmployeeDepartment)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYEE_DEPARTMENTS.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="flex items-end">
              <label className="flex min-h-10 items-center gap-2 text-sm">
                <Checkbox
                  checked={active}
                  onCheckedChange={(checked) => setActive(checked === true)}
                />
                Active access
              </label>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(EMPLOYEE_PRESETS) as EmployeePreset[]).map((preset) => (
              <Button
                key={preset}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPreset(preset)}
              >
                Apply {preset}
              </Button>
            ))}
          </div>
          <PermissionMatrix value={permissions} onChange={setPermissions} />
          <div className="flex flex-wrap justify-end gap-2">
            {employee && (
              <Button type="button" variant="destructive" onClick={remove}>
                Remove access
              </Button>
            )}
            <Button type="button" onClick={save} disabled={!userId || userId === "none"}>
              Save employee access
            </Button>
          </div>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

function PermissionMatrix({
  value,
  onChange,
}: {
  value: Record<PermissionModule, PermissionAction[]>;
  onChange: (value: Record<PermissionModule, PermissionAction[]>) => void;
}) {
  const toggle = (module: PermissionModule, action: PermissionAction, checked: boolean) => {
    const current = new Set(value[module] ?? []);
    if (checked) current.add(action);
    else current.delete(action);
    onChange({ ...value, [module]: [...current] });
  };
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-3 py-3 text-left">Module</th>
            {PERMISSION_ACTIONS.map((action) => (
              <th key={action} className="px-2 py-3 text-center">
                {PERMISSION_ACTION_LABELS[action]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {PERMISSION_MODULES.map((module) => (
            <tr key={module}>
              <td className="px-3 py-2 font-medium">{PERMISSION_MODULE_LABELS[module]}</td>
              {PERMISSION_ACTIONS.map((action) => {
                const id = `permission-${module}-${action}`;
                return (
                  <td key={action} className="px-2 py-2 text-center">
                    <Checkbox
                      id={id}
                      checked={(value[module] ?? []).includes(action)}
                      onCheckedChange={(checked) => toggle(module, action, checked === true)}
                      aria-label={`${PERMISSION_ACTION_LABELS[action]} ${PERMISSION_MODULE_LABELS[module]}`}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function permissionForm(
  permissions: EmployeeAccessRecord["permissions"] | undefined,
): Record<PermissionModule, PermissionAction[]> {
  const form = { ...EMPTY_PERMISSION_FORM };
  permissions?.forEach((permission) => {
    form[permission.module] = permission.actions;
  });
  return form;
}

function permissionsToRecords(value: Record<PermissionModule, PermissionAction[]>) {
  return Object.entries(value)
    .map(([module, actions]) => ({ module: module as PermissionModule, actions }))
    .filter((permission) => permission.actions.length > 0);
}

// Trusted brands -----------------------------------------------------------

export function TrustedBrandsPage() {
  const brands = useTrustedBrands();
  const [query, setQuery] = useState("");
  const rows = useMemo(
    () =>
      listFilter(brands, query, ["name", "altText"]).sort(
        (a, b) => a.displayOrder - b.displayOrder,
      ),
    [brands, query],
  );
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Trusted Brands"
          description="Manage company logos shown in the public trusted-brand marquee."
          actions={
            <Button asChild size="sm">
              <a href="/admin/trusted-brands/new">
                <Plus className="mr-1 h-4 w-4" />
                Add company
              </a>
            </Button>
          }
        />
        <TrustedBrandPreview brands={rows.filter((brand) => brand.active)} />
        <Card className="overflow-hidden">
          <div className="border-b border-border p-3">
            <Input
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Search companies..."
            />
          </div>
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Company</th>
                  <th className="px-4 py-3 text-left">Order</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((brand) => (
                  <tr key={brand.id}>
                    <td className="px-4 py-3">
                      <a
                        className="font-medium hover:underline"
                        href={`/admin/trusted-brands/${brand.id}/edit`}
                      >
                        {brand.name}
                      </a>
                      <p className="text-xs text-muted-foreground">{brand.altText}</p>
                    </td>
                    <td className="px-4 py-3">{brand.displayOrder}</td>
                    <td className="px-4 py-3">
                      <Phase2DStatusBadge
                        label={brand.active ? "Active" : "Inactive"}
                        tone={brand.active ? "good" : "warn"}
                      />
                    </td>
                    <td className="space-x-2 px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          trustedBrandsRepo
                            .update(brand.id, { active: !brand.active })
                            .then(() => toast.success("Brand status updated"))
                            .catch((error) => showError(error, "Unable to update brand."))
                        }
                      >
                        {brand.active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <a href={`/admin/trusted-brands/${brand.id}/edit`}>Edit</a>
                      </Button>
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">
                      No trusted brands have been added yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </ResponsiveTable>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function TrustedBrandNewPage() {
  return <TrustedBrandForm />;
}

export function TrustedBrandEditPage({ brandId }: { brandId: string }) {
  const { record, loading, error } = useTrustedBrand(brandId);
  if (loading) return <LoadingCard />;
  if (error || !record) return <ErrorRecoveryPanel message={error ?? "Trusted brand not found."} />;
  return <TrustedBrandForm brand={record} />;
}

function TrustedBrandForm({ brand }: { brand?: TrustedBrandRecord }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const initialLogoMedia: MediaReferenceRecord | undefined = brand?.logoMedia
    ? {
        mediaId: brand.logoMedia.mediaId,
        url: brand.logoMedia.url,
        altText: brand.logoMedia.altText || brand.altText,
        fileName: brand.logoMedia.fileName,
        originalName: brand.logoMedia.originalName,
        mimeType: brand.logoMedia.mimeType,
        sizeBytes: brand.logoMedia.sizeBytes,
        width: brand.logoMedia.width,
        height: brand.logoMedia.height,
      }
    : brand?.logoMediaId && brand.logoUrl
      ? { mediaId: brand.logoMediaId, url: brand.logoUrl, altText: brand.altText }
      : undefined;
  const [form, setForm] = useState({
    name: brand?.name ?? "",
    logoMedia: initialLogoMedia,
    legacyLogoUrl: brand?.legacyLogoUrl ?? "",
    websiteUrl: brand?.websiteUrl ?? "",
    altText: brand?.altText ?? "",
    active: brand?.active ?? false,
    displayOrder: brand?.displayOrder ?? 0,
    openInNewTab: brand?.openInNewTab ?? true,
  });
  const canViewMedia =
    user?.role === "admin" || permissionAllows(user?.employeeAccess?.permissions, "media", "view");
  const canUploadMedia =
    user?.role === "admin" ||
    permissionAllows(user?.employeeAccess?.permissions, "media", "create");
  const patch = (
    key: keyof typeof form,
    value: string | number | boolean | MediaReferenceRecord | undefined,
  ) => setForm((current) => ({ ...current, [key]: value }));
  const save = async () => {
    try {
      const payload = {
        name: form.name,
        logoMediaId: form.logoMedia?.mediaId ?? "",
        logoUrl: form.logoMedia?.mediaId ? form.legacyLogoUrl || undefined : form.legacyLogoUrl,
        websiteUrl: form.websiteUrl,
        altText: form.altText,
        active: form.active,
        displayOrder: form.displayOrder,
        openInNewTab: form.openInNewTab,
      };
      const saved = brand
        ? await trustedBrandsRepo.update(brand.id, payload)
        : await trustedBrandsRepo.create(payload);
      toast.success("Trusted brand saved");
      await navigate({
        to: "/admin/trusted-brands/$brandId/edit",
        params: { brandId: saved.id },
        replace: true,
        ignoreBlocker: true,
      });
    } catch (error) {
      showError(error, "Unable to save trusted brand.");
    }
  };
  const remove = async () => {
    if (!brand) return;
    try {
      await trustedBrandsRepo.delete(brand.id);
      toast.success("Trusted brand deleted");
      await navigate({ to: "/admin/trusted-brands", replace: true, ignoreBlocker: true });
    } catch (error) {
      showError(error, "Unable to delete trusted brand.");
    }
  };
  const previewUrl = form.logoMedia?.url ?? form.legacyLogoUrl;
  const selectedLogo = form.logoMedia;
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={brand ? "Edit Trusted Brand" : "New Trusted Brand"}
          description="New brands are not published unless Active is selected."
          actions={<BackButton href="/admin/trusted-brands" />}
        />
        <Card className="space-y-4 p-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Company name">
              <Input
                id="company-name"
                value={form.name}
                onChange={(event) => patch("name", event.currentTarget.value)}
              />
            </Field>
            <Field label="Alt text">
              <Input
                id="alt-text"
                value={form.altText}
                onChange={(event) => patch("altText", event.currentTarget.value)}
              />
            </Field>
            <div className="md:col-span-2">
              {canViewMedia ? (
                <MediaPicker
                  value={form.logoMedia}
                  onChange={(logoMedia) => {
                    setForm((current) => ({
                      ...current,
                      logoMedia,
                      altText: current.altText || logoMedia?.altText || "",
                    }));
                  }}
                  category="image"
                  label="Company Logo"
                  selectLabel="Select from Media Library"
                  uploadLabel="Upload New Logo"
                  allowUpload={canUploadMedia}
                />
              ) : (
                <div className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">
                  You need media library view permission to select an uploaded logo.
                </div>
              )}
            </div>
            {brand?.legacyLogoUrl && !form.logoMedia?.mediaId && (
              <Field label="Legacy logo URL">
                <Input
                  id="legacy-logo-url"
                  value={form.legacyLogoUrl}
                  onChange={(event) => patch("legacyLogoUrl", event.currentTarget.value)}
                />
              </Field>
            )}
            <Field label="Website URL">
              <Input
                id="website-url"
                value={form.websiteUrl}
                onChange={(event) => patch("websiteUrl", event.currentTarget.value)}
                placeholder="https://example.com"
              />
            </Field>
            <Field label="Display order">
              <Input
                id="display-order"
                type="number"
                min={0}
                value={form.displayOrder}
                onChange={(event) => patch("displayOrder", Number(event.currentTarget.value))}
              />
            </Field>
            <div className="grid content-end gap-2">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.active}
                  onCheckedChange={(checked) => patch("active", checked === true)}
                />
                Active on public site
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={form.openInNewTab}
                  onCheckedChange={(checked) => patch("openInNewTab", checked === true)}
                />
                Open website in a new tab
              </label>
            </div>
          </div>
          {previewUrl && (
            <div className="rounded-md border border-border p-4">
              <p className="mb-3 text-sm font-medium">Preview</p>
              <img
                src={previewUrl}
                alt={form.altText || form.name}
                className="h-12 max-w-48 object-contain grayscale"
                loading="lazy"
              />
              {form.logoMedia?.mediaId && (
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  <p>{selectedLogo?.originalName ?? selectedLogo?.fileName ?? "Selected media"}</p>
                  {selectedLogo?.width && selectedLogo.height && (
                    <p>
                      {selectedLogo.width} x {selectedLogo.height}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            {brand && (
              <Button type="button" variant="destructive" onClick={remove}>
                Delete
              </Button>
            )}
            <Button type="button" onClick={save}>
              Save brand
            </Button>
          </div>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

function TrustedBrandPreview({ brands }: { brands: TrustedBrandRecord[] }) {
  const visible = brands.filter((brand) => brand.logoUrl);
  if (!visible.length) {
    return (
      <Card className="p-5 text-sm text-muted-foreground">
        Active trusted brands will preview here.
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden p-5">
      <p className="mb-4 text-sm font-semibold">Public marquee preview</p>
      <div className="flex gap-8 overflow-hidden">
        {visible.map((brand) => (
          <img
            key={brand.id}
            src={brand.logoUrl!}
            alt={brand.altText}
            loading="lazy"
            className="h-10 max-w-36 shrink-0 object-contain grayscale"
          />
        ))}
      </div>
    </Card>
  );
}

// Payments -----------------------------------------------------------------

export function PaymentsPage() {
  const payments = usePayments();
  const [open, setOpen] = useState(false);
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Payments"
          description="Manual payment records, validated status transitions and invoice synchronization."
          actions={
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="mr-1 h-4 w-4" />
              Record payment
            </Button>
          }
        />
        <PaymentTable rows={payments} />
        <PaymentDialog open={open} onOpenChange={setOpen} />
      </div>
    </AdminModuleErrorBoundary>
  );
}

function PaymentTable({ rows }: { rows: PaymentRecord[] }) {
  return (
    <Card className="overflow-hidden">
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Payment</th>
              <th className="px-4 py-3 text-left">Method</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((payment) => (
              <tr key={payment.id}>
                <td className="px-4 py-3">
                  <a className="font-medium hover:underline" href={`/admin/payments/${payment.id}`}>
                    {payment.currency} {payment.amount.toFixed(2)}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {new Date(payment.createdAt).toLocaleDateString()}
                  </p>
                </td>
                <td className="px-4 py-3">{payment.method}</td>
                <td className="px-4 py-3">
                  <Phase2DStatusBadge
                    label={PAYMENT_STATUS_LABELS[payment.status]}
                    tone={statusTone(payment.status)}
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <Button asChild size="sm" variant="outline">
                    <a href={`/admin/payments/${payment.id}`}>View</a>
                  </Button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">
                  No payments recorded.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ResponsiveTable>
    </Card>
  );
}

function PaymentDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const clients = useClients();
  const invoices = useInvoices();
  const [form, setForm] = useState({
    clientId: "",
    invoiceId: "",
    amount: 0,
    currency: "INR",
    method: "bank-transfer",
    status: "pending",
    paidAt: "",
    notes: "",
  });
  const submit = async () => {
    try {
      await paymentsRepo.create(form);
      toast.success("Payment recorded");
      onOpenChange(false);
    } catch (error) {
      showError(error, "Unable to record payment.");
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>
            Manual records are not treated as provider-confirmed payments.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client">
            <Select
              value={form.clientId || "none"}
              onValueChange={(value) =>
                setForm({ ...form, clientId: value === "none" ? "" : value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unlinked</SelectItem>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Invoice">
            <Select
              value={form.invoiceId || "none"}
              onValueChange={(value) =>
                setForm({ ...form, invoiceId: value === "none" ? "" : value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unlinked</SelectItem>
                {invoices.map((invoice) => (
                  <SelectItem key={invoice.id} value={invoice.id}>
                    {invoice.invoiceNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Amount">
            <MoneyInput value={form.amount} onChange={(amount) => setForm({ ...form, amount })} />
          </Field>
          <Field label="Currency">
            <CurrencySelect
              value={form.currency}
              onChange={(currency) => setForm({ ...form, currency })}
            />
          </Field>
          <Field label="Method">
            <Select value={form.method} onValueChange={(method) => setForm({ ...form, method })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["bank-transfer", "upi", "cash", "card", "razorpay", "stripe", "other"].map(
                  (method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onValueChange={(status) => setForm({ ...form, status })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field label="Notes">
          <Textarea
            id="notes"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.currentTarget.value })}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PaymentDetailPage({ paymentId }: { paymentId: string }) {
  const { record, loading, error } = usePayment(paymentId);
  if (loading) return <LoadingCard />;
  if (error || !record) return <ErrorRecoveryPanel message={error ?? "Payment not found."} />;
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={`${record.currency} ${record.amount.toFixed(2)}`}
          description="Payment detail"
          actions={<BackButton href="/admin/payments" />}
        />
        <Card className="p-4">
          <Phase2DStatusBadge
            label={PAYMENT_STATUS_LABELS[record.status]}
            tone={statusTone(record.status)}
          />
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <Detail label="Method" value={record.method} />
            <Detail label="Provider" value={record.provider ?? "Manual"} />
            <Detail
              label="Paid at"
              value={record.paidAt ? new Date(record.paidAt).toLocaleString() : "Not paid"}
            />
            <Detail
              label="Refunded"
              value={`${record.currency} ${record.refundedAmount.toFixed(2)}`}
            />
            <Detail
              label="Invoice"
              value={
                record.invoiceId ? (
                  <a className="hover:underline" href={`/admin/invoices/${record.invoiceId}`}>
                    Linked invoice
                  </a>
                ) : (
                  "Unlinked"
                )
              }
            />
            <Detail label="Notes" value={record.notes ?? "None"} />
          </dl>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

// Invoices -----------------------------------------------------------------

export function InvoicesPage() {
  const invoices = useInvoices();
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Invoices"
          description="Server-calculated invoices, payment synchronization and printable output."
          actions={
            <Button asChild size="sm">
              <a href="/admin/invoices/new">
                <Plus className="mr-1 h-4 w-4" />
                New invoice
              </a>
            </Button>
          }
        />
        <Card className="overflow-hidden">
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Invoice</th>
                  <th className="px-4 py-3 text-left">Total</th>
                  <th className="px-4 py-3 text-left">Due</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className="px-4 py-3">
                      <a
                        className="font-medium hover:underline"
                        href={`/admin/invoices/${invoice.id}`}
                      >
                        {invoice.invoiceNumber}
                      </a>
                      <p className="text-xs text-muted-foreground">
                        {invoice.billingDetails.billingName}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {invoice.currency} {invoice.total.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      {invoice.currency} {invoice.amountDue.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <Phase2DStatusBadge
                        label={INVOICE_STATUS_LABELS[invoice.status]}
                        tone={statusTone(invoice.status)}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild size="sm" variant="outline">
                        <a href={`/admin/invoices/${invoice.id}`}>View</a>
                      </Button>
                    </td>
                  </tr>
                ))}
                {!invoices.length && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">
                      No invoices yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </ResponsiveTable>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

function defaultInvoiceForm() {
  const today = new Date();
  const due = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  return {
    clientId: "",
    projectId: "",
    currency: "INR",
    status: "draft",
    issueDate: today.toISOString().slice(0, 10),
    dueDate: due.toISOString().slice(0, 10),
    discountType: "",
    discountValue: 0,
    billingName: "",
    billingEmail: "",
    address: "",
    notes: "",
    terms: "Payment due by the invoice due date.",
    lineItems: [
      { description: "Website service", quantity: 1, unitPrice: 0, taxRate: 0, amount: 0 },
    ] as InvoiceLineItemRecord[],
  };
}

export function InvoiceFormPage({ invoiceId }: { invoiceId?: string }) {
  if (invoiceId) return <InvoiceEditForm invoiceId={invoiceId} />;
  return <InvoiceFormInner />;
}

function InvoiceEditForm({ invoiceId }: { invoiceId: string }) {
  const { record, loading, error } = useInvoice(invoiceId);
  if (loading) return <LoadingCard />;
  if (error || !record) return <ErrorRecoveryPanel message={error ?? "Invoice not found."} />;
  return <InvoiceFormInner invoice={record} />;
}

function invoiceToForm(existing: InvoiceRecord | null) {
  const base = defaultInvoiceForm();
  if (!existing) return base;
  return {
    ...base,
    clientId: existing.clientId,
    projectId: existing.projectId ?? "",
    currency: existing.currency,
    status: existing.status,
    issueDate: existing.issueDate.slice(0, 10),
    dueDate: existing.dueDate.slice(0, 10),
    discountType: existing.discountType ?? "",
    discountValue: existing.discountValue ?? 0,
    billingName: existing.billingDetails.billingName,
    billingEmail: existing.billingDetails.billingEmail ?? "",
    address: existing.billingDetails.address ?? "",
    notes: existing.notes ?? "",
    terms: existing.terms ?? "",
    lineItems: existing.lineItems,
  };
}

function InvoiceFormInner({ invoice }: { invoice?: InvoiceRecord }) {
  const clients = useClients();
  const [form, setForm] = useState(() => invoiceToForm(invoice ?? null));
  useEffect(() => {
    setForm(invoiceToForm(invoice ?? null));
  }, [invoice]);
  const save = async () => {
    const input = {
      clientId: form.clientId,
      projectId: form.projectId,
      currency: form.currency,
      status: form.status,
      issueDate: form.issueDate,
      dueDate: form.dueDate,
      discountType: form.discountType,
      discountValue: form.discountValue,
      billingDetails: {
        billingName: form.billingName,
        billingEmail: form.billingEmail,
        address: form.address,
      },
      notes: form.notes,
      terms: form.terms,
      lineItems: form.lineItems,
    };
    try {
      const record = invoice
        ? await invoicesRepo.update(invoice.id, input)
        : await invoicesRepo.create(input);
      toast.success("Invoice saved");
      window.location.href = `/admin/invoices/${record.id}`;
    } catch (error) {
      showError(error, "Unable to save invoice.");
    }
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={invoice ? "Edit Invoice" : "New Invoice"}
          description="Line item totals are recalculated on the server."
          actions={<BackButton href="/admin/invoices" />}
        />
        <Card className="space-y-5 p-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Client">
              <Select
                value={form.clientId || "none"}
                onValueChange={(clientId) => {
                  const client = clients.find((row) => row.id === clientId);
                  setForm({
                    ...form,
                    clientId: clientId === "none" ? "" : clientId,
                    billingName:
                      client?.billingInformation?.billingName ?? client?.name ?? form.billingName,
                    billingEmail:
                      client?.billingInformation?.billingEmail ??
                      client?.email ??
                      form.billingEmail,
                  });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Choose client</SelectItem>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Currency">
              <CurrencySelect
                value={form.currency}
                onChange={(currency) => setForm({ ...form, currency })}
              />
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(status) => setForm({ ...form, status })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(INVOICE_STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Issue date">
              <Input
                id="issue-date"
                type="date"
                value={form.issueDate}
                onChange={(event) => setForm({ ...form, issueDate: event.currentTarget.value })}
              />
            </Field>
            <Field label="Due date">
              <Input
                id="due-date"
                type="date"
                value={form.dueDate}
                onChange={(event) => setForm({ ...form, dueDate: event.currentTarget.value })}
              />
            </Field>
            <Field label="Discount">
              <MoneyInput
                value={form.discountValue}
                onChange={(discountValue) => setForm({ ...form, discountValue })}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Billing name">
              <Input
                id="billing-name"
                value={form.billingName}
                onChange={(event) => setForm({ ...form, billingName: event.currentTarget.value })}
              />
            </Field>
            <Field label="Billing email">
              <Input
                id="billing-email"
                value={form.billingEmail}
                onChange={(event) => setForm({ ...form, billingEmail: event.currentTarget.value })}
              />
            </Field>
          </div>
          <InvoiceLineItemsEditor
            items={form.lineItems}
            onChange={(lineItems) => setForm({ ...form, lineItems })}
          />
          <Field label="Notes">
            <Textarea
              id="invoice-notes"
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.currentTarget.value })}
            />
          </Field>
          <div className="flex justify-end">
            <Button onClick={save}>Save invoice</Button>
          </div>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function InvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const { record, loading, error } = useInvoice(invoiceId);
  if (loading) return <LoadingCard />;
  if (error || !record) return <ErrorRecoveryPanel message={error ?? "Invoice not found."} />;
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={record.invoiceNumber}
          description={record.billingDetails.billingName}
          actions={
            <>
              <BackButton href="/admin/invoices" />
              <Button asChild size="sm" variant="outline">
                <a href={`/admin/invoices/${record.id}/edit`}>Edit</a>
              </Button>
              <Button asChild size="sm">
                <a href={`/api/admin/invoices/${record.id}/print`} target="_blank" rel="noreferrer">
                  <Printer className="mr-1 h-4 w-4" />
                  Print
                </a>
              </Button>
            </>
          }
        />
        <Card className="p-4">
          <Phase2DStatusBadge
            label={INVOICE_STATUS_LABELS[record.status]}
            tone={statusTone(record.status)}
          />
          <ResponsiveTable>
            <table className="mt-4 w-full text-sm">
              <thead className="text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 text-left">Description</th>
                  <th className="py-2 text-left">Qty</th>
                  <th className="py-2 text-left">Unit</th>
                  <th className="py-2 text-left">Tax</th>
                  <th className="py-2 text-left">Amount</th>
                </tr>
              </thead>
              <tbody>
                {record.lineItems.map((item) => (
                  <tr key={item.id ?? item.description} className="border-t border-border">
                    <td className="py-2">{item.description}</td>
                    <td>{item.quantity}</td>
                    <td>{item.unitPrice.toFixed(2)}</td>
                    <td>{item.taxRate}%</td>
                    <td>{item.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
          <div className="mt-5">
            <InvoiceTotals invoice={record} />
          </div>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

// Maintenance --------------------------------------------------------------

export function MaintenancePlansPage() {
  const plans = useMaintenancePlans();
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Maintenance Plans"
          description="Recurring service plans, renewal tracking and status workflows."
          actions={
            <Button asChild size="sm">
              <a href="/admin/maintenance-plans/new">
                <Plus className="mr-1 h-4 w-4" />
                New plan
              </a>
            </Button>
          }
        />
        <div className="grid gap-3 sm:grid-cols-4">
          <AnalyticsMetricCard
            label="Active"
            value={plans.filter((plan) => plan.status === "active").length}
          />
          <AnalyticsMetricCard
            label="Due in 7 days"
            value={
              plans.filter(
                (plan) =>
                  plan.renewalDate &&
                  new Date(plan.renewalDate).getTime() <= Date.now() + 7 * 86400000,
              ).length
            }
          />
          <AnalyticsMetricCard
            label="Due in 30 days"
            value={
              plans.filter(
                (plan) =>
                  plan.renewalDate &&
                  new Date(plan.renewalDate).getTime() <= Date.now() + 30 * 86400000,
              ).length
            }
          />
          <AnalyticsMetricCard
            label="Expired"
            value={plans.filter((plan) => plan.status === "expired").length}
          />
        </div>
        <Card className="overflow-hidden">
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Plan</th>
                  <th className="px-4 py-3 text-left">Amount</th>
                  <th className="px-4 py-3 text-left">Renewal</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {plans.map((plan) => (
                  <tr key={plan.id}>
                    <td className="px-4 py-3">
                      <a
                        className="font-medium hover:underline"
                        href={`/admin/maintenance-plans/${plan.id}`}
                      >
                        {plan.name}
                      </a>
                      <p className="text-xs text-muted-foreground">{plan.billingCycle}</p>
                    </td>
                    <td className="px-4 py-3">
                      {plan.currency} {plan.amount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      {plan.renewalDate ? new Date(plan.renewalDate).toLocaleDateString() : "None"}
                    </td>
                    <td className="px-4 py-3">
                      <Phase2DStatusBadge
                        label={MAINTENANCE_STATUS_LABELS[plan.status]}
                        tone={statusTone(plan.status)}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild size="sm" variant="outline">
                        <a href={`/admin/maintenance-plans/${plan.id}`}>View</a>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

function defaultPlanForm() {
  const today = new Date();
  const renewal = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return {
    name: "",
    clientId: "",
    projectId: "",
    description: "",
    includedServices: "",
    billingCycle: "monthly",
    amount: 0,
    currency: "INR",
    startDate: today.toISOString().slice(0, 10),
    renewalDate: renewal.toISOString().slice(0, 10),
    endDate: "",
    status: "draft",
    supportHours: "",
    responseSla: "",
    internalNotes: "",
    clientNotes: "",
  };
}

export function MaintenancePlanFormPage({ planId }: { planId?: string }) {
  if (planId) return <MaintenancePlanEditForm planId={planId} />;
  return <MaintenancePlanFormInner />;
}

function MaintenancePlanEditForm({ planId }: { planId: string }) {
  const { record, loading, error } = useMaintenancePlan(planId);
  if (loading) return <LoadingCard />;
  if (error || !record)
    return <ErrorRecoveryPanel message={error ?? "Maintenance plan not found."} />;
  return <MaintenancePlanFormInner plan={record} />;
}

function planToForm(existing: MaintenancePlanRecord | null) {
  if (!existing) return defaultPlanForm();
  return {
    ...defaultPlanForm(),
    ...existing,
    includedServices: existing.includedServices.join(", "),
    startDate: existing.startDate.slice(0, 10),
    renewalDate: existing.renewalDate?.slice(0, 10) ?? "",
    endDate: existing.endDate?.slice(0, 10) ?? "",
  };
}

function MaintenancePlanFormInner({ plan }: { plan?: MaintenancePlanRecord }) {
  const clients = useClients();
  const [form, setForm] = useState(() => planToForm(plan ?? null));
  useEffect(() => {
    setForm(planToForm(plan ?? null));
  }, [plan]);
  const save = async () => {
    const input = {
      ...form,
      includedServices: String(form.includedServices)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    };
    try {
      const record = plan
        ? await maintenancePlansRepo.update(plan.id, input)
        : await maintenancePlansRepo.create(input);
      toast.success("Maintenance plan saved");
      window.location.href = `/admin/maintenance-plans/${record.id}`;
    } catch (error) {
      showError(error, "Unable to save maintenance plan.");
    }
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={plan ? "Edit Maintenance Plan" : "New Maintenance Plan"}
          description="Plan terms and renewal dates are validated on the server."
          actions={<BackButton href="/admin/maintenance-plans" />}
        />
        <Card className="space-y-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Name">
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.currentTarget.value })}
              />
            </Field>
            <Field label="Client">
              <Select
                value={form.clientId || "none"}
                onValueChange={(clientId) =>
                  setForm({ ...form, clientId: clientId === "none" ? "" : clientId })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Choose client</SelectItem>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Currency">
              <CurrencySelect
                value={form.currency}
                onChange={(currency) => setForm({ ...form, currency })}
              />
            </Field>
            <Field label="Amount">
              <MoneyInput
                value={Number(form.amount)}
                onChange={(amount) => setForm({ ...form, amount })}
              />
            </Field>
            <Field label="Billing cycle">
              <Select
                value={form.billingCycle}
                onValueChange={(billingCycle) => setForm({ ...form, billingCycle })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["monthly", "quarterly", "half-yearly", "yearly", "custom"].map((cycle) => (
                    <SelectItem key={cycle} value={cycle}>
                      {cycle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(status) => setForm({ ...form, status })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(MAINTENANCE_STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Start date">
              <Input
                id="start-date"
                type="date"
                value={String(form.startDate)}
                onChange={(e) => setForm({ ...form, startDate: e.currentTarget.value })}
              />
            </Field>
            <Field label="Renewal date">
              <Input
                id="renewal-date"
                type="date"
                value={String(form.renewalDate)}
                onChange={(e) => setForm({ ...form, renewalDate: e.currentTarget.value })}
              />
            </Field>
            <Field label="End date">
              <Input
                id="end-date"
                type="date"
                value={String(form.endDate)}
                onChange={(e) => setForm({ ...form, endDate: e.currentTarget.value })}
              />
            </Field>
          </div>
          <Field label="Included services">
            <Input
              id="included-services"
              value={String(form.includedServices)}
              onChange={(e) => setForm({ ...form, includedServices: e.currentTarget.value })}
            />
          </Field>
          <Field label="Description">
            <Textarea
              id="description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.currentTarget.value })}
            />
          </Field>
          <div className="flex justify-end">
            <Button onClick={save}>Save plan</Button>
          </div>
        </Card>
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function MaintenancePlanDetailPage({ planId }: { planId: string }) {
  const { record, loading, error } = useMaintenancePlan(planId);
  if (loading) return <LoadingCard />;
  if (error || !record)
    return <ErrorRecoveryPanel message={error ?? "Maintenance plan not found."} />;
  const updateStatus = async (status: MaintenancePlanRecord["status"]) => {
    try {
      await maintenancePlansRepo.update(record.id, { status });
      toast.success("Plan updated");
    } catch (caught) {
      showError(caught, "Unable to update plan.");
    }
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title={record.name}
          description={record.description}
          actions={
            <>
              <BackButton href="/admin/maintenance-plans" />
              <Button asChild size="sm" variant="outline">
                <a href={`/admin/maintenance-plans/${record.id}/edit`}>Edit</a>
              </Button>
            </>
          }
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Card className="p-4">
            <Phase2DStatusBadge
              label={MAINTENANCE_STATUS_LABELS[record.status]}
              tone={statusTone(record.status)}
            />
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <Detail label="Amount" value={`${record.currency} ${record.amount.toFixed(2)}`} />
              <Detail label="Cycle" value={record.billingCycle} />
              <Detail label="Start" value={new Date(record.startDate).toLocaleDateString()} />
              <Detail
                label="Renewal"
                value={
                  record.renewalDate ? new Date(record.renewalDate).toLocaleDateString() : "None"
                }
              />
              <Detail label="Services" value={record.includedServices.join(", ") || "None"} />
            </dl>
          </Card>
          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Workflow</h2>
            {(["active", "paused", "cancelled", "expired"] as const).map((status) => (
              <Button key={status} size="sm" variant="outline" onClick={() => updateStatus(status)}>
                {MAINTENANCE_STATUS_LABELS[status]}
              </Button>
            ))}
          </Card>
        </div>
      </div>
    </AdminModuleErrorBoundary>
  );
}

// Analytics and settings ---------------------------------------------------

export function AnalyticsPage() {
  const [range, setRange] = useState("30d");
  const data = useAnalyticsSummary({ range });
  if (!data) return <LoadingCard />;
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Analytics"
          description="MongoDB aggregation summaries for sales, projects, finance, content and customers."
          actions={<DateRangeFilter value={range} onChange={setRange} />}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <AnalyticsMetricCard
            label="Leads"
            value={data.sales.leadsCreated}
            hint={`${data.sales.leadToClientConversionRate}% conversion`}
          />
          <AnalyticsMetricCard
            label="Paid revenue"
            value={data.finance.paidAmount.toFixed(2)}
            hint="Recorded paid payments"
          />
          <AnalyticsMetricCard label="Overdue invoices" value={data.finance.overdueInvoices} />
          <AnalyticsMetricCard label="Active clients" value={data.customers.activeClients} />
          <AnalyticsMetricCard label="Subscribers" value={data.customers.newsletterSubscribers} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <AnalyticsChartCard
            title="Revenue by month"
            summary={
              data.series.revenueByMonth.map((row) => `${row.month}: ${row.paid}`).join(", ") ||
              "No revenue"
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.series.revenueByMonth}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="paid" stroke="#22C55E" />
                <Line type="monotone" dataKey="recorded" stroke="#3B82F6" />
              </LineChart>
            </ResponsiveContainer>
          </AnalyticsChartCard>
          <AnalyticsChartCard
            title="Leads by status"
            summary={
              data.series.leadsByStatus.map((row) => `${row.name}: ${row.value}`).join(", ") ||
              "No leads"
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.series.leadsByStatus}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={90}
                >
                  {data.series.leadsByStatus.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </AnalyticsChartCard>
          <AnalyticsChartCard
            title="Projects by status"
            summary={
              data.series.projectsByStatus.map((row) => `${row.name}: ${row.value}`).join(", ") ||
              "No projects"
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.series.projectsByStatus}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#22C55E" />
              </BarChart>
            </ResponsiveContainer>
          </AnalyticsChartCard>
          <AnalyticsChartCard
            title="Revenue by client"
            summary={
              data.series.revenueByClient.map((row) => `${row.name}: ${row.value}`).join(", ") ||
              "No revenue by client"
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.series.revenueByClient}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </AnalyticsChartCard>
        </div>
      </div>
    </AdminModuleErrorBoundary>
  );
}

function JsonTextarea({
  value,
  onChange,
  id,
}: {
  value: unknown;
  onChange: (value: Record<string, unknown>) => void;
  id: string;
}) {
  const [text, setText] = useState(() => JSON.stringify(value ?? {}, null, 2));
  return (
    <Textarea
      id={id}
      rows={8}
      value={text}
      onChange={(event) => {
        setText(event.currentTarget.value);
        try {
          onChange(JSON.parse(event.currentTarget.value) as Record<string, unknown>);
        } catch {
          // Keep editing locally until the JSON is valid.
        }
      }}
    />
  );
}

export function SeoSettingsPage() {
  const settings = useSeoSettings();
  const [draft, setDraft] = useState(settings);
  const current = draft ?? settings;
  if (!current) return <LoadingCard />;
  const save = async () => {
    try {
      const saved = await seoSettingsRepo.update(current as unknown as Record<string, unknown>);
      setDraft(saved);
      toast.success("SEO settings saved");
    } catch (error) {
      showError(error, "Unable to save SEO settings.");
    }
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="SEO Settings"
          description="Global metadata, schema hints, indexing defaults and page-specific overrides."
        />
        <SettingsSection title="Global metadata">
          <Field label="Default title">
            <Input
              id="default-title"
              value={current.defaultTitle}
              onChange={(e) => setDraft({ ...current, defaultTitle: e.currentTarget.value })}
            />
          </Field>
          <Field label="Default description">
            <Input
              id="default-description"
              value={current.defaultDescription}
              onChange={(e) => setDraft({ ...current, defaultDescription: e.currentTarget.value })}
            />
          </Field>
          <Field label="Canonical base URL">
            <Input
              id="canonical-base-url"
              value={current.canonicalBaseUrl}
              onChange={(e) => setDraft({ ...current, canonicalBaseUrl: e.currentTarget.value })}
            />
          </Field>
          <Field label="Title template">
            <Input
              id="title-template"
              value={current.titleTemplate}
              onChange={(e) => setDraft({ ...current, titleTemplate: e.currentTarget.value })}
            />
          </Field>
        </SettingsSection>
        <SettingsSection
          title="Structured data and indexing"
          description="JSON blocks are validated and secrets are rejected server-side."
        >
          <Field label="Organization JSON">
            <JsonTextarea
              id="organization-json"
              value={current.organization}
              onChange={(organization) => setDraft({ ...current, organization })}
            />
          </Field>
          <Field label="Indexing JSON">
            <JsonTextarea
              id="indexing-json"
              value={current.indexing}
              onChange={(indexing) => setDraft({ ...current, indexing })}
            />
          </Field>
        </SettingsSection>
        <SettingsSaveBar onSave={save} onReset={() => setDraft(settings)} />
      </div>
    </AdminModuleErrorBoundary>
  );
}

export function WebsiteSettingsPage() {
  const settings = useWebsiteSettings();
  const health = useStorageHealth();
  const [draft, setDraft] = useState(settings);
  const current = draft ?? settings;
  if (!current) return <LoadingCard />;
  const save = async () => {
    try {
      const saved = await websiteSettingsRepo.update(current as unknown as Record<string, unknown>);
      setDraft(saved);
      toast.success("Website settings saved");
      void storageHealthRepo.fetch();
    } catch (error) {
      showError(error, "Unable to save website settings.");
    }
  };
  return (
    <AdminModuleErrorBoundary>
      <div className="space-y-6">
        <PageHeader
          title="Website Settings"
          description="Public-site contact details, forms, footer, feature flags and maintenance mode."
        />
        <ProviderConfigurationState health={health} />
        <AuthenticationProvidersSection
          settings={current}
          onChange={(authentication) => setDraft({ ...current, authentication })}
        />
        <SettingsSection title="General">
          <Field label="General JSON">
            <JsonTextarea
              id="general-json"
              value={current.general}
              onChange={(general) => setDraft({ ...current, general })}
            />
          </Field>
          <Field label="Branding JSON">
            <JsonTextarea
              id="branding-json"
              value={current.branding}
              onChange={(branding) => setDraft({ ...current, branding })}
            />
          </Field>
        </SettingsSection>
        <SettingsSection title="Forms and footer">
          <Field label="Forms JSON">
            <JsonTextarea
              id="forms-json"
              value={current.forms}
              onChange={(forms) => setDraft({ ...current, forms })}
            />
          </Field>
          <Field label="Footer JSON">
            <JsonTextarea
              id="footer-json"
              value={current.footer}
              onChange={(footer) => setDraft({ ...current, footer })}
            />
          </Field>
        </SettingsSection>
        <SettingsSection title="Feature flags and maintenance">
          <Field label="Feature flags JSON">
            <JsonTextarea
              id="feature-json"
              value={current.featureFlags}
              onChange={(featureFlags) => setDraft({ ...current, featureFlags })}
            />
          </Field>
          <Field label="Maintenance JSON">
            <JsonTextarea
              id="maintenance-json"
              value={current.maintenanceMode}
              onChange={(maintenanceMode) => setDraft({ ...current, maintenanceMode })}
            />
          </Field>
        </SettingsSection>
        <SettingsSaveBar onSave={save} onReset={() => setDraft(settings)} />
      </div>
    </AdminModuleErrorBoundary>
  );
}

function AuthenticationProvidersSection({
  settings,
  onChange,
}: {
  settings: WebsiteSettingsRecord;
  onChange: (authentication: WebsiteSettingsRecord["authentication"]) => void;
}) {
  const authentication = settings.authentication;
  return (
    <SettingsSection
      title="Authentication Providers"
      description="Public OAuth availability requires deployment credentials and the matching admin setting."
    >
      <div className="grid gap-3">
        <ProviderStatusRow
          label="Local email/password login"
          enabled={authentication.localLoginEnabled}
          configured
        />
        <ProviderStatusRow
          label="Google OAuth login"
          enabled={authentication.googleOAuthAvailable}
          configured={authentication.googleOAuthConfigured}
        />
        <div className="rounded-md border border-border p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Label htmlFor="linkedin-oauth-enabled">LinkedIn OAuth login</Label>
              <p className="mt-1 text-xs text-muted-foreground">
                {authentication.linkedinOAuthConfigured
                  ? "LinkedIn credentials are configured for this deployment."
                  : "LinkedIn credentials are not configured in the deployment environment."}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Public availability:{" "}
                <span className="font-medium">
                  {authentication.linkedinOAuthAvailable ? "available" : "unavailable"}
                </span>
              </p>
            </div>
            <Switch
              id="linkedin-oauth-enabled"
              checked={authentication.linkedinOAuthEnabled}
              onCheckedChange={(checked) =>
                onChange({ ...authentication, linkedinOAuthEnabled: checked })
              }
              aria-describedby="linkedin-oauth-description"
            />
          </div>
          <p id="linkedin-oauth-description" className="mt-3 text-xs text-muted-foreground">
            Disabling this hides LinkedIn login and blocks direct LinkedIn OAuth start requests.
          </p>
        </div>
      </div>
    </SettingsSection>
  );
}

function ProviderStatusRow({
  label,
  enabled,
  configured,
}: {
  label: string;
  enabled: boolean;
  configured: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">
          {configured ? "Configured in this deployment." : "Not configured in this deployment."}
        </p>
      </div>
      <Phase2DStatusBadge
        label={enabled ? "Available" : "Unavailable"}
        tone={enabled ? "good" : "warn"}
      />
    </div>
  );
}

export function NotificationsPreviewPage() {
  const { rows } = useAdminNotifications();
  return (
    <NotificationList
      rows={rows}
      onRead={async (id) => {
        await notificationsRepo.markRead(id);
      }}
      onDelete={async (id) => {
        await notificationsRepo.delete(id);
      }}
    />
  );
}
