import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Briefcase,
  FolderKanban,
  PackageCheck,
  UserCircle,
  ExternalLink,
  LogOut,
  Users,
  FileText,
  Star,
  CreditCard,
  BarChart3,
  Settings,
  MessageSquare,
  FileQuestion,
  Newspaper,
  Images,
  Mail,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useAuth } from "@/features/auth/auth-context";
import { permissionAllows, type PermissionModule } from "@/lib/employee-permissions";
import { cn } from "@/lib/utils";

interface NavItem {
  to?: string;
  href?: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
  badge?: string;
  external?: boolean;
  module?: PermissionModule;
  adminOnly?: boolean;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [{ to: "/admin", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" }],
  },
  {
    label: "Sales",
    items: [
      { to: "/admin/leads", label: "Leads", icon: Users, module: "leads" },
      {
        to: "/admin/contact-messages",
        label: "Contact Messages",
        icon: MessageSquare,
        module: "contact-messages",
      },
      {
        to: "/admin/quote-requests",
        label: "Quote Requests",
        icon: FileQuestion,
        module: "quote-requests",
      },
    ],
  },
  {
    label: "Content",
    items: [
      { to: "/admin/blog", label: "Blog CMS", icon: FileText, module: "blog" },
      { to: "/admin/testimonials", label: "Testimonials", icon: Star, module: "testimonials" },
      { to: "/admin/team", label: "Team", icon: Users, module: "team" },
      { to: "/admin/media", label: "Media Library", icon: Images, module: "media" },
      { to: "/admin/trusted-brands", label: "Trusted Brands", icon: Star, module: "content" },
    ],
  },
  {
    label: "Projects",
    items: [
      { to: "/admin/services", label: "Services", icon: Briefcase, module: "content" },
      { to: "/admin/projects", label: "Projects", icon: FolderKanban, module: "projects" },
      {
        to: "/admin/deliveries",
        label: "Project Deliveries",
        icon: PackageCheck,
        module: "deliveries",
      },
    ],
  },
  {
    label: "Customers/Users",
    items: [
      { to: "/admin/clients", label: "Clients", icon: Users, module: "clients" },
      { to: "/admin/users", label: "Users", icon: Users, adminOnly: true },
      { to: "/admin/employees", label: "Employees", icon: UserCircle, adminOnly: true },
    ],
  },
  {
    label: "Finance",
    items: [
      { to: "/admin/payments", label: "Payments", icon: CreditCard, module: "payments" },
      { to: "/admin/invoices", label: "Invoices", icon: FileText, module: "invoices" },
      {
        to: "/admin/maintenance-plans",
        label: "Maintenance Plans",
        icon: PackageCheck,
        module: "maintenance",
      },
    ],
  },
  {
    label: "Growth",
    items: [
      { to: "/admin/newsletter", label: "Newsletter", icon: Mail, module: "newsletter" },
      { to: "/admin/analytics", label: "Analytics", icon: BarChart3, module: "analytics" },
    ],
  },
  {
    label: "Settings",
    items: [
      { to: "/admin/seo-settings", label: "SEO Settings", icon: Settings, adminOnly: true },
      { to: "/admin/website-settings", label: "Website Settings", icon: Settings, adminOnly: true },
      { to: "/admin/profile", label: "Profile", icon: UserCircle },
    ],
  },
];

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { logout, user } = useAuth();
  const permissions = user?.employeeAccess?.permissions ?? [];
  const isAdmin = user?.role === "admin";

  const isActive = (to: string) => {
    if (to === "/admin") return pathname === "/admin";
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <nav className="flex h-full flex-col gap-1 overflow-y-auto p-3" aria-label="Admin navigation">
      <div className="mb-2 flex items-center gap-2 px-2 py-2">
        <BrandLogo size="sidebar" />
        <div className="min-w-0">
          <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
            Admin panel
          </p>
        </div>
      </div>

      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => {
          if (isAdmin) return true;
          if (item.adminOnly) return false;
          if (!item.module) return true;
          return permissionAllows(permissions, item.module, "view");
        });
        if (!items.length) return null;
        return (
          <div key={group.label} className="mt-4">
            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </div>
            <div className="mt-1 space-y-1">
              {items.map((item) => {
                const Icon = item.icon;
                const active = item.to ? isActive(item.to) : false;
                if (item.disabled || !item.to) {
                  return (
                    <div
                      key={item.label}
                      className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground/50"
                      aria-disabled="true"
                      title="Coming soon"
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.badge && (
                        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider">
                          {item.badge}
                        </span>
                      )}
                    </div>
                  );
                }
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className="mt-auto flex flex-col gap-1 pt-6">
        <a
          href="/"
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>View Website</span>
        </a>
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            logout();
          }}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </nav>
  );
}
