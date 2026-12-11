const RETRYABLE_STATUSES = new Set([408, 500, 502, 503, 504]);
const RECOVERY_DELAYS_MS = [350, 1_000];

function waitForRecovery(signal, attempt) {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, RECOVERY_DELAYS_MS[attempt]);

    function abort() {
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", abort);
      reject(
        signal.reason ?? new DOMException("The request was aborted.", "AbortError"),
      );
    }

    if (signal?.aborted) {
      abort();
    } else {
      signal?.addEventListener("abort", abort, { once: true });
    }
  });
}

function requestPath(input) {
  const value = typeof input === "string" ? input : input.url;
  return value?.split("?")[0] ?? "unknown";
}

export async function fetchWithRecovery(input, options = {}) {
  const method = (options.method ?? "GET").toUpperCase();
  const retryable = method === "GET" || method === "HEAD";
  const signal = options.signal;
  let attempt = 0;

  while (true) {
    try {
      const response = await fetch(input, options);
      if (
        !retryable ||
        !RETRYABLE_STATUSES.has(response.status) ||
        attempt >= RECOVERY_DELAYS_MS.length
      ) {
        if (retryable && response.status >= 500) {
          console.error("Data request failed after recovery attempt.", {
            path: requestPath(input),
            status: response.status,
          });
          return Response.json(
            { error: "This section is temporarily unavailable." },
            { status: response.status },
          );
        }
        return response;
      }

      await waitForRecovery(signal, attempt);
      attempt += 1;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw error;
      }

      if (
        !retryable ||
        attempt >= RECOVERY_DELAYS_MS.length ||
        !(error instanceof TypeError)
      ) {
        console.error("Data request failed.", {
          path: requestPath(input),
          error,
        });
        throw new Error("This section is temporarily unavailable.");
      }

      await waitForRecovery(signal, attempt);
      attempt += 1;
    }
  }
}
