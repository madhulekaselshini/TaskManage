import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { isValidTimeZone } from "@/lib/time-zone";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to save your time zone." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const timeZone = body.data?.timeZone;
  if (!isValidTimeZone(timeZone)) {
    return Response.json({ error: "Provide a valid IANA time zone." }, { status: 400 });
  }

  await prisma.user.updateMany({
    where: { id: userId, timeZoneInitialized: false },
    data: { timeZone, timeZoneInitialized: true },
  });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timeZone: true },
  });

  return Response.json({ timeZone: user?.timeZone ?? "UTC" });
}

export const POST = withJsonErrorHandling(handlePOST);
