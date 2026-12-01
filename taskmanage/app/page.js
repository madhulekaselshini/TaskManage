import { auth } from "@/auth";
import { logoutUser } from "@/lib/auth-actions";
import { redirect } from "next/navigation";
import TaskDashboard from "@/components/TaskDashboard";

export default async function Home() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  return (
    <>
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <p className="truncate text-sm text-slate-600">
          Signed in as{" "}
          <span className="font-medium text-slate-900">
            {session.user.name || session.user.email}
          </span>
        </p>
        <form action={logoutUser}>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Sign out
          </button>
        </form>
      </header>
      <TaskDashboard />
    </>
  );
}
