import Link from "next/link";
import { Card } from "@/components/ui/Card";

/** Câu cố định của US-02 AC2, dùng khi guard route chặn Analyst vào trang Admin. */
export const ADMIN_ONLY_MESSAGE = "Chức năng này chỉ dành cho Quản trị viên.";

/**
 * Màn "không có quyền" (403). Quyết định FE (spec §4, thay KT-12):
 * - Guard route (Analyst vào trang Admin) → câu cố định ADMIN_ONLY_MESSAGE.
 * - 403 ACCESS_DENIED từ API → truyền `message` = error.message do BE trả.
 */
export function ForbiddenScreen({ message = ADMIN_ONLY_MESSAGE }: { message?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <Card className="flex max-w-md flex-col items-center gap-4 text-center">
        <p className="text-4xl" aria-hidden>
          🔒
        </p>
        <h1 className="text-lg font-semibold">Không có quyền truy cập</h1>
        <p role="alert" className="text-sm text-zinc-700 dark:text-zinc-300">
          {message}
        </p>
        <Link
          href="/chat"
          className="inline-flex h-10 items-center rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
        >
          Về trang hỏi đáp
        </Link>
      </Card>
    </div>
  );
}
