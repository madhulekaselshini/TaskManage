import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTaskDueTomorrowEmail,
  getDueEmailReminderSlot,
  getEmailReminderSlot,
  getTaskEmailReminderConfig,
  getTaskManageUrl,
  hasPendingEmailReminderSlotForUser,
  hasTaskEmailReminderEnv,
  isTaskEmailReminderDueForUser,
  isTaskDueTomorrowForUser,
  sendImmediateTaskEmailReminder,
  sendTaskDueTomorrowEmail,
} from "./task-email-reminders.js";

test("matches the next local calendar date in each user's configured timezone", () => {
  const task = {
    dueDate: new Date("2026-12-12T00:00:00.000Z"),
    user: { timeZone: "Asia/Kolkata" },
  };

  assert.equal(
    isTaskDueTomorrowForUser(task, new Date("2026-12-11T18:29:59.000Z")),
    true,
  );
  assert.equal(
    isTaskDueTomorrowForUser(task, new Date("2026-12-11T18:30:00.000Z")),
    false,
  );
  assert.equal(
    isTaskDueTomorrowForUser(
      { ...task, user: { timeZone: "America/Los_Angeles" } },
      new Date("2026-12-11T00:00:00.000Z"),
    ),
    false,
  );
});

test("maps morning (8 a.m.), afternoon (1 p.m.), and evening (6 p.m.) slots in the task owner's timezone", () => {
  const task = {
    dueDate: new Date("2026-12-12T00:00:00.000Z"),
    user: { timeZone: "Asia/Kolkata" },
  };

  assert.equal(
    isTaskEmailReminderDueForUser(task, new Date("2026-12-11T02:29:59.000Z")),
    false,
  );
  assert.equal(
    getDueEmailReminderSlot(task, new Date("2026-12-11T02:30:00.000Z")),
    "morning",
  );
  assert.equal(
    getDueEmailReminderSlot(task, new Date("2026-12-11T07:29:59.000Z")),
    "morning",
  );
  assert.equal(
    getDueEmailReminderSlot(task, new Date("2026-12-11T07:30:00.000Z")),
    "afternoon",
  );
  assert.equal(
    getDueEmailReminderSlot(task, new Date("2026-12-11T12:29:59.000Z")),
    "afternoon",
  );
  assert.equal(
    getDueEmailReminderSlot(task, new Date("2026-12-11T12:30:00.000Z")),
    "evening",
  );
  assert.equal(
    getEmailReminderSlot(new Date("2026-12-11T15:59:59.000Z"), "America/Los_Angeles"),
    null,
  );
  assert.equal(
    getEmailReminderSlot(new Date("2026-12-11T16:00:00.000Z"), "America/Los_Angeles"),
    "morning",
  );
});

test("handles local midnight and daylight-saving transitions", () => {
  const istTask = {
    dueDate: new Date("2026-12-15T00:00:00.000Z"),
    user: { timeZone: "Asia/Kolkata" },
  };
  assert.equal(
    isTaskEmailReminderDueForUser(
      istTask,
      new Date("2026-12-14T18:29:59.000Z"),
    ),
    true,
  );
  assert.equal(
    isTaskEmailReminderDueForUser(
      istTask,
      new Date("2026-12-14T18:30:00.000Z"),
    ),
    false,
  );

  const newYorkSpringTask = {
    dueDate: new Date("2026-03-09T00:00:00.000Z"),
    user: { timeZone: "America/New_York" },
  };
  assert.equal(
    isTaskEmailReminderDueForUser(
      newYorkSpringTask,
      new Date("2026-03-08T11:59:59.000Z"),
    ),
    false,
  );
  assert.equal(
    isTaskEmailReminderDueForUser(
      newYorkSpringTask,
      new Date("2026-03-08T12:00:00.000Z"),
    ),
    true,
  );

  const newYorkFallTask = {
    dueDate: new Date("2026-11-02T00:00:00.000Z"),
    user: { timeZone: "America/New_York" },
  };
  assert.equal(
    isTaskEmailReminderDueForUser(
      newYorkFallTask,
      new Date("2026-11-01T12:59:59.000Z"),
    ),
    false,
  );
  assert.equal(
    isTaskEmailReminderDueForUser(
      newYorkFallTask,
      new Date("2026-11-01T13:00:00.000Z"),
    ),
    true,
  );
});

