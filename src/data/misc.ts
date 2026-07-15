import {
  Rocket,
  Store,
  ShoppingBag,
  HeartPulse,
  GraduationCap,
  Home,
  UtensilsCrossed,
  Briefcase,
  Cloud,
} from "lucide-react";

export const industries = [
  {
    slug: "startups",
    title: "Startups",
    icon: Rocket,
    blurb: "Move from idea to MVP to funded — with senior technical partners.",
  },
  {
    slug: "local-businesses",
    title: "Local Businesses",
    icon: Store,
    blurb: "Dominate 'near me' searches, Maps and Google Business Profile.",
  },
  {
    slug: "ecommerce",
    title: "Ecommerce Brands",
    icon: ShoppingBag,
    blurb: "Convert traffic into revenue with fast storefronts and product SEO.",
  },
  {
    slug: "healthcare",
    title: "Healthcare",
    icon: HeartPulse,
    blurb: "Patient-facing apps and clinic dashboards, engineered for privacy.",
  },
  {
    slug: "education",
    title: "Education",
    icon: GraduationCap,
    blurb: "Cohort platforms, LMS integrations and admin tooling for academies.",
  },
  {
    slug: "real-estate",
    title: "Real Estate",
    icon: Home,
    blurb: "Location pages, listings SEO and lead routing that actually converts.",
  },
  {
    slug: "restaurants",
    title: "Restaurants",
    icon: UtensilsCrossed,
    blurb: "Menus, reservations, delivery links and reviews — end-to-end.",
  },
  {
    slug: "professional-services",
    title: "Professional Services",
    icon: Briefcase,
    blurb: "Websites and content engines that establish authority and trust.",
  },
  {
    slug: "saas",
    title: "SaaS Companies",
    icon: Cloud,
    blurb: "Growth websites, PLG loops and dashboards for scaling SaaS teams.",
  },
];

export const stats = [
  { label: "Projects Delivered", value: 100, suffix: "+" },
  { label: "Businesses Supported", value: 50, suffix: "+" },
  { label: "Digital Services", value: 15, suffix: "+" },
  { label: "Countries Served", value: 5, suffix: "+" },
  { label: "Client Satisfaction", value: 98, suffix: "%" },
];

export const trustLogos = [
  "UrbanLink",
  "CareClinic",
  "LinenHouse",
  "LearnSpace",
  "FlowDesk",
  "Peak Realty",
  "NorthPeak",
  "Kettle & Co",
];

export const homepageFaqs = [
  {
    q: "How long does a typical project take?",
    a: "Marketing sites: 3–5 weeks. Web apps and MVPs: 8–14 weeks. SEO programs: 3–6 months for compounding results.",
  },
  {
    q: "How much does a website cost?",
    a: "Growavro engagements start from a fixed 'Starter' block, with 'Growth' and 'Custom Enterprise' tiers based on scope. Every quote is transparent.",
  },
  {
    q: "Do you build mobile apps?",
    a: "Yes — cross-platform (React Native) and native where required. We publish to the App Store and Play Store.",
  },
  {
    q: "When will I see SEO results?",
    a: "Technical fixes land in 30–60 days. Content-led growth typically compounds in months 3–6 and accelerates from month 6 onward.",
  },
  {
    q: "Do you work with international clients?",
    a: "Yes — we operate across India, US, Canada, UK, Australia, Nepal and remote clients worldwide, with async-friendly workflows.",
  },
  {
    q: "What about maintenance after launch?",
    a: "We offer monthly maintenance retainers covering updates, backups, uptime monitoring, security and priority support.",
  },
  {
    q: "Do you handle hosting, domain and email?",
    a: "Yes — we set up hosting (Vercel/AWS/Cloudflare), domain and professional business email end-to-end.",
  },
  {
    q: "Can we pay in phases?",
    a: "Absolutely. Standard split is 40% kickoff / 40% mid-project / 20% at launch, with retainers billed monthly.",
  },
];

export const team = [
  { name: "Amit Kumar Raj", role: "Founder & Head of Search", initials: "AS", country: "India" },
  { name: "Priya Iyer", role: "Performance & Frontend Lead", initials: "PI", country: "India" },
  { name: "Daniel Foster", role: "Product Design Director", initials: "DF", country: "Australia" },
  { name: "Neha Rao", role: "Automation Lead", initials: "NR", country: "India" },
  { name: "Sam Karki", role: "Local SEO Lead", initials: "SK", country: "Nepal" },
  { name: "Meera Kapoor", role: "Client Partner, Americas", initials: "MK", country: "Canada" },
];
