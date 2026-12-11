import test from "node:test";
import assert from "node:assert/strict";
import { fetchWithRecovery } from "./client-fetch.js";

test("retries a transient GET response once and returns the successful response", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return calls === 1
      ? new Response("", { status: 503 })
      : Response.json({ ready: true });
  };

  try {
    const response = await fetchWithRecovery("/api/tasks");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ready: true });
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("recovers from a transient network failure on a GET", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) {
      throw new TypeError("network disconnected");
    }
    return Response.json({ ready: true });
  };

  try {
    const response = await fetchWithRecovery("/api/activity");
    assert.deepEqual(await response.json(), { ready: true });
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("does not retry mutations", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return Response.json({ error: "temporary" }, { status: 503 });
  };

  try {
    const response = await fetchWithRecovery("/api/tasks", {
      method: "POST",
    });
    assert.equal(response.status, 503);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("replaces persistent server errors with a safe message after bounded retries", async () => {
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return Response.json(
      { error: "internal database details" },
      { status: 500 },
    );
  };
  console.error = () => {};

  try {
    const response = await fetchWithRecovery("/api/activity");
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      error: "This section is temporarily unavailable.",
    });
    assert.equal(calls, 3);
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
  }
});
