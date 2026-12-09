import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view recent activity." }, { status: 401 });
  }

  const activities = await prisma.taskActivity.findMany({
    where: {
      userId,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 10,
    select: {
      id: true,
      action: true,
      taskTitle: true,
      createdAt: true,
    },
  });

  return Response.json({
    activities: activities.map((activity) => ({
      ...activity,
      createdAt: activity.createdAt.toISOString(),
    })),
  });
}

export const GET = withJsonErrorHandling(handleGET);
