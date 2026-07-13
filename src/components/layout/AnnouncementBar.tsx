import { Link } from "@tanstack/react-router";
import { ArrowRight, X } from "lucide-react";
import { useEffect, useState } from "react";

export function AnnouncementBar() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    setVisible(sessionStorage.getItem("growavro-ann") !== "hidden");
  }, []);
  if (!visible) return null;
  return (
    <div className="relative bg-primary text-primary-foreground">
      <div className="container-page flex items-center justify-between gap-3 py-2 text-xs sm:text-sm">
        <p className="flex min-w-0 items-center gap-2 truncate">
          <span className="hidden h-1.5 w-1.5 shrink-0 rounded-full bg-brand sm:inline-block" />
          <span className="truncate">
            Helping businesses grow with Web, App, SEO and AI-powered digital strategies.
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <Link
            to="/contact"
            className="inline-flex items-center gap-1 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-foreground transition hover:brightness-110"
          >
            Book a Free Consultation
            <ArrowRight className="h-3 w-3" />
          </Link>
          <button
            aria-label="Dismiss announcement"
            onClick={() => {
              sessionStorage.setItem("growavro-ann", "hidden");
              setVisible(false);
            }}
            className="rounded-full p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
