import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { AdminApiError, projectsRepo } from "@/features/admin/repositories";
import { PROJECT_STATUSES, type ProjectRecord, type ProjectStatus } from "@/features/admin/types";
import { UnsavedChangesPrompt } from "@/hooks/use-unsaved-warning";

const optionalUrl = z
  .string()
  .trim()
  .refine((v) => !v || /^https?:\/\/.+/i.test(v), "Must start with http:// or https://");

const schema = z
  .object({
    title: z.string().trim().min(2, "Title required").max(150),
    slug: z
      .string()
      .trim()
      .min(2)
      .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, hyphens only"),
    clientName: z.string().trim().min(1, "Client name required"),
    clientCompany: z.string().trim(),
    clientCountry: z.string().trim(),
    industry: z.string().trim(),
    services: z.string(),
    technologies: z.string(),
    summary: z.string().trim().max(280),
    description: z.string().trim(),
    challenge: z.string().trim(),
    solution: z.string().trim(),
    features: z.string(),
    startDate: z.string().min(1, "Start date required"),
    expectedDeliveryDate: z.string().min(1, "Expected delivery required"),
    actualDeliveryDate: z.string(),
    status: z.enum([
      "new",
      "planning",
      "design",
      "development",
      "testing",
      "review",
      "delivered",
      "maintenance",
      "on_hold",
      "cancelled",
    ]),
    progress: z.coerce.number().min(0).max(100),
    liveUrl: optionalUrl,
    appUrl: optionalUrl,
    githubUrl: optionalUrl,
    internalNotes: z.string().trim(),
    clientNotes: z.string().trim(),
    seoTitle: z.string().trim().max(70),
    seoDescription: z.string().trim().max(160),
    featured: z.boolean(),
    published: z.boolean(),
  })
  .refine((v) => v.expectedDeliveryDate >= v.startDate, {
    path: ["expectedDeliveryDate"],
    message: "Cannot be earlier than start date",
  })
  .refine((v) => !v.actualDeliveryDate || v.actualDeliveryDate >= v.startDate, {
    path: ["actualDeliveryDate"],
    message: "Cannot be earlier than start date",
  });

type FormValues = z.infer<typeof schema>;

