import { requireUser } from "@/lib/auth/guards";
import { Sidebar } from "@/components/layout/sidebar";
import { RouteTransition } from "@/components/motion/route-transition";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <div className="min-h-screen lg:flex">
      <Sidebar
        user={{
          name: user.name,
          email: user.email,
          role: user.role,
          avatarColor: user.avatarColor,
        }}
      />
      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-[1500px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:py-8">
          <RouteTransition>{children}</RouteTransition>
        </main>
      </div>
    </div>
  );
}
