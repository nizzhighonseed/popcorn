import type { Metadata } from "next";
import { Search, Users } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { requireAdmin } from "@/lib/auth/guards";
import { formatDate, initials } from "@/lib/utils";
import {
  Badge,
  buttonClasses,
  Card,
  EmptyState,
  Input,
  PageHeader,
} from "@/components/ui";
import { UserRoleToggle } from "@/components/admin/user-role-toggle";

export const metadata: Metadata = { title: "Admin · Users" };
export const dynamic = "force-dynamic";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "STUDENT" | "ADMIN";
  department: string | null;
  batch: string | null;
  avatarColor: string;
  createdAt: string;
  submissionCount: number | null;
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string }>;
}) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const q = params.q?.trim();
  const role =
    params.role === "ADMIN" || params.role === "STUDENT"
      ? params.role
      : undefined;

  const users = await serverGet<AdminUser[]>("/admin/users", { q, role });

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Users"
        description="Promote instructors to admins or review student accounts."
      />

      <Card className="mb-5 p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div className="min-w-[13rem] flex-1">
            <label className="mb-1 block text-xs font-medium text-content-muted">
              Search
            </label>
            <Input
              name="q"
              defaultValue={q}
              placeholder="Name, email or department"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-muted">
              Role
            </label>
            <select
              name="role"
              defaultValue={role ?? ""}
              className="h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm text-content"
            >
              <option value="">All</option>
              <option value="STUDENT">Students</option>
              <option value="ADMIN">Admins</option>
            </select>
          </div>
          <button type="submit" className={buttonClasses("primary", "md")}>
            <Search className="h-4 w-4" /> Search
          </button>
        </form>
      </Card>

      {users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No users match"
          description="Try a different search term."
        />
      ) : (
        <Card className="divide-y divide-surface-border">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                  style={{ backgroundColor: user.avatarColor }}
                >
                  {initials(user.name)}
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate font-medium">
                    {user.name}
                    <Badge tone={user.role === "ADMIN" ? "brand" : "neutral"}>
                      {user.role}
                    </Badge>
                  </p>
                  <p className="truncate text-xs text-content-muted">
                    {user.email}
                    {user.department ? ` · ${user.department}` : ""}
                    {user.batch ? ` · Batch ${user.batch}` : ""}
                  </p>
                  <p className="text-xs text-content-muted">
                    {user.submissionCount ?? 0} submissions · joined{" "}
                    {formatDate(user.createdAt)}
                  </p>
                </div>
              </div>
              <UserRoleToggle
                userId={user.id}
                role={user.role}
                isSelf={user.id === admin.id}
              />
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