function splitList(v: string): string[] {
  return v
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ProjectForm({ record }: { record?: ProjectRecord }) {
  const navigate = useNavigate();
  const isEdit = !!record;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: record?.title ?? "",
      slug: record?.slug ?? "",
      clientName: record?.clientName ?? "",
      clientCompany: record?.clientCompany ?? "",
      clientCountry: record?.clientCountry ?? "",
      industry: record?.industry ?? "",
      services: (record?.services ?? []).join(", "),
      technologies: (record?.technologies ?? []).join(", "),
      summary: record?.summary ?? "",
      description: record?.description ?? "",
      challenge: record?.challenge ?? "",
      solution: record?.solution ?? "",
      features: (record?.features ?? []).join("\n"),
      startDate: record?.startDate ?? new Date().toISOString().slice(0, 10),
      expectedDeliveryDate:
        record?.expectedDeliveryDate ??
        new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      actualDeliveryDate: record?.actualDeliveryDate ?? "",
      status: record?.status ?? "new",
      progress: record?.progress ?? 0,
      liveUrl: record?.liveUrl ?? "",
      appUrl: record?.appUrl ?? "",
      githubUrl: record?.githubUrl ?? "",
      internalNotes: record?.internalNotes ?? "",
      clientNotes: record?.clientNotes ?? "",
      seoTitle: record?.seoTitle ?? "",
      seoDescription: record?.seoDescription ?? "",
      featured: record?.featured ?? false,
      published: record?.published ?? false,
    },
  });

  const onSubmit = handleSubmit(async (data) => {
    const payload = {
      title: data.title,
      slug: data.slug,
      clientName: data.clientName,
      clientCompany: data.clientCompany,
      clientCountry: data.clientCountry,
      industry: data.industry,
      services: splitList(data.services),
      technologies: splitList(data.technologies),
      summary: data.summary,
      description: data.description,
      challenge: data.challenge,
      solution: data.solution,
      features: splitList(data.features),
      startDate: data.startDate,
      expectedDeliveryDate: data.expectedDeliveryDate,
      actualDeliveryDate: data.actualDeliveryDate || undefined,
      status: data.status,
      progress: data.progress,
      liveUrl: data.liveUrl || undefined,
      appUrl: data.appUrl || undefined,
      githubUrl: data.githubUrl || undefined,
      internalNotes: data.internalNotes,
      clientNotes: data.clientNotes,
      seoTitle: data.seoTitle,
      seoDescription: data.seoDescription,
      featured: data.featured,
      published: data.published,
    };

    try {
      if (isEdit && record) {
        await projectsRepo.update(record.id, payload);
        reset(data);
        toast.success("Project saved");
        navigate({ to: "/admin/projects", ignoreBlocker: true });
      } else {
        const created = await projectsRepo.create(payload);
        reset(data);
        toast.success("Project created");
        navigate({
          to: "/admin/projects/$projectId/edit",
          params: { projectId: created.id },
          replace: true,
          ignoreBlocker: true,
        });
      }
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Unable to save project.");
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <UnsavedChangesPrompt dirty={isDirty} />
      <Card className="space-y-4 p-5">
        <h2 className="text-sm font-semibold">Overview</h2>
        <FormRow>
          <Field id="title" label="Title *" reg={register("title")} err={errors.title?.message} />
          <Field
            id="slug"
            label="Slug *"
            reg={register("slug")}
            err={errors.slug?.message}
            placeholder="my-project"
          />
        </FormRow>
        <FormRow>
          <Field
            id="clientName"
            label="Client name *"
            reg={register("clientName")}
            err={errors.clientName?.message}
          />
          <Field id="clientCompany" label="Client company" reg={register("clientCompany")} />
        </FormRow>
        <FormRow>
          <Field id="clientCountry" label="Client country" reg={register("clientCountry")} />
          <Field id="industry" label="Industry" reg={register("industry")} />
        </FormRow>
        <FormRow>
          <TextArea
            id="services"
            label="Services (comma separated)"
            reg={register("services")}
            rows={2}
          />
          <TextArea
            id="technologies"
            label="Technologies (comma separated)"
            reg={register("technologies")}
            rows={2}
          />
        </FormRow>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-sm font-semibold">Content</h2>
        <div className="space-y-1.5">
          <Label htmlFor="summary">Short summary</Label>
          <Textarea id="summary" rows={2} {...register("summary")} />
        </div>
        <FormRow>
          <TextArea
            id="challenge"
            label="Business challenge"
            reg={register("challenge")}
            rows={4}
          />
          <TextArea id="solution" label="Growavro solution" reg={register("solution")} rows={4} />
        </FormRow>
        <TextArea
          id="features"
          label="Features (one per line)"
          reg={register("features")}
          rows={4}
        />
        <TextArea
          id="description"
          label="Full description"
          reg={register("description")}
          rows={4}
        />
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-sm font-semibold">Timeline & status</h2>
        <FormRow>
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <Select
              value={watch("status")}
              onValueChange={(v: ProjectStatus) => setValue("status", v, { shouldDirty: true })}
            >
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="progress">Progress % ({watch("progress")}%)</Label>
            <Input
              id="progress"
              type="number"
              min={0}
              max={100}
              step={1}
              aria-invalid={!!errors.progress}
              {...register("progress")}
            />
            <input
              aria-label="Progress slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Number(watch("progress") ?? 0)}
              onChange={(e) =>
                setValue("progress", Number(e.target.value), {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              className="w-full"
            />
            {errors.progress && (
              <p className="text-xs text-destructive">{errors.progress.message}</p>
            )}
          </div>
        </FormRow>
        <FormRow>
          <Field
            id="startDate"
            label="Start date *"
            type="date"
            reg={register("startDate")}
            err={errors.startDate?.message}
          />
          <Field
            id="expectedDeliveryDate"
            label="Expected delivery *"
            type="date"
            reg={register("expectedDeliveryDate")}
            err={errors.expectedDeliveryDate?.message}
          />
        </FormRow>
        <Field
          id="actualDeliveryDate"
          label="Actual delivery date"
          type="date"
          reg={register("actualDeliveryDate")}
          err={errors.actualDeliveryDate?.message}
        />
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-sm font-semibold">Links & notes</h2>
        <FormRow>
          <Field
            id="liveUrl"
            label="Live website URL"
            reg={register("liveUrl")}
            err={errors.liveUrl?.message}
            placeholder="https://…"
          />
          <Field
            id="appUrl"
            label="App URL"
            reg={register("appUrl")}
            err={errors.appUrl?.message}
            placeholder="https://…"
          />
        </FormRow>
        <Field
          id="githubUrl"
          label="GitHub URL"
          reg={register("githubUrl")}
          err={errors.githubUrl?.message}
          placeholder="https://github.com/…"
        />
        <FormRow>
          <TextArea
            id="internalNotes"
            label="Internal notes (not client-visible)"
            reg={register("internalNotes")}
            rows={3}
          />
          <TextArea
            id="clientNotes"
            label="Client-visible notes"
            reg={register("clientNotes")}
            rows={3}
          />
        </FormRow>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-sm font-semibold">SEO</h2>
        <FormRow>
          <div className="space-y-1.5">
            <Label htmlFor="seoTitle">SEO title</Label>
            <Input id="seoTitle" aria-invalid={!!errors.seoTitle} {...register("seoTitle")} />
            <p className="text-xs text-muted-foreground">{(watch("seoTitle") ?? "").length}/70</p>
            {errors.seoTitle && (
              <p className="text-xs text-destructive">{errors.seoTitle.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="seoDescription">SEO description</Label>
            <Input
              id="seoDescription"
              aria-invalid={!!errors.seoDescription}
              {...register("seoDescription")}
            />
            <p className="text-xs text-muted-foreground">
              {(watch("seoDescription") ?? "").length}/160
            </p>
            {errors.seoDescription && (
              <p className="text-xs text-destructive">{errors.seoDescription.message}</p>
            )}
          </div>
        </FormRow>
      </Card>

      <Card className="flex flex-wrap items-center gap-6 p-5">
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={!!watch("featured")}
            onCheckedChange={(v) => setValue("featured", v, { shouldDirty: true })}
          />
          Featured case study
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={!!watch("published")}
            onCheckedChange={(v) => setValue("published", v, { shouldDirty: true })}
          />
          Published
        </label>
      </Card>

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background/95 py-3 backdrop-blur">
        <Button type="button" variant="outline" onClick={() => navigate({ to: "/admin/projects" })}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          {isEdit ? "Save changes" : "Create project"}
        </Button>
      </div>
    </form>
  );
}

function FormRow({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
}

interface FieldProps {
  id: string;
  label: string;
  reg: ReturnType<ReturnType<typeof useForm<FormValues>>["register"]>;
  err?: string;
  placeholder?: string;
  type?: string;
}
function Field({ id, label, reg, err, placeholder, type = "text" }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} placeholder={placeholder} aria-invalid={!!err} {...reg} />
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}

function TextArea({
  id,
  label,
  reg,
  rows = 3,
}: {
  id: string;
  label: string;
  reg: ReturnType<ReturnType<typeof useForm<FormValues>>["register"]>;
  rows?: number;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={rows} {...reg} />
    </div>
  );
}
