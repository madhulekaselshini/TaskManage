import { prisma } from "@/lib/prisma";
import { validateProjectInput } from "@/lib/project-goals";
import { projectSelection, toProjectResponse } from "@/lib/project-goals-api";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view projects." }, { status: 401 });
  }

  const projects = await prisma.project.findMany({
    where: { userId },
    orderBy: [{ archived: "asc" }, { createdAt: "desc" }],
    select: projectSelection,
  });

  return Response.json({ projects: projects.map(toProjectResponse) });
}

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to create a project." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const validation = validateProjectInput(body.data);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  if (validation.data.goalId) {
    const goal = await prisma.goal.findFirst({
      where: { id: validation.data.goalId, userId },
      select: { id: true },
    });
    if (!goal) {
      return Response.json({ error: "Selected goal was not found." }, { status: 400 });
    }
  }

  const project = await prisma.project.create({
    data: {
      ...validation.data,
      userId,
    },
    select: projectSelection,
  });

  return Response.json({ project: toProjectResponse(project) }, { status: 201 });
}

export const GET = withJsonErrorHandling(handleGET);
export const POST = withJsonErrorHandling(handlePOST);
