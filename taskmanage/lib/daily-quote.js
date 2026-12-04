const dailyQuotes = [
  {
    text: "Our doubts are traitors, and make us lose the good we oft might win, by fearing to attempt.",
    author: "William Shakespeare",
    source: "Measure for Measure, Act I, Scene IV",
  },
  {
    text: "Men at some time are masters of their fates: The fault, dear Brutus, is not in our stars, but in ourselves.",
    author: "William Shakespeare",
    source: "Julius Caesar, Act I, Scene II",
  },
  {
    text: "The readiness is all.",
    author: "William Shakespeare",
    source: "Hamlet, Act V, Scene II",
  },
  {
    text: "There is a tide in the affairs of men, which, taken at the flood, leads on to fortune.",
    author: "William Shakespeare",
    source: "Julius Caesar, Act IV, Scene III",
  },
  {
    text: "Let us not underrate the value of a fact; it will one day flower in a truth.",
    author: "Henry David Thoreau",
    source: "Natural History of Massachusetts",
  },
  {
    text: "An early morning walk is a blessing for the whole day.",
    author: "Henry David Thoreau",
    source: "Journal, April 20, 1840",
  },
  {
    text: "It is not enough to be industrious; so are the ants. What are you industrious about?",
    author: "Henry David Thoreau",
    source: "Letter to Harrison Blake, November 16, 1857",
  },
  {
    text: "Have no mean hours, but be grateful for every hour, and accept what it brings.",
    author: "Henry David Thoreau",
    source: "Journal",
  },
  {
    text: "If one advances confidently in the direction of his dreams, and endeavors to live the life which he has imagined, he will meet with a success unexpected in common hours.",
    author: "Henry David Thoreau",
    source: "Walden, Conclusion",
  },
  {
    text: "All things are easy to industry; all things difficult to sloth.",
    author: "Benjamin Franklin",
    source: "Poor Richard's Almanack, 1734",
  },
  {
    text: "No man e'er was glorious, who was not laborious.",
    author: "Benjamin Franklin",
    source: "Poor Richard's Almanack, 1734",
  },
  {
    text: "By diligence and patience, the mouse bit in two the cable.",
    author: "Benjamin Franklin",
    source: "Poor Richard's Almanack, 1735",
  },
  {
    text: "Early to bed and early to rise makes a man healthy, wealthy, and wise.",
    author: "Benjamin Franklin",
    source: "Poor Richard's Almanack, 1735",
  },
  {
    text: "Would you live with ease? Do what you ought, not what you please.",
    author: "Benjamin Franklin",
    source: "Poor Richard's Almanack, 1734",
  },
  {
    text: "Look before, or you'll find yourself behind.",
    author: "Benjamin Franklin",
    source: "Poor Richard's Almanack, 1735",
  },
  {
    text: "Up, sluggard, and waste not life; in the grave will be sleeping enough.",
    author: "Benjamin Franklin",
    source: "Poor Richard's Almanack, 1741",
  },
  {
    text: "Remember that time is money.",
    author: "Benjamin Franklin",
    source: "Advice to a Young Tradesman, 1748",
  },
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
