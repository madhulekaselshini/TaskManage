import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { validateSavedFilterViewInput } from "@/lib/task-organization";
import { withJsonErrorHandling } from "@/lib/api-route";

function toSavedViewResponse(view) {
  return {
    id: view.id,
    name: view.name,
    filters: view.filters,
    createdAt: view.createdAt.toISOString(),
  };
}

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view saved filters." }, { status: 401 });
  }

  const views = await prisma.savedFilterView.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      filters: true,
      createdAt: true,
    },
  });

  return Response.json({ views: views.map(toSavedViewResponse) });
}

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to save filter views." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const validation = validateSavedFilterViewInput(body.data);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const view = await prisma.savedFilterView.create({
    data: {
      name: validation.data.name,
      filters: validation.data.filters,
      userId,
    },
    select: {
      id: true,
      name: true,
      filters: true,
      createdAt: true,
    },
  });

  return Response.json({ view: toSavedViewResponse(view) }, { status: 201 });
}

export const GET = withJsonErrorHandling(handleGET);
export const POST = withJsonErrorHandling(handlePOST);
