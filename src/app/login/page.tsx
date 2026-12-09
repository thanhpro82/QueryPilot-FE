import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Đăng nhập — QueryPilot",
};

const HIGHLIGHTS: readonly { title: string; text: string }[] = [
  { title: "Chỉ đọc", text: "Mọi truy vấn chỉ là SELECT, không sửa dữ liệu." },
  { title: "Ước tính trước", text: "Biết dung lượng quét trước khi chạy." },
  { title: "Bạn duyệt", text: "Truy vấn lớn chờ bạn xác nhận." },
];

/**
 * Trang đăng nhập (mockup 09/12): luôn dùng bảng màu tối navy (data-theme="dark" cho riêng vùng này),
 * quầng sáng xanh/chàm, thẻ form nền mờ. Chế độ Sáng/Tối của ứng dụng vẫn chọn trong menu người dùng sau khi vào.
 */
export default function LoginPage() {
  return (
    <main
      data-theme="dark"
      className="relative isolate flex flex-1 items-center justify-center overflow-hidden bg-canvas px-4 py-16 text-ink"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(700px 480px at 18% 20%, rgba(37,99,235,0.35), transparent 70%), radial-gradient(620px 460px at 85% 75%, rgba(79,70,229,0.28), transparent 70%), radial-gradient(420px 320px at 92% 8%, rgba(245,158,11,0.10), transparent 70%)",
        }}
      />
      <div className="grid w-full max-w-5xl items-center gap-12 md:grid-cols-[1.1fr_1fr]">
        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <span
              aria-hidden
              className="inline-flex h-9 w-9 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#2563eb] to-[#4f46e5] shadow-[0_6px_20px_rgba(37,99,235,0.45)]"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                <path d="M7 17V12M12 17V8M17 17v-4" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </span>
            QueryPilot
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-3xl font-bold leading-tight tracking-tight md:text-[2.75rem] md:leading-[1.15]">
              Hỏi số liệu bằng{" "}
              <span className="whitespace-nowrap bg-gradient-to-r from-[#8db8ff] to-[#a5b4fc] bg-clip-text text-transparent">tiếng Việt</span>
            </p>
            <p className="max-w-md text-base text-muted">
              Đặt câu hỏi như nói chuyện. QueryPilot viết SQL, kiểm tra an toàn và trả về bảng, biểu đồ cùng nhận định.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-3">
            {HIGHLIGHTS.map((h) => (
              <li key={h.title} className="flex flex-col gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                <span className="text-sm font-semibold text-ink">{h.title}</span>
                <span className="text-xs text-muted">{h.text}</span>
              </li>
            ))}
          </ul>
        </section>
        <div className="flex justify-center md:justify-end">
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
