const themePreferenceKey = "taskmanage-theme";
const themeChangeEvent = "taskmanage-theme-change";

export function getStoredThemePreference() {
  if (typeof window === "undefined") return "system";
  try {
    const value = window.localStorage.getItem(themePreferenceKey);
    return ["light", "dark", "system"].includes(value) ? value : "system";
  } catch {
    return "system";
  }
}

function isDark(preference) {
  if (preference === "dark") return true;
  if (preference === "light" || typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function applyThemePreference(preference) {
  document.documentElement.classList.toggle("dark-theme", isDark(preference));
}

export function subscribeToThemePreference(listener) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", listener);
  window.addEventListener(themeChangeEvent, listener);
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  const handleSystemChange = () => {
    if (getStoredThemePreference() === "system") applyThemePreference("system");
    listener();
  };
  media?.addEventListener?.("change", handleSystemChange);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(themeChangeEvent, listener);
    media?.removeEventListener?.("change", handleSystemChange);
  };
}

export function getThemePreference() {
  return isDark(getStoredThemePreference());
}

export function getServerThemePreference() {
  return false;
}

export function saveThemePreference(preference) {
  const theme = typeof preference === "boolean" ? (preference ? "dark" : "light") : preference;
  if (!["light", "dark", "system"].includes(theme)) return;
  try {
    window.localStorage.setItem(themePreferenceKey, theme);
  } catch {
    // Keep the current tab usable when storage is unavailable.
  }
  applyThemePreference(theme);
  window.dispatchEvent(new Event(themeChangeEvent));
}
