let timeoutId = null;
let intervalId = null;
let targetTimeMs = null;

function clearTimers() {
  if (timeoutId !== null) {
    clearTimeout(timeoutId);
    timeoutId = null;
  }
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

function checkExpired() {
  if (targetTimeMs === null) {
    return;
  }

  const remainingMs = targetTimeMs - Date.now();
  if (remainingMs <= 0) {
    clearTimers();
    targetTimeMs = null;
    self.postMessage({ type: "expired" });
    return;
  }

  if (timeoutId !== null) {
    clearTimeout(timeoutId);
  }
  timeoutId = setTimeout(checkExpired, remainingMs + 50);
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") {
    return;
  }

  if (data.type === "cancel") {
    clearTimers();
    targetTimeMs = null;
    return;
  }

  if (data.type === "schedule" && Number.isFinite(data.targetMs)) {
    clearTimers();
    targetTimeMs = data.targetMs;
    const remainingMs = Math.max(0, targetTimeMs - Date.now()) + 50;
    timeoutId = setTimeout(checkExpired, remainingMs);
    intervalId = setInterval(checkExpired, 5000);
  }
});
