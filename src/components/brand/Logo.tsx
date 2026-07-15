import { BrandLogo } from "./BrandLogo";
import type { BrandLogoSize } from "./BrandLogo";

export function Logo({
  className = "",
  size = "header",
}: {
  className?: string;
  size?: BrandLogoSize;
}) {
  return <BrandLogo className={className} priority size={size} />;
}
