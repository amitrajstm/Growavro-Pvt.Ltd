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

import { AnalyticsChartCard } from "@/components/admin/phase2d/Phase2DAdmin";
import type { AnalyticsSummaryRecord } from "@/features/admin/phase2d-types";

const PIE_COLORS = ["#22C55E", "#3B82F6", "#F59E0B", "#8B5CF6", "#EF4444", "#06B6D4"];

export function Phase2DAnalyticsCharts({ data }: { data: AnalyticsSummaryRecord }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <AnalyticsChartCard
        title="Revenue by month"
        summary={
          data.series.revenueByMonth.map((row) => `${row.month}: ${row.paid}`).join(", ") ||
          "No revenue"
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.series.revenueByMonth}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="paid" stroke="#22C55E" />
            <Line type="monotone" dataKey="recorded" stroke="#3B82F6" />
          </LineChart>
        </ResponsiveContainer>
      </AnalyticsChartCard>
      <AnalyticsChartCard
        title="Leads by status"
        summary={
          data.series.leadsByStatus.map((row) => `${row.name}: ${row.value}`).join(", ") ||
          "No leads"
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data.series.leadsByStatus} dataKey="value" nameKey="name" outerRadius={90}>
              {data.series.leadsByStatus.map((_, index) => (
                <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </AnalyticsChartCard>
      <AnalyticsChartCard
        title="Projects by status"
        summary={
          data.series.projectsByStatus.map((row) => `${row.name}: ${row.value}`).join(", ") ||
          "No projects"
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.series.projectsByStatus}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" fill="#22C55E" />
          </BarChart>
        </ResponsiveContainer>
      </AnalyticsChartCard>
      <AnalyticsChartCard
        title="Revenue by client"
        summary={
          data.series.revenueByClient.map((row) => `${row.name}: ${row.value}`).join(", ") ||
          "No revenue by client"
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.series.revenueByClient}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" fill="#3B82F6" />
          </BarChart>
        </ResponsiveContainer>
      </AnalyticsChartCard>
    </div>
  );
}