test("builds a plain-text and HTML email with an escaped title, slot label, and due date", () => {
  const email = buildTaskDueTomorrowEmail({
    title: "<Plan & review>",
    dueDate: new Date("2026-12-12T00:00:00.000Z"),
    appUrl: "https://taskmanage.example/",
    slot: "afternoon",
  });

  assert.match(email.subject, /Afternoon reminder/);
  assert.match(email.subject, /<Plan & review>/);
  assert.match(email.text, /Afternoon reminder:/);
  assert.match(email.text, /December 12, 2026/);
  assert.match(email.text, /https:\/\/taskmanage\.example\//);
  assert.match(email.html, /Afternoon reminder/);
  assert.match(email.html, /&lt;Plan &amp; review&gt;/);
  assert.match(email.html, /December 12, 2026/);
  assert.match(email.html, /href="https:\/\/taskmanage\.example\/"/);
  assert.doesNotMatch(email.html, /<Plan & review>/);
});

test("requires SMTP settings and validates the port without exposing values", () => {
  assert.equal(hasTaskEmailReminderEnv({}), false);
  assert.throws(
    () => getTaskEmailReminderConfig({}),
    /SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM/,
  );
  assert.throws(
    () =>
      getTaskEmailReminderConfig({
        SMTP_HOST: "smtp.gmail.com",
        SMTP_PORT: "not-a-port",
        SMTP_USER: "user",
        SMTP_PASS: "secret",
        SMTP_FROM: "sender@example.com",
      }),
    /SMTP_PORT must be a valid TCP port/,
  );

  const trimmed = getTaskEmailReminderConfig({
    SMTP_HOST: " smtp.gmail.com ",
    SMTP_PORT: " 587 ",
    SMTP_USER: " user@example.com ",
    SMTP_PASS: " secret ",
    SMTP_FROM: " TaskManage <noreply@example.com> ",
  });
  assert.equal(trimmed.host, "smtp.gmail.com");
  assert.equal(trimmed.port, 587);
  assert.equal(trimmed.secure, false);
  assert.equal(trimmed.from, "TaskManage <noreply@example.com>");
});

test("uses a configured application URL and falls back to local development", () => {
  assert.equal(
    getTaskManageUrl({ APP_URL: "https://taskmanage.example/path" }),
    "https://taskmanage.example/",
  );
  assert.equal(getTaskManageUrl({}), "http://localhost:3000/");
});

const reminderNow = new Date("2026-12-11T02:30:00.000Z");
const reminderAfternoonNow = new Date("2026-12-11T07:30:00.000Z");
const reminderEveningNow = new Date("2026-12-11T12:30:00.000Z");
const reminderDueDate = new Date("2026-12-12T00:00:00.000Z");

function createTask(overrides = {}) {
  return {
    id: "task-1",
    title: "Finish report",
    dueDate: reminderDueDate,
    emailReminderSentFor: null,
    emailReminderSentSlots: [],
    emailReminderClaimToken: null,
    emailReminderClaimedAt: null,
    status: "PENDING",
    archived: false,
    deletedAt: null,
    userId: "user-1",
    user: { email: "owner@example.com", timeZone: "Asia/Kolkata" },
    ...overrides,
  };
}

function matchesWhere(task, where) {
  return Object.entries(where).every(([key, condition]) => {
    if (key === "OR") return condition.some((clause) => matchesWhere(task, clause));
    if (key === "AND") return condition.every((clause) => matchesWhere(task, clause));
    if (key === "NOT") return !matchesWhere(task, condition);

    const actual = task[key];
    if (condition instanceof Date) return actual?.getTime() === condition.getTime();
    if (condition === null || typeof condition !== "object") return actual === condition;
    if ("has" in condition) return Array.isArray(actual) && actual.includes(condition.has);
    if ("isEmpty" in condition) {
      return Array.isArray(actual) && (condition.isEmpty ? actual.length === 0 : actual.length > 0);
    }
    if ("in" in condition) return condition.in.includes(actual);
    if ("not" in condition) {
      return actual instanceof Date
        ? actual.getTime() !== condition.not.getTime()
        : actual !== condition.not;
    }
    if ("lt" in condition) return actual instanceof Date && actual < condition.lt;
    return false;
  });
}

function createDatabase(task = createTask()) {
  return {
    state: { task },
    task: {
      findUnique: async () =>
        task ? structuredClone(task) : null,
      updateMany: async ({ where, data }) => {
        if (!task || !matchesWhere(task, where)) return { count: 0 };
        Object.assign(task, data);
        return { count: 1 };
      },
    },
  };
}

function reminderOptions(transporter, overrides = {}) {
  return {
    taskId: "task-1",
    now: reminderNow,
    transporter,
    from: "TaskManage <noreply@example.com>",
    appUrl: "https://taskmanage.example/",
    ...overrides,
  };
}

test("claims once across concurrent cron runs and marks sent after SMTP succeeds", async () => {
  const database = createDatabase();
  let releaseDelivery;
  let notifyDeliveryStarted;
  const deliveryStarted = new Promise((resolve) => {
    notifyDeliveryStarted = resolve;
  });
  const deliveryGate = new Promise((resolve) => {
    releaseDelivery = resolve;
  });
  let sends = 0;
  const transporter = {
    sendMail: async (message) => {
      sends += 1;
      assert.equal(message.to, "owner@example.com");
      assert.equal(database.state.task.emailReminderSentFor, null);
      assert.ok(database.state.task.emailReminderClaimToken);
      notifyDeliveryStarted();
      await deliveryGate;
    },
  };

  const firstRun = sendTaskDueTomorrowEmail(
    database,
    reminderOptions(transporter),
  );
  await deliveryStarted;
  const secondRun = await sendTaskDueTomorrowEmail(
    database,
    reminderOptions(transporter),
  );
  releaseDelivery();
  const firstResult = await firstRun;

  assert.equal(secondRun, "skipped");
  assert.equal(firstResult, "sent");
  assert.equal(sends, 1);
  assert.equal(
    database.state.task.emailReminderSentFor.getTime(),
    reminderDueDate.getTime(),
  );
  assert.equal(database.state.task.emailReminderClaimToken, null);
  assert.equal(database.state.task.emailReminderClaimedAt, null);
});

test("releases the claim and leaves the sent marker unset after SMTP failure", async () => {
  const database = createDatabase();
  const transporter = {
    sendMail: async () => {
      throw new Error("SMTP unavailable");
    },
  };

  await assert.rejects(
    sendTaskDueTomorrowEmail(database, reminderOptions(transporter)),
    /SMTP unavailable/,
  );
  assert.equal(database.state.task.emailReminderSentFor, null);
  assert.equal(database.state.task.emailReminderClaimToken, null);
  assert.equal(database.state.task.emailReminderClaimedAt, null);
});

test("reclaims a lease after it expires", async () => {
  const database = createDatabase({
    ...createTask(),
    emailReminderClaimToken: "expired-claim",
    emailReminderClaimedAt: new Date(reminderNow.getTime() - 11 * 60 * 1000),
  });
  let sends = 0;

  const result = await sendTaskDueTomorrowEmail(
    database,
    reminderOptions({
      sendMail: async () => {
        sends += 1;
      },
    }),
  );

  assert.equal(result, "sent");
  assert.equal(sends, 1);
});

test("does not send a reminder before 8 a.m. in the owner's timezone", async () => {
  const task = createTask();
  const database = createDatabase(task);
  let sends = 0;

  const result = await sendTaskDueTomorrowEmail(
    database,
    reminderOptions(
      { sendMail: async () => { sends += 1; } },
      { now: new Date("2026-12-11T02:29:59.000Z") },
    ),
  );

  assert.equal(result, "skipped");
  assert.equal(sends, 0);
  assert.equal(task.emailReminderClaimToken, null);
});

test("sends once per morning, afternoon, and evening slot and skips repeats", async () => {
  const database = createDatabase();
  const sentSubjects = [];
  const transporter = {
    sendMail: async (message) => {
      sentSubjects.push(message.subject);
    },
  };

  assert.equal(
    await sendTaskDueTomorrowEmail(
      database,
      reminderOptions(transporter, { now: reminderNow }),
    ),
    "sent",
  );
  assert.equal(
    await sendTaskDueTomorrowEmail(
      database,
      reminderOptions(transporter, { now: new Date("2026-12-11T04:00:00.000Z") }),
    ),
    "skipped",
  );
  assert.equal(
    await sendTaskDueTomorrowEmail(
      database,
      reminderOptions(transporter, { now: reminderAfternoonNow }),
    ),
    "sent",
  );
  assert.equal(
    await sendTaskDueTomorrowEmail(
      database,
      reminderOptions(transporter, { now: new Date("2026-12-11T10:00:00.000Z") }),
    ),
    "skipped",
  );
  assert.equal(
    await sendTaskDueTomorrowEmail(
      database,
      reminderOptions(transporter, { now: reminderEveningNow }),
    ),
    "sent",
  );
  assert.equal(
    await sendTaskDueTomorrowEmail(
      database,
      reminderOptions(transporter, { now: new Date("2026-12-11T15:00:00.000Z") }),
    ),
    "skipped",
  );

  assert.equal(sentSubjects.length, 3);
  assert.match(sentSubjects[0], /Morning reminder/);
  assert.match(sentSubjects[1], /Afternoon reminder/);
  assert.match(sentSubjects[2], /Evening reminder/);
  assert.deepEqual(database.state.task.emailReminderSentSlots, [
    "morning",
    "afternoon",
    "evening",
  ]);
});

test("treats legacy emailReminderSentFor tasks as having sent morning and still sends afternoon/evening", async () => {
  const database = createDatabase({
    ...createTask(),
    emailReminderSentFor: reminderDueDate,
    emailReminderSentSlots: [],
  });
  let sends = 0;

  assert.equal(
    hasPendingEmailReminderSlotForUser(database.state.task, reminderNow),
    false,
  );
  assert.equal(
    await sendTaskDueTomorrowEmail(
      database,
      reminderOptions({ sendMail: async () => { sends += 1; } }, { now: reminderNow }),
    ),
    "skipped",
  );
  assert.equal(
    hasPendingEmailReminderSlotForUser(database.state.task, reminderAfternoonNow),
    true,
  );
  assert.equal(
    await sendTaskDueTomorrowEmail(
      database,
      reminderOptions({ sendMail: async () => { sends += 1; } }, { now: reminderAfternoonNow }),
    ),
    "sent",
  );
  assert.equal(sends, 1);
  assert.deepEqual(database.state.task.emailReminderSentSlots, [
    "morning",
    "afternoon",
  ]);
});

test("skips missing, completed, archived, deleted, undated, and non-tomorrow tasks", async () => {
  const ineligibleTasks = [
    null,
    createTask({ dueDate: null }),
    createTask({ status: "COMPLETED" }),
    createTask({ status: "CANCELLED" }),
    createTask({ archived: true }),
    createTask({ deletedAt: new Date("2026-12-10T00:00:00.000Z") }),
    createTask({ dueDate: new Date("2026-12-13T00:00:00.000Z") }),
  ];

  for (const task of ineligibleTasks) {
    const database = createDatabase(task);
    let sends = 0;
    const result = await sendTaskDueTomorrowEmail(
      database,
      reminderOptions({ sendMail: async () => { sends += 1; } }),
    );

    assert.equal(result, "skipped");
    assert.equal(sends, 0);
    assert.equal(task?.emailReminderClaimToken ?? null, null);
  }
});

test("releases a claim if eligibility changes after the atomic claim", async () => {
  const task = createTask();
  let reads = 0;
  const database = createDatabase(task);
  const originalFindUnique = database.task.findUnique;
  database.task.findUnique = async (...args) => {
    reads += 1;
    if (reads === 2) task.status = "COMPLETED";
    return originalFindUnique(...args);
  };
  let sends = 0;

  const result = await sendTaskDueTomorrowEmail(
    database,
    reminderOptions({ sendMail: async () => { sends += 1; } }),
  );

  assert.equal(result, "skipped");
  assert.equal(sends, 0);
  assert.equal(task.emailReminderClaimToken, null);
});

const smtpEnv = {
  SMTP_HOST: "smtp.gmail.com",
  SMTP_PORT: "587",
  SMTP_USER: "sender@example.com",
  SMTP_PASS: "secret",
  SMTP_FROM: "TaskManage <noreply@example.com>",
  APP_URL: "https://taskmanage.example/",
};

test("immediate email reminder skips when SMTP is unconfigured or before 8 a.m.", async () => {
  const task = createTask();
  const database = createDatabase(task);
  let transporterCreated = false;

  assert.equal(
    await sendImmediateTaskEmailReminder(database, task, {
      timeZone: "Asia/Kolkata",
      now: reminderNow,
      environment: {},
      createTransporter: () => {
        transporterCreated = true;
        return { sendMail: async () => {}, close: () => {} };
      },
    }),
    "skipped",
  );
  assert.equal(
    await sendImmediateTaskEmailReminder(database, task, {
      timeZone: "Asia/Kolkata",
      now: new Date("2026-12-11T02:29:59.000Z"),
      environment: smtpEnv,
      createTransporter: () => {
        transporterCreated = true;
        return { sendMail: async () => {}, close: () => {} };
      },
    }),
    "skipped",
  );
  assert.equal(transporterCreated, false);
});

test("immediate email reminder sends and closes transporter when eligible at or after 8 a.m.", async () => {
  const task = createTask();
  const database = createDatabase(task);
  let sends = 0;
  let closed = false;

  const result = await sendImmediateTaskEmailReminder(database, task, {
    timeZone: "Asia/Kolkata",
    now: reminderNow,
    environment: smtpEnv,
    createTransporter: () => ({
      sendMail: async (message) => {
        sends += 1;
        assert.equal(message.to, "owner@example.com");
      },
      close: () => {
        closed = true;
      },
    }),
  });

  assert.equal(result, "sent");
  assert.equal(sends, 1);
  assert.equal(closed, true);
  assert.equal(
    database.state.task.emailReminderSentFor.getTime(),
    reminderDueDate.getTime(),
  );
});

test("skips tasks whose owner has no email without claiming", async () => {
  const task = createTask({ user: { email: "", timeZone: "Asia/Kolkata" } });
  const database = createDatabase(task);
  let sends = 0;

  const result = await sendTaskDueTomorrowEmail(
    database,
    reminderOptions({ sendMail: async () => { sends += 1; } }),
  );

  assert.equal(result, "skipped");
  assert.equal(sends, 0);
  assert.equal(task.emailReminderClaimToken, null);
});
