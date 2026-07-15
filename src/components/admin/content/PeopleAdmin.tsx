import { Link } from "@tanstack/react-router";
import { Edit, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { RecordStatusBadge } from "@/components/admin/Phase2BAdmin";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { UnsavedChangesPrompt } from "@/hooks/use-unsaved-warning";
import {
  teamRepo,
  testimonialsRepo,
  useTeamMemberRecord,
  useTeamMembers,
  useTestimonialRecord,
  useTestimonials,
} from "@/features/admin/content-repositories";
import type { TeamMemberRecord, TestimonialRecord } from "@/features/admin/content-types";
import { toast } from "sonner";
import { AdminApiError } from "@/features/admin/repositories";
import { MediaPicker } from "./MediaPicker";

export function TestimonialsListAdmin() {
  const rows = useTestimonials();
  return (
    <SimpleList
      title="Testimonials"
      description="Manage client testimonials. New records stay unpublished until reviewed."
      rows={rows}
      newTo="/admin/testimonials/new"
      editTo={(id) => `/admin/testimonials/${id}/edit`}
      viewTo={(id) => `/admin/testimonials/${id}`}
      searchText={(row) => `${row.clientName} ${row.company} ${row.review}`}
      columns={(row) => (
        <>
          <td className="px-4 py-3">
            <p className="font-medium">{row.clientName}</p>
            <p className="text-xs text-muted-foreground">
              {row.clientRole} · {row.company}
            </p>
          </td>
          <td className="px-4 py-3">{row.rating ?? "—"}</td>
          <td className="px-4 py-3">
            <RecordStatusBadge
              label={row.published ? "Published" : "Draft"}
              tone={row.published ? "good" : "warn"}
            />
          </td>
        </>
      )}
      remove={(id) => testimonialsRepo.delete(id)}
    />
  );
}

export function TeamListAdmin() {
  const rows = useTeamMembers();
  return (
    <SimpleList
      title="Team"
      description="Manage public team profiles used on the About page."
      rows={rows}
      newTo="/admin/team/new"
      editTo={(id) => `/admin/team/${id}/edit`}
      viewTo={(id) => `/admin/team/${id}`}
      searchText={(row) => `${row.name} ${row.role} ${row.department}`}
      columns={(row) => (
        <>
          <td className="px-4 py-3">
            <p className="font-medium">{row.name}</p>
            <p className="text-xs text-muted-foreground">{row.role}</p>
          </td>
          <td className="px-4 py-3">{row.department || "—"}</td>
          <td className="px-4 py-3">
            <RecordStatusBadge
              label={row.active ? "Active" : "Inactive"}
              tone={row.active ? "good" : "neutral"}
            />
          </td>
        </>
      )}
      remove={(id) => teamRepo.delete(id)}
    />
  );
}

function SimpleList<T extends { id: string }>({
  title,
  description,
  rows,
  newTo,
  editTo,
  viewTo,
  searchText,
  columns,
  remove,
}: {
  title: string;
  description: string;
  rows: T[];
  newTo: string;
  editTo: (id: string) => string;
  viewTo: (id: string) => string;
  searchText: (row: T) => string;
  columns: (row: T) => React.ReactNode;
  remove: (id: string) => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(
    () => rows.filter((row) => searchText(row).toLowerCase().includes(q.toLowerCase())),
    [rows, q, searchText],
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button asChild size="sm">
            <Link to={newTo as never}>
              <Plus className="mr-1.5 h-4 w-4" /> New
            </Link>
          </Button>
        }
      />
      <Card className="overflow-hidden">
        <div className="relative border-b border-border p-3">
          <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            className="pl-8"
            placeholder="Search..."
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Meta</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((row) => (
                <tr key={row.id}>
                  {columns(row)}
                  <td className="px-4 py-3 text-right">
                    <Button asChild size="icon" variant="ghost">
                      <Link to={editTo(row.id) as never} aria-label="Edit">
                        <Edit className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button asChild size="icon" variant="ghost">
                      <Link to={viewTo(row.id) as never} aria-label="View">
                        View
                      </Link>
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        void remove(row.id).then(
                          () => toast.success("Deleted"),
                          (error) =>
                            toast.error(error instanceof Error ? error.message : "Delete failed"),
                        )
                      }
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function TestimonialFormAdmin({ testimonialId }: { testimonialId?: string }) {
  const { record, loading } = useTestimonialRecord(testimonialId ?? "");
  if (testimonialId && loading)
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">Loading testimonial...</Card>
    );
  return <TestimonialForm record={record ?? undefined} />;
}

function TestimonialForm({ record }: { record?: TestimonialRecord }) {
  const [dirty, setDirty] = useState(false);
  const [data, setData] = useState({
    clientName: record?.clientName ?? "",
    clientRole: record?.clientRole ?? "",
    company: record?.company ?? "",
    country: record?.country ?? "",
    avatar: record?.avatar,
    review: record?.review ?? "",
    rating: record?.rating ?? 5,
    featured: record?.featured ?? false,
    published: record?.published ?? false,
    displayOrder: record?.displayOrder ?? 0,
  });
  const patch = <K extends keyof typeof data>(key: K, value: (typeof data)[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const save = async () => {
    try {
      if (record) await testimonialsRepo.update(record.id, data);
      else await testimonialsRepo.create(data);
      setDirty(false);
      toast.success("Testimonial saved");
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Save failed.");
    }
  };
  return (
    <EntityFormShell
      title={record ? `Edit ${record.clientName}` : "New testimonial"}
      dirty={dirty}
      onSave={save}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="Client name"
          value={data.clientName}
          onChange={(value) => patch("clientName", value)}
        />
        <Field
          label="Client role"
          value={data.clientRole}
          onChange={(value) => patch("clientRole", value)}
        />
        <Field label="Company" value={data.company} onChange={(value) => patch("company", value)} />
        <Field label="Country" value={data.country} onChange={(value) => patch("country", value)} />
        <Field
          label="Rating"
          type="number"
          value={String(data.rating)}
          onChange={(value) => patch("rating", Number(value))}
        />
        <Field
          label="Display order"
          type="number"
          value={String(data.displayOrder)}
          onChange={(value) => patch("displayOrder", Number(value))}
        />
      </div>
      <MediaPicker
        label="Avatar"
        category="testimonial"
        value={data.avatar}
        onChange={(value) => patch("avatar", value)}
      />
      <TextArea label="Review" value={data.review} onChange={(value) => patch("review", value)} />
      <div className="flex flex-wrap gap-4">
        <Toggle
          label="Featured"
          checked={data.featured}
          onChange={(value) => patch("featured", value)}
        />
        <Toggle
          label="Published"
          checked={data.published}
          onChange={(value) => patch("published", value)}
        />
      </div>
    </EntityFormShell>
  );
}

export function TeamFormAdmin({ memberId }: { memberId?: string }) {
  const { record, loading } = useTeamMemberRecord(memberId ?? "");
  if (memberId && loading)
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">Loading team member...</Card>
    );
  return <TeamForm record={record ?? undefined} />;
}

function TeamForm({ record }: { record?: TeamMemberRecord }) {
  const [dirty, setDirty] = useState(false);
  const [data, setData] = useState({
    name: record?.name ?? "",
    slug: record?.slug ?? "",
    role: record?.role ?? "",
    department: record?.department ?? "",
    photo: record?.photo,
    shortBio: record?.shortBio ?? "",
    fullBio: record?.fullBio ?? "",
    skills: (record?.skills ?? []).join(", "),
    active: record?.active ?? false,
    featured: record?.featured ?? false,
    displayOrder: record?.displayOrder ?? 0,
  });
  const patch = <K extends keyof typeof data>(key: K, value: (typeof data)[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const save = async () => {
    const payload = { ...data, slug: data.slug || slugify(data.name), skills: split(data.skills) };
    try {
      if (record) await teamRepo.update(record.id, payload);
      else await teamRepo.create(payload);
      setDirty(false);
      toast.success("Team member saved");
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Save failed.");
    }
  };
  return (
    <EntityFormShell
      title={record ? `Edit ${record.name}` : "New team member"}
      dirty={dirty}
      onSave={save}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Name" value={data.name} onChange={(value) => patch("name", value)} />
        <Field label="Slug" value={data.slug} onChange={(value) => patch("slug", slugify(value))} />
        <Field label="Role" value={data.role} onChange={(value) => patch("role", value)} />
        <Field
          label="Department"
          value={data.department}
          onChange={(value) => patch("department", value)}
        />
        <Field label="Skills" value={data.skills} onChange={(value) => patch("skills", value)} />
        <Field
          label="Display order"
          type="number"
          value={String(data.displayOrder)}
          onChange={(value) => patch("displayOrder", Number(value))}
        />
      </div>
      <MediaPicker
        label="Photo"
        category="team"
        value={data.photo}
        onChange={(value) => patch("photo", value)}
      />
      <TextArea
        label="Short bio"
        value={data.shortBio}
        onChange={(value) => patch("shortBio", value)}
      />
      <TextArea
        label="Full bio"
        value={data.fullBio}
        onChange={(value) => patch("fullBio", value)}
      />
      <div className="flex flex-wrap gap-4">
        <Toggle label="Active" checked={data.active} onChange={(value) => patch("active", value)} />
        <Toggle
          label="Featured"
          checked={data.featured}
          onChange={(value) => patch("featured", value)}
        />
      </div>
    </EntityFormShell>
  );
}

export function TestimonialDetailAdmin({ testimonialId }: { testimonialId: string }) {
  const { record } = useTestimonialRecord(testimonialId);
  return (
    <DetailCard
      title={record?.clientName ?? "Testimonial"}
      body={record?.review ?? "Loading..."}
      editTo={`/admin/testimonials/${testimonialId}/edit`}
    />
  );
}

export function TeamDetailAdmin({ memberId }: { memberId: string }) {
  const { record } = useTeamMemberRecord(memberId);
  return (
    <DetailCard
      title={record?.name ?? "Team member"}
      body={record?.shortBio ?? "Loading..."}
      editTo={`/admin/team/${memberId}/edit`}
    />
  );
}

function DetailCard({ title, body, editTo }: { title: string; body: string; editTo: string }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        actions={
          <Button asChild size="sm">
            <Link to={editTo as never}>Edit</Link>
          </Button>
        }
      />
      <Card className="p-6">
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">{body}</p>
      </Card>
    </div>
  );
}

function EntityFormShell({
  title,
  dirty,
  onSave,
  children,
}: {
  title: string;
  dirty: boolean;
  onSave: () => Promise<void>;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt dirty={dirty} />
      <PageHeader
        title={title}
        actions={
          <Button size="sm" onClick={() => void onSave()}>
            Save
          </Button>
        }
      />
      <Card className="space-y-4 p-5">{children}</Card>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  const id = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `textarea-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={5} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <Switch checked={checked} onCheckedChange={onChange} /> {label}
    </label>
  );
}

function split(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
