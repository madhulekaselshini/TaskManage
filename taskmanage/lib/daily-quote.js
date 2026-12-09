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
