import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";
import { normalizeCoachPlan } from "@/lib/coach-plan";
import { prisma } from "@/lib/prisma";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { getLocalDateKey, getLocalDateRange } from "@/lib/weekly-work";

const taskSelection = {
  id: true,
  title: true,
  status: true,
  priority: true,
  frequency: true,
  recurrenceWeekdays: true,
  dueDate: true,
  projectId: true,
  goalId: true,
};

async function loadCoachContext(userId, timeZone, now) {
  const today = getLocalDateKey(now, timeZone);
  const dayRange = getLocalDateRange(today, timeZone);
  if (!dayRange) {
    throw new Error("Could not calculate the Coach's local date.");
  }

  const todayDate = new Date(`${today}T00:00:00.000Z`);
  const [
    user,
    completedTodayCount,
    tasks,
    projects,
    goals,
    focusSessions,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { aiCoachEnabled: true, currentStreak: true, longestStreak: true },
    }),
    prisma.task.count({
      where: {
        userId,
        deletedAt: null,
        status: "COMPLETED",
        completedAt: { gte: dayRange.start, lt: dayRange.end },
      },
    }),
    prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        archived: false,
        status: { not: "COMPLETED" },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
      take: 100,
      select: taskSelection,
    }),
    prisma.project.findMany({
      where: { userId, archived: false },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: 50,
      select: {
        id: true,
        title: true,
        kind: true,
        targetCompletionPct: true,
        goalId: true,
      },
    }),
    prisma.goal.findMany({
      where: { userId, status: "ACTIVE" },
      orderBy: [{ targetDate: "asc" }, { createdAt: "asc" }],
      take: 50,
      select: { id: true, title: true, targetDate: true },
    }),
    prisma.focusSession.findMany({
      where: {
        userId,
        status: "FINISHED",
        isCompleted: true,
        OR: [
          { source: "TIMER", startedAt: { gte: dayRange.start, lt: dayRange.end } },
          { source: "MANUAL", manualDate: todayDate },
        ],
      },
      orderBy: [{ startedAt: "asc" }, { id: "asc" }],
      select: {
        source: true,
        startedAt: true,
        elapsedSeconds: true,
      },
    }),
  ]);
  if (!user) {
    return null;
  }

  const dateKey = (date) => date?.toISOString().slice(0, 10) ?? null;
  const actionableTasks = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    priority: task.priority,
    frequency: task.frequency,
    recurrenceWeekdays: task.recurrenceWeekdays,
    dueDate: dateKey(task.dueDate),
    projectId: task.projectId,
    goalId: task.goalId,
  }));
  const todayTasks = actionableTasks.filter((task) => task.dueDate === today);
  const overdueTasks = actionableTasks.filter(
    (task) => task.dueDate && task.dueDate < today,
  );
  const focusSeconds = focusSessions.reduce(
    (total, session) => total + Math.max(0, session.elapsedSeconds),
    0,
  );

  return {
    enabled: user.aiCoachEnabled,
    actionableTasks,
    context: {
      localDate: today,
      timeZone,
      tasksDueToday: todayTasks,
      overdueTasks,
      unscheduledTasks: actionableTasks.filter((task) => !task.dueDate),
      upcomingTasks: actionableTasks.filter((task) => task.dueDate > today),
      completedTasksToday: completedTodayCount,
      streaks: {
        currentDays: user.currentStreak,
        longestDays: user.longestStreak,
      },
      focusToday: {
        completedSessions: focusSessions.length,
        focusedSeconds: focusSeconds,
        timerSessions: focusSessions.filter((session) => session.source === "TIMER").length,
        manualSessions: focusSessions.filter((session) => session.source === "MANUAL").length,
      },
      activeProjects: projects.map((project) => ({
        id: project.id,
        title: project.title,
        kind: project.kind,
        targetCompletionPct: project.targetCompletionPct,
        goalId: project.goalId,
      })),
      activeGoals: goals.map((goal) => ({
        id: goal.id,
        title: goal.title,
        targetDate: dateKey(goal.targetDate),
      })),
      tasksIncluded: actionableTasks.length,
      tasksTruncated: actionableTasks.length === 100,
    },
  };
}

