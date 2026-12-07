"use client";

import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
import { api } from "@/lib/api";

const loadLogs = async () => {
  const page = await api.getLogs();
  return `GET /logs trả ${page.items.length} dòng${page.next_cursor ? ", còn trang tiếp" : ""}.`;
};

export default function AdminLogsPage() {
  return <AdminPlaceholder title="Nhật ký truy vấn" load={loadLogs} />;
}
