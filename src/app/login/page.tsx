import type { Metadata } from "next";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Đăng nhập — QueryPilot",
};

export default function LoginPage() {
  return (
    <main className="relative flex flex-1 items-center justify-center bg-canvas px-4 py-16">
      {/* Nút Sáng / Tối / Theo hệ thống cũng có ở trang đăng nhập (chưa có AppNav). Bố cục trang làm ở đợt 3. */}
      <div className="absolute right-4 top-4 md:right-6">
        <ThemeToggle />
      </div>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
