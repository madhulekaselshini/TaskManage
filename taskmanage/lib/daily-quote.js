const dailyQuotes = [
  "Small steps done consistently create progress you can trust.",
  "Your next focused action matters more than a perfect plan.",
  "Every task you finish makes room for what comes next.",
  "Progress grows when you begin, even before you feel ready.",
  "A steady pace can take you further than a burst of effort.",
  "Turn today's priorities into tomorrow's momentum.",
  "A clear next step is a strong place to start.",
  "Consistency is built one completed action at a time.",
  "Show up for one task at a time, and progress will follow.",
  "The work you begin today can simplify tomorrow.",
  "Focus on the task in front of you; momentum follows.",
  "You do not need a perfect day to make meaningful progress.",
  "Every finished task is evidence that you are moving forward.",
  "Start with what matters; let the rest wait.",
  "Small wins are still wins, and they add up.",
];

export function getDailyQuote(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new TypeError("A valid date is required to select the daily quote.");
  }

  const dayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) /
      (24 * 60 * 60 * 1000),
  );
  const quoteIndex =
    ((dayNumber % dailyQuotes.length) + dailyQuotes.length) % dailyQuotes.length;

  return dailyQuotes[quoteIndex];
}
