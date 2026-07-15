import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  Briefcase,
  CreditCard,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  UserCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { useAuth } from "@/features/auth/auth-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTrigger,
  SheetTitle,
} from "@/components/ui/sheet";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/services", label: "Services" },
  { to: "/solutions", label: "Solutions" },
  { to: "/projects", label: "Projects" },
  { to: "/industries", label: "Industries" },
  { to: "/about", label: "About" },
  { to: "/blog", label: "Blog" },
  { to: "/contact", label: "Contact" },
] as const;

export function Header() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const { user, isAuthenticated, isAdmin, initializing, logout } = useAuth();
  const showGetQuote = !initializing && (!user );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function openAuth(mode: "login" | "signup") {
    setAuthMode(mode);
    setAuthOpen(true);
  }

  async function signOut() {
    await logout();
    setOpen(false);
  }

  return (
    <header
      className={`sticky top-0 z-40 w-full border-b transition-all duration-300 ${
        scrolled
          ? "border-border/60 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60]"
          : "border-transparent bg-background"
      }`}
    >
      <div
        className={`container-page flex items-center justify-between gap-4 transition-all ${
          scrolled ? "h-14" : "h-16"
        }`}
      >
        {/* <Logo size="header" /> */}
        <Logo size="header" className="w-36 h-auto" />
        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const active =
              item.to === "/"
                ? pathname === "/"
                : pathname === item.to || pathname.startsWith(item.to + "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-brand" />
                )}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <AuthActions
            user={user}
            isAuthenticated={isAuthenticated}
            isAdmin={isAdmin}
            initializing={initializing}
            onLogin={() => openAuth("login")}
            onSignup={() => openAuth("signup")}
            onLogout={() => void signOut()}
          />
          {showGetQuote && (
            <Button asChild variant="brand" className="hidden md:inline-flex">
              <Link to="/get-quote">
                Get a Quote
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          )}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[85vw] max-w-sm">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SheetDescription className="sr-only">
                Main website navigation links and consultation actions.
              </SheetDescription>
              <div className="mt-2 mb-6">
                <Logo size="mobile" />
              </div>
              <nav className="flex flex-col gap-1">
                {NAV.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-6 space-y-2">
                <MobileAuthActions
                  user={user}
                  isAuthenticated={isAuthenticated}
                  isAdmin={isAdmin}
                  initializing={initializing}
                  onLogin={() => {
                    setOpen(false);
                    openAuth("login");
                  }}
                  onSignup={() => {
                    setOpen(false);
                    openAuth("signup");
                  }}
                  onLogout={() => void signOut()}
                  onNavigate={() => setOpen(false)}
                />
                {showGetQuote && (
                  <Button asChild variant="brand" className="w-full">
                    <Link to="/get-quote" onClick={() => setOpen(false)}>
                      Get a Quote
                    </Link>
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} defaultMode={authMode} />
    </header>
  );
}

function AuthActions({
  user,
  isAuthenticated,
  isAdmin,
  initializing,
  onLogin,
  onSignup,
  onLogout,
}: {
  user: ReturnType<typeof useAuth>["user"];
  isAuthenticated: boolean;
  isAdmin: boolean;
  initializing: boolean;
  onLogin: () => void;
  onSignup: () => void;
  onLogout: () => void;
}) {
  if (initializing) {
    return (
      <div
        aria-hidden
        className="hidden h-9 w-24 animate-pulse rounded-md border border-border bg-muted md:block"
      />
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <>
        <Button variant="outline" className="hidden md:inline-flex" onClick={onLogin}>
          Login
        </Button>
        <Button variant="ghost" className="hidden md:inline-flex" onClick={onSignup}>
          Signup
        </Button>
      </>
    );
  }

  return (
    <>
      {isAdmin && (
        <Button asChild variant="outline" className="hidden md:inline-flex">
          <Link to="/admin">
            <LayoutDashboard className="mr-1 h-4 w-4" />
            Admin Dashboard
          </Link>
        </Button>
      )}
      {user.role === "employee" && (
        <Button asChild variant="outline" className="hidden md:inline-flex">
          <Link to="/admin">
            <LayoutDashboard className="mr-1 h-4 w-4" />
            Employee Workspace
          </Link>
        </Button>
      )}
      {user.role === "client" && (
        <Button asChild variant="outline" className="hidden md:inline-flex">
          <Link to="/client">
            <LayoutDashboard className="mr-1 h-4 w-4" />
            Client Dashboard
          </Link>
        </Button>
      )}
      <AccountMenu user={user} isAdmin={isAdmin} onLogout={onLogout} />
    </>
  );
}

