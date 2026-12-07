"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppSkeleton } from "@/components/auth/AppSkeleton";
import { useAuth } from "@/lib/auth/auth-context";

/** Trang gốc: có phiên → /chat, chưa → /login (spec FE §2). */
export default function Home() {
  const { state } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "loading") return;
    router.replace(state.status === "unauthenticated" ? "/login" : "/chat");
  }, [state.status, router]);

  return <AppSkeleton />;
}
