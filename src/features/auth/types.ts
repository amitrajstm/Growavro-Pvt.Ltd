import type { EmployeeDepartment, EmployeePermission } from "@/lib/employee-permissions";

export type UserRole = "admin" | "employee" | "client";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  emailVerified?: boolean;
  authProviders?: Array<"local" | "google" | "linkedin">;
  employeeAccess?: {
    department?: EmployeeDepartment;
    permissions: EmployeePermission[];
    active: boolean;
  };
}

export interface AuthSession {
  user: AuthUser;
}
