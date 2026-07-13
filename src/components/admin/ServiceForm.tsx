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
import { toast } from "sonner";
import { AdminApiError, servicesRepo } from "@/features/admin/repositories";
import type { ServiceRecord } from "@/features/admin/types";
import { UnsavedChangesPrompt } from "@/hooks/use-unsaved-warning";

const schema = z.object({
  title: z.string().trim().min(2, "Title is required").max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, hyphens only")
    .max(120),
  category: z.string().trim().min(1, "Category is required"),
  shortDescription: z.string().trim().min(10, "Add a short description").max(300),
  fullDescription: z.string().trim().max(2000),
  deliverables: z.string(),
  benefits: z.string(),
  technologies: z.string(),
  industries: z.string(),
  seoTitle: z.string().trim().max(70, "Keep under 70 characters"),
  seoDescription: z.string().trim().max(160, "Keep under 160 characters"),
  featured: z.boolean(),
  published: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

function splitList(v: string): string[] {
  return v
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ServiceForm({ record }: { record?: ServiceRecord }) {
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
      category: record?.category ?? "Development",
      shortDescription: record?.shortDescription ?? "",
      fullDescription: record?.fullDescription ?? "",
      deliverables: (record?.deliverables ?? []).join("\n"),
      benefits: (record?.benefits ?? []).join("\n"),
      technologies: (record?.technologies ?? []).join(", "),
      industries: (record?.industries ?? []).join(", "),
      seoTitle: record?.seoTitle ?? "",
      seoDescription: record?.seoDescription ?? "",
      featured: record?.featured ?? false,
      published: record?.published ?? false,
    },
  });

  const onSubmit = handleSubmit(async (data) => {
    const deliverables = splitList(data.deliverables);
    const benefits = splitList(data.benefits);
    if (!deliverables.length) return toast.error("Add at least one deliverable.");
    if (!benefits.length) return toast.error("Add at least one benefit.");

    const payload = {
      title: data.title,
      slug: data.slug,
      category: data.category,
      shortDescription: data.shortDescription,
      fullDescription: data.fullDescription,
      deliverables,
      benefits,
      technologies: splitList(data.technologies),
      industries: splitList(data.industries),
      seoTitle: data.seoTitle,
      seoDescription: data.seoDescription,
      featured: data.featured,
      published: data.published,
    };

    try {
      if (isEdit && record) {
        await servicesRepo.update(record.id, payload);
        reset(data);
        toast.success("Service saved");
        navigate({ to: "/admin/services", ignoreBlocker: true });
      } else {
        const created = await servicesRepo.create(payload);
        reset(data);
        toast.success("Service created");
        navigate({
          to: "/admin/services/$serviceId/edit",
          params: { serviceId: created.id },
          replace: true,
          ignoreBlocker: true,
        });
      }
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Unable to save service.");
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <UnsavedChangesPrompt dirty={isDirty} />
      <Card className="space-y-4 p-5">
        <FormRow>
          <div className="space-y-1.5">
            <Label htmlFor="title">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input id="title" {...register("title")} aria-invalid={!!errors.title} />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slug">
              Slug <span className="text-destructive">*</span>
            </Label>
            <Input
              id="slug"
              {...register("slug")}
              placeholder="my-service"
              aria-invalid={!!errors.slug}
            />
            {errors.slug && <p className="text-xs text-destructive">{errors.slug.message}</p>}
          </div>
        </FormRow>
        <div className="space-y-1.5">
          <Label htmlFor="category">Category</Label>
          <Input id="category" {...register("category")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="shortDescription">
            Short description <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="shortDescription"
            rows={2}
            {...register("shortDescription")}
            aria-invalid={!!errors.shortDescription}
          />
          {errors.shortDescription && (
            <p className="text-xs text-destructive">{errors.shortDescription.message}</p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fullDescription">Full description</Label>
          <Textarea id="fullDescription" rows={5} {...register("fullDescription")} />
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-sm font-semibold">Details</h2>
        <FormRow>
          <div className="space-y-1.5">
            <Label htmlFor="deliverables">Deliverables (one per line) *</Label>
            <Textarea id="deliverables" rows={5} {...register("deliverables")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="benefits">Benefits (one per line) *</Label>
            <Textarea id="benefits" rows={5} {...register("benefits")} />
          </div>
        </FormRow>
        <FormRow>
          <div className="space-y-1.5">
            <Label htmlFor="technologies">Technologies (comma separated)</Label>
            <Textarea id="technologies" rows={2} {...register("technologies")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="industries">Industries (comma separated)</Label>
            <Textarea id="industries" rows={2} {...register("industries")} />
          </div>
        </FormRow>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-sm font-semibold">SEO</h2>
        <FormRow>
          <div className="space-y-1.5">
            <Label htmlFor="seoTitle">SEO title</Label>
            <Input id="seoTitle" {...register("seoTitle")} aria-invalid={!!errors.seoTitle} />
            <p className="text-xs text-muted-foreground">{(watch("seoTitle") ?? "").length}/70</p>
            {errors.seoTitle && (
              <p className="text-xs text-destructive">{errors.seoTitle.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="seoDescription">SEO description</Label>
            <Input
              id="seoDescription"
              {...register("seoDescription")}
              aria-invalid={!!errors.seoDescription}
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
          Featured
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
        <Button type="button" variant="outline" onClick={() => navigate({ to: "/admin/services" })}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          {isEdit ? "Save changes" : "Create service"}
        </Button>
      </div>
    </form>
  );
}

function FormRow({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
}