function createSystemPrompt() {
  return [
    "You are TaskManage's cautious productivity coach.",
    "Use only the live context provided. Do not invent task IDs, dates, project IDs, or goal IDs.",
    "Return one JSON object with exactly these top-level keys: summary, priorities, proposals.",
    "summary is concise text. priorities is an ordered array of at most 8 {taskId, reason} items using only supplied actionable task IDs.",
    "proposals is an array of at most 6 items. A new recurring task must have type CREATE_RECURRING_TASK and fields title, description, frequency (DAILY, WEEKLY, MONTHLY, or CUSTOM), recurrenceWeekdays (integers 0-6; non-empty only for CUSTOM), dueDate (YYYY-MM-DD or null), reason.",
    "A schedule change must have type ADJUST_SCHEDULE and fields taskId, dueDate (YYYY-MM-DD or null), reason, using only an actionable task ID.",
    "Offer practical, conservative suggestions. Never claim to have changed anything. No other proposal types or extra fields.",
  ].join(" ");
}

async function requestCoachPlan(
  context,
  userRequest,
  actionableTasks,
  requestSignal,
) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { error: "The Coach is not configured on this server.", status: 503 };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);
  const abortOnDisconnect = () => controller.abort();
  if (requestSignal.aborted) {
    controller.abort();
  } else {
    requestSignal.addEventListener("abort", abortOnDisconnect, { once: true });
  }
  let response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.3,
        max_tokens: 1200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: createSystemPrompt() },
          {
            role: "user",
            content: JSON.stringify({ request: userRequest, context }),
          },
        ],
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      if (requestSignal.aborted) {
        return { error: "The Coach request was cancelled.", status: 499 };
      }
      return { error: "The Coach request timed out. Please try again.", status: 504 };
    }
    console.error("OpenAI Coach request failed.", {
      error: error instanceof Error ? error.message : "Unknown provider error.",
    });
    return { error: "The Coach provider could not be reached.", status: 502 };
  } finally {
    clearTimeout(timeoutId);
    requestSignal.removeEventListener("abort", abortOnDisconnect);
  }

  if (!response.ok) {
    console.error("OpenAI Coach returned an error.", { status: response.status });
    return { error: "The Coach provider could not create a plan.", status: 502 };
  }

  let providerData;
  try {
    providerData = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { error: "The Coach provider returned an invalid response.", status: 502 };
    }
    throw error;
  }

  const content = providerData?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    return { error: "The Coach provider returned an empty plan.", status: 502 };
  }

  let rawPlan;
  try {
    rawPlan = JSON.parse(content);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { error: "The Coach provider returned an invalid plan.", status: 502 };
    }
    throw error;
  }

  const normalized = normalizeCoachPlan(rawPlan, actionableTasks);
  if (normalized.error) {
    console.error("OpenAI Coach returned a plan that failed validation.");
    return { error: normalized.error, status: 502 };
  }
  return { plan: normalized.plan };
}

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to use the Coach." }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { aiCoachEnabled: true },
  });
  if (!user) {
    return Response.json({ error: "User profile not found." }, { status: 404 });
  }

  return Response.json({ enabled: user.aiCoachEnabled });
}

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to use the Coach." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }
  const action = body.data?.action;

  if (action === "enable" || action === "disable") {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { aiCoachEnabled: action === "enable" },
      select: { aiCoachEnabled: true },
    });
    return Response.json({ enabled: user.aiCoachEnabled });
  }
  if (action !== "plan") {
    return Response.json({ error: "Choose a valid Coach action." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { aiCoachEnabled: true },
  });
  if (!user?.aiCoachEnabled) {
    return Response.json(
      { error: "Opt in to the Coach before generating a plan." },
      { status: 403 },
    );
  }

  const userRequest = body.data.request ?? "";
  if (typeof userRequest !== "string" || userRequest.length > 500) {
    return Response.json(
      { error: "Your Coach request must be 500 characters or fewer." },
      { status: 400 },
    );
  }

  const timeZone = await getUserTimeZone(userId);
  const context = await loadCoachContext(userId, timeZone, new Date());
  if (!context?.enabled) {
    return Response.json(
      { error: "The Coach is disabled. Opt in again before generating a plan." },
      { status: 403 },
    );
  }

  const result = await requestCoachPlan(
    context.context,
    userRequest.trim(),
    context.actionableTasks,
    request.signal,
  );
  if (result.error) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  return Response.json({ plan: result.plan });
}

export const GET = withJsonErrorHandling(handleGET);
export const POST = withJsonErrorHandling(handlePOST);
