import assert from "node:assert/strict";
import test from "node:test";
import { getDailyQuote } from "./daily-quote.js";

test("returns the same quote throughout a local calendar day", () => {
  const morning = new Date(2026, 11, 4, 8);
  const evening = new Date(2026, 11, 4, 20);

  assert.deepEqual(getDailyQuote(morning), getDailyQuote(evening));
});

test("rotates through only the five quotes and repeats after five days", () => {
  const start = new Date(2026, 11, 4);
  const quotes = Array.from({ length: 5 }, (_, day) =>
    getDailyQuote(new Date(2026, 11, 4 + day)),
  );
  const sixthDay = getDailyQuote(new Date(2026, 11, 9));

  assert.equal(new Set(quotes.map(({ text }) => text)).size, 5);
  assert.ok(quotes.every(({ author }) => author));
  assert.deepEqual(sixthDay, getDailyQuote(start));
});

test("requires a valid date", () => {
  assert.throws(() => getDailyQuote(new Date(Number.NaN)), TypeError);
});
