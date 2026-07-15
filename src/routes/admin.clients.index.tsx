import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { RecordStatusBadge } from "@/components/admin/Phase2BAdmin";
import { downloadCsv } from "@/components/admin/phase2b-utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useClients } from "@/features/admin/repositories";
import { CLIENT_STATUS_LABELS, type ClientStatus } from "@/features/admin/types";

export const Route = createFileRoute("/admin/clients/")({
  head: () => ({
    meta: [{ title: "Clients - Growavro Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: ClientsPage,
});

const statuses = Object.keys(CLIENT_STATUS_LABELS) as ClientStatus[];

function ClientsPage() {
  const clients = useClients();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ClientStatus | "all">("all");

  const filtered = useMemo(() => {
    let rows = clients.slice();
    const query = q.trim().toLowerCase();
    if (query) {
      rows = rows.filter((client) =>
        [client.name, client.email, client.company, client.country, client.industry]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query)),
      );
    }
    if (status !== "all") rows = rows.filter((client) => client.status === status);
    rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return rows;
  }, [clients, q, status]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description="View converted leads and project customers without exposing private data publicly."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadCsv(
                `growavro-clients-${new Date().toISOString().slice(0, 10)}.csv`,
                ["name", "email", "company", "country", "industry", "status", "createdAt"],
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
              placeholder="Search clients..."
              className="pl-8"
            />
          </div>
          <Select value={status} onValueChange={(value: ClientStatus | "all") => setStatus(value)}>
            <SelectTrigger className="sm:w-44" aria-label="Filter clients by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {statuses.map((item) => (
                <SelectItem key={item} value={item}>
                  {CLIENT_STATUS_LABELS[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Search}
              title="No clients match your filters"
              description="Converting qualified leads will create client records here."
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">Client</th>
                    <th className="px-4 py-3 text-left">Company</th>
                    <th className="px-4 py-3 text-left">Country</th>
                    <th className="px-4 py-3 text-left">Industry</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((client) => (
                    <tr key={client.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Link
                          to="/admin/clients/$clientId"
                          params={{ clientId: client.id }}
                          className="font-medium hover:underline"
                        >
                          {client.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{client.email}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {client.company ?? "Not provided"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {client.country ?? "Not provided"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {client.industry ?? "Not provided"}
                      </td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge
                          label={CLIENT_STATUS_LABELS[client.status]}
                          tone={client.status === "active" ? "good" : "neutral"}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(client.updatedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {filtered.map((client) => (
                <li key={client.id} className="p-3">
                  <Link
                    to="/admin/clients/$clientId"
                    params={{ clientId: client.id }}
                    className="block text-sm font-medium"
                  >
                    {client.name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {client.email} - {client.company ?? "No company"}
                  </p>
                  <div className="mt-2">
                    <RecordStatusBadge label={CLIENT_STATUS_LABELS[client.status]} />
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
