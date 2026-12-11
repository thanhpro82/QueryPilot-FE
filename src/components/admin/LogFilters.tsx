import { Button } from "@/components/ui/Button";
import {
  isLogFilterActive,
  ROLE_LABEL_VI,
  STATUS_LABEL_VI,
  type LogFilter,
  type LogRoleFilter,
  type LogStatusFilter,
} from "@/lib/admin-ui";
import { QUERY_STATUSES, type Role } from "@/types/api";

const ROLES: readonly Role[] = ["analyst", "admin"];

const FIELD =
  "h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

/** Lọc nhanh trên dữ liệu đã tải. Lọc theo ngày và tài khoản chạy phía server (LogServerFilters). */
export function LogFilters({
  filter,
  onChange,
  shown,
  loaded,
}: {
  filter: LogFilter;
  onChange: (filter: LogFilter) => void;
  shown: number;
  loaded: number;
}) {
  return (
    <section aria-label="Lọc nhật ký" className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Từ khóa
          <input
            type="search"
            value={filter.keyword}
            onChange={(e) => onChange({ ...filter, keyword: e.target.value })}
            placeholder="Tìm theo câu hỏi, SQL, email, mã lượt…"
            className={`${FIELD} w-full sm:min-w-64`}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Trạng thái
          <select
            value={filter.status}
            onChange={(e) => onChange({ ...filter, status: e.target.value as LogStatusFilter })}
            className={FIELD}
          >
            <option value="all">Tất cả</option>
            {QUERY_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABEL_VI[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Vai trò
          <select
            value={filter.role}
            onChange={(e) => onChange({ ...filter, role: e.target.value as LogRoleFilter })}
            className={FIELD}
          >
            <option value="all">Tất cả</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABEL_VI[role]}
              </option>
            ))}
          </select>
        </label>
        <Button
          size="sm"
          variant="secondary"
          className="h-9"
          disabled={!isLogFilterActive(filter)}
          onClick={() => onChange({ keyword: "", status: "all", role: "all" })}
        >
          Xóa lọc
        </Button>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400" aria-live="polite">
        Đang hiển thị {shown.toLocaleString("vi-VN")} / {loaded.toLocaleString("vi-VN")} dòng đã tải. Ô tìm kiếm chỉ áp
        trên dữ liệu đã tải.
      </p>
    </section>
  );
}
