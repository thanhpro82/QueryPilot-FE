"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import type { AdminUser, LogQuery } from "@/types/api";

const FIELD =
  "h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400";

/**
 * Lọc phía server (BE #40): khoảng ngày theo giờ Việt Nam (đến ngày tính trọn ngày) và tài khoản.
 * Bấm "Áp dụng" mới gọi lại trang đầu; danh sách tài khoản lấy từ GET /admin/users.
 */
export function LogServerFilters({
  value,
  users,
  busy,
  onApply,
  trailing,
}: {
  value: LogQuery;
  users: readonly AdminUser[];
  busy: boolean;
  onApply: (filter: LogQuery) => void;
  /** Nút đặt cuối hàng, đẩy sát mép phải (ví dụ "Tải lại"). */
  trailing?: ReactNode;
}) {
  const [from, setFrom] = useState(value.from ?? "");
  const [to, setTo] = useState(value.to ?? "");
  const [userId, setUserId] = useState(value.user_id ?? "");
  const invalidRange = from !== "" && to !== "" && from > to;
  const active = Boolean(value.from || value.to || value.user_id);

  const apply = () =>
    onApply({ from: from || undefined, to: to || undefined, user_id: userId || undefined });

  return (
    <section aria-label="Lọc nhật ký theo ngày và tài khoản" className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
        <label className={LABEL}>
          Từ ngày
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          Đến ngày
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          Tài khoản
          <select value={userId} onChange={(e) => setUserId(e.target.value)} className={`${FIELD} sm:min-w-56`}>
            <option value="">Tất cả tài khoản</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.email ?? user.id}
              </option>
            ))}
          </select>
        </label>
        <Button size="sm" className="h-9" disabled={busy || invalidRange} onClick={apply}>
          Áp dụng
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="h-9"
          disabled={busy || (!active && !from && !to && !userId)}
          onClick={() => {
            setFrom("");
            setTo("");
            setUserId("");
            onApply({});
          }}
        >
          Bỏ lọc ngày và tài khoản
        </Button>
        {trailing && <div className="sm:ml-auto">{trailing}</div>}
      </div>
      {invalidRange && (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          Từ ngày phải trước hoặc bằng Đến ngày.
        </p>
      )}
    </section>
  );
}
