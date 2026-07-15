import { createFileRoute, Link } from "@tanstack/react-router";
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
  contactMessagesRepo,
  useContactMessageRecord,
} from "@/features/admin/repositories";
import { CONTACT_MESSAGE_STATUS_LABELS, type ContactMessageStatus } from "@/features/admin/types";

export const Route = createFileRoute("/admin/contact-messages/$messageId")({
  head: () => ({
    meta: [
      { title: "Contact message - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ContactMessageDetailPage,
});

function ContactMessageDetailPage() {
  const { messageId } = Route.useParams();
  const { record: message, loading, error } = useContactMessageRecord(messageId);
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  if (loading) return <div role="status" aria-label="Loading" className="py-12" />;
  if (error || !message) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/contact-messages">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Link>
        </Button>
        <Card className="p-6 text-sm text-muted-foreground">
          {error ?? "Contact message not found."}
        </Card>
      </div>
    );
  }

  const showError = (caught: unknown) =>
    toast.error(caught instanceof AdminApiError ? caught.message : "Unable to update message.");

  return (
    <div className="space-y-6">
      <PageHeader
        title={message.name}
        description={`Received ${new Date(message.createdAt).toLocaleString()}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/contact-messages">
                <ArrowLeft className="mr-1 h-4 w-4" />
                Back
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`mailto:${message.email}`}>
                <Mail className="mr-1 h-4 w-4" />
                Email
              </a>
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                try {
                  await contactMessagesRepo.convertToLead(message.id);
                  toast.success("Message converted to lead");
                } catch (caught) {
                  showError(caught);
                }
              }}
            >
              <UserPlus className="mr-1 h-4 w-4" />
              Convert to lead
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="p-4">
            <div className="mb-4 flex flex-wrap gap-2">
              <RecordStatusBadge label={CONTACT_MESSAGE_STATUS_LABELS[message.status]} />
              {message.leadId && <RecordStatusBadge label="Lead linked" tone="good" />}
            </div>
            <DetailGrid>
              <DetailItem label="Email" value={message.email} />
              <DetailItem label="Phone" value={detailValue(message.phone)} />
              <DetailItem label="Company" value={detailValue(message.company)} />
              <DetailItem label="Country" value={detailValue(message.country)} />
              <DetailItem label="Service" value={detailValue(message.service)} />
              <DetailItem label="Budget" value={detailValue(message.budget)} />
              <DetailItem label="Timeline" value={detailValue(message.timeline)} />
              <DetailItem
                label="Preferred contact"
                value={detailValue(message.preferredContactMethod)}
              />
            </DetailGrid>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-semibold">Message</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{message.message}</p>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-semibold">Message controls</h2>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={message.status}
                onValueChange={async (status: ContactMessageStatus) => {
                  try {
                    await contactMessagesRepo.update(message.id, { status });
                    toast.success("Message status updated");
                  } catch (caught) {
                    showError(caught);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(CONTACT_MESSAGE_STATUS_LABELS) as ContactMessageStatus[]).map(
                    (status) => (
                      <SelectItem key={status} value={status}>
                        {CONTACT_MESSAGE_STATUS_LABELS[status]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
          </Card>
          <NotesCard
            notes={message.internalNotes}
            value={note}
            onChange={setNote}
            saving={savingNote}
            onSubmit={async () => {
              if (!note.trim()) return;
              setSavingNote(true);
              try {
                await contactMessagesRepo.addNote(message.id, note);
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
