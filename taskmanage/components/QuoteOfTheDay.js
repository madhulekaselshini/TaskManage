"use client";

import { useEffect, useState } from "react";
import { getDailyQuote } from "@/lib/daily-quote";

export default function QuoteOfTheDay({ timeZone }) {
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    const updateQuote = () => setQuote(getDailyQuote(new Date(), timeZone));
    updateQuote();

    const intervalId = window.setInterval(updateQuote, 60_000);
    return () => window.clearInterval(intervalId);
  }, [timeZone]);

  return (
    <section
      aria-labelledby="quote-of-the-day-heading"
      className="mt-8 w-full max-w-2xl rounded-xl border border-slate-200 border-l-4 border-l-blue-500 bg-card p-5 shadow-sm"
    >
      <h2
        id="quote-of-the-day-heading"
        className="text-sm font-semibold uppercase tracking-wide text-slate-600"
      >
        Quote of the day
      </h2>
      {quote ? (
        <>
          <blockquote className="mt-3 text-lg font-medium leading-relaxed text-slate-900">
            &ldquo;{quote.text}&rdquo;
          </blockquote>
          <cite className="mt-3 block text-sm not-italic text-slate-600">
            — {quote.author}
          </cite>
        </>
      ) : (
        <p role="status" className="mt-3 text-sm text-slate-500">
          Loading today&apos;s quote...
        </p>
      )}
    </section>
  );
}
