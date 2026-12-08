"use client";

import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useSchemaRecord, type SchemaRecordController } from "@/hooks/useSchemaRecord";
import { formatUtc, SENSITIVE_LABEL_VI, sensitiveKind } from "@/lib/admin-ui";
import { EMPTY_DISPLAY, formatDateTime } from "@/lib/format";
import type { AdminSchemaItem } from "@/types/api";
import { Switch } from "./Switch";

const INPUT =
  "w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900";

/** updated_by (mã người dùng — KT-15) + updated_at giờ địa phương, rê chuột thấy UTC. */
export function UpdatedInfo({ item }: { item: AdminSchemaItem }) {
  if (!item.updated_by && !item.updated_at) return <span className="whitespace-nowrap text-zinc-400">Chưa sửa</span>;
  return (
    <span className="flex flex-col text-xs">
      <code className="whitespace-nowrap" title={item.updated_by ?? undefined}>
        {item.updated_by ?? EMPTY_DISPLAY}
      </code>
      <span className="whitespace-nowrap text-zinc-500 dark:text-zinc-400" title={formatUtc(item.updated_at)}>
        {formatDateTime(item.updated_at)}
      </span>
    </span>
  );
}

/** Thông báo "Đã lưu" / lỗi tại chỗ của một bản ghi. */
export function RecordFeedback({ ctl }: { ctl: SchemaRecordController }) {
  return (
    <>
      {ctl.saved && (
        <p role="status" className="text-xs font-medium text-green-700 dark:text-green-400">
          Đã lưu
        </p>
      )}
      {ctl.error && <Alert tone="danger">{ctl.error}</Alert>}
    </>
  );
}

/** Nút Sửa / Lưu · Hủy của một bản ghi. */
export function RecordActions({ ctl, name }: { ctl: SchemaRecordController; name: string }) {
  if (!ctl.editing) {
    return (
      <Button size="sm" variant="ghost" onClick={ctl.startEdit} disabled={ctl.saving !== null} aria-label={`Sửa ${name}`}>
        Sửa
      </Button>
    );
  }
  return (
    <div className="flex gap-1">
      <Button size="sm" onClick={() => void ctl.save()} disabled={!ctl.dirty || ctl.saving !== null}>
        {ctl.saving === "text" && <Spinner label="Đang lưu" />}
        Lưu
      </Button>
      <Button size="sm" variant="secondary" onClick={ctl.cancelEdit} disabled={ctl.saving !== null}>
        Hủy
      </Button>
    </div>
  );
}

/** Ô sửa tên + mô tả (+ giá trị mẫu, mỗi dòng một giá trị). */
export function RecordEditFields({ ctl, withSamples }: { ctl: SchemaRecordController; withSamples: boolean }) {
  const disabled = ctl.saving !== null;
  return (
    <>
      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Tên nghiệp vụ
        <input
          className={INPUT}
          value={ctl.draft.business_name_vi}
          disabled={disabled}
          onChange={(e) => ctl.setDraft({ ...ctl.draft, business_name_vi: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Mô tả
        <textarea
          className={INPUT}
          rows={2}
          value={ctl.draft.description_vi}
          disabled={disabled}
          onChange={(e) => ctl.setDraft({ ...ctl.draft, description_vi: e.target.value })}
        />
      </label>
      {withSamples && (
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Giá trị mẫu (mỗi dòng một giá trị)
          <textarea
            className={`${INPUT} font-mono`}
            rows={3}
            value={ctl.draft.samplesText}
            disabled={disabled}
            onChange={(e) => ctl.setDraft({ ...ctl.draft, samplesText: e.target.value })}
          />
        </label>
      )}
    </>
  );
}

const TD = "border-b border-zinc-100 px-3 py-2 align-top dark:border-zinc-900";

/** Một dòng cột trong bảng Schema (US-21, US-22). */
export function SchemaRow({
  item,
  tableOff,
  onSaved,
}: {
  item: AdminSchemaItem;
  /** Bảng đang tắt → làm mờ dòng (Agent không dùng được mọi cột của bảng). */
  tableOff: boolean;
  onSaved: (updated: AdminSchemaItem) => void;
}) {
  const ctl = useSchemaRecord(item, onSaved, true);
  const sensitive = sensitiveKind(item);
  const name = `${item.table_name}.${item.column_name ?? ""}`;

  return (
    <tr className={tableOff && !ctl.editing ? "opacity-60" : undefined}>
      <td className={`${TD} whitespace-nowrap`}>
        <code className="text-xs">{item.column_name}</code>
        {sensitive && (
          <div className="mt-1">
            <Badge tone="warning">{SENSITIVE_LABEL_VI[sensitive]}</Badge>
          </div>
        )}
      </td>
      {ctl.editing ? (
        <td className={`${TD} min-w-80`} colSpan={3}>
          <div className="flex flex-col gap-2">
            <RecordEditFields ctl={ctl} withSamples />
          </div>
        </td>
      ) : (
        <>
          <td className={`${TD} min-w-40`}>{item.business_name_vi || <span className="text-zinc-400">{EMPTY_DISPLAY}</span>}</td>
          <td className={`${TD} min-w-56 max-w-sm`}>{item.description_vi || <span className="text-zinc-400">{EMPTY_DISPLAY}</span>}</td>
          <td className={`${TD} min-w-40`}>
            {item.sample_values.length === 0 ? (
              <span className="text-zinc-400">{EMPTY_DISPLAY}</span>
            ) : (
              <ul className="flex flex-wrap gap-1">
                {item.sample_values.map((v, i) => (
                  <li key={`${i}-${v}`} className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
                    {v}
                  </li>
                ))}
              </ul>
            )}
          </td>
        </>
      )}
      <td className={TD}>
        <div className="flex items-center gap-2">
          <Switch
            checked={ctl.allowed}
            onChange={() => void ctl.toggle()}
            disabled={ctl.saving !== null}
            label={`Cho phép Agent dùng cột ${name}`}
          />
          {ctl.saving === "toggle" && <Spinner label="Đang lưu" />}
        </div>
      </td>
      <td className={TD}>
        <UpdatedInfo item={item} />
      </td>
      <td className={`${TD} min-w-40`}>
        <div className="flex flex-col gap-1">
          <RecordActions ctl={ctl} name={name} />
          <RecordFeedback ctl={ctl} />
        </div>
      </td>
    </tr>
  );
}
