import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { STATUS_TONE } from "@/components/ui/status";
import { errorLabelVi, formatUtc, logRowKey, roleLabelVi, STATUS_LABEL_VI } from "@/lib/admin-ui";
import { EMPTY_DISPLAY, formatBytes, formatDateTime, formatMiB } from "@/lib/format";
import type { LogItem } from "@/types/api";

/** Nhãn tiếng Việt + mã gốc dạng nhỏ (Hân chốt 08/12: Nhật ký là công cụ kiểm toán, US-18 AC1). */
export function ErrorCodeLabel({ code }: { code: string | null }) {
  if (!code) return <span className="text-zinc-400">{EMPTY_DISPLAY}</span>;
  return (
    <span className="whitespace-nowrap">
      {errorLabelVi(code)}
      <span className="text-zinc-500 dark:text-zinc-400"> · </span>
      <code className="text-[11px] text-zinc-500 dark:text-zinc-400">{code}</code>
    </span>
  );
}

/** Người dùng: hiện email (BE #40), di chuột thấy mã; không tra được email thì hiện mã. */
export function UserId({ id, email }: { id: string | null; email?: string | null }) {
  if (!id) return <span className="text-zinc-400">{EMPTY_DISPLAY}</span>;
  if (email) {
    return (
      <span className="whitespace-nowrap" title={id}>
        {email}
      </span>
    );
  }
  return (
    <code className="whitespace-nowrap text-xs" title={id}>
      {id}
    </code>
  );
}

function Bytes({ value }: { value: number | null }) {
  if (value === null) return <span className="text-zinc-400">{EMPTY_DISPLAY}</span>;
  return <span title={formatBytes(value)}>{formatMiB(value)}</span>;
}

const TH = "whitespace-nowrap border-b border-zinc-200 px-3 py-2 text-left font-semibold dark:border-zinc-800";
const TD = "border-b border-zinc-100 px-3 py-2 align-top dark:border-zinc-900";

/**
 * Bảng nhật ký (US-18 AC1): thời điểm, người hỏi, vai trò, câu hỏi, SQL, phiên bản, dung lượng ước tính/thực tế,
 * trạng thái, người duyệt, mã lỗi. Giữ thứ tự BE trả (mới nhất trước). Màn hẹp cuộn ngang.
 */
export function LogTable({ items, onView }: { items: readonly LogItem[]; onView: (item: LogItem) => void }) {
  return (
    <div className="relative overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table className="min-w-full border-collapse text-sm">
        <thead className="bg-zinc-50 dark:bg-zinc-900">
          <tr>
            <th scope="col" className={TH}>Thời điểm</th>
            <th scope="col" className={TH}>Người hỏi</th>
            <th scope="col" className={TH}>Vai trò</th>
            <th scope="col" className={TH}>Câu hỏi</th>
            <th scope="col" className={TH}>SQL</th>
            <th scope="col" className={`${TH} text-right`}>Phiên bản</th>
            <th scope="col" className={`${TH} text-right`}>Ước tính</th>
            <th scope="col" className={`${TH} text-right`}>Thực tế</th>
            <th scope="col" className={TH}>Trạng thái</th>
            <th scope="col" className={TH}>Người duyệt</th>
            <th scope="col" className={TH}>Lỗi</th>
            <th scope="col" className={TH}>
              <span className="sr-only">Chi tiết</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={logRowKey(item, index)} className="odd:bg-white even:bg-zinc-50/60 dark:odd:bg-zinc-950 dark:even:bg-zinc-900/60">
              <td className={`${TD} whitespace-nowrap tabular-nums`} title={formatUtc(item.created_at)}>
                {formatDateTime(item.created_at)}
              </td>
              <td className={TD}>
                <UserId id={item.user_id} email={item.user_email} />
              </td>
              <td className={`${TD} whitespace-nowrap`}>{roleLabelVi(item.role)}</td>
              <td className={`${TD} min-w-56 max-w-xs`}>
                <p className="line-clamp-2" title={item.question}>
                  {item.question || EMPTY_DISPLAY}
                </p>
              </td>
              <td className={`${TD} max-w-xs`}>
                {item.sql ? (
                  <code className="block truncate text-xs" title={item.sql}>
                    {item.sql}
                  </code>
                ) : (
                  <span className="text-zinc-400">{EMPTY_DISPLAY}</span>
                )}
              </td>
              <td className={`${TD} text-right tabular-nums`}>{item.version ?? <span className="text-zinc-400">{EMPTY_DISPLAY}</span>}</td>
              <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>
                <Bytes value={item.estimated_bytes} />
              </td>
              <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>
                <Bytes value={item.processed_bytes} />
              </td>
              <td className={`${TD} whitespace-nowrap`}>
                <Badge tone={STATUS_TONE[item.status] ?? "neutral"}>{STATUS_LABEL_VI[item.status] ?? item.status}</Badge>
              </td>
              <td className={TD}>
                <UserId id={item.approved_by} email={item.approved_by_email} />
              </td>
              <td className={TD}>
                <ErrorCodeLabel code={item.error_code} />
              </td>
              <td className={TD}>
                <Button size="sm" variant="ghost" onClick={() => onView(item)} aria-label={`Xem chi tiết lượt ${item.query_id}`}>
                  Xem
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
