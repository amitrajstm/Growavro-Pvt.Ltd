import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileText,
  FolderKanban,
  Home,
  Lock,
  LogOut,
  Menu,
  PackageCheck,
  UserCircle,
  Wrench,
  MessageSquare,
} from "lucide-react";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { clientApi } from "@/features/client/api";
import { useAuth } from "@/features/auth/auth-context";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/client", label: "Dashboard", icon: Home },
  { to: "/client/projects", label: "Projects", icon: FolderKanban },
  { to: "/client/deliveries", label: "Deliveries", icon: PackageCheck },
  { to: "/client/invoices", label: "Invoices", icon: FileText },
  { to: "/client/payments", label: "Payments", icon: CreditCard },
  { to: "/client/maintenance", label: "Maintenance", icon: Wrench },
  { to: "/client/support", label: "Support", icon: MessageSquare },
  { to: "/client/notifications", label: "Notifications", icon: Bell },
  { to: "/client/profile", label: "Profile", icon: UserCircle },
  { to: "/client/security", label: "Security", icon: Lock },
];

const CRUMB_LABELS: Record<string, string> = {
  client: "Client",
  projects: "Projects",
  deliveries: "Deliveries",
  invoices: "Invoices",
  payments: "Payments",
  maintenance: "Maintenance",
  support: "Support",
  notifications: "Notifications",
  profile: "Profile",
  security: "Security",
  new: "New",
};

function useBreadcrumbs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const segments = pathname.split("/").filter(Boolean);
  return segments.map((segment, index) => ({
    label: CRUMB_LABELS[segment] ?? decodeURIComponent(segment),
    href: `/${segments.slice(0, index + 1).join("/")}`,
    last: index === segments.length - 1,
  }));
}

export function ClientLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem("growavro:client-sidebar-collapsed");
    setCollapsed(stored === "true");
  }, []);

  const persistCollapsed = (value: boolean) => {
    setCollapsed(value);
    window.localStorage.setItem("growavro:client-sidebar-collapsed", String(value));
  };

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-background text-foreground">
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border bg-card transition-[width] lg:block",
          collapsed ? "w-20" : "w-64",
        )}
      >
        <div className="sticky top-0 h-screen">
          <ClientSidebar collapsed={collapsed} onToggle={() => persistCollapsed(!collapsed)} />
        </div>
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-72 p-0 transition-none data-[state=closed]:animate-none data-[state=open]:animate-none"
        >
          <SheetTitle className="sr-only">Client navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Mobile navigation for the Growavro client portal.
          </SheetDescription>
          <ClientSidebar onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <ClientTopbar onOpenSidebar={() => setMobileOpen(true)} />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function ClientSidebar({
  onNavigate,
  collapsed = false,
  onToggle,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { logout } = useAuth();

  const isActive = (to: string) => {
    if (to === "/client") return pathname === "/client";
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <nav className="flex h-full flex-col overflow-y-auto p-3" aria-label="Client navigation">
      <div
        className={cn(
          "mb-3 flex items-center gap-2 px-2 py-2",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        {!collapsed && <BrandLogo size="sidebar" />}
        {onToggle && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={onToggle}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <div className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                collapsed && "justify-center px-2",
                active
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </div>

      <div className="mt-auto space-y-1 pt-6">
        <a
          href="/"
          className={cn(
            "flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
            collapsed && "justify-center px-2",
          )}
          title={collapsed ? "Visit Website" : undefined}
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Visit Website</span>}
        </a>
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            void logout();
          }}
          className={cn(
            "flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
            collapsed && "justify-center px-2",
          )}
          title={collapsed ? "Logout" : undefined}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </nav>
  );
}

function ClientTopbar({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const crumbs = useBreadcrumbs();
  const queryClient = useQueryClient();
  const { user, logout } = useAuth();
  const notifications = useQuery({
    queryKey: ["client", "notifications", "topbar"],
    queryFn: () => clientApi.notifications({ status: "unread" }),
    staleTime: 30_000,
  });

  const unread = notifications.data?.unread ?? 0;
  const notificationRows = useMemo(
    () => notifications.data?.rows ?? [],
    [notifications.data?.rows],
  );

  return (
    <header className="sticky top-0 z-30 flex h-14 min-w-0 items-center gap-3 border-b border-border bg-background/95 px-3 backdrop-blur sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenSidebar}
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </Button>

      <nav
        aria-label="Breadcrumb"
        className="hidden min-w-0 items-center gap-1.5 text-sm text-muted-foreground md:flex"
      >
        {crumbs.map((crumb, index) => (
          <span key={crumb.href} className="flex min-w-0 items-center gap-1.5">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
            {crumb.last ? (
              <span className="truncate font-medium text-foreground">{crumb.label}</span>
            ) : (
              <Link to={crumb.href} className="truncate hover:text-foreground">
                {crumb.label}
              </Link>
            )}
          </span>
        ))}
      </nav>

      <div className="ml-auto flex min-w-0 items-center gap-2">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
              <Bell className="h-4.5 w-4.5" />
              {unread > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-semibold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
              {unread > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => {
                    clientApi
                      .markAllNotificationsRead()
                      .then(() => {
                        void queryClient.invalidateQueries({
                          queryKey: ["client", "notifications"],
                        });
                        toast.success("Notifications marked read");
                      })
                      .catch(() => toast.error("Unable to update notifications"));
                  }}
                >
                  Mark all
                </Button>
              )}
            </div>
            <DropdownMenuSeparator />
            {notificationRows.length === 0 ? (
              <div className="px-2 py-6 text-center text-sm text-muted-foreground">Clear.</div>
            ) : (
              <div className="max-h-80 overflow-y-auto py-1">
                {notificationRows.slice(0, 8).map((notification) => (
                  <DropdownMenuItem key={notification.id} asChild>
                    <a
                      href={notification.href}
                      className="flex cursor-pointer flex-col items-start gap-0.5"
                      onClick={() => {
                        void clientApi.markNotificationRead(notification.id).then(() => {
                          void queryClient.invalidateQueries({
                            queryKey: ["client", "notifications"],
                          });
                        });
                      }}
                    >
                      <span className="text-sm font-medium">{notification.title}</span>
                      {notification.body && (
                        <span className="line-clamp-1 text-xs text-muted-foreground">
                          {notification.body}
                        </span>
                      )}
                    </a>
                  </DropdownMenuItem>
                ))}
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-9 min-w-0 gap-2 px-2" aria-label="Account">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {(user?.name ?? "C").slice(0, 1)}
              </span>
              <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">
                {user?.name}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold">{user?.name}</span>
                <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/client/profile">Profile</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/client/security">Security</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href="/">Visit Website</a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void logout()}>Logout</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
