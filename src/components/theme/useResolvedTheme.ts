"use client";

import { useSyncExternalStore } from "react";
import { getPreference, getResolvedTheme, subscribe, type ResolvedTheme, type ThemePreference } from "./theme-store";

/** Chế độ đang hiển thị ("light" | "dark"), dùng cho thành phần cần mã màu cụ thể (Recharts). */
export function useResolvedTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribe, getResolvedTheme, () => "light");
}

/** Lựa chọn của người dùng ("light" | "dark" | "system"). */
export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, getPreference, () => "system");
}
