import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getUserTimeZone } from "@/lib/user-time-zone";
import TaskCompletionAnalytics from "@/components/TaskCompletionAnalytics";
import { formatRecurrenceWeekdays } from "@/lib/task-recurrence";

export default async function TaskDetailPage({ params }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { id } = await params;
  const task = await prisma.task.findFirst({
    where: { id, userId: session.user.id, deletedAt: null },
    select: { title: true, description: true, frequency: true, recurrenceWeekdays: true, dueDate: true },
  });
  if (!task) notFound();
  const timeZone = await getUserTimeZone(session.user.id);
  const recurrence = task.frequency === "CUSTOM"
    ? `Repeats ${formatRecurrenceWeekdays(task.recurrenceWeekdays) || "on selected days"}`
    : task.frequency === "NONE" ? "One-time task" : `Repeats ${task.frequency.toLowerCase()}`;

  return (
    <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/tasks" className="text-sm font-semibold text-accent-blue hover:underline">← Back to tasks</Link>
      <header className="mt-4 rounded-2xl border border-subtle bg-card p-5 sm:p-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-blue">Task details</p>
        <h1 className="mt-1 break-words text-2xl font-bold text-primary">{task.title}</h1>
        <p className="mt-2 text-sm text-secondary">{recurrence}</p>
        {task.description && <p className="mt-3 whitespace-pre-wrap text-sm text-secondary">{task.description}</p>}
      </header>
      {task.frequency !== "NONE" && <TaskCompletionAnalytics taskId={id} timeZone={timeZone} />}
    </main>
  );
}
