import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import NotificationSettings from "@/components/NotificationSettings";
import AccountPreferences from "@/components/AccountPreferences";
import AccountSecurity from "@/components/AccountSecurity";
import DataManagement from "@/components/DataManagement";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { timeZone: true },
  });

  return (
    <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-blue">Preferences</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-primary">Settings</h1>
          <p className="mt-2 text-secondary">Manage your appearance, timezone, Focus defaults, notifications, and account security.</p>
        </div>
        <Link
          href="/coach"
          className="rounded-lg border border-subtle bg-card px-3 py-2 text-sm font-semibold text-secondary hover:bg-surface"
        >
          Productivity Coach
        </Link>
      </header>
      <div className="space-y-5">
        <AccountPreferences initialTimeZone={user?.timeZone || "UTC"} />
        <NotificationSettings timeZone={user?.timeZone || "UTC"} />
        <AccountSecurity />
        <DataManagement />
      </div>
    </main>
  );
}
