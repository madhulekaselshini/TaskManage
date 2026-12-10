"use client";

import { useEffect, useState } from "react";
import { getDailyQuote } from "@/lib/daily-quote";

export default function QuoteOfTheDay({ timeZone, initialQuote }) {
  const [quote, setQuote] = useState(
    () => initialQuote ?? getDailyQuote(new Date(), timeZone),
  );

  useEffect(() => {
    const updateQuote = () => setQuote(getDailyQuote(new Date(), timeZone));
    updateQuote();
    const intervalId = window.setInterval(updateQuote, 60_000);
    return () => window.clearInterval(intervalId);
  }, [timeZone]);

  return (
    <section
      aria-labelledby="quote-of-the-day-heading"
      className="mt-7 w-full rounded-xl border border-subtle border-l-4 border-l-blue-500 bg-card p-5"
    >
      <h2
        id="quote-of-the-day-heading"
        className="text-xs font-semibold uppercase tracking-wide text-muted"
      >
        Quote of the day
      </h2>
      <blockquote className="mt-3 text-lg font-medium leading-relaxed text-primary">
        “{quote.text}”
      </blockquote>
      <cite className="mt-3 block text-sm not-italic text-secondary">
        — {quote.author}
      </cite>
    </section>
  );
}