function AccountMenu({
  user,
  isAdmin,
  onLogout,
}: {
  user: NonNullable<ReturnType<typeof useAuth>["user"]>;
  isAdmin: boolean;
  onLogout: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="hidden h-9 gap-2 px-2 md:inline-flex"
          aria-label="Account"
        >
          <Avatar className="h-7 w-7">
            <AvatarImage src={user.avatar} alt="" />
            <AvatarFallback>{initials(user.name)}</AvatarFallback>
          </Avatar>
          <span className="max-w-28 truncate text-sm font-medium">{user.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col">
            <span className="truncate text-sm font-semibold">{user.name}</span>
            <span className="truncate text-xs text-muted-foreground">{user.email}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isAdmin ? (
          <>
            <DropdownMenuItem asChild>
              <Link to="/admin">
                <LayoutDashboard className="mr-2 h-4 w-4" />
                Admin Dashboard
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/admin/profile">
                <UserCircle className="mr-2 h-4 w-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/">
                <Globe2 className="mr-2 h-4 w-4" />
                View Website
              </Link>
            </DropdownMenuItem>
          </>
        ) : user.role === "employee" ? (
          <>
            <DropdownMenuItem asChild>
              <Link to="/admin">
                <LayoutDashboard className="mr-2 h-4 w-4" />
                Employee Workspace
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/admin/profile">
                <UserCircle className="mr-2 h-4 w-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/">
                <Globe2 className="mr-2 h-4 w-4" />
                View Website
              </Link>
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem asChild>
              <Link to="/client">
                <LayoutDashboard className="mr-2 h-4 w-4" />
                Client Dashboard
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/client/projects">
                <Briefcase className="mr-2 h-4 w-4" />
                My Projects
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/client/invoices">
                <CreditCard className="mr-2 h-4 w-4" />
                My Invoices
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/client/support">
                <MessageCircle className="mr-2 h-4 w-4" />
                Support
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/client/profile">
                <UserCircle className="mr-2 h-4 w-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/get-quote">
                Get a Quote
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onLogout}>
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileAuthActions({
  user,
  isAuthenticated,
  isAdmin,
  initializing,
  onLogin,
  onSignup,
  onLogout,
  onNavigate,
}: {
  user: ReturnType<typeof useAuth>["user"];
  isAuthenticated: boolean;
  isAdmin: boolean;
  initializing: boolean;
  onLogin: () => void;
  onSignup: () => void;
  onLogout: () => void;
  onNavigate: () => void;
}) {
  if (initializing) {
    return <div aria-hidden className="h-9 w-full animate-pulse rounded-md bg-muted" />;
  }

  if (!isAuthenticated || !user) {
    return (
      <>
        <Button variant="outline" className="w-full" onClick={onLogin}>
          Login
        </Button>
        <Button variant="outline" className="w-full" onClick={onSignup}>
          Signup
        </Button>
      </>
    );
  }

  return (
    <>
      <div className="rounded-md border border-border px-3 py-2">
        <p className="truncate text-sm font-semibold">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </div>
      {isAdmin ? (
        <>
          <Button asChild variant="outline" className="w-full">
            <Link to="/admin" onClick={onNavigate}>
              Admin Dashboard
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link to="/admin/profile" onClick={onNavigate}>
              Profile
            </Link>
          </Button>
        </>
      ) : user.role === "employee" ? (
        <>
          <Button asChild variant="outline" className="w-full">
            <Link to="/admin" onClick={onNavigate}>
              Employee Workspace
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link to="/admin/profile" onClick={onNavigate}>
              Profile
            </Link>
          </Button>
        </>
      ) : (
        <>
          <Button asChild variant="outline" className="w-full">
            <Link to="/client" onClick={onNavigate}>
              Client Dashboard
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link to="/client/projects" onClick={onNavigate}>
              My Projects
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link to="/client/invoices" onClick={onNavigate}>
              My Invoices
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link to="/client/support" onClick={onNavigate}>
              Support
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link to="/client/profile" onClick={onNavigate}>
              Profile
            </Link>
          </Button>
        </>
      )}
      <Button variant="outline" className="w-full" onClick={onLogout}>
        Logout
      </Button>
    </>
  );
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
