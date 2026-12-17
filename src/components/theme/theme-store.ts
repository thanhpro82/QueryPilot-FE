import { THEME_STORAGE_KEY } from "./theme-script";

/** Lựa chọn của người dùng: Sáng / Tối / Theo hệ thống. */
export type ThemePreference = "light" | "dark" | "system";
/** Chế độ thực đang hiển thị. */
export type ResolvedTheme = "light" | "dark";

const listeners = new Set<() => void>();
let media: MediaQueryList | null = null;

function systemTheme(): ResolvedTheme {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function apply(pref: ThemePreference) {
  const root = document.documentElement;
  const resolved = pref === "system" ? systemTheme() : pref;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-theme-pref", pref);
  root.style.colorScheme = resolved;
  listeners.forEach((l) => l());
}

function onSystemChange() {
  if (getPreference() === "system") apply("system");
}

export function getPreference(): ThemePreference {
  const v = document.documentElement.getAttribute("data-theme-pref");
  return v === "light" || v === "dark" ? v : "system";
}

export function getResolvedTheme(): ResolvedTheme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

export function setPreference(pref: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Không lưu được (chế độ riêng tư, bị chặn) → vẫn đổi giao diện cho phiên hiện tại.
  }
  apply(pref);
}

/** Đăng ký nghe thay đổi (dùng với useSyncExternalStore). Lắng nghe cả đổi chế độ của hệ điều hành. */
export function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!media) {
    try {
      media = window.matchMedia("(prefers-color-scheme: dark)");
      media.addEventListener("change", onSystemChange);
    } catch {
      media = null;
    }
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && media) {
      media.removeEventListener("change", onSystemChange);
      media = null;
    }
  };
}
