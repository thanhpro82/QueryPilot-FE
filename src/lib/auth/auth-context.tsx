"use client";

/**
 * AuthProvider + useAuth (spec FE §4). Trạng thái thật nằm ở auth-store.ts (external store);
 * Provider chỉ khởi tạo một lần phía trình duyệt, hook đọc bằng useSyncExternalStore.
 */

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import {
  getAuthState,
  getServerAuthState,
  initAuth,
  signIn,
  signOut,
  subscribeAuth,
  switchMockRole,
  updateDisplayName,
  type AuthState,
} from "./auth-store";

export function AuthProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    initAuth();
  }, []);
  return <>{children}</>;
}

export interface UseAuth {
  state: AuthState;
  signIn: typeof signIn;
  signOut: typeof signOut;
  switchMockRole: typeof switchMockRole;
  updateDisplayName: typeof updateDisplayName;
}

export function useAuth(): UseAuth {
  const state = useSyncExternalStore(subscribeAuth, getAuthState, getServerAuthState);
  return { state, signIn, signOut, switchMockRole, updateDisplayName };
}
