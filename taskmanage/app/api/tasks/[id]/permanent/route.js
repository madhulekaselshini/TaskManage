import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";

export async function DELETE(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to permanently delete a task." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const result = await prisma.task.deleteMany({
    where: { id, userId, deletedAt: { not: null } },
  });

  if (result.count === 0) {
    return Response.json({ error: "Deleted task not found." }, { status: 404 });
  }

  return new Response(null, { status: 204 });
}
