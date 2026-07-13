import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      to="/"
      className={`group inline-flex items-center gap-2 ${className}`}
      aria-label="Growavro home"
    >
      <span className="relative grid h-9 w-9 place-items-center rounded-xl gradient-brand text-brand-foreground shadow-elegant">
        <Sparkles className="h-5 w-5" strokeWidth={2.5} />
      </span>
      <span className="font-display text-xl font-extrabold tracking-tight">
        Growa<span className="text-gradient-brand">vro</span>
      </span>
    </Link>
  );
}
