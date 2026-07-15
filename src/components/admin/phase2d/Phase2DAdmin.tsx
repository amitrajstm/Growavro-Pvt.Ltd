import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { cn } from "@/lib/utils";
import type {
  AdminNotificationRecord,
  AdminSessionRecord,
  InvoiceLineItemRecord,
  InvoiceRecord,
  StorageHealthRecord,
} from "@/features/admin/phase2d-types";

type Tone = "neutral" | "good" | "warn" | "bad" | "info";

export function Phase2DStatusBadge({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap",
        tone === "good" && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
        tone === "warn" && "border-amber-500/30 bg-amber-500/10 text-amber-700",
        tone === "bad" && "border-rose-500/30 bg-rose-500/10 text-rose-700",
        tone === "info" && "border-blue-500/30 bg-blue-500/10 text-blue-700",
      )}
    >
      {label}
    </Badge>
  );
}

export function MoneyInput({
  value,
  onChange,
  id,
}: {
  value: number;
  onChange: (value: number) => void;
  id?: string;
}) {
  return (
    <Input
      id={id}
      type="number"
      min="0"
      step="0.01"
      value={Number.isFinite(value) ? value : 0}
      onChange={(event) => onChange(Number(event.currentTarget.value))}
      inputMode="decimal"
    />
  );
}

