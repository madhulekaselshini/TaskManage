export function getFocusExpectedCompletionAt(startedAt, durationMinutes) {
  return new Date(
    new Date(startedAt).getTime() + durationMinutes * 60 * 1000,
  );
}

export function getFocusResumeSchedule(session, now, notificationsEnabled) {
  const remainingSeconds = Math.max(
    0,
    session.plannedDurationMinutes * 60 - session.elapsedSeconds,
  );

  return {
    expectedCompletionAt: new Date(
      new Date(now).getTime() + remainingSeconds * 1000,
    ),
    notificationStatus: notificationsEnabled ? "PENDING" : "NOT_SCHEDULED",
  };
}

export function buildFocusCompletionNotification(session) {
  const duration = session.plannedDurationMinutes;

  return {
    title: "TaskManage – Focus Session Completed!",
    body: `Your ${duration}-minute focus session is over! Great work. Take a short break.`,
    tag: `focus-session-${session.id}`,
    url: "/",
  };
}
