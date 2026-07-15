export const PERMISSION_MODULES = [
  "dashboard",
  "sales",
  "leads",
  "contact-messages",
  "quote-requests",
  "content",
  "blog",
  "testimonials",
  "team",
  "media",
  "projects",
  "deliveries",
  "customers",
  "clients",
  "support",
  "newsletter",
  "finance",
  "payments",
  "invoices",
  "maintenance",
  "analytics",
] as const;

export const PERMISSION_ACTIONS = [
  "view",
  "create",
  "edit",
  "delete",
  "publish",
  "export",
  "assign",
  "approve",
] as const;

export const EMPLOYEE_DEPARTMENTS = [
  "sales",
  "content",
  "projects",
  "customers",
  "finance",
  "other",
] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number];
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];
export type EmployeeDepartment = (typeof EMPLOYEE_DEPARTMENTS)[number];

export interface EmployeePermission {
  module: PermissionModule;
  actions: PermissionAction[];
}

export type EmployeePreset = "sales" | "content" | "projects" | "customers" | "finance";

export const PERMISSION_MODULE_LABELS: Record<PermissionModule, string> = {
  dashboard: "Dashboard",
  sales: "Sales",
  leads: "Leads",
  "contact-messages": "Contact Messages",
  "quote-requests": "Quote Requests",
  content: "Content",
  blog: "Blog",
  testimonials: "Testimonials",
  team: "Team",
  media: "Media",
  projects: "Projects",
  deliveries: "Deliveries",
  customers: "Customers",
  clients: "Clients",
  support: "Support",
  newsletter: "Newsletter",
  finance: "Finance",
  payments: "Payments",
  invoices: "Invoices",
  maintenance: "Maintenance",
  analytics: "Analytics",
};

export const PERMISSION_ACTION_LABELS: Record<PermissionAction, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  publish: "Publish",
  export: "Export",
  assign: "Assign",
  approve: "Approve",
};

export const EMPLOYEE_PRESETS: Record<EmployeePreset, EmployeePermission[]> = {
  sales: [
    { module: "dashboard", actions: ["view"] },
    { module: "leads", actions: ["view", "create", "edit", "assign", "export"] },
    { module: "contact-messages", actions: ["view", "edit"] },
    { module: "quote-requests", actions: ["view", "edit", "assign"] },
    { module: "clients", actions: ["view", "create", "edit"] },
    { module: "projects", actions: ["view"] },
    { module: "invoices", actions: ["view"] },
  ],
  content: [
    { module: "dashboard", actions: ["view"] },
    { module: "content", actions: ["view"] },
    { module: "blog", actions: ["view", "create", "edit", "publish"] },
    { module: "testimonials", actions: ["view", "create", "edit", "publish"] },
    { module: "team", actions: ["view", "edit"] },
    { module: "media", actions: ["view", "create", "edit"] },
    { module: "projects", actions: ["view", "edit"] },
  ],
  projects: [
    { module: "dashboard", actions: ["view"] },
    { module: "projects", actions: ["view", "create", "edit"] },
    { module: "deliveries", actions: ["view", "create", "edit", "approve"] },
    { module: "clients", actions: ["view"] },
    { module: "support", actions: ["view", "edit"] },
    { module: "media", actions: ["view", "create"] },
  ],
  customers: [
    { module: "dashboard", actions: ["view"] },
    { module: "clients", actions: ["view", "create", "edit"] },
    { module: "support", actions: ["view", "create", "edit"] },
    { module: "leads", actions: ["view"] },
    { module: "contact-messages", actions: ["view", "edit"] },
    { module: "quote-requests", actions: ["view", "edit"] },
    { module: "projects", actions: ["view"] },
    { module: "maintenance", actions: ["view", "edit"] },
  ],
  finance: [
    { module: "dashboard", actions: ["view"] },
    { module: "clients", actions: ["view"] },
    { module: "projects", actions: ["view"] },
    { module: "payments", actions: ["view", "create", "edit", "export"] },
    { module: "invoices", actions: ["view", "create", "edit", "export"] },
    { module: "maintenance", actions: ["view", "edit"] },
    { module: "analytics", actions: ["view"] },
  ],
};

export function normalizeEmployeePermissions(
  permissions: EmployeePermission[] | undefined,
): EmployeePermission[] {
  const byModule = new Map<PermissionModule, Set<PermissionAction>>();
  for (const permission of permissions ?? []) {
    if (!PERMISSION_MODULES.includes(permission.module)) continue;
    const actions = byModule.get(permission.module) ?? new Set<PermissionAction>();
    for (const action of permission.actions ?? []) {
      if (PERMISSION_ACTIONS.includes(action)) actions.add(action);
    }
    if (actions.size) byModule.set(permission.module, actions);
  }
  return [...byModule.entries()].map(([module, actions]) => ({
    module,
    actions: [...actions],
  }));
}

export function permissionAllows(
  permissions: EmployeePermission[] | undefined,
  module: PermissionModule,
  action: PermissionAction,
): boolean {
  return Boolean(
    permissions?.some(
      (permission) => permission.module === module && permission.actions.includes(action),
    ),
  );
}