export function CurrencySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="Currency">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {["INR", "USD", "EUR", "GBP", "AED", "SGD"].map((currency) => (
          <SelectItem key={currency} value={currency}>
            {currency}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function InvoiceLineItemsEditor({
  items,
  onChange,
}: {
  items: InvoiceLineItemRecord[];
  onChange: (items: InvoiceLineItemRecord[]) => void;
}) {
  const update = (index: number, patch: Partial<InvoiceLineItemRecord>) => {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };
  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-[1fr_90px_120px_90px_80px] gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground md:grid">
        <span>Description</span>
        <span>Qty</span>
        <span>Unit</span>
        <span>Tax %</span>
        <span />
      </div>
      {items.map((item, index) => (
        <div
          key={item.id ?? index}
          className="grid gap-2 rounded-md border border-border p-2 md:grid-cols-[1fr_90px_120px_90px_80px] md:border-0 md:p-0"
        >
          <Input
            aria-label="Line item description"
            value={item.description}
            onChange={(event) => update(index, { description: event.currentTarget.value })}
          />
          <Input
            aria-label="Line item quantity"
            type="number"
            min="0.01"
            step="0.01"
            value={item.quantity}
            onChange={(event) => update(index, { quantity: Number(event.currentTarget.value) })}
          />
          <MoneyInput
            value={item.unitPrice}
            onChange={(value) => update(index, { unitPrice: value })}
          />
          <Input
            aria-label="Line item tax rate"
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={item.taxRate}
            onChange={(event) => update(index, { taxRate: Number(event.currentTarget.value) })}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
            disabled={items.length === 1}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          onChange([
            ...items,
            { description: "", quantity: 1, unitPrice: 0, taxRate: 0, amount: 0 },
          ])
        }
      >
        Add line
      </Button>
    </div>
  );
}

export function InvoiceTotals({
  invoice,
}: {
  invoice: Pick<
    InvoiceRecord,
    "subtotal" | "taxTotal" | "discountTotal" | "total" | "amountPaid" | "amountDue" | "currency"
  >;
}) {
  const rows = [
    ["Subtotal", invoice.subtotal],
    ["Tax", invoice.taxTotal],
    ["Discount", invoice.discountTotal],
    ["Total", invoice.total],
    ["Paid", invoice.amountPaid],
    ["Due", invoice.amountDue],
  ] as const;
  return (
    <dl className="ml-auto max-w-sm divide-y divide-border rounded-md border border-border">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 px-3 py-2 text-sm">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium">
            {invoice.currency} {value.toFixed(2)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function DateRangeFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full sm:w-44" aria-label="Analytics date range">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="7d">Last 7 days</SelectItem>
        <SelectItem value="30d">Last 30 days</SelectItem>
        <SelectItem value="90d">Last 90 days</SelectItem>
        <SelectItem value="year">This year</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function AnalyticsMetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <Card className="p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

export function AnalyticsChartCard({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0 overflow-hidden p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="sr-only">{summary}</p>
      <div className="mt-3 h-72 min-w-0" aria-hidden="true">
        {children}
      </div>
    </Card>
  );
}

export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="mb-4">
        <h2 className="text-sm font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

export function SettingsSaveBar({
  saving,
  onSave,
  onReset,
}: {
  saving?: boolean;
  onSave: () => void;
  onReset?: () => void;
}) {
  return (
    <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-end gap-2 rounded-md border border-border bg-background/95 p-3 shadow-sm backdrop-blur">
      {onReset && (
        <Button type="button" variant="outline" onClick={onReset}>
          Reset
        </Button>
      )}
      <Button type="button" onClick={onSave} disabled={saving}>
        {saving ? "Saving..." : "Save changes"}
      </Button>
    </div>
  );
}

export function ProviderConfigurationState({ health }: { health: StorageHealthRecord | null }) {
  const ok = Boolean(health?.configured && health.productionSafe);
  return (
    <Card className="flex items-start gap-3 p-4">
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
      ) : (
        <ShieldAlert className="mt-0.5 h-5 w-5 text-amber-600" />
      )}
      <div>
        <h2 className="text-sm font-semibold">Media storage provider</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {health?.message ?? "Checking media storage configuration..."}
        </p>
        {health && (
          <div className="mt-2 flex flex-wrap gap-2">
            <Phase2DStatusBadge label={health.provider} tone="info" />
            <Phase2DStatusBadge
              label={ok ? "Production ready" : "Configuration needed"}
              tone={ok ? "good" : "warn"}
            />
          </div>
        )}
      </div>
    </Card>
  );
}

export function RoleChangeDialog({
  open,
  onOpenChange,
  email,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
  onConfirm: (confirmation: string) => void | Promise<void>;
}) {
  const inputId = "role-change-confirmation";
  let value = "";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm account change</DialogTitle>
          <DialogDescription>
            Type the user email address to confirm this role or status change.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor={inputId}>Email confirmation</Label>
          <Input
            id={inputId}
            placeholder={email}
            onChange={(event) => (value = event.currentTarget.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(value)}>Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SessionList({
  sessions,
  onRevoke,
}: {
  sessions: AdminSessionRecord[];
  onRevoke?: (sessionId: string) => void | Promise<void>;
}) {
  return (
    <div className="divide-y divide-border rounded-md border border-border">
      {sessions.map((session) => (
        <div key={session.id} className="flex items-center justify-between gap-3 p-3 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium">{session.userAgent ?? "Unknown device"}</p>
            <p className="text-xs text-muted-foreground">
              Last used{" "}
              {session.lastUsedAt ? new Date(session.lastUsedAt).toLocaleString() : "never"}
            </p>
          </div>
          {onRevoke && !session.revoked && (
            <Button size="sm" variant="outline" onClick={() => onRevoke(session.id)}>
              Revoke
            </Button>
          )}
        </div>
      ))}
      {!sessions.length && <p className="p-4 text-sm text-muted-foreground">No sessions found.</p>}
    </div>
  );
}

export function AuditHistory({ items }: { items?: { label: string; at: string }[] }) {
  return (
    <div className="divide-y divide-border rounded-md border border-border">
      {(items ?? []).map((item) => (
        <div key={`${item.label}-${item.at}`} className="p-3 text-sm">
          <p className="font-medium">{item.label}</p>
          <p className="text-xs text-muted-foreground">{new Date(item.at).toLocaleString()}</p>
        </div>
      ))}
      {!items?.length && (
        <p className="p-4 text-sm text-muted-foreground">No audit history loaded.</p>
      )}
    </div>
  );
}

export function NotificationList({
  rows,
  onRead,
  onDelete,
}: {
  rows: AdminNotificationRecord[];
  onRead?: (id: string) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
}) {
  return (
    <div className="divide-y divide-border rounded-md border border-border">
      {rows.map((notification) => (
        <div key={notification.id} className="flex items-start justify-between gap-3 p-3">
          <a href={notification.href} className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{notification.title}</p>
            {notification.body && (
              <p className="truncate text-xs text-muted-foreground">{notification.body}</p>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              {new Date(notification.createdAt).toLocaleString()}
            </p>
          </a>
          <div className="flex shrink-0 gap-1">
            {!notification.readAt && onRead && (
              <Button size="sm" variant="ghost" onClick={() => onRead(notification.id)}>
                Read
              </Button>
            )}
            {onDelete && (
              <Button size="sm" variant="ghost" onClick={() => onDelete(notification.id)}>
                Delete
              </Button>
            )}
          </div>
        </div>
      ))}
      {!rows.length && <p className="p-4 text-sm text-muted-foreground">No notifications.</p>}
    </div>
  );
}

export function ErrorRecoveryPanel({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  const reference = Math.random().toString(36).slice(2, 10).toUpperCase();
  return (
    <Card className="flex items-start gap-3 p-5">
      <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" />
      <div className="min-w-0">
        <h1 className="text-base font-semibold">This module could not be loaded</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {message ?? "Try again, or return to the dashboard if the issue continues."}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">Reference {reference}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {onRetry && (
            <Button size="sm" onClick={onRetry}>
              <RotateCcw className="mr-1 h-4 w-4" />
              Retry
            </Button>
          )}
          <Button size="sm" variant="outline" asChild>
            <a href="/admin">Dashboard</a>
          </Button>
        </div>
      </div>
    </Card>
  );
}

export class AdminModuleErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error(error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorRecoveryPanel
          message={import.meta.env.DEV ? this.state.error.message : undefined}
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
