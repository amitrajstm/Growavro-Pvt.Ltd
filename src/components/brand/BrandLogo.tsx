import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const LOGO_SRC = "/Growavro-Logo.png";
const LOGO_WIDTH = 1536;
const LOGO_HEIGHT = 1024;

export type BrandLogoSize = "mobile" | "header" | "sidebar" | "auth" | "footer" | "icon";

const SIZE_CLASS: Record<BrandLogoSize, string> = {
  mobile: "h-11 w-[132px] sm:w-[142px]",
  header: "h-12 w-[150px] sm:w-[168px]",
  sidebar: "h-12 w-[156px]",
  auth: "h-16 w-[188px] sm:w-[204px]",
  footer: "h-13 w-[172px]",
  icon: "h-11 w-11",
};

interface BrandLogoProps {
  className?: string;
  imageClassName?: string;
  linkClassName?: string;
  href?: "/";
  priority?: boolean;
  size?: BrandLogoSize;
}

export function BrandLogo({
  className,
  imageClassName,
  linkClassName,
  href = "/",
  priority = false,
  size = "header",
}: BrandLogoProps) {
  const image = (
    <img
      src={LOGO_SRC}
      alt="Growavro"
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      className={cn("block h-full w-full object-contain", imageClassName)}
    />
  );

  return (
    <Link
      to={href}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-visible",
        SIZE_CLASS[size],
        className,
        linkClassName,
      )}
      aria-label="Growavro home"
    >
      {image}
    </Link>
  );
}

export const GROWAVRO_LOGO_SRC = LOGO_SRC;
