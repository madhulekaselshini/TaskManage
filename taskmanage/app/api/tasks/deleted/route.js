import { prisma } from "@/lib/prisma";
import { getDeletedTaskCutoff, getDeletedTaskExpiresAt } from "@/lib/deleted-task-retention";
import { getTaskUserId, toTaskResponse } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

const deletedTaskSelection = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  frequency: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
  deletedAt: true,
};

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to view Deleted History." },
      { status: 401 },
    );
  }

  const now = new Date();
  const cutoff = getDeletedTaskCutoff(now);
  await prisma.task.deleteMany({
    where: { userId, deletedAt: { lte: cutoff } },
  });

  const tasks = await prisma.task.findMany({
    where: { userId, deletedAt: { gt: cutoff } },
    orderBy: [{ deletedAt: "desc" }, { id: "desc" }],
    select: deletedTaskSelection,
  });

  return Response.json({
    tasks: tasks.map((task) => ({
      ...toTaskResponse(task),
      deletedAt: task.deletedAt.toISOString(),
      expiresAt: getDeletedTaskExpiresAt(task.deletedAt).toISOString(),
    })),
  });
}

export const GET = withJsonErrorHandling(handleGET);
