import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card } from "@/components/ui/card";

export interface DashboardMonthlyPoint {
  month: string;
  projects: number;
  leads: number;
}

export interface DashboardStatusPoint {
  name: string;
  value: number;
  key: string;
}

export interface DashboardServiceDemandPoint {
  name: string;
  demand: number;
}

const PIE_COLORS = ["#22C55E", "#16A34A", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444"];

const tooltipStyle = {
  background: "hsl(var(--card))",
  borderColor: "hsl(var(--border))",
  borderRadius: 8,
  fontSize: 12,
};

export function AdminDashboardCharts({
  monthlyData,
  statusData,
}: {
  monthlyData: DashboardMonthlyPoint[];
  statusData: DashboardStatusPoint[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="min-w-0 overflow-hidden p-5 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Monthly activity</h2>
          <span className="text-xs text-muted-foreground">Last 6 months</span>
        </div>
        <p className="sr-only">
          Monthly activity:{" "}
          {monthlyData
            .map((row) => `${row.month}: ${row.projects} projects, ${row.leads} leads`)
            .join(", ")}
        </p>
        <div className="h-64 min-w-0 overflow-hidden" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="projects"
                stroke="#22C55E"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="leads"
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
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

export function AdminServiceDemandChart({
  serviceDemand,
}: {
  serviceDemand: DashboardServiceDemandPoint[];
}) {
  return (
    <div className="h-56 min-w-0 overflow-hidden" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={serviceDemand} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="demand" fill="#22C55E" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
