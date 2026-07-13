import type { UserDocument } from "@/server/models/User";

export interface SafeAuthUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "client";
  avatar?: string;
  emailVerified: boolean;
  authProviders: Array<"local" | "google" | "linkedin">;
}

export function toSafeAuthUser(user: UserDocument): SafeAuthUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatarUrl ?? undefined,
    emailVerified: user.emailVerified,
    authProviders: [...user.authProviders],
  };
}
