import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Briefcase,
  FolderKanban,
  PackageCheck,
  UserCircle,
  ExternalLink,
  LogOut,
  Sparkles,
  Users,
  FileText,
  Star,
  CreditCard,
  BarChart3,
  Settings,
} from "lucide-react";
import { useAuth } from "@/features/auth/auth-context";
import { cn } from "@/lib/utils";

interface NavItem {
  to?: string;
  href?: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
  badge?: string;
  external?: boolean;
}

const PRIMARY: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/services", label: "Services", icon: Briefcase },
  { to: "/admin/projects", label: "Projects", icon: FolderKanban },
  { to: "/admin/deliveries", label: "Project Deliveries", icon: PackageCheck },
  { to: "/admin/profile", label: "Profile", icon: UserCircle },
];

const PHASE_2B: NavItem[] = [
  { label: "Leads", icon: Users, disabled: true, badge: "Soon" },
  { label: "Blog CMS", icon: FileText, disabled: true, badge: "Soon" },
  { label: "Testimonials", icon: Star, disabled: true, badge: "Soon" },
  { label: "Users", icon: Users, disabled: true, badge: "Soon" },
  { label: "Payments", icon: CreditCard, disabled: true, badge: "Soon" },
  { label: "Analytics", icon: BarChart3, disabled: true, badge: "Soon" },
  { label: "Settings", icon: Settings, disabled: true, badge: "Soon" },
];

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { logout } = useAuth();

  const isActive = (to: string) => {
    if (to === "/admin") return pathname === "/admin";
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <nav className="flex h-full flex-col gap-1 overflow-y-auto p-3" aria-label="Admin navigation">
      <div className="mb-2 flex items-center gap-2 px-2 py-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500 text-white">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">Growavro</p>
          <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
            Admin panel
          </p>
        </div>
      </div>

      <div className="mt-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Manage
      </div>
      {PRIMARY.map((item) => {
        const Icon = item.icon;
        const active = item.to ? isActive(item.to) : false;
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

      <div className="mt-6 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Phase 2B
      </div>
      {PHASE_2B.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground/50"
            aria-disabled="true"
            title="Coming in Phase 2B"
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
