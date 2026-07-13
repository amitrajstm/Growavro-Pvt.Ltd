import { Link, useRouterState } from "@tanstack/react-router";
import { Menu, Bell, Search, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/features/auth/auth-context";
import { refreshAdminData } from "@/features/admin/repositories";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { toast } from "sonner";

const CRUMB_LABEL: Record<string, string> = {
  admin: "Admin",
  services: "Services",
  projects: "Projects",
  deliveries: "Deliveries",
  profile: "Profile",
  new: "New",
  edit: "Edit",
};

function useBreadcrumbs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const segments = pathname.split("/").filter(Boolean);
  return segments.map((seg, i) => ({
    label: CRUMB_LABEL[seg] ?? decodeURIComponent(seg),
    href: "/" + segments.slice(0, i + 1).join("/"),
    last: i === segments.length - 1,
  }));
}

export function AdminTopbar({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const crumbs = useBreadcrumbs();
  const { user, logout } = useAuth();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/95 px-3 backdrop-blur sm:px-6">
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
        {crumbs.map((c, i) => (
          <span key={c.href} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
            {c.last ? (
              <span className="truncate font-medium text-foreground">{c.label}</span>
            ) : (
              <Link to={c.href} className="truncate hover:text-foreground">
                {c.label}
              </Link>
            )}
          </span>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search  (⌘K)"
            className="h-9 w-56 pl-8"
            onFocus={() => setCmdOpen(true)}
            aria-label="Global search"
            readOnly
          />
        </div>

        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Notifications">
              <Bell className="h-4.5 w-4.5" size={18} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div className="px-2 py-6 text-center text-sm text-muted-foreground">
              You're all caught up.
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-9 gap-2 px-2" aria-label="Account">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {(user?.name ?? "A").slice(0, 1)}
              </span>
              <span className="hidden text-sm font-medium sm:inline">{user?.name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col">
                <span className="text-sm font-semibold">{user?.name}</span>
                <span className="text-xs text-muted-foreground">{user?.email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/admin/profile">Profile</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href="/">View public site</a>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setConfirmReset(true);
              }}
            >
              Refresh admin data
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {/* command menu placeholder — search UI kept simple in Phase 2A */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="mx-auto mt-24 max-w-lg rounded-xl border border-border bg-card p-4 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Quick nav
            </p>
            <div className="grid gap-1">
              <Link
                to="/admin"
                onClick={() => setCmdOpen(false)}
                className="rounded px-3 py-2 text-sm hover:bg-muted"
              >
                Dashboard
              </Link>
              <Link
                to="/admin/services"
                onClick={() => setCmdOpen(false)}
                className="rounded px-3 py-2 text-sm hover:bg-muted"
              >
                Services
              </Link>
              <Link
                to="/admin/projects"
                onClick={() => setCmdOpen(false)}
                className="rounded px-3 py-2 text-sm hover:bg-muted"
              >
                Projects
              </Link>
              <Link
                to="/admin/deliveries"
                onClick={() => setCmdOpen(false)}
                className="rounded px-3 py-2 text-sm hover:bg-muted"
              >
                Deliveries
              </Link>
            </div>
            <p className="mt-3 text-[10px] text-muted-foreground">Press Esc to close</p>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Refresh admin data?"
        description="This reloads services, projects and deliveries from the MongoDB-backed API."
        confirmLabel="Refresh"
        onConfirm={async () => {
          try {
            await refreshAdminData();
            setConfirmReset(false);
            toast.success("Admin data refreshed");
          } catch {
            toast.error("Unable to refresh admin data");
          }
        }}
      />
    </header>
  );
}
