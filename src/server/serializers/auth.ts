import type { UserDocument } from "@/server/models/User";
import type { EmployeeAccessDocument } from "@/server/models/EmployeeAccess";
import type { EmployeeDepartment, EmployeePermission } from "@/lib/employee-permissions";

export interface SafeAuthUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "employee" | "client";
  avatar?: string;
  emailVerified: boolean;
  authProviders: Array<"local" | "google" | "linkedin">;
  employeeAccess?: {
    department?: EmployeeDepartment;
    permissions: EmployeePermission[];
    active: boolean;
  };
}

export function toSafeAuthUser(
  user: UserDocument,
  employeeAccess?: EmployeeAccessDocument | null,
): SafeAuthUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatarUrl ?? undefined,
    emailVerified: user.emailVerified,
    authProviders: [...user.authProviders],
    employeeAccess:
      user.role === "employee"
        ? {
            department: employeeAccess?.department as EmployeeDepartment | undefined,
            permissions: (employeeAccess?.permissions ?? []) as EmployeePermission[],
            active: Boolean(employeeAccess?.active),
          }
        : undefined,
  };
}
