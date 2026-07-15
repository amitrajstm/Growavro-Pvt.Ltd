import type { AuthUser, UserRole } from "./types";

/**
 * Mock development accounts. FRONTEND-ONLY. These credentials exist so a
 * reviewer can click through the admin panel — they carry no security value
 * and MUST be replaced by a real backend auth flow in Phase 3.
 */
interface MockAccount {
  user: AuthUser;
  password: string;
}

export const MOCK_ACCOUNTS: MockAccount[] = [
  {
    password: "Admin@123",
    user: {
      id: "user_admin_1",
      name: "Growavro Admin",
      email: "admin@growavro.com",
      role: "admin",
    },
  },
  {
    password: "Client@123",
    user: {
      id: "user_client_1",
      name: "Demo Client",
      email: "client@growavro.com",
      role: "client",
    },
  },
];

export function findMockAccount(
  email: string,
  password: string,
  requiredRole?: UserRole,
): AuthUser | null {
  const normalized = email.trim().toLowerCase();
  const match = MOCK_ACCOUNTS.find(
    (a) => a.user.email.toLowerCase() === normalized && a.password === password,
  );
  if (!match) return null;
  if (requiredRole && match.user.role !== requiredRole) return null;
  return match.user;
}
