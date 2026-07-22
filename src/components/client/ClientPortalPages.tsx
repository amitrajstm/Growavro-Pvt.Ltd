import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  MessageSquarePlus,
  Printer,
  RefreshCw,
  Send,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { clientApi, ClientApiError } from "@/features/client/api";
import type {
  ClientDeliveryRecord,
  ClientInvoiceRecord,
  ClientMaintenancePlanRecord,
  ClientProjectRecord,
  ClientSupportTicketRecord,
} from "@/features/client/types";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

let razorpayCheckoutPromise: Promise<void> | null = null;

function formatDate(value?: string) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(value));
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(value);
}

function errorMessage(error: unknown) {
  if (error instanceof ClientApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Unable to load this view.";
}

function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="grid min-h-64 place-items-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

function ErrorState({ error }: { error: unknown }) {
  return (
    <Card>
      <CardContent className="py-8 text-sm text-destructive">{errorMessage(error)}</CardContent>
    </Card>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <Card>
      <CardContent className="py-10 text-center text-sm text-muted-foreground">{label}</CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const normalized = status ?? "unknown";
  return (
    <Badge
      variant="outline"
      className={cn(
        "capitalize",
        ["paid", "active", "completed", "resolved", "closed", "delivered"].includes(normalized) &&
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
        ["overdue", "failed", "urgent", "cancelled"].includes(normalized) &&
          "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
      )}
    >
      {normalized.replace(/-/g, " ")}
    </Badge>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
        <p className="mt-2 text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function ProjectCard({ project }: { project: ClientProjectRecord }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to="/client/projects/$projectId"
              params={{ projectId: project.id }}
              className="font-semibold hover:underline"
            >
              {project.title}
            </Link>
            <p className="mt-1 truncate text-sm text-muted-foreground">{project.service}</p>
          </div>
          <StatusBadge status={project.status} />
        </div>
        <div className="mt-4 space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Progress</span>
            <span>{project.progress}%</span>
          </div>
          <Progress value={project.progress} />
        </div>
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <span>Start: {formatDate(project.startDate)}</span>
          <span>Due: {formatDate(project.expectedDeliveryDate)}</span>
        </div>
        {project.latestMilestone && (
          <p className="mt-3 text-sm text-muted-foreground">Latest: {project.latestMilestone}</p>
        )}
      </CardContent>
    </Card>
  );
}

function InvoiceRow({ invoice }: { invoice: ClientInvoiceRecord }) {
  return (
    <div className="grid gap-3 border-b border-border py-3 last:border-0 md:grid-cols-[1fr_1fr_1fr_auto] md:items-center">
      <div className="min-w-0">
        <Link
          to="/client/invoices/$invoiceId"
          params={{ invoiceId: invoice.id }}
          className="font-medium hover:underline"
        >
          {invoice.invoiceNumber}
        </Link>
        <p className="truncate text-sm text-muted-foreground">
          {invoice.projectTitle ?? "General"}
        </p>
      </div>
      <span className="text-sm">Due {formatDate(invoice.dueDate)}</span>
      <span className="text-sm font-medium">{money(invoice.amountDue, invoice.currency)}</span>
      <StatusBadge status={invoice.status} />
    </div>
  );
}

export function ClientDashboardPage() {
  const dashboard = useQuery({ queryKey: ["client", "dashboard"], queryFn: clientApi.dashboard });
  if (dashboard.isLoading) return <LoadingState />;
  if (dashboard.error || !dashboard.data) return <ErrorState error={dashboard.error} />;
  const data = dashboard.data;

  return (
    <div>
      <PageHeader title="Dashboard" description={data.client.company ?? data.client.name} />
      {!data.client.clientId && (
        <Card className="mb-6 border-dashed">
          <CardContent className="p-5">
            <p className="font-medium">Your client workspace is ready.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              No projects have been assigned yet. Contact Growavro support if you believe this is
              incorrect.
            </p>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Active projects" value={data.metrics.activeProjects} />
        <MetricCard label="Average progress" value={`${data.metrics.averageProjectProgress}%`} />
        <MetricCard label="Deliveries to review" value={data.metrics.deliveriesAwaitingReview} />
        <MetricCard label="Pending invoices" value={data.metrics.pendingInvoices} />
        <MetricCard label="Open tickets" value={data.metrics.openSupportTickets} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Recent project updates</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            {data.recentProjectUpdates.length ? (
              data.recentProjectUpdates.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No projects have been assigned yet. Contact Growavro support if you believe this is
                incorrect.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Quick actions</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              {data.quickActions.map((action) => (
                <Link
                  key={`${action.kind}-${action.href}`}
                  to={action.href}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm hover:bg-muted"
                >
                  <span>{action.label}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming deadlines</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.upcomingDeadlines.length ? (
                data.upcomingDeadlines.map((deadline) => (
                  <div key={deadline.id} className="rounded-md border border-border p-3 text-sm">
                    <p className="font-medium">{deadline.title}</p>
                    <p className="text-muted-foreground">
                      {deadline.projectTitle} - {formatDate(deadline.dueDate)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No upcoming milestones.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent invoices</CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentInvoices.length ? (
                data.recentInvoices.map((invoice) => (
                  <InvoiceRow key={invoice.id} invoice={invoice} />
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No invoices have been assigned yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function ClientProjectsPage() {
  const projects = useQuery({ queryKey: ["client", "projects"], queryFn: clientApi.projects });
  if (projects.isLoading) return <LoadingState />;
  if (projects.error || !projects.data) return <ErrorState error={projects.error} />;
  return (
    <div>
      <PageHeader title="Projects" />
      {projects.data.rows.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {projects.data.rows.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <EmptyState label="No projects have been assigned yet. Contact Growavro support if you believe this is incorrect." />
      )}
    </div>
  );
}

export function ClientProjectDetailPage({ projectId }: { projectId: string }) {
  const detail = useQuery({
    queryKey: ["client", "projects", projectId],
    queryFn: () => clientApi.project(projectId),
  });
  if (detail.isLoading) return <LoadingState />;
  if (detail.error || !detail.data) return <ErrorState error={detail.error} />;
  const { project, delivery, invoices, maintenancePlans } = detail.data;
  return (
    <div>
      <PageHeader title={project.title} description={project.service} />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Project overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="mb-2 flex justify-between text-sm text-muted-foreground">
                <span>Progress</span>
                <span>{project.progress}%</span>
              </div>
              <Progress value={project.progress} />
            </div>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <span>Start: {formatDate(project.startDate)}</span>
              <span>Expected delivery: {formatDate(project.expectedDeliveryDate)}</span>
              <span>Contact: {project.projectManager}</span>
              <span>Updated: {formatDate(project.lastUpdatedDate)}</span>
            </div>
            {project.scope && (
              <p className="whitespace-pre-wrap text-sm leading-6">{project.scope}</p>
            )}
            {project.clientNotes && (
              <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
                {project.clientNotes}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {project.approvedServices.map((service) => (
                <Badge key={service} variant="secondary">
                  {service}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Delivery links</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {delivery ? (
                <Link
                  to="/client/deliveries/$deliveryId"
                  params={{ deliveryId: delivery.id }}
                  className="inline-flex items-center gap-2 text-brand-strong hover:underline"
                >
                  Open delivery <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <span className="text-muted-foreground">No delivery record yet.</span>
              )}
              {project.liveUrl && (
                <a href={project.liveUrl} className="text-brand-strong hover:underline">
                  Live website
                </a>
              )}
              {project.appUrl && (
                <a href={project.appUrl} className="text-brand-strong hover:underline">
                  App link
                </a>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Related invoices</CardTitle>
            </CardHeader>
            <CardContent>
              {invoices.length ? (
                invoices.map((invoice) => <InvoiceRow key={invoice.id} invoice={invoice} />)
              ) : (
                <p className="text-sm text-muted-foreground">No invoices.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Maintenance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {maintenancePlans.length ? (
                maintenancePlans.map((plan) => (
                  <Link
                    key={plan.id}
                    to="/client/maintenance/$planId"
                    params={{ planId: plan.id }}
                    className="block rounded-md border border-border p-3 text-sm hover:bg-muted"
                  >
                    <span className="font-medium">{plan.name}</span>
                    <span className="ml-2 text-muted-foreground">{plan.status}</span>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No maintenance plan.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function ClientDeliveriesPage() {
  const deliveries = useQuery({
    queryKey: ["client", "deliveries"],
    queryFn: clientApi.deliveries,
  });
  if (deliveries.isLoading) return <LoadingState />;
  if (deliveries.error || !deliveries.data) return <ErrorState error={deliveries.error} />;
  return (
    <div>
      <PageHeader title="Deliveries" />
      {deliveries.data.rows.length ? (
        <div className="grid gap-4">
          {deliveries.data.rows.map((delivery) => (
            <DeliveryCard key={delivery.id} delivery={delivery} />
          ))}
        </div>
      ) : (
        <EmptyState label="No deliveries are available." />
      )}
    </div>
  );
}

function DeliveryCard({ delivery }: { delivery: ClientDeliveryRecord }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <Link
              to="/client/deliveries/$deliveryId"
              params={{ deliveryId: delivery.id }}
              className="font-semibold hover:underline"
            >
              {delivery.projectTitle ?? "Delivery"}
            </Link>
            <p className="mt-1 text-sm text-muted-foreground">
              Updated {formatDate(delivery.updatedAt)}
            </p>
          </div>
          <StatusBadge
            status={
              delivery.finalApprovedAt
                ? "approved"
                : delivery.readyForReview
                  ? "ready"
                  : delivery.status
            }
          />
        </div>
        <div className="mt-4 space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Delivery progress</span>
            <span>{delivery.overallProgress}%</span>
          </div>
          <Progress value={delivery.overallProgress} />
        </div>
      </CardContent>
    </Card>
  );
}

export function ClientDeliveryDetailPage({ deliveryId }: { deliveryId: string }) {
  const queryClient = useQueryClient();
  const deliveryQuery = useQuery({
    queryKey: ["client", "deliveries", deliveryId],
    queryFn: () => clientApi.delivery(deliveryId),
  });
  const [revision, setRevision] = useState({
    category: "general",
    priority: "normal",
    description: "",
  });
  const [approvalComment, setApprovalComment] = useState("");
  const revisionMutation = useMutation({
    mutationFn: () => clientApi.requestRevision(deliveryId, revision),
    onSuccess: () => {
      toast.success("Revision submitted");
      setRevision({ category: "general", priority: "normal", description: "" });
      void queryClient.invalidateQueries({ queryKey: ["client", "deliveries", deliveryId] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const approvalMutation = useMutation({
    mutationFn: (type: "final-approved" | "completion-confirmed") =>
      clientApi.approveDelivery(deliveryId, {
        type,
        confirmFinal: type === "final-approved",
        comment: approvalComment,
      }),
    onSuccess: () => {
      toast.success("Approval recorded");
      setApprovalComment("");
      void queryClient.invalidateQueries({ queryKey: ["client", "deliveries", deliveryId] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (deliveryQuery.isLoading) return <LoadingState />;
  if (deliveryQuery.error || !deliveryQuery.data) return <ErrorState error={deliveryQuery.error} />;
  const delivery = deliveryQuery.data;

  return (
    <div>
      <PageHeader
        title={delivery.projectTitle ?? "Delivery"}
        description={`Progress ${delivery.overallProgress}%`}
      />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Milestones</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {delivery.milestones.map((milestone) => (
                <div key={milestone.id} className="rounded-md border border-border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{milestone.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(milestone.dueDate)}
                      </p>
                    </div>
                    <StatusBadge status={milestone.status} />
                  </div>
                  {milestone.description && <p className="mt-2 text-sm">{milestone.description}</p>}
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Delivery assets</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {delivery.files.length ? (
                delivery.files.map((file) => (
                  <a
                    key={file.id}
                    href={file.downloadUrl}
                    className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted"
                  >
                    <span>{file.name}</span>
                    <Download className="h-4 w-4" />
                  </a>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No client-visible assets.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Revision requests</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {delivery.revisionRequests.map((request) => (
                <div key={request.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">{request.category}</p>
                    <StatusBadge status={request.status} />
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                    {request.description}
                  </p>
                </div>
              ))}
              <form
                className="grid gap-3 border-t border-border pt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  revisionMutation.mutate();
                }}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    value={revision.category}
                    onChange={(e) => setRevision((v) => ({ ...v, category: e.target.value }))}
                    aria-label="Revision category"
                  />
                  <Select
                    value={revision.priority}
                    onValueChange={(value) => setRevision((v) => ({ ...v, priority: value }))}
                  >
                    <SelectTrigger aria-label="Priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="normal">Normal</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Textarea
                  value={revision.description}
                  onChange={(e) => setRevision((v) => ({ ...v, description: e.target.value }))}
                  aria-label="Revision description"
                />
                <Button type="submit" disabled={revisionMutation.isPending}>
                  {revisionMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Request revision
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Review</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <Textarea
                value={approvalComment}
                onChange={(event) => setApprovalComment(event.target.value)}
                aria-label="Approval comment"
              />
              <Button
                onClick={() => approvalMutation.mutate("final-approved")}
                disabled={approvalMutation.isPending || Boolean(delivery.finalApprovedAt)}
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Approve final delivery
              </Button>
              <Button
                variant="outline"
                onClick={() => approvalMutation.mutate("completion-confirmed")}
                disabled={approvalMutation.isPending || Boolean(delivery.completionConfirmedAt)}
              >
                Confirm completion
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Instructions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {delivery.liveWebsiteUrl && (
                <a
                  href={delivery.liveWebsiteUrl}
                  className="block text-brand-strong hover:underline"
                >
                  Website link
                </a>
              )}
              {delivery.appDownloadUrl && (
                <a
                  href={delivery.appDownloadUrl}
                  className="block text-brand-strong hover:underline"
                >
                  App link
                </a>
              )}
              {delivery.deploymentDetails && (
                <p className="whitespace-pre-wrap">{delivery.deploymentDetails}</p>
              )}
              {delivery.clientInstructions && (
                <p className="whitespace-pre-wrap text-muted-foreground">
                  {delivery.clientInstructions}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function ClientInvoicesPage() {
  const invoices = useQuery({
    queryKey: ["client", "invoices"],
    queryFn: () => clientApi.invoices(),
  });
  if (invoices.isLoading) return <LoadingState />;
  if (invoices.error || !invoices.data) return <ErrorState error={invoices.error} />;
  return (
    <div>
      <PageHeader title="Invoices" />
      <Card>
        <CardContent className="p-4">
          {invoices.data.rows.length ? (
            invoices.data.rows.map((invoice) => <InvoiceRow key={invoice.id} invoice={invoice} />)
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No invoices.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

async function loadRazorpayCheckout() {
  if (window.Razorpay) return;
  if (razorpayCheckoutPromise) return razorpayCheckoutPromise;
  razorpayCheckoutPromise = new Promise<void>((resolve, reject) => {
    const existingScript = document.getElementById(
      "razorpay-checkout-js",
    ) as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener(
        "error",
        () => reject(new Error("Unable to load checkout.")),
        {
          once: true,
        },
      );
      return;
    }
    const script = document.createElement("script");
    script.id = "razorpay-checkout-js";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      razorpayCheckoutPromise = null;
      reject(new Error("Unable to load checkout."));
    };
    document.body.appendChild(script);
  });
  return razorpayCheckoutPromise;
}

export function ClientInvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ["client", "invoices", invoiceId],
    queryFn: () => clientApi.invoice(invoiceId),
  });
  const capabilities = useQuery({
    queryKey: ["public-capabilities"],
    queryFn: async () => {
      const response = await fetch("/api/capabilities", { credentials: "same-origin" });
      const payload = (await response.json()) as {
        success: boolean;
        data?: { payments?: { online?: boolean } };
      };
      return payload.data;
    },
    staleTime: 60_000,
  });
  const paymentMutation = useMutation({
    mutationFn: async () => {
      const order = await clientApi.createPaymentOrder(invoiceId);
      await loadRazorpayCheckout();
      const Razorpay = window.Razorpay;
      if (!Razorpay) throw new Error("Checkout is unavailable.");
      await new Promise<void>((resolve, reject) => {
        const checkout = new Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          name: "Growavro",
          description: detail.data?.invoice.invoiceNumber,
          order_id: order.orderId,
          handler: async (response: Record<string, string>) => {
            try {
              await clientApi.verifyPayment({
                invoiceId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              resolve();
            } catch (error) {
              reject(error);
            }
          },
        });
        checkout.open();
      });
    },
    onSuccess: () => {
      toast.success("Payment verification received");
      void queryClient.invalidateQueries({ queryKey: ["client", "invoices", invoiceId] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (detail.isLoading) return <LoadingState />;
  if (detail.error || !detail.data) return <ErrorState error={detail.error} />;
  const { invoice, payments } = detail.data;
  const onlinePaymentsEnabled = capabilities.data?.payments?.online ?? false;
  return (
    <div>
      <PageHeader
        title={invoice.invoiceNumber}
        description={`${money(invoice.amountDue, invoice.currency)} due`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <a href={`/api/client/invoices/${invoice.id}/print`} target="_blank" rel="noreferrer">
                <Printer className="mr-2 h-4 w-4" />
                Print
              </a>
            </Button>
            {invoice.amountDue > 0 && onlinePaymentsEnabled && (
              <Button onClick={() => paymentMutation.mutate()} disabled={paymentMutation.isPending}>
                {paymentMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Make payment
              </Button>
            )}
            {invoice.amountDue > 0 && !onlinePaymentsEnabled && (
              <Button disabled title="Online payment is not configured yet.">
                Online payment is not configured yet.
              </Button>
            )}
          </div>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Line items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {invoice.lineItems.map((item) => (
              <div
                key={item.id ?? item.description}
                className="grid gap-2 border-b border-border py-3 last:border-0 sm:grid-cols-[1fr_auto]"
              >
                <span>{item.description}</span>
                <span className="font-medium">{money(item.amount, invoice.currency)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Status</span>
                <StatusBadge status={invoice.status} />
              </div>
              <div className="flex justify-between">
                <span>Total</span>
                <span>{money(invoice.total, invoice.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Paid</span>
                <span>{money(invoice.amountPaid, invoice.currency)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Due</span>
                <span>{money(invoice.amountDue, invoice.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Due date</span>
                <span>{formatDate(invoice.dueDate)}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Payments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {payments.length ? (
                payments.map((payment) => (
                  <div key={payment.id} className="rounded-md border border-border p-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <span>{money(payment.amount, payment.currency)}</span>
                      <StatusBadge status={payment.status} />
                    </div>
                    <p className="text-muted-foreground">
                      {formatDate(payment.paidAt ?? payment.createdAt)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No payments recorded.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function ClientPaymentsPage() {
  const payments = useQuery({ queryKey: ["client", "payments"], queryFn: clientApi.payments });
  if (payments.isLoading) return <LoadingState />;
  if (payments.error || !payments.data) return <ErrorState error={payments.error} />;
  return (
    <div>
      <PageHeader title="Payments" />
      <Card>
        <CardContent className="p-4">
          {payments.data.rows.length ? (
            payments.data.rows.map((payment) => (
              <div
                key={payment.id}
                className="grid gap-3 border-b border-border py-3 last:border-0 md:grid-cols-[1fr_1fr_auto] md:items-center"
              >
                <span className="font-medium">
                  {payment.invoiceNumber ?? payment.providerTransactionId ?? payment.id}
                </span>
                <span>{money(payment.amount, payment.currency)}</span>
                <StatusBadge status={payment.status} />
              </div>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No payments.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function ClientMaintenancePage() {
  const plans = useQuery({ queryKey: ["client", "maintenance"], queryFn: clientApi.maintenance });
  if (plans.isLoading) return <LoadingState />;
  if (plans.error || !plans.data) return <ErrorState error={plans.error} />;
  return (
    <div>
      <PageHeader title="Maintenance" />
      <div className="grid gap-4 lg:grid-cols-2">
        {plans.data.rows.map((plan) => (
          <MaintenanceCard key={plan.id} plan={plan} />
        ))}
      </div>
    </div>
  );
}

function MaintenanceCard({ plan }: { plan: ClientMaintenancePlanRecord }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Link
              to="/client/maintenance/$planId"
              params={{ planId: plan.id }}
              className="font-semibold hover:underline"
            >
              {plan.name}
            </Link>
            <p className="mt-1 text-sm text-muted-foreground">{plan.projectTitle ?? "General"}</p>
          </div>
          <StatusBadge status={plan.status} />
        </div>
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <span>Cycle: {plan.billingCycle}</span>
          <span>Renewal: {formatDate(plan.renewalDate)}</span>
          <span>SLA: {plan.responseSla ?? "Not set"}</span>
          <span>{money(plan.amount, plan.currency)}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export function ClientMaintenanceDetailPage({ planId }: { planId: string }) {
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ["client", "maintenance", planId],
    queryFn: () => clientApi.maintenancePlan(planId),
  });
  const requestMutation = useMutation({
    mutationFn: (action: string) => clientApi.requestMaintenance(planId, { action }),
    onSuccess: () => {
      toast.success("Request sent");
      void queryClient.invalidateQueries({ queryKey: ["client", "maintenance", planId] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (detail.isLoading) return <LoadingState />;
  if (detail.error || !detail.data) return <ErrorState error={detail.error} />;
  const { plan, invoices } = detail.data;
  return (
    <div>
      <PageHeader title={plan.name} description={plan.projectTitle} />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Plan details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p className="whitespace-pre-wrap">{plan.description}</p>
            <div className="flex flex-wrap gap-2">
              {plan.includedServices.map((service) => (
                <Badge key={service} variant="secondary">
                  {service}
                </Badge>
              ))}
            </div>
            {plan.clientNotes && <p className="rounded-md bg-muted p-3">{plan.clientNotes}</p>}
          </CardContent>
        </Card>
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Requests</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              {(["renewal", "upgrade", "cancellation"] as const).map((action) => (
                <Button
                  key={action}
                  variant="outline"
                  onClick={() => requestMutation.mutate(action)}
                  disabled={requestMutation.isPending}
                  className="justify-start capitalize"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Request {action}
                </Button>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Invoices</CardTitle>
            </CardHeader>
            <CardContent>
              {invoices.length ? (
                invoices.map((invoice) => <InvoiceRow key={invoice.id} invoice={invoice} />)
              ) : (
                <p className="text-sm text-muted-foreground">No linked invoices.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function ClientSupportPage() {
  const tickets = useQuery({ queryKey: ["client", "support"], queryFn: clientApi.supportTickets });
  if (tickets.isLoading) return <LoadingState />;
  if (tickets.error || !tickets.data) return <ErrorState error={tickets.error} />;
  return (
    <div>
      <PageHeader
        title="Support"
        action={
          <Button asChild>
            <Link to="/client/support/new">
              <MessageSquarePlus className="mr-2 h-4 w-4" />
              New ticket
            </Link>
          </Button>
        }
      />
      <Card>
        <CardContent className="p-4">
          {tickets.data.rows.length ? (
            tickets.data.rows.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} />)
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No support tickets.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TicketRow({ ticket }: { ticket: ClientSupportTicketRecord }) {
  return (
    <div className="grid gap-3 border-b border-border py-3 last:border-0 md:grid-cols-[1fr_auto_auto] md:items-center">
      <Link
        to="/client/support/$ticketId"
        params={{ ticketId: ticket.id }}
        className="font-medium hover:underline"
      >
        {ticket.subject}
      </Link>
      <StatusBadge status={ticket.priority} />
      <StatusBadge status={ticket.status} />
    </div>
  );
}

export function ClientSupportNewPage() {
  const [form, setForm] = useState({
    subject: "",
    category: "general",
    priority: "normal",
    message: "",
  });
  const mutation = useMutation({
    mutationFn: () => clientApi.createSupportTicket(form),
    onSuccess: (ticket) => {
      toast.success("Ticket created");
      window.location.href = `/client/support/${ticket.id}`;
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <div>
      <PageHeader title="New support ticket" />
      <Card className="max-w-2xl">
        <CardContent className="p-4">
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              mutation.mutate();
            }}
          >
            <Field label="Subject">
              <Input
                value={form.subject}
                onChange={(e) => setForm((v) => ({ ...v, subject: e.target.value }))}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <Input
                  value={form.category}
                  onChange={(e) => setForm((v) => ({ ...v, category: e.target.value }))}
                />
              </Field>
              <Field label="Priority">
                <Select
                  value={form.priority}
                  onValueChange={(value) => setForm((v) => ({ ...v, priority: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Message">
              <Textarea
                value={form.message}
                onChange={(e) => setForm((v) => ({ ...v, message: e.target.value }))}
              />
            </Field>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create ticket
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function ClientSupportDetailPage({ ticketId }: { ticketId: string }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const ticket = useQuery({
    queryKey: ["client", "support", ticketId],
    queryFn: () => clientApi.supportTicket(ticketId),
  });
  const replyMutation = useMutation({
    mutationFn: () => clientApi.replySupportTicket(ticketId, { message }),
    onSuccess: () => {
      setMessage("");
      toast.success("Reply sent");
      void queryClient.invalidateQueries({ queryKey: ["client", "support", ticketId] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const statusMutation = useMutation({
    mutationFn: (status: "open" | "closed") =>
      clientApi.updateSupportTicketStatus(ticketId, status),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["client", "support", ticketId] }),
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (ticket.isLoading) return <LoadingState />;
  if (ticket.error || !ticket.data) return <ErrorState error={ticket.error} />;
  return (
    <div>
      <PageHeader
        title={ticket.data.subject}
        action={
          <Button
            variant="outline"
            onClick={() =>
              statusMutation.mutate(ticket.data.status === "closed" ? "open" : "closed")
            }
          >
            {ticket.data.status === "closed" ? "Reopen" : "Close"}
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardContent className="space-y-3 p-4">
            {ticket.data.messages.map((row) => (
              <div
                key={row.id}
                className={cn(
                  "rounded-md border border-border p-3 text-sm",
                  row.authorType === "client" ? "bg-muted/40" : "bg-card",
                )}
              >
                <p className="font-medium capitalize">{row.authorType}</p>
                <p className="mt-1 whitespace-pre-wrap">{row.body}</p>
                <p className="mt-2 text-xs text-muted-foreground">{formatDate(row.createdAt)}</p>
              </div>
            ))}
            {ticket.data.status !== "closed" && (
              <form
                className="grid gap-3 border-t border-border pt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  replyMutation.mutate();
                }}
              >
                <Textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  aria-label="Reply"
                />
                <Button type="submit" disabled={replyMutation.isPending}>
                  <Send className="mr-2 h-4 w-4" />
                  Reply
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Priority</span>
              <StatusBadge status={ticket.data.priority} />
            </div>
            <div className="flex justify-between">
              <span>Status</span>
              <StatusBadge status={ticket.data.status} />
            </div>
            <div className="flex justify-between">
              <span>Created</span>
              <span>{formatDate(ticket.data.createdAt)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function ClientNotificationsPage() {
  const queryClient = useQueryClient();
  const notifications = useQuery({
    queryKey: ["client", "notifications"],
    queryFn: () => clientApi.notifications(),
  });
  const markAll = useMutation({
    mutationFn: clientApi.markAllNotificationsRead,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["client", "notifications"] }),
  });
  if (notifications.isLoading) return <LoadingState />;
  if (notifications.error || !notifications.data) return <ErrorState error={notifications.error} />;
  return (
    <div>
      <PageHeader
        title="Notifications"
        action={
          <Button variant="outline" onClick={() => markAll.mutate()}>
            Mark all read
          </Button>
        }
      />
      <Card>
        <CardContent className="p-4">
          {notifications.data.rows.map((notification) => (
            <a
              key={notification.id}
              href={notification.href}
              className="block border-b border-border py-3 last:border-0"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{notification.title}</p>
                  {notification.body && (
                    <p className="text-sm text-muted-foreground">{notification.body}</p>
                  )}
                </div>
                {!notification.readAt && <Badge>New</Badge>}
              </div>
            </a>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export function ClientProfilePage() {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["client", "profile"], queryFn: clientApi.profile });
  const [form, setForm] = useState<Awaited<ReturnType<typeof clientApi.profile>> | null>(null);
  useEffect(() => {
    if (profile.data && !form) setForm(profile.data);
  }, [form, profile.data]);
  const mutation = useMutation({
    mutationFn: () =>
      form ? clientApi.updateProfile(form) : Promise.reject(new Error("Profile not loaded.")),
    onSuccess: () => {
      toast.success("Profile updated");
      void queryClient.invalidateQueries({ queryKey: ["client", "profile"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (profile.isLoading || !form) return <LoadingState />;
  if (profile.error) return <ErrorState error={profile.error} />;
  return (
    <div>
      <PageHeader title="Profile" />
      <Card className="max-w-3xl">
        <CardContent className="p-4">
          <form
            className="grid gap-4"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              mutation.mutate();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </Field>
              <Field label="Phone">
                <Input
                  value={form.phone ?? ""}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </Field>
              <Field label="Company">
                <Input
                  value={form.company ?? ""}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                />
              </Field>
              <Field label="Country">
                <Input
                  value={form.country ?? ""}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                />
              </Field>
              <Field label="Time zone">
                <Input
                  value={form.timeZone ?? ""}
                  onChange={(e) => setForm({ ...form, timeZone: e.target.value })}
                />
              </Field>
              <Field label="Contact method">
                <Select
                  value={form.preferredContactMethod}
                  onValueChange={(value) =>
                    setForm({
                      ...form,
                      preferredContactMethod: value as "email" | "phone" | "whatsapp",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Button type="submit" disabled={mutation.isPending}>
              Save profile
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function ClientSecurityPage() {
  const queryClient = useQueryClient();
  const security = useQuery({ queryKey: ["client", "security"], queryFn: clientApi.security });
  const [password, setPassword] = useState({ currentPassword: "", newPassword: "" });
  const passwordMutation = useMutation({
    mutationFn: () => clientApi.changePassword(password),
    onSuccess: () => {
      toast.success("Password updated");
      setPassword({ currentPassword: "", newPassword: "" });
      void queryClient.invalidateQueries({ queryKey: ["client", "security"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const sessionsMutation = useMutation({
    mutationFn: clientApi.revokeOtherSessions,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["client", "security"] }),
    onError: (error) => toast.error(errorMessage(error)),
  });
  const deletionMutation = useMutation({
    mutationFn: () => clientApi.requestAccountDeletion({ confirmation: "REQUEST DELETION" }),
    onSuccess: () => {
      toast.success("Request submitted");
      void queryClient.invalidateQueries({ queryKey: ["client", "security"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (security.isLoading) return <LoadingState />;
  if (security.error || !security.data) return <ErrorState error={security.error} />;
  return (
    <div>
      <PageHeader title="Security" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                passwordMutation.mutate();
              }}
            >
              <Field label="Current password">
                <Input
                  type="password"
                  value={password.currentPassword}
                  onChange={(e) => setPassword((v) => ({ ...v, currentPassword: e.target.value }))}
                />
              </Field>
              <Field label="New password">
                <Input
                  type="password"
                  value={password.newPassword}
                  onChange={(e) => setPassword((v) => ({ ...v, newPassword: e.target.value }))}
                />
              </Field>
              <Button type="submit" disabled={passwordMutation.isPending}>
                Change password
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Active sessions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {security.data.activeSessions.map((session) => (
              <div key={session.id} className="rounded-md border border-border p-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate">{session.userAgent ?? "Unknown device"}</span>
                  {session.current && <Badge variant="secondary">Current</Badge>}
                </div>
                <p className="text-muted-foreground">Last used {formatDate(session.lastUsedAt)}</p>
              </div>
            ))}
            <Button
              variant="outline"
              onClick={() => sessionsMutation.mutate()}
              disabled={sessionsMutation.isPending}
            >
              Revoke other sessions
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Linked accounts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {security.data.linkedAccounts.length ? (
              security.data.linkedAccounts.map((account) => (
                <div
                  key={account.provider}
                  className="flex justify-between rounded-md border border-border p-3 capitalize"
                >
                  <span>{account.provider}</span>
                  <span className="text-muted-foreground">{account.providerEmail}</span>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground">No linked OAuth accounts.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Account deletion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {security.data.accountDeletionRequestedAt ? (
              <p>Requested {formatDate(security.data.accountDeletionRequestedAt)}</p>
            ) : (
              <Button
                variant="outline"
                onClick={() => deletionMutation.mutate()}
                disabled={deletionMutation.isPending}
              >
                Submit request
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
