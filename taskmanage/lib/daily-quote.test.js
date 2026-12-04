import assert from "node:assert/strict";
import test from "node:test";
import { getDailyQuote } from "./daily-quote.js";

test("returns the same quote throughout a local calendar day", () => {
  const morning = new Date(2026, 11, 4, 8);
  const evening = new Date(2026, 11, 4, 20);

  assert.deepEqual(getDailyQuote(morning), getDailyQuote(evening));
});

test("changes the quote on each consecutive day", () => {
  const today = new Date(2026, 11, 4);
  const tomorrow = new Date(2026, 11, 5);

  assert.notEqual(getDailyQuote(today).text, getDailyQuote(tomorrow).text);
  assert.ok(getDailyQuote(today).author);
});

test("requires a valid date", () => {
  assert.throws(() => getDailyQuote(new Date(Number.NaN)), TypeError);
});
