import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { RecordStatusBadge } from "@/components/admin/Phase2BAdmin";
import { downloadCsv } from "@/components/admin/phase2b-utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminApiError, quoteRequestsRepo, useQuoteRequests } from "@/features/admin/repositories";
import { QUOTE_REQUEST_STATUS_LABELS, type QuoteRequestStatus } from "@/features/admin/types";

export const Route = createFileRoute("/admin/quote-requests/")({
  head: () => ({
    meta: [
      { title: "Quote requests - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: QuoteRequestsPage,
});

const statuses = Object.keys(QUOTE_REQUEST_STATUS_LABELS) as QuoteRequestStatus[];

function QuoteRequestsPage() {
  const quotes = useQuoteRequests();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<QuoteRequestStatus | "all">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    let rows = quotes.slice();
    const query = q.trim().toLowerCase();
    if (query) {
      rows = rows.filter((quote) =>
        [quote.name, quote.email, quote.company, quote.service, quote.message]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query)),
      );
    }
    if (status !== "all") rows = rows.filter((quote) => quote.status === status);
    rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return rows;
  }, [quotes, q, status]);

  const visibleIds = filtered.map((quote) => quote.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const showError = (error: unknown) =>
    toast.error(error instanceof AdminApiError ? error.message : "Unable to update quotes.");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quote requests"
        description="Review multi-step quote submissions and move qualified requests into sales."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadCsv(
                `growavro-quote-requests-${new Date().toISOString().slice(0, 10)}.csv`,
                [
                  "name",
                  "email",
                  "company",
                  "service",
                  "budget",
                  "timeline",
                  "status",
                  "createdAt",
                ],
                filtered,
              )
            }
          >
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search name, email, company, service..."
              className="pl-8"
            />
          </div>
          <Select
            value={status}
            onValueChange={(value: QuoteRequestStatus | "all") => setStatus(value)}
          >
            <SelectTrigger className="sm:w-48" aria-label="Filter quote requests by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {statuses.map((item) => (
                <SelectItem key={item} value={item}>
                  {QUOTE_REQUEST_STATUS_LABELS[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/50 px-4 py-2 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <Select
              onValueChange={async (value: QuoteRequestStatus) => {
                try {
                  await quoteRequestsRepo.bulkUpdate([...selected], { status: value });
                  toast.success("Quote status updated");
                  setSelected(new Set());
                } catch (error) {
                  showError(error);
                }
              }}
            >
              <SelectTrigger className="h-8 w-48" aria-label="Set bulk quote status">
                <SelectValue placeholder="Set status" />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((item) => (
                  <SelectItem key={item} value={item}>
                    {QUOTE_REQUEST_STATUS_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="destructive"
              onClick={async () => {
                try {
                  await quoteRequestsRepo.bulkDelete([...selected]);
                  toast.success("Quote requests deleted");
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
            <EmptyState icon={Search} title="No quote requests match your filters" />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={() =>
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (allSelected) visibleIds.forEach((id) => next.delete(id));
                            else visibleIds.forEach((id) => next.add(id));
                            return next;
                          })
                        }
                      />
                    </th>
                    <th className="px-4 py-3 text-left">Requester</th>
                    <th className="px-4 py-3 text-left">Service</th>
                    <th className="px-4 py-3 text-left">Budget</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((quote) => (
                    <tr key={quote.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={selected.has(quote.id)}
                          onCheckedChange={(checked) =>
                            setSelected((prev) => {
                              const next = new Set(prev);
                              if (checked) next.add(quote.id);
                              else next.delete(quote.id);
                              return next;
                            })
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to="/admin/quote-requests/$quoteId"
                          params={{ quoteId: quote.id }}
                          className="font-medium hover:underline"
                        >
                          {quote.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{quote.email}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{quote.service}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {quote.budget ?? "Not specified"}
                      </td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge label={QUOTE_REQUEST_STATUS_LABELS[quote.status]} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(quote.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {filtered.map((quote) => (
                <li key={quote.id} className="p-3">
                  <Link
                    to="/admin/quote-requests/$quoteId"
                    params={{ quoteId: quote.id }}
                    className="block text-sm font-medium"
                  >
                    {quote.name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {quote.email} - {quote.service}
                  </p>
                  <div className="mt-2">
                    <RecordStatusBadge label={QUOTE_REQUEST_STATUS_LABELS[quote.status]} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
