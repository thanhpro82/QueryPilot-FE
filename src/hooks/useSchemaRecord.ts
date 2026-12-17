"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { buildSchemaPatch, describeAdminError, schemaDraftFrom, type SchemaDraft } from "@/lib/admin-ui";
import type { AdminSchemaItem } from "@/types/api";

/** Thời gian hiện "Đã lưu" sau khi BE trả 200. */
const SAVED_NOTICE_MS = 4000;

export interface SchemaRecordController {
  editing: boolean;
  draft: SchemaDraft;
  /** "text": đang lưu nội dung sửa; "toggle": đang lưu công tắc. Khi khác null, khóa mọi nút của dòng. */
  saving: "text" | "toggle" | null;
  /** is_allowed đang hiển thị (đổi ngay khi bấm, về giá trị cũ nếu lỗi). */
  allowed: boolean;
  error: string | null;
  saved: boolean;
  /** Đã sửa khác bản ghi hiện tại (để bật nút Lưu). */
  dirty: boolean;
  startEdit: () => void;
  cancelEdit: () => void;
  setDraft: (draft: SchemaDraft) => void;
  save: () => Promise<void>;
  toggle: () => Promise<void>;
}

/**
 * Sửa một bản ghi schema (US-21, US-22):
 * - text: PATCH chỉ id + trường đổi; lỗi → giữ chế độ sửa và nội dung đang gõ, hiện message.
 * - công tắc: PATCH {id, is_allowed} ngay khi bấm; 403/404/422/lỗi khác → công tắc về trạng thái cũ + message.
 * - 200 → thay bản ghi bằng response (có updated_by/updated_at mới), hiện "Đã lưu".
 */
export function useSchemaRecord(
  item: AdminSchemaItem,
  onSaved: (updated: AdminSchemaItem) => void,
  includeSamples: boolean,
): SchemaRecordController {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SchemaDraft>(() => schemaDraftFrom(item));
  const [saving, setSaving] = useState<"text" | "toggle" | null>(null);
  /** Giá trị công tắc đang chờ BE trả lời; null → hiện item.is_allowed. */
  const [pendingAllowed, setPendingAllowed] = useState<boolean | null>(null);
  const allowed = pendingAllowed ?? item.is_allowed;
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const flashSaved = () => {
    setSaved(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved(false), SAVED_NOTICE_MS);
  };

  const dirty = buildSchemaPatch(item, draft, includeSamples) !== null;

  const startEdit = () => {
    setDraft(schemaDraftFrom(item));
    setError(null);
    setSaved(false);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setError(null);
    setDraft(schemaDraftFrom(item));
  };

  const save = async () => {
    if (saving) return;
    const patch = buildSchemaPatch(item, draft, includeSamples);
    if (!patch) return;
    setSaving("text");
    setError(null);
    try {
      const updated = await api.patchAdminSchema(patch);
      onSaved(updated);
      setEditing(false);
      setDraft(schemaDraftFrom(updated));
      flashSaved();
    } catch (e) {
      setError(describeAdminError(e));
    } finally {
      setSaving(null);
    }
  };

  const toggle = async () => {
    if (saving) return;
    const next = !allowed;
    setPendingAllowed(next);
    setSaving("toggle");
    setError(null);
    setSaved(false);
    try {
      const updated = await api.patchAdminSchema({ id: item.id, is_allowed: next });
      onSaved(updated);
      flashSaved();
    } catch (e) {
      setError(describeAdminError(e));
    } finally {
      // Thành công: item mới đã có is_allowed từ BE; lỗi: về item.is_allowed cũ.
      setPendingAllowed(null);
      setSaving(null);
    }
  };

  return { editing, draft, saving, allowed, error, saved, dirty, startEdit, cancelEdit, setDraft, save, toggle };
}
