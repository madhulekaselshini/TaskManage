
import "dotenv/config";
import { prisma } from "../lib/prisma.js";
import {
  createTaskReminderTransporter,
  getTaskManageUrl,
  sendTaskDueTomorrowEmail,
} from "../lib/task-email-reminders.js";

const [taskId, confirmation] = process.argv.slice(2);
if (!taskId || confirmation !== "--confirm-send") {
  console.error(
    "Usage: node scripts/send-task-email-reminder.js <task-id> --confirm-send",
  );
  console.error("This sends a real email if the task is due tomorrow.");
  process.exitCode = 1;
} else {
  const transporter = createTaskReminderTransporter();

  try {
    console.log(`Sending a real reminder email for task ${taskId} if eligible...`);

    const result = await sendTaskDueTomorrowEmail(prisma, {
      taskId,
      now: new Date(),
      transporter,
      from: process.env.SMTP_FROM,
      appUrl: getTaskManageUrl(),
    });

    console.log("Email reminder result:", result);
  } catch (error) {
    console.error("Email reminder test failed:", error.message);
    process.exitCode = 1;
  } finally {
    transporter.close();
    await prisma.$disconnect();
  }
}
