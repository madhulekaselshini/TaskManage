const taskStatuses = new Set(["PENDING", "IN_PROGRESS", "COMPLETED"]);
const taskPriorities = new Set(["LOW", "MEDIUM", "HIGH"]);
const taskFrequencies = new Set(["NONE", "DAILY", "WEEKLY", "MONTHLY"]);
const allowedFields = new Set([
  "title",
  "description",
  "status",
  "priority",
  "frequency",
  "dueDate",
]);

export function validateTaskInput(input, { partial = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Task data must be an object." };
  }

  const keys = Object.keys(input);
  if (keys.some((key) => !allowedFields.has(key))) {
    return { error: "Task data contains unsupported fields." };
  }
  if (partial && keys.length === 0) {
    return { error: "Provide at least one field to update." };
  }

  const data = {};

  if (!partial || Object.hasOwn(input, "title")) {
    if (typeof input.title !== "string") {
      return { error: "Task title must be text." };
    }

    const title = input.title.trim();
    if (!title || title.length > 120) {
      return { error: "Task title must be between 1 and 120 characters." };
    }

    data.title = title;
  }

  if (!partial || Object.hasOwn(input, "description")) {
    const description = input.description ?? "";
    if (typeof description !== "string" || description.length > 1000) {
      return { error: "Task description must be text of at most 1000 characters." };
    }

    data.description = description.trim() ? description : null;
  }

  if (!partial || Object.hasOwn(input, "status")) {
    const status = Object.hasOwn(input, "status")
      ? input.status
      : "PENDING";
    if (!taskStatuses.has(status)) {
      return { error: "Choose a valid task status." };
    }

    data.status = status;
  }

  if (!partial || Object.hasOwn(input, "priority")) {
    const priority = Object.hasOwn(input, "priority")
      ? input.priority
      : "MEDIUM";
    if (!taskPriorities.has(priority)) {
      return { error: "Choose a valid task priority." };
    }

    data.priority = priority;
  }

  if (!partial || Object.hasOwn(input, "frequency")) {
    const frequency = Object.hasOwn(input, "frequency")
      ? input.frequency
      : "NONE";
    if (!taskFrequencies.has(frequency)) {
      return { error: "Choose a valid task frequency." };
    }

    data.frequency = frequency;
  }

  if (!partial || Object.hasOwn(input, "dueDate")) {
    const dueDate = Object.hasOwn(input, "dueDate") ? input.dueDate : null;
    if (dueDate === null || dueDate === "") {
      data.dueDate = null;
    } else if (typeof dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      const parsedDate = new Date(`${dueDate}T00:00:00.000Z`);
      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== dueDate
      ) {
        return { error: "Enter a valid due date." };
      }

      data.dueDate = parsedDate;
    } else {
      return { error: "Enter a valid due date." };
    }
  }

  if (!partial && data.frequency !== "NONE" && !data.dueDate) {
    return { error: "Set a due date for a repeating task." };
  }

  return { data };
}
