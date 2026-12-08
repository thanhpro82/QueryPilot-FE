import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import type { LogSummary } from "@/lib/admin-ui";
import { formatBytes, formatMiB } from "@/lib/format";

function StatCard({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <Card className="flex flex-col gap-1">
      <p className="text-xs font-medium uppercase text-zinc-500 dark:text-zinc-400">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      {note && <p className="text-xs text-zinc-500 dark:text-zinc-400">{note}</p>}
    </Card>
  );
}

const count = (n: number) => n.toLocaleString("vi-VN");

/**
 * 4 thẻ số liệu đầu trang Nhật ký (US-20 AC1). Tính trên mọi dòng đã tải, không theo bộ lọc
 * (G-04: endpoint thống kê là P1).
 */
export function LogSummaryCards({ summary }: { summary: LogSummary }) {
  return (
    <section aria-label="Tổng quan chi phí quét" className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Dung lượng quét thực tế"
          value={formatMiB(summary.processedBytes)}
          note={<span title={formatBytes(summary.processedBytes)}>{`${count(summary.processedBytes)} byte`}</span>}
        />
        <StatCard
          label="Cần duyệt"
          value={count(summary.needApproval)}
          note={`Chờ duyệt: ${count(summary.awaitingApproval)} · Đã được duyệt: ${count(summary.approved)}`}
        />
        <StatCard label="Bị chặn" value={count(summary.blocked)} />
        <StatCard label="Lỗi hệ thống" value={count(summary.failed)} />
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Tính trên {count(summary.total)} dòng đã tải, chưa phải toàn bộ nhật ký. “Cần duyệt” = lượt đang chờ duyệt
        hoặc đã có người duyệt; lượt cần duyệt nhưng bị hủy/hết hạn trước khi duyệt chưa đếm được.
      </p>
    </section>
  );
}
