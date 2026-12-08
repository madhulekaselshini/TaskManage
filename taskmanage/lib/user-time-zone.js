import { prisma } from "@/lib/prisma";
import { DEFAULT_TIME_ZONE, isValidTimeZone } from "@/lib/time-zone";

export async function getUserTimeZone(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timeZone: true },
  });

  return isValidTimeZone(user?.timeZone) ? user.timeZone : DEFAULT_TIME_ZONE;
}
