import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handleDELETE(request) {
  const userId = await getTaskUserId();
  if (!userId) return Response.json({ error: "Sign in to delete your account." }, { status: 401 });
  const body = await readJsonBody(request);
  if (body.error) return Response.json({ error: body.error }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user?.passwordHash || typeof body.data?.password !== "string" || !(await compare(body.data.password, user.passwordHash))) {
    return Response.json({ error: "Password confirmation failed." }, { status: 403 });
  }
  await prisma.user.delete({ where: { id: userId } });
  return Response.json({ deleted: true });
}

export const DELETE = withJsonErrorHandling(handleDELETE);
