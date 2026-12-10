import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handleDELETE(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to delete saved views." }, { status: 401 });
  }

  const { id } = await params;
  const result = await prisma.savedFilterView.deleteMany({
    where: { id, userId },
  });

  if (result.count === 0) {
    return Response.json({ error: "Saved filter view not found." }, { status: 404 });
  }

  return new Response(null, { status: 204 });
}

export const DELETE = withJsonErrorHandling(handleDELETE);
