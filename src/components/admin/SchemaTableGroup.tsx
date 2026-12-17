"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { useSchemaRecord } from "@/hooks/useSchemaRecord";
import type { SchemaGroup } from "@/lib/admin-ui";
import type { AdminSchemaItem } from "@/types/api";
import { RecordActions, RecordEditFields, RecordFeedback, SchemaRow, UpdatedInfo } from "./SchemaRow";
import { Switch } from "./Switch";

/** Đầu khối = bản ghi mô tả bảng (column_name = null). Không sửa giá trị mẫu ở cấp bảng. */
function TableHeader({ table, onSaved }: { table: AdminSchemaItem; onSaved: (updated: AdminSchemaItem) => void }) {
  const ctl = useSchemaRecord(table, onSaved, false);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {ctl.editing ? (
          <div className="flex max-w-xl flex-col gap-2">
            <RecordEditFields ctl={ctl} withSamples={false} />
          </div>
        ) : (
          <>
            <p className="font-semibold">{table.business_name_vi || table.table_name}</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{table.description_vi}</p>
          </>
        )}
        <div className="text-xs text-zinc-500">
          <UpdatedInfo item={table} />
        </div>
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <div className="flex items-center gap-2 text-sm">
          {ctl.saving === "toggle" && <Spinner label="Đang lưu" />}
          <span>Cho phép Agent dùng bảng</span>
          <Switch
            checked={ctl.allowed}
            onChange={() => void ctl.toggle()}
            disabled={ctl.saving !== null}
            label={`Cho phép Agent dùng bảng ${table.table_name}`}
          />
        </div>
        <RecordActions ctl={ctl} name={`bảng ${table.table_name}`} />
        <RecordFeedback ctl={ctl} />
      </div>
    </div>
  );
}

const TH = "whitespace-nowrap border-b border-zinc-200 px-3 py-2 text-left font-semibold dark:border-zinc-800";

/** Một khối bảng: đầu khối là mô tả bảng, sau đó là bảng các cột (cuộn ngang trên màn hẹp). */
export function SchemaTableGroup({
  group,
  expanded,
  onToggleExpanded,
  onSaved,
}: {
  group: SchemaGroup;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSaved: (updated: AdminSchemaItem) => void;
}) {
  const tableOff = group.table !== null && !group.table.is_allowed;
  const bodyId = `schema-${group.tableName}`;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <code className="text-sm font-semibold">{group.tableName}</code>
        <Button size="sm" variant="ghost" onClick={onToggleExpanded} aria-expanded={expanded} aria-controls={bodyId}>
          {expanded ? "Thu gọn" : `Mở (${group.columns.length} cột)`}
        </Button>
      </div>
      {group.table && <TableHeader table={group.table} onSaved={onSaved} />}
      {tableOff && (
        <p className="rounded-md bg-zinc-100 px-3 py-2 text-sm text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
          Bảng đang tắt: Agent không dùng được mọi cột của bảng này.
        </p>
      )}
      {expanded && (
        <div id={bodyId} className="relative overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="min-w-full border-collapse text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
              <tr>
                <th scope="col" className={TH}>Cột</th>
                <th scope="col" className={TH}>Tên nghiệp vụ</th>
                <th scope="col" className={TH}>Mô tả</th>
                <th scope="col" className={TH}>Giá trị mẫu</th>
                <th scope="col" className={TH}>Cho phép Agent</th>
                <th scope="col" className={TH}>Cập nhật</th>
                <th scope="col" className={TH}>
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {group.columns.map((item) => (
                <SchemaRow key={item.id} item={item} tableOff={tableOff} onSaved={onSaved} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
