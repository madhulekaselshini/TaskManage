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
