import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handlePATCH(request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to update focus sessions." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }
  if (
    !body.data ||
    typeof body.data !== "object" ||
    Array.isArray(body.data) ||
    Object.keys(body.data).length !== 1 ||
    typeof body.data.isCompleted !== "boolean"
  ) {
    return Response.json(
      { error: "Provide a valid completion status." },
      { status: 400 },
    );
  }

  const result = await prisma.focusSession.updateMany({
    where: { id, userId, status: "FINISHED" },
    data: { isCompleted: body.data.isCompleted },
  });

  if (result.count === 0) {
    const session = await prisma.focusSession.findFirst({
      where: { id, userId },
      select: { status: true },
    });

    return Response.json(
      {
        error: session
          ? "Only finished focus sessions can be marked complete."
          : "Focus session not found.",
      },
      { status: session ? 409 : 404 },
    );
  }

  return Response.json({
    id,
    isCompleted: body.data.isCompleted,
  });
}

export const PATCH = withJsonErrorHandling(handlePATCH);
