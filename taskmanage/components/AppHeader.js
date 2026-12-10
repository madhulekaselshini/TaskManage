import { logoutUser } from "@/lib/auth-actions";
import Link from "next/link";
import ThemeToggle from "./ThemeToggle";

export default function AppHeader({ user }) {
  return (
    <header className="app-header flex h-16 shrink-0 items-center justify-between border-b border-subtle bg-card px-4 sm:px-6">
      <Link
        href="/"
        className="text-base font-semibold tracking-tight text-primary"
      >
        TaskManage
      </Link>
      <div className="flex items-center gap-2 sm:gap-4">
        {user && (
          <>
            <Link href="/timeline" className="rounded-lg px-2 py-2 text-sm font-medium text-secondary hover:bg-surface hover:text-primary">
              Timeline
            </Link>
            <Link href="/coach" className="hidden rounded-lg px-2 py-2 text-sm font-medium text-secondary hover:bg-surface hover:text-primary md:inline-flex">
              Coach
            </Link>
            <Link href="/roadmap" className="hidden rounded-lg px-2 py-2 text-sm font-medium text-secondary hover:bg-surface hover:text-primary md:inline-flex">
              Roadmap
            </Link>
            <Link href="/settings" className="rounded-lg px-2 py-2 text-sm font-medium text-secondary hover:bg-surface hover:text-primary">
              Settings
            </Link>
            <p className="hidden max-w-56 truncate text-sm text-secondary sm:block">
              Signed in as <span className="font-medium text-primary">{user.name || user.email}</span>
            </p>
            <form action={logoutUser}>
              <button
                type="submit"
                className="rounded-lg border border-subtle px-3 py-2 text-sm font-medium text-secondary hover:bg-surface"
              >
                Sign out
              </button>
            </form>
          </>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
