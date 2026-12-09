const themePreferenceKey = "taskmanage-theme";
const themeChangeEvent = "taskmanage-theme-change";

export function subscribeToThemePreference(listener) {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener("storage", listener);
  window.addEventListener(themeChangeEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(themeChangeEvent, listener);
  };
}

export function getThemePreference() {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.localStorage.getItem(themePreferenceKey) === "dark";
  } catch {
    return false;
  }
}

export function getServerThemePreference() {
  return false;
}

export function saveThemePreference(isDarkMode) {
  const theme = isDarkMode ? "dark" : "light";
  try {
    window.localStorage.setItem(themePreferenceKey, theme);
  } catch {
    // Keep the current tab usable when storage is unavailable.
  }

  document.documentElement.classList.toggle("dark-theme", isDarkMode);
  window.dispatchEvent(new Event(themeChangeEvent));
}
