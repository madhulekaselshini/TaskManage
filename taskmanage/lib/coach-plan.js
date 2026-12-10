const recurringFrequencies = new Set(["DAILY", "WEEKLY", "MONTHLY", "CUSTOM"]);

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isText(value, maximum, allowEmpty = false) {
  return (
    typeof value === "string" &&
    value.length <= maximum &&
    (allowEmpty || value.trim().length > 0)
  );
}

function isDateKey(value) {
  if (value === null) return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function normalizeCoachPlan(input, availableTasks) {
  if (
    !isObject(input) ||
    !isText(input.summary, 800) ||
    !Array.isArray(input.priorities) ||
    input.priorities.length > 8 ||
    !Array.isArray(input.proposals) ||
    input.proposals.length > 6
  ) {
    return { error: "The Coach returned an invalid plan." };
  }

  const tasksById = new Map(availableTasks.map((task) => [task.id, task]));
  const priorityIds = new Set();
  const priorities = [];
  for (const priority of input.priorities) {
    if (
      !isObject(priority) ||
      typeof priority.taskId !== "string" ||
      !tasksById.has(priority.taskId) ||
      priorityIds.has(priority.taskId) ||
      !isText(priority.reason, 240)
    ) {
      return { error: "The Coach returned an invalid task priority." };
    }

    priorityIds.add(priority.taskId);
    priorities.push({
      taskId: priority.taskId,
      title: tasksById.get(priority.taskId).title,
      reason: priority.reason.trim(),
    });
  }

  const proposals = [];
  for (const proposal of input.proposals) {
    if (!isObject(proposal) || !isText(proposal.reason, 240)) {
      return { error: "The Coach returned an invalid proposal." };
    }

    if (proposal.type === "CREATE_RECURRING_TASK") {
      if (
        !isText(proposal.title, 120) ||
        !isText(proposal.description ?? "", 1000, true) ||
        !recurringFrequencies.has(proposal.frequency) ||
        !Array.isArray(proposal.recurrenceWeekdays) ||
        !proposal.recurrenceWeekdays.every(
          (day) => Number.isInteger(day) && day >= 0 && day <= 6,
        ) ||
        new Set(proposal.recurrenceWeekdays).size !==
          proposal.recurrenceWeekdays.length ||
        (proposal.frequency === "CUSTOM" &&
          proposal.recurrenceWeekdays.length === 0) ||
        (proposal.frequency !== "CUSTOM" &&
          proposal.recurrenceWeekdays.length > 0) ||
        !isDateKey(proposal.dueDate)
      ) {
        return { error: "The Coach returned an invalid recurring task proposal." };
      }

      proposals.push({
        type: proposal.type,
        title: proposal.title.trim(),
        description: (proposal.description ?? "").trim(),
        frequency: proposal.frequency,
        recurrenceWeekdays: proposal.recurrenceWeekdays,
        dueDate: proposal.dueDate,
        reason: proposal.reason.trim(),
      });
      continue;
    }

    if (proposal.type === "ADJUST_SCHEDULE") {
      const task = tasksById.get(proposal.taskId);
      if (
        !task ||
        !isDateKey(proposal.dueDate)
      ) {
        return { error: "The Coach returned an invalid schedule adjustment." };
      }

      proposals.push({
        type: proposal.type,
        taskId: task.id,
        taskTitle: task.title,
        dueDate: proposal.dueDate,
        reason: proposal.reason.trim(),
      });
      continue;
    }

    return { error: "The Coach returned an unsupported proposal type." };
  }

  return {
    plan: {
      summary: input.summary.trim(),
      priorities,
      proposals,
    },
  };
}
