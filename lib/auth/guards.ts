import { redirect } from "next/navigation";
import { getSessionUser, type SafeUser } from "@/lib/auth/session";

export async function requireUser(nextPath?: string): Promise<SafeUser> {
  const user = await getSessionUser();
  if (!user) {
    const target = nextPath
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : "/login";
    redirect(target);
  }
  return user;
}

export async function requireAdmin(): Promise<SafeUser> {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") {
    redirect("/dashboard");
  }
  return user;
}
