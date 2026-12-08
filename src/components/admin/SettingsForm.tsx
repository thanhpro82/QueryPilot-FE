"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { api } from "@/lib/api";
import {
  describeAdminError,
  parseMibToBytes,
  parsePositiveInt,
  SETTINGS_LABEL_VI,
  settingsInputFrom,
  validateSettings,
  type SettingsErrors,
  type SettingsField,
  type SettingsInput,
} from "@/lib/admin-ui";
import { formatBytes } from "@/lib/format";
import type { AdminSettings } from "@/types/api";

const INPUT =
  "h-10 w-full rounded-md border bg-white px-3 text-sm tabular-nums dark:bg-zinc-900";

const count = (n: number) => n.toLocaleString("vi-VN");

/** Dòng phụ dưới ô MiB: số byte tương ứng với giá trị đang gõ. */
function bytesHint(text: string): string {
  const bytes = parseMibToBytes(text);
  return bytes === null ? "= — byte" : `= ${count(bytes)} byte`;
}

function Field({
  field,
  unit,
  value,
  onChange,
  disabled,
  error,
  hint,
  saved,
}: {
  field: SettingsField;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  error?: string;
  hint: string;
  saved: string;
}) {
  const id = `settings-${field}`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {SETTINGS_LABEL_VI[field]} ({unit})
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode={field === "low_stock_threshold" ? "numeric" : "decimal"}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
          className={`${INPUT} max-w-48 ${
            error ? "border-red-500" : "border-zinc-300 dark:border-zinc-700"
          }`}
        />
        <span className="text-sm text-zinc-600 dark:text-zinc-400">{unit}</span>
      </div>
      <p id={`${id}-hint`} className="text-xs text-zinc-500 dark:text-zinc-400">
        {hint}
        <br />
        Đang lưu: {saved}
      </p>
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Form cấu hình ngưỡng (US-23). Nhập MiB, gửi byte (× 1.048.576); kiểm tra ở FE trước khi gửi;
 * PATCH chỉ trường đã đổi; 200 → lấy giá trị BE trả + "Đã lưu"; 422/403/khác → message tiếng Việt, giữ nội dung đang gõ.
 */
export function SettingsForm({ initial }: { initial: AdminSettings }) {
  const [current, setCurrent] = useState<AdminSettings>(initial);
  const [baseline, setBaseline] = useState<SettingsInput>(() => settingsInputFrom(initial));
  const [input, setInput] = useState<SettingsInput>(() => settingsInputFrom(initial));
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const { changed } = validateSettings(current, baseline, input);

  const update = (field: SettingsField, value: string) => {
    setInput((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));
    setSaved(false);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const result = validateSettings(current, baseline, input);
    setErrors(result.errors);
    setApiError(null);
    setSaved(false);
    if (!result.patch) return;
    setSaving(true);
    try {
      const updated = await api.patchAdminSettings(result.patch);
      const next = settingsInputFrom(updated);
      setCurrent(updated);
      setBaseline(next);
      setInput(next);
      setSaved(true);
    } catch (error) {
      setApiError(describeAdminError(error));
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setInput(baseline);
    setErrors({});
    setApiError(null);
    setSaved(false);
  };

  const lowStock = parsePositiveInt(input.low_stock_threshold);

  return (
    <Card className="max-w-2xl">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Field
          field="hitl_threshold_bytes"
          unit="MiB"
          value={input.hitl_threshold_bytes}
          onChange={(v) => update("hitl_threshold_bytes", v)}
          disabled={saving}
          error={errors.hitl_threshold_bytes}
          hint={`${bytesHint(input.hitl_threshold_bytes)} · Truy vấn có dung lượng ước tính từ mức này trở lên cần Analyst xác nhận trước khi chạy.`}
          saved={formatBytes(current.hitl_threshold_bytes)}
        />
        <Field
          field="max_bytes_billed"
          unit="MiB"
          value={input.max_bytes_billed}
          onChange={(v) => update("max_bytes_billed", v)}
          disabled={saving}
          error={errors.max_bytes_billed}
          hint={`${bytesHint(input.max_bytes_billed)} · Truy vấn có dung lượng ước tính vượt trần bị chặn.`}
          saved={formatBytes(current.max_bytes_billed)}
        />
        <Field
          field="low_stock_threshold"
          unit="sản phẩm"
          value={input.low_stock_threshold}
          onChange={(v) => update("low_stock_threshold", v)}
          disabled={saving}
          error={errors.low_stock_threshold}
          hint={`Cảnh báo sắp hết hàng khi tồn kho hiện tại nhỏ hơn ${
            lowStock === null ? "ngưỡng" : `${count(lowStock)} sản phẩm`
          }, tính theo từng sản phẩm tại từng kho.`}
          saved={`${count(current.low_stock_threshold)} sản phẩm`}
        />

        {errors.form && <Alert tone="danger">{errors.form}</Alert>}
        {apiError && <Alert tone="danger" title="Chưa lưu được cấu hình">{apiError}</Alert>}
        {saved && <Alert tone="success">Đã lưu. Cấu hình mới áp dụng cho lượt hỏi kế tiếp.</Alert>}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={changed === 0 || saving}>
            {saving && <Spinner label="Đang lưu" />}
            Lưu thay đổi
          </Button>
          <Button variant="secondary" onClick={reset} disabled={changed === 0 || saving}>
            Hoàn tác
          </Button>
        </div>
      </form>
    </Card>
  );
}
