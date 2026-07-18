type SocialKey = "linkedin" | "facebook" | "instagram" | "youtube" | "twitter";

export interface PublicSocialLink {
  key: SocialKey;
  label: string;
  href: string;
}

function envValue(name: string, fallback = ""): string {
  const value = import.meta.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

const whatsappNumber = envValue("VITE_PUBLIC_WHATSAPP_NUMBER").replace(/\D/g, "");
const whatsappUrl = envValue(
  "VITE_PUBLIC_WHATSAPP_URL",
  whatsappNumber ? `https://wa.me/${whatsappNumber}` : "",
);

export const publicSiteConfig = {
  siteName: envValue("VITE_SITE_NAME", "Growavro"),
  siteUrl: stripTrailingSlash(envValue("VITE_SITE_URL")),
  ogImage: envValue("VITE_SITE_OG_IMAGE"),
  twitterHandle: envValue("VITE_PUBLIC_TWITTER_HANDLE"),
  contact: {
    email: envValue("VITE_PUBLIC_CONTACT_EMAIL"),
    phoneDisplay: envValue("VITE_PUBLIC_PHONE_DISPLAY"),
    phoneE164: envValue("VITE_PUBLIC_PHONE_E164"),
    whatsappUrl,
    businessHours: envValue("VITE_PUBLIC_BUSINESS_HOURS", "Mon-Fri, 10am-7pm IST"),
    responseTime: envValue("VITE_PUBLIC_RESPONSE_TIME", "Within 1 business day"),
  },
  serviceRegions: splitList(
    envValue(
      "VITE_PUBLIC_SERVICE_REGIONS",
      "India,United States,Canada,United Kingdom,Australia,Nepal,Global",
    ),
  ),
  socialLinks: [
    {
      key: "linkedin",
      label: "LinkedIn",
      href: envValue("VITE_PUBLIC_LINKEDIN_URL"),
    },
    {
      key: "facebook",
      label: "Facebook",
      href: envValue("VITE_PUBLIC_FACEBOOK_URL"),
    },
    {
      key: "instagram",
      label: "Instagram",
      href: envValue("VITE_PUBLIC_INSTAGRAM_URL"),
    },
    {
      key: "youtube",
      label: "YouTube",
      href: envValue("VITE_PUBLIC_YOUTUBE_URL"),
    },
    {
      key: "twitter",
      label: "X",
      href: envValue("VITE_PUBLIC_TWITTER_URL"),
    },
  ] satisfies PublicSocialLink[],
};

export function serviceRegionsLabel(separator = ", "): string {
  return publicSiteConfig.serviceRegions.join(separator);
}
