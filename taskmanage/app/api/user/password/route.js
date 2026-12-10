import { Buffer } from "node:buffer";
import { compare, hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) return Response.json({ error: "Sign in to change your password." }, { status: 401 });
  const body = await readJsonBody(request);
  if (body.error) return Response.json({ error: body.error }, { status: 400 });
  const { currentPassword, newPassword } = body.data;
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return Response.json({ error: "Enter your current and new passwords." }, { status: 400 });
  }
  if (newPassword.length < 8 || Buffer.byteLength(newPassword, "utf8") > 72) {
    return Response.json({ error: "New password must be at least 8 characters and at most 72 UTF-8 bytes." }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user?.passwordHash || !(await compare(currentPassword, user.passwordHash))) {
    return Response.json({ error: "Current password is incorrect." }, { status: 403 });
  }
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hash(newPassword, 12) } });
  return Response.json({ message: "Password changed." });
}

export const POST = withJsonErrorHandling(handlePOST);
