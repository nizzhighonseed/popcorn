import type { Metadata } from "next";
import {
  CalendarDays,
  CheckCircle2,
  Flame,
  Mail,
  Target,
  TrendingUp,
} from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { getStudentStats } from "@/lib/stats";
import { formatDate, initials } from "@/lib/utils";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/components/ui";
import { ProfileForm } from "@/components/profile/profile-form";
import { PasswordForm } from "@/components/profile/password-form";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser("/profile");
  const stats = await getStudentStats(user.id);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Profile"
        description="Keep your details up to date. Your progress is private to you."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <ProfileForm
            initial={{
              name: user.name,
              email: user.email,
              department: user.department,
              batch: user.batch,
              bio: user.bio,
              preferredLanguages: user.preferredLanguages,
            }}
          />
          <PasswordForm />
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <span
                  className="flex h-14 w-14 items-center justify-center rounded-full text-lg font-semibold text-white"
                  style={{ backgroundColor: user.avatarColor }}
                >
                  {initials(user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{user.name}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-content-muted">
                    <Mail className="h-3 w-3" /> {user.email}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge tone={user.role === "ADMIN" ? "brand" : "neutral"}>
                  {user.role === "ADMIN" ? "Administrator" : "Student"}
                </Badge>
                {user.department && (
                  <Badge tone="neutral">{user.department}</Badge>
                )}
                {user.batch && <Badge tone="neutral">Batch {user.batch}</Badge>}
              </div>
              {user.bio && (
                <p className="mt-3 text-sm text-content-muted">{user.bio}</p>
              )}
              <p className="mt-3 flex items-center gap-1 text-xs text-content-muted">
                <CalendarDays className="h-3.5 w-3.5" /> Joined{" "}
                {formatDate(user.createdAt)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Your progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ProgressRow
                icon={<CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                label="Problems solved"
                value={stats.solvedCount}
              />
              <ProgressRow
                icon={<Target className="h-4 w-4 text-brand-500" />}
                label="Attempted"
                value={stats.attemptedCount}
              />
              <ProgressRow
                icon={<TrendingUp className="h-4 w-4 text-sky-500" />}
                label="Acceptance rate"
                value={`${stats.accuracy}%`}
              />
              <ProgressRow
                icon={<Flame className="h-4 w-4 text-amber-500" />}
                label="Current streak"
                value={`${stats.streak}d`}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ProgressRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-surface-border px-3 py-2">
      <span className="flex items-center gap-2 text-sm text-content-muted">
        {icon} {label}
      </span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
