import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpDown, Download, Mail, MessageCircle, Plus, Search, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { RecordStatusBadge } from "@/components/admin/Phase2BAdmin";
import { downloadCsv } from "@/components/admin/phase2b-utils";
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
import { AdminApiError, leadsRepo, useLeads } from "@/features/admin/repositories";
import {
  LEAD_SOURCE_LABELS,
  LEAD_STATUS_LABELS,
  type LeadSource,
  type LeadStatus,
} from "@/features/admin/types";

export const Route = createFileRoute("/admin/leads/")({
  head: () => ({
    meta: [{ title: "Leads - Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: LeadsPage,
});

const createLeadSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(160),
  email: z.string().trim().email("Enter a valid email").max(320),
  company: z.string().trim().max(180).optional(),
  phone: z.string().trim().max(80).optional(),
  country: z.string().trim().max(120).optional(),
  service: z.string().trim().max(180).optional(),
  budget: z.string().trim().max(120).optional(),
  timeline: z.string().trim().max(120).optional(),
  source: z.enum(["manual", "referral", "social", "other"]),
  status: z.enum([
    "new",
    "contacted",
    "qualified",
    "proposal-sent",
    "negotiation",
    "converted",
    "lost",
  ]),
  tags: z.string().trim().optional(),
});

type CreateLeadValues = z.infer<typeof createLeadSchema>;

const leadStatuses = Object.keys(LEAD_STATUS_LABELS) as LeadStatus[];
const leadSources = Object.keys(LEAD_SOURCE_LABELS) as LeadSource[];

function LeadsPage() {
  const leads = useLeads();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [source, setSource] = useState<LeadSource | "all">("all");
  const [sort, setSort] = useState<"updated" | "created" | "follow-up">("updated");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(() => {
    let rows = leads.slice();
    const query = q.trim().toLowerCase();
    if (query) {
      rows = rows.filter((lead) =>
        [lead.name, lead.email, lead.company, lead.phone, lead.service, lead.country]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query)),
      );
    }
    if (status !== "all") rows = rows.filter((lead) => lead.status === status);
    if (source !== "all") rows = rows.filter((lead) => lead.source === source);
    if (sort === "created") rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else if (sort === "follow-up")
      rows.sort((a, b) => (a.nextFollowUpAt ?? "9999").localeCompare(b.nextFollowUpAt ?? "9999"));
    else rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return rows;
  }, [leads, q, status, source, sort]);

  const visibleIds = filtered.map((lead) => lead.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) visibleIds.forEach((id) => next.delete(id));
      else visibleIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const exportCsv = () => {
    downloadCsv(
      `growavro-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      ["name", "email", "company", "phone", "service", "source", "status", "createdAt"],
      filtered,
    );
  };

  const showError = (error: unknown) => {
    toast.error(error instanceof AdminApiError ? error.message : "Unable to update leads.");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leads"
        description="Manage prospects captured from forms, quotes and manual outreach."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              New lead
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search name, email, company, service..."
              className="pl-8"
            />
          </div>
          <Select value={status} onValueChange={(value: LeadStatus | "all") => setStatus(value)}>
            <SelectTrigger className="lg:w-44" aria-label="Filter leads by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {leadStatuses.map((item) => (
                <SelectItem key={item} value={item}>
                  {LEAD_STATUS_LABELS[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={source} onValueChange={(value: LeadSource | "all") => setSource(value)}>
            <SelectTrigger className="lg:w-44" aria-label="Filter leads by source">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              {leadSources.map((item) => (
                <SelectItem key={item} value={item}>
                  {LEAD_SOURCE_LABELS[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={sort}
            onValueChange={(value: "updated" | "created" | "follow-up") => setSort(value)}
          >
            <SelectTrigger className="lg:w-40" aria-label="Sort leads">
              <ArrowUpDown className="mr-1 h-3.5 w-3.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="updated">Updated</SelectItem>
              <SelectItem value="created">Created</SelectItem>
              <SelectItem value="follow-up">Follow-up</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/50 px-4 py-2 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <Select
              onValueChange={async (value: LeadStatus) => {
                try {
                  await leadsRepo.bulkUpdate([...selected], { status: value });
                  toast.success("Lead status updated");
                  setSelected(new Set());
                } catch (error) {
                  showError(error);
                }
              }}
            >
              <SelectTrigger className="h-8 w-44" aria-label="Set bulk lead status">
                <SelectValue placeholder="Set status" />
              </SelectTrigger>
              <SelectContent>
                {leadStatuses.map((item) => (
                  <SelectItem key={item} value={item}>
                    {LEAD_STATUS_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="destructive"
              onClick={async () => {
                try {
                  await leadsRepo.bulkDelete([...selected]);
                  toast.success("Selected leads deleted");
                  setSelected(new Set());
                } catch (error) {
                  showError(error);
                }
              }}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Delete
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Search}
              title="No leads match your filters"
              description="New contact and quote submissions will automatically create or associate leads."
              action={
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-1 h-4 w-4" />
                  New lead
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                    </th>
                    <th className="px-4 py-3 text-left">Lead</th>
                    <th className="px-4 py-3 text-left">Service</th>
                    <th className="px-4 py-3 text-left">Source</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Follow-up</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((lead) => (
                    <tr key={lead.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={selected.has(lead.id)}
                          onCheckedChange={(checked) =>
                            setSelected((prev) => {
                              const next = new Set(prev);
                              if (checked) next.add(lead.id);
                              else next.delete(lead.id);
                              return next;
                            })
                          }
                          aria-label={`Select ${lead.name}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to="/admin/leads/$leadId"
                          params={{ leadId: lead.id }}
                          className="font-medium hover:underline"
                        >
                          {lead.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {lead.company ? `${lead.company} - ` : ""}
                          {lead.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {lead.service ?? "Not specified"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {LEAD_SOURCE_LABELS[lead.source]}
                      </td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge
                          label={LEAD_STATUS_LABELS[lead.status]}
                          tone={lead.status === "converted" ? "good" : "info"}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {lead.nextFollowUpAt
                          ? new Date(lead.nextFollowUpAt).toLocaleDateString()
                          : "None"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" asChild aria-label="Email lead">
                            <a href={`mailto:${lead.email}`}>
                              <Mail className="h-4 w-4" />
                            </a>
                          </Button>
                          {lead.phone && (
                            <Button size="icon" variant="ghost" asChild aria-label="WhatsApp lead">
                              <a
                                href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <MessageCircle className="h-4 w-4" />
                              </a>
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              navigate({ to: "/admin/leads/$leadId", params: { leadId: lead.id } })
                            }
                          >
                            View
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-border md:hidden">
              {filtered.map((lead) => (
                <li key={lead.id} className="p-3">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={selected.has(lead.id)}
                      onCheckedChange={(checked) =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (checked) next.add(lead.id);
                          else next.delete(lead.id);
                          return next;
                        })
                      }
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to="/admin/leads/$leadId"
                        params={{ leadId: lead.id }}
                        className="block truncate text-sm font-medium"
                      >
                        {lead.name}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {lead.email} - {lead.service ?? "No service"}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <RecordStatusBadge label={LEAD_STATUS_LABELS[lead.status]} />
                        <RecordStatusBadge label={LEAD_SOURCE_LABELS[lead.source]} />
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <CreateLeadDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

function CreateLeadDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useForm<CreateLeadValues>({
    resolver: zodResolver(createLeadSchema),
    defaultValues: { source: "manual", status: "new" },
  });

  const submit = async (values: CreateLeadValues) => {
    try {
      await leadsRepo.create({
        ...values,
        tags: values.tags
          ? values.tags
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean)
          : [],
      });
      toast.success("Lead created");
      form.reset({ source: "manual", status: "new" });
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Unable to create lead.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New lead</DialogTitle>
          <DialogDescription>Create a manual lead for admin follow-up.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit(submit)}>
          <Field label="Name" error={form.formState.errors.name?.message}>
            <Input {...form.register("name")} />
          </Field>
          <Field label="Email" error={form.formState.errors.email?.message}>
            <Input type="email" {...form.register("email")} />
          </Field>
          <Field label="Company">
            <Input {...form.register("company")} />
          </Field>
          <Field label="Phone">
            <Input {...form.register("phone")} />
          </Field>
          <Field label="Country">
            <Input {...form.register("country")} />
          </Field>
          <Field label="Service">
            <Input {...form.register("service")} />
          </Field>
          <Field label="Budget">
            <Input {...form.register("budget")} />
          </Field>
          <Field label="Timeline">
            <Input {...form.register("timeline")} />
          </Field>
          <Field label="Source">
            <Select
              value={form.watch("source")}
              onValueChange={(value: "manual" | "referral" | "social" | "other") =>
                form.setValue("source", value, { shouldDirty: true })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["manual", "referral", "social", "other"] as const).map((item) => (
                  <SelectItem key={item} value={item}>
                    {LEAD_SOURCE_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status">
            <Select
              value={form.watch("status")}
              onValueChange={(value: LeadStatus) =>
                form.setValue("status", value, { shouldDirty: true })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {leadStatuses.map((item) => (
                  <SelectItem key={item} value={item}>
                    {LEAD_STATUS_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Tags">
              <Textarea placeholder="Comma-separated tags" rows={3} {...form.register("tags")} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Creating..." : "Create lead"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
