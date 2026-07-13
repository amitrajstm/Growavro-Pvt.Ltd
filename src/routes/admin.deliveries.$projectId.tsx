import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
  Eye,
  FileText,
  Upload,
} from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { UnsavedChangesPrompt } from "@/hooks/use-unsaved-warning";
import {
  AdminApiError,
  deliveriesRepo,
  projectsRepo,
  useDeliveryRecord,
  useProjectRecord,
} from "@/features/admin/repositories";
import {
  DEFAULT_MILESTONES,
  MILESTONE_STATUS_LABEL,
  type DeliveryFile,
  type Milestone,
  type MilestoneStatus,
} from "@/features/admin/types";

export const Route = createFileRoute("/admin/deliveries/$projectId")({
  head: () => ({
    meta: [{ title: "Delivery — Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: DeliveryDetailPage,
});

const STATUS_ICON: Record<MilestoneStatus, React.ComponentType<{ className?: string }>> = {
  not_started: Circle,
  in_progress: Clock,
  blocked: AlertTriangle,
  in_review: Eye,
  completed: CheckCircle2,
};

const ALLOWED_FILE_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "txt",
  "md",
  "csv",
  "zip",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "fig",
]);

function DeliveryDetailPage() {
  const { projectId } = Route.useParams();
  const {
    record: project,
    loading: projectLoading,
    error: projectError,
  } = useProjectRecord(projectId);
  const {
    record: delivery,
    loading: deliveryLoading,
    error: deliveryError,
  } = useDeliveryRecord(projectId);

  const [msTitle, setMsTitle] = useState("");
  const [confirmDelMs, setConfirmDelMs] = useState<string | null>(null);
  const [confirmTemplate, setConfirmTemplate] = useState(false);
  const [dirtyFields, setDirtyFields] = useState<Set<string>>(new Set());
  const [newFile, setNewFile] = useState<{
    name: string;
    category: DeliveryFile["category"];
    sizeKB: number;
  }>({
    name: "",
    category: "docs",
    sizeKB: 0,
  });

  const overall = useMemo(() => {
    if (!delivery?.milestones.length) return 0;
    return Math.round(
      delivery.milestones.reduce((s, m) => s + m.progress, 0) / delivery.milestones.length,
    );
  }, [delivery?.milestones]);

  const setFieldDirty = useCallback((field: string, dirty: boolean) => {
    setDirtyFields((prev) => {
      const next = new Set(prev);
      if (dirty) next.add(field);
      else next.delete(field);
      return next;
    });
  }, []);

  const hasDraftFile = !!newFile.name.trim() || newFile.sizeKB > 0;
  const hasUnsavedDrafts = dirtyFields.size > 0 || !!msTitle.trim() || hasDraftFile;

  const showMutationError = useCallback((error: unknown) => {
    toast.error(error instanceof AdminApiError ? error.message : "Unable to update delivery.");
  }, []);

  const runMutation = useCallback(
    async (mutation: () => Promise<unknown>, success?: string) => {
      try {
        await mutation();
        if (success) toast.success(success);
      } catch (error) {
        showMutationError(error);
      }
    },
    [showMutationError],
  );

  if (projectLoading || deliveryLoading) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-sm text-muted-foreground">Loading delivery...</p>
      </div>
    );
  }

  if (!project || !delivery) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-sm text-muted-foreground">
          {projectError ?? deliveryError ?? "Delivery not found."}
        </p>
        <Button asChild size="sm" className="mt-3">
          <Link to="/admin/deliveries">Back</Link>
        </Button>
      </div>
    );
  }

  const addMilestone = () => {
    if (!msTitle.trim()) return;
    const m: Milestone = {
      id: `ms_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: msTitle.trim(),
      description: "",
      status: "not_started",
      progress: 0,
      clientVisible: true,
    };
    void runMutation(async () => {
      await deliveriesRepo.upsertMilestone(projectId, m);
      setMsTitle("");
    }, "Milestone added");
  };

  const applyTemplate = () => {
    const milestones: Milestone[] = DEFAULT_MILESTONES.map((m, i) => ({
      ...m,
      id: `ms_${Date.now().toString(36)}_${i}`,
    }));
    void runMutation(async () => {
      await deliveriesRepo.update(projectId, { milestones, overallProgress: 0 });
      setConfirmTemplate(false);
    }, "Default milestones added");
  };

  const seedTemplate = () => {
    if (delivery.milestones.length) {
      setConfirmTemplate(true);
      return;
    }
    applyTemplate();
  };

  const updateMs = (m: Milestone, patch: Partial<Milestone>) => {
    const next: Milestone = { ...m, ...patch };
    if (patch.status === "completed" && !next.completedAt) {
      next.completedAt = new Date().toISOString();
      next.progress = 100;
    }
    if (patch.status && patch.status !== "completed") next.completedAt = undefined;
    void runMutation(() => deliveriesRepo.upsertMilestone(projectId, next));
  };

  const removeMs = () => {
    if (!confirmDelMs) return;
    void runMutation(async () => {
      await deliveriesRepo.removeMilestone(projectId, confirmDelMs);
      setConfirmDelMs(null);
    }, "Milestone removed");
  };

  const addFile = () => {
    if (!newFile.name.trim()) return;
    if (newFile.sizeKB > 25000) return toast.error("Max 25MB (simulation)");
    const extension = newFile.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_FILE_EXTENSIONS.has(extension)) {
      return toast.error("File type is not allowed for mock delivery metadata.");
    }
    const file: DeliveryFile = {
      id: `f_${Date.now().toString(36)}`,
      name: newFile.name.trim(),
      type: newFile.name.split(".").pop() ?? "file",
      sizeKB: newFile.sizeKB || 100,
      addedAt: new Date().toISOString(),
      category: newFile.category,
    };
    void runMutation(async () => {
      await deliveriesRepo.update(projectId, { files: [...delivery.files, file] });
      setNewFile({ name: "", category: "docs", sizeKB: 0 });
    }, "File added (mock)");
  };

  const removeFile = (id: string) => {
    void runMutation(() =>
      deliveriesRepo.update(projectId, { files: delivery.files.filter((f) => f.id !== id) }),
    );
  };

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt dirty={hasUnsavedDrafts} />
      <PageHeader
        title={`Delivery: ${project.title}`}
        description={`Client: ${project.clientName}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/projects/$projectId" params={{ projectId }}>
              Project
            </Link>
          </Button>
        }
      />

      <Card className="grid gap-4 p-5 md:grid-cols-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Overall</p>
          <p className="mt-1 text-2xl font-semibold">{overall}%</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${overall}%` }} />
          </div>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Milestones</p>
          <p className="mt-1 text-2xl font-semibold">{delivery.milestones.length}</p>
          <p className="text-xs text-muted-foreground">
            {delivery.milestones.filter((m) => m.status === "completed").length} completed
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Ready for review</p>
          <div className="mt-2 flex items-center gap-2">
            <Switch
              checked={delivery.readyForReview}
              onCheckedChange={(v) => {
                void runMutation(
                  () => deliveriesRepo.update(projectId, { readyForReview: v }),
                  v ? "Marked ready" : "Reopened",
                );
              }}
            />
            <span className="text-sm">{delivery.readyForReview ? "Yes" : "No"}</span>
          </div>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Delivered</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {delivery.deliveredAt ? (
              <>
                <span className="text-xs text-muted-foreground">
                  {new Date(delivery.deliveredAt).toLocaleDateString()}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void runMutation(
                      () => deliveriesRepo.update(projectId, { deliveredAt: undefined }),
                      "Reopened",
                    );
                  }}
                >
                  Reopen
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                onClick={() => {
                  void runMutation(async () => {
                    const now = new Date();
                    await deliveriesRepo.update(projectId, {
                      deliveredAt: now.toISOString(),
                      readyForReview: false,
                    });
                    await projectsRepo.update(projectId, {
                      status: "delivered",
                      actualDeliveryDate: now.toISOString().slice(0, 10),
                    });
                  }, "Marked delivered");
                }}
              >
                Mark delivered
              </Button>
            )}
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Milestones</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={seedTemplate}>
              Use default template
            </Button>
          </div>
        </div>

        {delivery.milestones.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No milestones yet. Add one below or seed the default template.
          </p>
        ) : (
          <ul className="space-y-3">
            {delivery.milestones.map((m) => {
              const Icon = STATUS_ICON[m.status];
              return (
                <li key={m.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Input
                          value={m.title}
                          onChange={(e) => updateMs(m, { title: e.target.value })}
                          className="h-8 max-w-md text-sm font-medium"
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setConfirmDelMs(m.id)}
                          aria-label="Remove"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <Textarea
                        value={m.description}
                        onChange={(e) => updateMs(m, { description: e.target.value })}
                        rows={2}
                        placeholder="Description"
                        className="text-xs"
                      />
                      <div className="grid gap-3 md:grid-cols-4">
                        <div>
                          <Label className="text-xs">Status</Label>
                          <Select
                            value={m.status}
                            onValueChange={(v: MilestoneStatus) =>
                              updateMs(m, {
                                status: v,
                                progress: v === "completed" ? 100 : m.progress,
                              })
                            }
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(Object.keys(MILESTONE_STATUS_LABEL) as MilestoneStatus[]).map(
                                (s) => (
                                  <SelectItem key={s} value={s}>
                                    {MILESTONE_STATUS_LABEL[s]}
                                  </SelectItem>
                                ),
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs">Progress ({m.progress}%)</Label>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={m.progress}
                            onChange={(e) => updateMs(m, { progress: Number(e.target.value) })}
                            className="mt-2 w-full"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Due date</Label>
                          <Input
                            type="date"
                            className="h-8"
                            value={m.dueDate ?? ""}
                            onChange={(e) => updateMs(m, { dueDate: e.target.value || undefined })}
                          />
                        </div>
                        <div className="flex items-end gap-2">
                          <label className="flex items-center gap-2 text-xs">
                            <Switch
                              checked={m.clientVisible}
                              onCheckedChange={(v) => updateMs(m, { clientVisible: v })}
                            />
                            Client-visible
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1">
            <Label htmlFor="ms-new" className="text-xs">
              New milestone title
            </Label>
            <Input
              id="ms-new"
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="e.g. Beta release"
            />
          </div>
          <Button onClick={addMilestone}>
            <Plus className="mr-1 h-4 w-4" /> Add
          </Button>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-sm font-semibold">Handover details</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <UpdField
            fieldId="liveWebsiteUrl"
            label="Live website URL"
            value={delivery.liveWebsiteUrl ?? ""}
            onDirtyChange={setFieldDirty}
            onSave={(v) =>
              runMutation(() =>
                deliveriesRepo.update(projectId, { liveWebsiteUrl: v || undefined }),
              )
            }
          />
          <UpdField
            fieldId="appDownloadUrl"
            label="App download URL"
            value={delivery.appDownloadUrl ?? ""}
            onDirtyChange={setFieldDirty}
            onSave={(v) =>
              runMutation(() =>
                deliveriesRepo.update(projectId, { appDownloadUrl: v || undefined }),
              )
            }
          />
        </div>
        <UpdTextarea
          fieldId="deploymentDetails"
          label="Deployment details"
          value={delivery.deploymentDetails ?? ""}
          onDirtyChange={setFieldDirty}
          onSave={(v) =>
            runMutation(() =>
              deliveriesRepo.update(projectId, { deploymentDetails: v || undefined }),
            )
          }
        />
        <UpdTextarea
          fieldId="hostingDetails"
          label="Hosting details"
          value={delivery.hostingDetails ?? ""}
          onDirtyChange={setFieldDirty}
          onSave={(v) =>
            runMutation(() => deliveriesRepo.update(projectId, { hostingDetails: v || undefined }))
          }
        />
        <UpdTextarea
          fieldId="clientInstructions"
          label="Client-visible instructions"
          value={delivery.clientInstructions ?? ""}
          onDirtyChange={setFieldDirty}
          onSave={(v) =>
            runMutation(() =>
              deliveriesRepo.update(projectId, { clientInstructions: v || undefined }),
            )
          }
        />
        <UpdTextarea
          fieldId="internalNotes"
          label="Internal notes (private)"
          value={delivery.internalNotes ?? ""}
          onDirtyChange={setFieldDirty}
          onSave={(v) =>
            runMutation(() => deliveriesRepo.update(projectId, { internalNotes: v || undefined }))
          }
        />
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Files (metadata only)</h2>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Frontend simulation — no upload
          </span>
        </div>

        {delivery.files.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
            No files yet.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {delivery.files.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 p-3">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{f.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {f.category} • {(f.sizeKB / 1024).toFixed(1)} MB •{" "}
                      {new Date(f.addedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => removeFile(f.id)}
                  aria-label="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-2 md:grid-cols-[1fr_180px_120px_auto]">
          <Input
            placeholder="filename.pdf"
            value={newFile.name}
            onChange={(e) => setNewFile((f) => ({ ...f, name: e.target.value }))}
          />
          <Select
            value={newFile.category}
            onValueChange={(v: DeliveryFile["category"]) =>
              setNewFile((f) => ({ ...f, category: v }))
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="source">Source code</SelectItem>
              <SelectItem value="docs">Documentation</SelectItem>
              <SelectItem value="design">Design files</SelectItem>
              <SelectItem value="credentials">Credentials</SelectItem>
              <SelectItem value="report">Project report</SelectItem>
              <SelectItem value="invoice">Invoice</SelectItem>
              <SelectItem value="deployment">Deployment guide</SelectItem>
            </SelectContent>
          </Select>
          <Input
            type="number"
            placeholder="Size KB"
            value={newFile.sizeKB || ""}
            onChange={(e) => setNewFile((f) => ({ ...f, sizeKB: Number(e.target.value) }))}
          />
          <Button onClick={addFile}>
            <Upload className="mr-1 h-4 w-4" /> Add
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={!!confirmDelMs}
        onOpenChange={(v) => !v && setConfirmDelMs(null)}
        title="Remove milestone?"
        description="This cannot be undone."
        destructive
        confirmLabel="Remove"
        onConfirm={removeMs}
      />
      <ConfirmDialog
        open={confirmTemplate}
        onOpenChange={setConfirmTemplate}
        title="Replace milestones?"
        description="This will replace the current milestones with the default delivery template."
        confirmLabel="Replace"
        destructive
        onConfirm={applyTemplate}
      />
    </div>
  );
}

function UpdField({
  fieldId,
  label,
  value,
  onDirtyChange,
  onSave,
}: {
  fieldId: string;
  label: string;
  value: string;
  onDirtyChange: (field: string, dirty: boolean) => void;
  onSave: (v: string) => void | Promise<void>;
}) {
  const [local, setLocal] = useState(value);
  useEffect(() => {
    setLocal(value);
  }, [value]);
  useEffect(() => {
    onDirtyChange(fieldId, local !== value);
    return () => onDirtyChange(fieldId, false);
  }, [fieldId, local, onDirtyChange, value]);

  const dirty = local !== value;
  const save = () => {
    void onSave(local);
    onDirtyChange(fieldId, false);
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId} className="text-xs">
        {label}
      </Label>
      <div className="flex gap-2">
        <Input
          id={fieldId}
          value={local}
          onChange={(e) => {
            setLocal(e.target.value);
            onDirtyChange(fieldId, e.target.value !== value);
          }}
        />
        <Button type="button" size="sm" variant="outline" disabled={!dirty} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}

function UpdTextarea({
  fieldId,
  label,
  value,
  onDirtyChange,
  onSave,
}: {
  fieldId: string;
  label: string;
  value: string;
  onDirtyChange: (field: string, dirty: boolean) => void;
  onSave: (v: string) => void | Promise<void>;
}) {
  const [local, setLocal] = useState(value);
  useEffect(() => {
    setLocal(value);
  }, [value]);
  useEffect(() => {
    onDirtyChange(fieldId, local !== value);
    return () => onDirtyChange(fieldId, false);
  }, [fieldId, local, onDirtyChange, value]);

  const dirty = local !== value;
  const save = () => {
    void onSave(local);
    onDirtyChange(fieldId, false);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={fieldId} className="text-xs">
          {label}
        </Label>
        <Button type="button" size="sm" variant="outline" disabled={!dirty} onClick={save}>
          Save
        </Button>
      </div>
      <Textarea
        id={fieldId}
        value={local}
        rows={2}
        onChange={(e) => {
          setLocal(e.target.value);
          onDirtyChange(fieldId, e.target.value !== value);
        }}
      />
    </div>
  );
}
