export interface Project {
  slug: string;
  title: string;
  client: string;
  country: string;
  industry: string;
  services: string[];
  technologies: string[];
  result: string;
  cover: string; // gradient key
  featured?: boolean;
  challenge: string;
  solution: string;
  features: string[];
  stats: { label: string; value: string }[];
  timeline: { phase: string; date: string }[];
  testimonial?: { quote: string; name: string; role: string };
}

export const projects: Project[] = [
  {
    slug: "urban-marketplace",
    title: "Urban Service Marketplace",
    client: "UrbanLink",
    country: "India",
    industry: "Marketplace",
    services: ["Web App", "Payment Gateway", "SEO", "Admin Dashboard"],
    technologies: ["Next.js", "MongoDB", "Razorpay", "Tailwind"],
    result: "3.4x qualified leads in 6 months",
    cover: "from-emerald-500/30 to-teal-500/20",
    featured: true,
    challenge:
      "A regional home-services brand needed to unify 40+ local providers under one bookable platform with transparent pricing and a lightweight admin.",
    solution:
      "We designed a two-sided marketplace with instant booking, provider onboarding, in-platform payments and a full admin dashboard for operations.",
    features: [
      "Instant booking with provider matching",
      "In-platform payments and refunds",
      "Provider ratings and reviews",
      "Admin dashboard with KPIs and exports",
    ],
    stats: [
      { label: "Qualified leads", value: "3.4x" },
      { label: "Booking completion", value: "72%" },
      { label: "Avg. page load", value: "1.1s" },
    ],
    timeline: [
      { phase: "Discovery", date: "Week 1" },
      { phase: "Design", date: "Week 2–3" },
      { phase: "Development", date: "Week 4–8" },
      { phase: "Launch", date: "Week 9" },
    ],
    testimonial: {
      quote:
        "Growavro built the platform we couldn't build in-house — and it paid back in one quarter.",
      name: "Ritika Menon",
      role: "COO, UrbanLink",
    },
  },
  {
    slug: "care-clinic-platform",
    title: "Healthcare Appointment Platform",
    client: "CareClinic Network",
    country: "United States",
    industry: "Healthcare",
    services: ["Web App", "Mobile App", "HIPAA-friendly infra"],
    technologies: ["Next.js", "React Native", "Node.js", "AWS"],
    result: "62% reduction in no-shows",
    cover: "from-sky-500/30 to-indigo-500/20",
    featured: true,
    challenge:
      "A multi-location clinic network was losing revenue to no-shows and phone-line congestion, with no self-serve booking.",
    solution:
      "We shipped a patient app and provider dashboard with SMS/WhatsApp reminders, insurance intake and slot-based scheduling.",
    features: [
      "Multi-location booking",
      "Automated SMS + WhatsApp reminders",
      "Provider availability rules",
      "Insurance intake forms",
    ],
    stats: [
      { label: "No-show reduction", value: "62%" },
      { label: "Self-serve bookings", value: "81%" },
      { label: "Avg. rebook time", value: "< 40s" },
    ],
    timeline: [
      { phase: "Discovery", date: "Week 1–2" },
      { phase: "Design", date: "Week 3–4" },
      { phase: "Development", date: "Week 5–12" },
      { phase: "Launch", date: "Week 13" },
    ],
  },
  {
    slug: "linen-house-store",
    title: "Premium Home Linen Storefront",
    client: "LinenHouse",
    country: "United Kingdom",
    industry: "Ecommerce",
    services: ["Ecommerce", "SEO", "CRO"],
    technologies: ["Next.js", "Shopify", "Stripe"],
    result: "2.1x conversion rate uplift",
    cover: "from-amber-500/30 to-rose-500/20",
    challenge:
      "A premium D2C brand's storefront was slow, cluttered, and losing conversions on mobile.",
    solution:
      "Custom Next.js frontend on Shopify with a redesigned PDP, one-page checkout and Core Web Vitals overhaul.",
    features: [
      "Custom PDPs",
      "One-page checkout",
      "Rich product schema",
      "International shipping logic",
    ],
    stats: [
      { label: "Conversion rate", value: "2.1x" },
      { label: "LCP", value: "1.3s" },
      { label: "Organic revenue", value: "+58%" },
    ],
    timeline: [
      { phase: "Discovery", date: "Week 1" },
      { phase: "Design", date: "Week 2–3" },
      { phase: "Development", date: "Week 4–8" },
      { phase: "Launch", date: "Week 9" },
    ],
  },
  {
    slug: "learnspace-lms",
    title: "Education Management Dashboard",
    client: "LearnSpace",
    country: "Canada",
    industry: "Education",
    services: ["Web App", "Admin Dashboard", "Analytics"],
    technologies: ["Next.js", "MongoDB", "Recharts"],
    result: "45% faster program operations",
    cover: "from-violet-500/30 to-fuchsia-500/20",
    challenge:
      "A vocational academy juggling students, cohorts and instructors across three spreadsheets and two SaaS tools.",
    solution:
      "A single ops dashboard for cohorts, attendance, assessments and revenue, with per-role permissions and exports.",
    features: [
      "Cohort management",
      "Attendance and assessments",
      "Revenue dashboards",
      "Role-based access",
    ],
    stats: [
      { label: "Ops time saved", value: "45%" },
      { label: "Manual errors", value: "−78%" },
      { label: "Report time", value: "10min → 30s" },
    ],
    timeline: [
      { phase: "Discovery", date: "Week 1–2" },
      { phase: "Development", date: "Week 3–10" },
      { phase: "Launch", date: "Week 11" },
    ],
  },
  {
    slug: "flowdesk-automation",
    title: "Business Automation Platform",
    client: "FlowDesk",
    country: "Australia",
    industry: "SaaS",
    services: ["Web App", "WhatsApp Automation", "Integrations"],
    technologies: ["Next.js", "Node.js", "WhatsApp Cloud API"],
    result: "10,000+ automated conversations/month",
    cover: "from-cyan-500/30 to-blue-500/20",
    challenge:
      "An SMB automation startup needed a self-serve builder and WhatsApp routing that non-technical users could operate.",
    solution:
      "A visual flow builder with WhatsApp Cloud API integration, team inbox and analytics.",
    features: ["Visual flow builder", "Team inbox", "WhatsApp Cloud API", "Analytics dashboard"],
    stats: [
      { label: "Automated chats/mo", value: "10K+" },
      { label: "Avg response time", value: "< 4s" },
      { label: "Team seats", value: "500+" },
    ],
    timeline: [
      { phase: "Design", date: "Week 1–3" },
      { phase: "Development", date: "Week 4–14" },
      { phase: "Launch", date: "Week 15" },
    ],
  },
  {
    slug: "peak-realty-seo",
    title: "SEO Growth for Peak Realty",
    client: "Peak Realty",
    country: "Nepal",
    industry: "Real Estate",
    services: ["SEO", "Local SEO", "Content"],
    technologies: ["GA4", "GSC", "Schema.org"],
    result: "8.2x organic traffic in 9 months",
    cover: "from-emerald-500/30 to-lime-500/20",
    featured: true,
    challenge:
      "A regional realty firm had strong listings but almost no organic search visibility.",
    solution:
      "Full technical SEO, location landing pages, GBP optimisation and a 40-article content engine mapped to buyer intent.",
    features: [
      "Technical SEO",
      "60+ location pages",
      "GBP optimisation",
      "Long-form content engine",
    ],
    stats: [
      { label: "Organic traffic", value: "8.2x" },
      { label: "Ranking keywords", value: "1,800+" },
      { label: "Qualified inquiries", value: "+340%" },
    ],
    timeline: [
      { phase: "Audit", date: "Week 1–2" },
      { phase: "Foundation", date: "Week 3–8" },
      { phase: "Content engine", date: "Ongoing" },
    ],
  },
];

export const projectIndustries = Array.from(new Set(projects.map((p) => p.industry)));
export const projectTechnologies = Array.from(new Set(projects.flatMap((p) => p.technologies)));

export function getProject(slug: string) {
  return projects.find((p) => p.slug === slug);
}
