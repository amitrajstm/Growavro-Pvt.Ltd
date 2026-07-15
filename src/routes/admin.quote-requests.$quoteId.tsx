import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Mail, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/PageHeader";
import {
  DetailGrid,
  DetailItem,
  NotesCard,
  RecordStatusBadge,
} from "@/components/admin/Phase2BAdmin";
import { detailValue } from "@/components/admin/phase2b-utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AdminApiError,
  quoteRequestsRepo,
  useQuoteRequestRecord,
} from "@/features/admin/repositories";
import { QUOTE_REQUEST_STATUS_LABELS, type QuoteRequestStatus } from "@/features/admin/types";

export const Route = createFileRoute("/admin/quote-requests/$quoteId")({
  head: () => ({
    meta: [
      { title: "Quote request - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: QuoteRequestDetailPage,
});

function QuoteRequestDetailPage() {
  const { quoteId } = Route.useParams();
  const { record: quote, loading, error } = useQuoteRequestRecord(quoteId);
  const navigate = useNavigate();
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  if (loading) return <div role="status" aria-label="Loading" className="py-12" />;
  if (error || !quote) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/quote-requests">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Link>
        </Button>
        <Card className="p-6 text-sm text-muted-foreground">
          {error ?? "Quote request not found."}
        </Card>
      </div>
    );
  }

  const showError = (caught: unknown) =>
    toast.error(caught instanceof AdminApiError ? caught.message : "Unable to update quote.");

  return (
    <div className="space-y-6">
      <PageHeader
        title={quote.name}
        description={`Quote for ${quote.service} submitted ${new Date(
          quote.createdAt,
        ).toLocaleString()}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/quote-requests">
                <ArrowLeft className="mr-1 h-4 w-4" />
                Back
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`mailto:${quote.email}`}>
                <Mail className="mr-1 h-4 w-4" />
                Email
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                try {
                  await quoteRequestsRepo.convertToLead(quote.id);
                  toast.success("Quote converted to lead");
                } catch (caught) {
                  showError(caught);
                }
              }}
            >
              Convert to lead
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                try {
                  const result = await quoteRequestsRepo.convertToClient(quote.id);
                  toast.success("Quote converted to client");
                  navigate({
                    to: "/admin/clients/$clientId",
                    params: { clientId: result.client.id },
                  });
                } catch (caught) {
                  showError(caught);
                }
              }}
            >
              <UserPlus className="mr-1 h-4 w-4" />
              Convert client
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="p-4">
            <div className="mb-4 flex flex-wrap gap-2">
              <RecordStatusBadge label={QUOTE_REQUEST_STATUS_LABELS[quote.status]} />
              {quote.leadId && <RecordStatusBadge label="Lead linked" tone="good" />}
              {quote.clientId && <RecordStatusBadge label="Client linked" tone="good" />}
            </div>
            <DetailGrid>
              <DetailItem label="Email" value={quote.email} />
              <DetailItem label="Phone" value={detailValue(quote.phone)} />
              <DetailItem label="Company" value={detailValue(quote.company)} />
              <DetailItem label="Country" value={detailValue(quote.country)} />
              <DetailItem label="Service" value={quote.service} />
              <DetailItem label="Budget" value={detailValue(quote.budget)} />
              <DetailItem label="Timeline" value={detailValue(quote.timeline)} />
              <DetailItem
                label="Preferred contact"
                value={detailValue(quote.preferredContactMethod)}
              />
            </DetailGrid>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-semibold">Original request</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6">
              {quote.message ?? "No additional description provided."}
            </p>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-semibold">Quote controls</h2>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={quote.status}
                onValueChange={async (status: QuoteRequestStatus) => {
                  try {
                    await quoteRequestsRepo.update(quote.id, { status });
                    toast.success("Quote status updated");
                  } catch (caught) {
                    showError(caught);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(QUOTE_REQUEST_STATUS_LABELS) as QuoteRequestStatus[]).map(
                    (status) => (
                      <SelectItem key={status} value={status}>
                        {QUOTE_REQUEST_STATUS_LABELS[status]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Proposal status</Label>
              <Select
                value={quote.proposalStatus}
                onValueChange={async (proposalStatus: typeof quote.proposalStatus) => {
                  try {
                    await quoteRequestsRepo.update(quote.id, { proposalStatus });
                    toast.success("Proposal status updated");
                  } catch (caught) {
                    showError(caught);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["not-started", "drafting", "sent", "accepted", "rejected"].map((item) => (
                    <SelectItem key={item} value={item}>
                      {item.replace(/-/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="estimatedAmount">Estimated amount</Label>
              <Input
                id="estimatedAmount"
                type="number"
                min="0"
                defaultValue={quote.estimatedAmount ?? ""}
                onBlur={async (event) => {
                  const value = event.currentTarget.value;
                  if (!value) return;
                  try {
                    await quoteRequestsRepo.update(quote.id, {
                      estimatedAmount: Number(value),
                    });
                    toast.success("Estimate saved");
                  } catch (caught) {
                    showError(caught);
                  }
                }}
              />
            </div>
          </Card>
          <NotesCard
            notes={quote.internalNotes}
            value={note}
            onChange={setNote}
            saving={savingNote}
            onSubmit={async () => {
              if (!note.trim()) return;
              setSavingNote(true);
              try {
                await quoteRequestsRepo.addNote(quote.id, note);
                toast.success("Note added");
                setNote("");
              } catch (caught) {
                showError(caught);
              } finally {
                setSavingNote(false);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
