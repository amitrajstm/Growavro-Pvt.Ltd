export type UserRole = "admin" | "client";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  emailVerified?: boolean;
  authProviders?: Array<"local" | "google" | "linkedin">;
}

export interface AuthSession {
  user: AuthUser;
}
