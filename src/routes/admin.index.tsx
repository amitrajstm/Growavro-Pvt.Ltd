import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  FolderKanban,
  PackageCheck,
  Plus,
  ExternalLink,
  Sparkles,
  ArrowUpRight,
  Activity,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import { PageHeader } from "@/components/admin/PageHeader";
import { MetricCard } from "@/components/admin/MetricCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useDeliveries, useProjects, useServices } from "@/features/admin/repositories";
import { PROJECT_STATUSES } from "@/features/admin/types";
import { useAuth } from "@/features/auth/auth-context";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Growavro Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user } = useAuth();
  const services = useServices();
  const projects = useProjects();
  const deliveries = useDeliveries();

  const metrics = useMemo(() => {
    const publishedServices = services.filter((s) => s.published).length;
    const activeProjects = projects.filter(
      (p) => !["delivered", "cancelled"].includes(p.status),
    ).length;
    const completedProjects = projects.filter((p) => p.status === "delivered").length;
    const pendingDeliveries = deliveries.filter((d) => !d.deliveredAt).length;
    const inReview = projects.filter((p) => p.status === "review").length;
    const avgProgress = deliveries.length
      ? Math.round(deliveries.reduce((s, d) => s + d.overallProgress, 0) / deliveries.length)
      : 0;
    const mockRevenue = completedProjects * 4500 + activeProjects * 1200;
    return {
      totalServices: services.length,
      publishedServices,
      activeProjects,
      completedProjects,
      pendingDeliveries,
      inReview,
      avgProgress,
      mockRevenue,
    };
  }, [services, projects, deliveries]);

  const statusData = useMemo(
    () =>
      PROJECT_STATUSES.map((s) => ({
        name: s.label,
        value: projects.filter((p) => p.status === s.value).length,
        key: s.value,
      })).filter((r) => r.value > 0),
    [projects],
  );

  const monthlyData = useMemo(() => {
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const now = new Date();
    return Array.from({ length: 6 }).map((_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return {
        month: months[d.getMonth()],
        projects: Math.max(1, Math.round((projects.length / 6) * (0.6 + i * 0.15))),
        revenue: 2000 + i * 1400 + (i % 2 ? 500 : 0),
      };
    });
  }, [projects]);

  const serviceDemand = useMemo(
    () =>
      services
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .slice(0, 6)
        .map((s) => ({
          name: s.title.length > 14 ? s.title.slice(0, 12) + "…" : s.title,
          demand:
            projects.filter((p) => p.services.includes(s.title)).length + (s.featured ? 2 : 0),
        })),
    [services, projects],
  );

  const PIE_COLORS = [
    "#22C55E",
    "#16A34A",
    "#3B82F6",
    "#8B5CF6",
    "#F59E0B",
    "#EF4444",
    "#06B6D4",
    "#EC4899",
    "#84CC16",
    "#A855F7",
  ];

  const recentProjects = [...projects]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);

  const upcomingDeliveries = deliveries
    .map((d) => ({ d, p: projects.find((p) => p.id === d.projectId) }))
    .filter((x) => x.p && !x.d.deliveredAt && x.p!.expectedDeliveryDate)
    .sort((a, b) => a.p!.expectedDeliveryDate.localeCompare(b.p!.expectedDeliveryDate))
    .slice(0, 5);

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name.split(" ")[0] ?? "Admin"}`}
        description="Growavro operations at a glance."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <a href="/" target="_blank" rel="noreferrer">
                <ExternalLink className="mr-1.5 h-4 w-4" /> View site
              </a>
            </Button>
            <Button asChild size="sm">
              <Link to="/admin/services/new">
                <Plus className="mr-1.5 h-4 w-4" /> Add Service
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-4">
        <MetricCard
          label="Total Services"
          value={metrics.totalServices}
          hint={`${metrics.publishedServices} published`}
          icon={Briefcase}
          accent="brand"
        />
        <MetricCard
          label="Active Projects"
          value={metrics.activeProjects}
          hint={`${metrics.inReview} in review`}
          icon={FolderKanban}
          accent="sky"
        />
        <MetricCard
          label="Completed"
          value={metrics.completedProjects}
          icon={CheckCircle2}
          accent="brand"
        />
        <MetricCard
          label="Pending Deliveries"
          value={metrics.pendingDeliveries}
          icon={PackageCheck}
          accent="amber"
        />
        <MetricCard
          label="Avg. Progress"
          value={`${metrics.avgProgress}%`}
          icon={Activity}
          accent="violet"
        />
        <MetricCard
          label="Monthly Mock Revenue"
          value={`$${metrics.mockRevenue.toLocaleString()}`}
          hint="Simulated"
          icon={DollarSign}
          accent="brand"
        />
        <MetricCard label="Projects in Review" value={metrics.inReview} icon={Clock} accent="sky" />
        <MetricCard
          label="Published Services"
          value={metrics.publishedServices}
          icon={Sparkles}
          accent="brand"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 overflow-hidden p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Monthly project activity</h2>
            <span className="text-xs text-muted-foreground">Last 6 months</span>
          </div>
          <div className="h-64 min-w-0 overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="projects"
                  stroke="#22C55E"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="min-w-0 overflow-hidden p-5">
          <h2 className="mb-4 text-sm font-semibold">Projects by status</h2>
          <p className="sr-only">
            Project status counts:{" "}
            {statusData.length
              ? statusData.map((status) => `${status.name}: ${status.value}`).join(", ")
              : "No projects yet"}
          </p>
          <div className="h-64 min-w-0 overflow-hidden" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  innerRadius={40}
                  rootTabIndex={-1}
                >
                  {statusData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0 overflow-hidden p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Service demand</h2>
          </div>
          <div className="h-56 min-w-0 overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serviceDemand} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="demand" fill="#22C55E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="min-w-0 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent projects</h2>
            <Link
              to="/admin/projects"
              className="text-xs font-medium text-emerald-800 hover:underline dark:text-emerald-300"
            >
              View all
            </Link>
          </div>
          <ul className="divide-y divide-border">
            {recentProjects.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <Link
                    to="/admin/projects/$projectId"
                    params={{ projectId: p.id }}
                    className="truncate text-sm font-medium hover:underline"
                  >
                    {p.title}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.clientName} • {p.industry}
                  </p>
                </div>
                <StatusBadge status={p.status} />
              </li>
            ))}
            {!recentProjects.length && (
              <p className="py-6 text-center text-sm text-muted-foreground">No projects yet.</p>
            )}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Upcoming deliveries</h2>
            <Link
              to="/admin/deliveries"
              className="text-xs font-medium text-emerald-800 hover:underline dark:text-emerald-300"
            >
              Manage
            </Link>
          </div>
          <ul className="divide-y divide-border">
            {upcomingDeliveries.map(({ p, d }) => (
              <li key={d.projectId} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <Link
                    to="/admin/deliveries/$projectId"
                    params={{ projectId: d.projectId }}
                    className="truncate text-sm font-medium hover:underline"
                  >
                    {p!.title}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    Due {p!.expectedDeliveryDate}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                  {d.overallProgress}%
                </span>
              </li>
            ))}
            {!upcomingDeliveries.length && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No pending deliveries.
              </p>
            )}
          </ul>
        </Card>

        <Card className="min-w-0 p-5">
          <h2 className="mb-4 text-sm font-semibold">Quick actions</h2>
          <div className="grid grid-cols-2 gap-2">
            <QuickAction to="/admin/services/new" icon={Plus} label="Add Service" />
            <QuickAction to="/admin/projects/new" icon={Plus} label="Add Project" />
            <QuickAction to="/admin/deliveries" icon={PackageCheck} label="Update Delivery" />
            <QuickAction href="/" icon={ArrowUpRight} label="View Website" external />
          </div>
        </Card>
      </div>
    </div>
  );
}

function QuickAction({
  to,
  href,
  icon: Icon,
  label,
  external,
}: {
  to?: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  external?: boolean;
}) {
  const cls =
    "flex items-center gap-2 rounded-lg border border-border bg-background p-3 text-sm font-medium hover:bg-muted";
  if (href) {
    return (
      <a
        href={href}
        className={cls}
        target={external ? "_blank" : undefined}
        rel={external ? "noreferrer" : undefined}
      >
        <Icon className="h-4 w-4 text-emerald-600" /> {label}
      </a>
    );
  }
  return (
    <Link to={to!} className={cls}>
      <Icon className="h-4 w-4 text-emerald-600" /> {label}
    </Link>
  );
}
