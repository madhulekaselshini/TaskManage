import { getLocalDateKey } from "./weekly-work.js";

const dailyQuotes = [
  {
    text: "The secret of getting ahead is getting started.",
    author: "Mark Twain",
  },
  {
    text: "Great things are done by a series of small things brought together.",
    author: "Vincent van Gogh",
  },
  {
    text: "It always seems impossible until it's done.",
    author: "Nelson Mandela",
  },
  {
    text: "Believe you can and you're halfway there.",
    author: "Theodore Roosevelt",
  },
  {
    text: "Success is the sum of small efforts, repeated day in and day out.",
    author: "Robert Collier",
  },
  { text: "Choose one useful next step and give it your attention.", author: "TaskManage" },
  { text: "A finished small task makes room for the next one.", author: "TaskManage" },
  { text: "Make progress visible by finishing one small thing.", author: "TaskManage" },
  { text: "Your plan can be simple: start, focus, finish.", author: "TaskManage" },
  { text: "A short focused effort is still real progress.", author: "TaskManage" },
  { text: "Give today a clear priority, then begin.", author: "TaskManage" },
  { text: "One completed task is momentum you can build on.", author: "TaskManage" },
  { text: "Make the next action small enough to start now.", author: "TaskManage" },
  { text: "Focus on the task in front of you, not the whole list.", author: "TaskManage" },
  { text: "A steady pace turns plans into finished work.", author: "TaskManage" },
  { text: "Take a breath, choose a task, and begin again.", author: "TaskManage" },
  { text: "Every thoughtful check-in helps you steer the day.", author: "TaskManage" },
  { text: "Progress grows when you return to what matters.", author: "TaskManage" },
  { text: "Make space for focused work by deciding what comes next.", author: "TaskManage" },
  { text: "You can make a good day one task at a time.", author: "TaskManage" },
  { text: "A clear next step is better than a perfect plan.", author: "TaskManage" },
  { text: "Finish what you can, then reset with intention.", author: "TaskManage" },
  { text: "Protect a little time for the work that matters.", author: "TaskManage" },
  { text: "Small wins count. Let one lead to another.", author: "TaskManage" },
  { text: "Start with care; progress will follow.", author: "TaskManage" },
  { text: "A focused minute is a useful beginning.", author: "TaskManage" },
];

export function getDailyQuote(date, timeZone) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new TypeError("A valid date is required to select the daily quote.");
  }

  const dateKey = timeZone ? getLocalDateKey(date, timeZone) : null;
  const [year, month, day] = dateKey
    ? dateKey.split("-").map(Number)
    : [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  const dayNumber = Math.floor(
    Date.UTC(year, month - 1, day) / (24 * 60 * 60 * 1000),
  );
  const quoteIndex =
    ((dayNumber % dailyQuotes.length) + dailyQuotes.length) % dailyQuotes.length;

  return dailyQuotes[quoteIndex];
}
