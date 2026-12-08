import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { isValidTimeZone } from "@/lib/time-zone";

export async function POST(request) {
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

  const user = await prisma.user.update({
    where: { id: userId },
    data: { timeZone },
    select: { timeZone: true },
  });

  return Response.json({ timeZone: user.timeZone });
}
