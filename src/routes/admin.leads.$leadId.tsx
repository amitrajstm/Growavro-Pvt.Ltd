import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Mail, MessageCircle, UserPlus } from "lucide-react";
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
import { AdminApiError, leadsRepo, useLeadRecord } from "@/features/admin/repositories";
import { LEAD_SOURCE_LABELS, LEAD_STATUS_LABELS, type LeadStatus } from "@/features/admin/types";

export const Route = createFileRoute("/admin/leads/$leadId")({
  head: () => ({
    meta: [
      { title: "Lead detail - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: LeadDetailPage,
});

function LeadDetailPage() {
  const { leadId } = Route.useParams();
  const { record: lead, loading, error } = useLeadRecord(leadId);
  const navigate = useNavigate();
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  if (loading) return <div role="status" aria-label="Loading" className="py-12" />;
  if (error || !lead) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/leads">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Link>
        </Button>
        <Card className="p-6 text-sm text-muted-foreground">{error ?? "Lead not found."}</Card>
      </div>
    );
  }

  const showError = (caught: unknown) => {
    toast.error(caught instanceof AdminApiError ? caught.message : "Unable to update lead.");
  };

  const saveNote = async () => {
    if (!note.trim()) return;
    setSavingNote(true);
    try {
      await leadsRepo.addNote(lead.id, note);
      toast.success("Note added");
      setNote("");
    } catch (caught) {
      showError(caught);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={lead.name}
        description={`${LEAD_SOURCE_LABELS[lead.source]} lead created ${new Date(
          lead.createdAt,
        ).toLocaleDateString()}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/leads">
                <ArrowLeft className="mr-1 h-4 w-4" />
                Back
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`mailto:${lead.email}`}>
                <Mail className="mr-1 h-4 w-4" />
                Email
              </a>
            </Button>
            {lead.phone && (
              <Button asChild variant="outline" size="sm">
                <a
                  href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="mr-1 h-4 w-4" />
                  WhatsApp
                </a>
              </Button>
            )}
            <Button
              size="sm"
              onClick={async () => {
                try {
                  const result = await leadsRepo.convertToClient(lead.id);
                  toast.success("Lead converted to client");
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
              Convert
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="p-4">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <RecordStatusBadge label={LEAD_STATUS_LABELS[lead.status]} />
              <RecordStatusBadge label={LEAD_SOURCE_LABELS[lead.source]} />
              {lead.convertedClientId && <RecordStatusBadge label="Client linked" tone="good" />}
            </div>
            <DetailGrid>
              <DetailItem label="Email" value={lead.email} />
              <DetailItem label="Phone" value={detailValue(lead.phone)} />
              <DetailItem label="Company" value={detailValue(lead.company)} />
              <DetailItem label="Country" value={detailValue(lead.country)} />
              <DetailItem label="Service" value={detailValue(lead.service)} />
              <DetailItem label="Budget" value={detailValue(lead.budget)} />
              <DetailItem label="Timeline" value={detailValue(lead.timeline)} />
              <DetailItem label="Tags" value={lead.tags.length ? lead.tags.join(", ") : "None"} />
              <DetailItem label="Updated" value={new Date(lead.updatedAt).toLocaleString()} />
            </DetailGrid>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-semibold">Source history</h2>
            <div className="mt-3 divide-y divide-border rounded-md border border-border">
              {lead.sourceHistory.map((source, index) => (
                <div key={`${source.source}-${source.sourceId ?? index}`} className="p-3 text-sm">
                  <p className="font-medium">{LEAD_SOURCE_LABELS[source.source]}</p>
                  <p className="text-xs text-muted-foreground">
                    {source.sourceModel ?? "Manual"} -{" "}
                    {new Date(source.submittedAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-semibold">Lead controls</h2>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={lead.status}
                onValueChange={async (value: LeadStatus) => {
                  try {
                    await leadsRepo.update(lead.id, { status: value });
                    toast.success("Lead status updated");
                  } catch (caught) {
                    showError(caught);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((status) => (
                    <SelectItem key={status} value={status}>
                      {LEAD_STATUS_LABELS[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="follow-up">Next follow-up</Label>
              <Input
                id="follow-up"
                type="date"
                defaultValue={lead.nextFollowUpAt?.slice(0, 10) ?? ""}
                onBlur={async (event) => {
                  try {
                    await leadsRepo.update(lead.id, { nextFollowUpAt: event.currentTarget.value });
                    toast.success("Follow-up saved");
                  } catch (caught) {
                    showError(caught);
                  }
                }}
              />
            </div>
          </Card>

          <NotesCard
            notes={lead.notes}
            value={note}
            onChange={setNote}
            onSubmit={saveNote}
            saving={savingNote}
          />
        </div>
      </div>
    </div>
  );
}
