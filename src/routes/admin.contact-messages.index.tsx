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
import {
  AdminApiError,
  contactMessagesRepo,
  useContactMessages,
} from "@/features/admin/repositories";
import { CONTACT_MESSAGE_STATUS_LABELS, type ContactMessageStatus } from "@/features/admin/types";

export const Route = createFileRoute("/admin/contact-messages/")({
  head: () => ({
    meta: [
      { title: "Contact messages - Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ContactMessagesPage,
});

const statuses = Object.keys(CONTACT_MESSAGE_STATUS_LABELS) as ContactMessageStatus[];

function ContactMessagesPage() {
  const messages = useContactMessages();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ContactMessageStatus | "all">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    let rows = messages.slice();
    const query = q.trim().toLowerCase();
    if (query) {
      rows = rows.filter((message) =>
        [message.name, message.email, message.company, message.service, message.message]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query)),
      );
    }
    if (status !== "all") rows = rows.filter((message) => message.status === status);
    rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return rows;
  }, [messages, q, status]);

  const visibleIds = filtered.map((message) => message.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const showError = (error: unknown) =>
    toast.error(error instanceof AdminApiError ? error.message : "Unable to update messages.");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contact messages"
        description="Review, classify, archive and convert public contact submissions."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadCsv(
                `growavro-contact-messages-${new Date().toISOString().slice(0, 10)}.csv`,
                ["name", "email", "company", "service", "status", "createdAt"],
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
              placeholder="Search name, email, company or message..."
              className="pl-8"
            />
          </div>
          <Select
            value={status}
            onValueChange={(value: ContactMessageStatus | "all") => setStatus(value)}
          >
            <SelectTrigger className="sm:w-44" aria-label="Filter contact messages by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {statuses.map((item) => (
                <SelectItem key={item} value={item}>
                  {CONTACT_MESSAGE_STATUS_LABELS[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/50 px-4 py-2 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await contactMessagesRepo.bulkUpdate([...selected], { status: "read" });
                  toast.success("Messages marked read");
                  setSelected(new Set());
                } catch (error) {
                  showError(error);
                }
              }}
            >
              Mark read
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await contactMessagesRepo.bulkUpdate([...selected], { status: "archived" });
                  toast.success("Messages archived");
                  setSelected(new Set());
                } catch (error) {
                  showError(error);
                }
              }}
            >
              Archive
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={async () => {
                try {
                  await contactMessagesRepo.bulkDelete([...selected]);
                  toast.success("Messages deleted");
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
            <EmptyState icon={Search} title="No contact messages match your filters" />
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
                    <th className="px-4 py-3 text-left">Sender</th>
                    <th className="px-4 py-3 text-left">Service</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((message) => (
                    <tr key={message.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={selected.has(message.id)}
                          onCheckedChange={(checked) =>
                            setSelected((prev) => {
                              const next = new Set(prev);
                              if (checked) next.add(message.id);
                              else next.delete(message.id);
                              return next;
                            })
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to="/admin/contact-messages/$messageId"
                          params={{ messageId: message.id }}
                          className="font-medium hover:underline"
                        >
                          {message.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{message.email}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {message.service ?? "Not specified"}
                      </td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge label={CONTACT_MESSAGE_STATUS_LABELS[message.status]} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(message.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {filtered.map((message) => (
                <li key={message.id} className="p-3">
                  <Link
                    to="/admin/contact-messages/$messageId"
                    params={{ messageId: message.id }}
                    className="block text-sm font-medium"
                  >
                    {message.name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {message.email} - {message.service ?? "No service"}
                  </p>
                  <div className="mt-2">
                    <RecordStatusBadge label={CONTACT_MESSAGE_STATUS_LABELS[message.status]} />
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
