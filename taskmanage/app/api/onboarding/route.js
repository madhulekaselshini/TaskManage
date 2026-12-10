import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { isValidTimeZone } from "@/lib/time-zone";
import { validateFocusDuration } from "@/lib/focus-tracker";
import { getLocalDateKey } from "@/lib/weekly-work";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) return Response.json({ error: "Sign in to finish onboarding." }, { status: 401 });
  const existingUser = await prisma.user.findUnique({ where: { id: userId }, select: { onboardingCompleted: true } });
  if (existingUser?.onboardingCompleted) return Response.json({ error: "Onboarding is already complete." }, { status: 409 });
  const body = await readJsonBody(request);
  if (body.error) return Response.json({ error: body.error }, { status: 400 });
  const { name, timeZone, preferredFocusDurationMinutes, goalTitle, projectTitle, starterTasks } = body.data;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) return Response.json({ error: "Enter a display name (up to 100 characters)." }, { status: 400 });
  if (!isValidTimeZone(timeZone)) return Response.json({ error: "Choose a valid timezone." }, { status: 400 });
  if (!validateFocusDuration(preferredFocusDurationMinutes)) return Response.json({ error: "Focus duration must be between 5 and 240 minutes." }, { status: 400 });
  if (!Array.isArray(starterTasks) || starterTasks.length < 1 || starterTasks.length > 3 || starterTasks.some((title) => typeof title !== "string" || !title.trim() || title.trim().length > 120)) {
    return Response.json({ error: "Add between one and three starter tasks, each up to 120 characters." }, { status: 400 });
  }
  for (const [label, value] of [["goal", goalTitle], ["project", projectTitle]]) {
    if (value !== undefined && value !== "" && (typeof value !== "string" || value.trim().length > 120)) {
      return Response.json({ error: `The ${label} name must be at most 120 characters.` }, { status: 400 });
    }
  }

  const today = getLocalDateKey(new Date(), timeZone);
  const dueDate = new Date(`${today}T00:00:00.000Z`);
  await prisma.$transaction(async (transaction) => {
    const goal = goalTitle?.trim()
      ? await transaction.goal.create({ data: { title: goalTitle.trim(), userId }, select: { id: true } })
      : null;
    const project = projectTitle?.trim()
      ? await transaction.project.create({ data: { title: projectTitle.trim(), goalId: goal?.id ?? null, userId }, select: { id: true } })
      : null;
    const tasks = await Promise.all(starterTasks.map((title) => transaction.task.create({
      data: { title: title.trim(), dueDate, goalId: goal?.id ?? null, projectId: project?.id ?? null, userId },
      select: { id: true, title: true },
    })));
    await transaction.taskActivity.createMany({
      data: tasks.map((task) => ({ action: "TASK_CREATED", taskId: task.id, taskTitle: task.title, userId })),
    });
    await transaction.user.update({
      where: { id: userId },
      data: { name: name.trim(), timeZone, timeZoneInitialized: true, preferredFocusDurationMinutes, onboardingCompleted: true },
    });
  });

  return Response.json({ completed: true });
}

export const POST = withJsonErrorHandling(handlePOST);
