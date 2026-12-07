"use client";

import { useCallback, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { groupSchema } from "@/lib/admin-ui";
import { normalizeText } from "@/lib/text";
import type { AdminSchemaItem, AdminSchemaList } from "@/types/api";
import { SchemaTableGroup } from "./SchemaTableGroup";

function matches(item: AdminSchemaItem, keyword: string): boolean {
  return [item.table_name, item.column_name ?? "", item.business_name_vi, item.description_vi]
    .map(normalizeText)
    .some((text) => text.includes(keyword));
}

/**
 * Trang Quản lý Schema sau khi tải (US-21, US-22). Nhóm theo table_name, giữ thứ tự BE trả.
 * Lưu thành công → thay bản ghi bằng response PATCH (updated_by/updated_at mới).
 */
export function AdminSchemaScreen({ initial }: { initial: AdminSchemaList }) {
  const [items, setItems] = useState<AdminSchemaItem[]>(initial.items);
  const [keyword, setKeyword] = useState("");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  const onSaved = useCallback((updated: AdminSchemaItem) => {
    setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  }, []);

  const groups = useMemo(() => groupSchema(items), [items]);
  const normalized = normalizeText(keyword);
  const visibleGroups = useMemo(() => {
    if (normalized === "") return groups;
    return groups
      .map((group) => {
        const tableHit = group.table !== null && matches(group.table, normalized);
        return { ...group, columns: tableHit ? group.columns : group.columns.filter((c) => matches(c, normalized)) };
      })
      .filter((group) => group.columns.length > 0 || (group.table !== null && matches(group.table, normalized)));
  }, [groups, normalized]);

  const toggleGroup = (tableName: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(tableName)) next.delete(tableName);
      else next.add(tableName);
      return next;
    });

  return (
    <>
      <Alert tone="warning">
        Cột thông tin cá nhân (QC-09) và giá vốn (Q-01) bị chính sách máy chủ khóa, không bật được. Nhãn “Nhạy cảm” /
        “Giá vốn” chỉ là gợi ý; máy chủ quyết định cuối cùng.
      </Alert>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Tìm bảng hoặc cột
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tên bảng, tên cột, tên tiếng Việt…"
            className="h-9 w-full rounded-md border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" className="h-9" onClick={() => setCollapsed(new Set(groups.map((g) => g.tableName)))}>
            Thu gọn tất cả
          </Button>
          <Button size="sm" variant="secondary" className="h-9" onClick={() => setCollapsed(new Set())}>
            Mở tất cả
          </Button>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Chưa có dữ liệu schema.
        </p>
      ) : visibleGroups.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Không có bảng hoặc cột nào khớp từ khóa.
        </p>
      ) : (
        visibleGroups.map((group) => (
          <SchemaTableGroup
            key={group.tableName}
            group={group}
            expanded={normalized !== "" || !collapsed.has(group.tableName)}
            onToggleExpanded={() => toggleGroup(group.tableName)}
            onSaved={onSaved}
          />
        ))
      )}
    </>
  );
}
