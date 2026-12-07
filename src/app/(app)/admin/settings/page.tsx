"use client";

import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
import { api } from "@/lib/api";
import { formatBytes } from "@/lib/format";

const loadSettings = async () => {
  const s = await api.getAdminSettings();
  return `Ngưỡng duyệt ${formatBytes(s.hitl_threshold_bytes)} · trần ${formatBytes(s.max_bytes_billed)} · sắp hết hàng < ${s.low_stock_threshold}.`;
};

export default function AdminSettingsPage() {
  return <AdminPlaceholder title="Cấu hình ngưỡng" load={loadSettings} />;
}
